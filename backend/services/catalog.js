'use strict';

function encodeThumbnail(value) {
  if (!value) return '';
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) {
    return Buffer.from(value).toString('base64');
  }
  if (typeof value.value === 'function') {
    const bytes = value.value(true);
    if (Buffer.isBuffer(bytes) || bytes instanceof Uint8Array) {
      return Buffer.from(bytes).toString('base64');
    }
  }
  return '';
}

function withThumbnail(document) {
  return { ...document, thumbnail: encodeThumbnail(document.thumbnail) };
}

function parseReleaseDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

function integerOrNull(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const text = String(value).trim();
  if (!/^[+-]?\d+$/.test(text)) return null;
  const number = Number(text);
  return Number.isSafeInteger(number) ? number : null;
}

function addCommonFilters(query, filters) {
  if (filters.language) query.language = filters.language;
  const releaseDate = parseReleaseDate(filters.release_date);
  if (releaseDate) query.release_date = releaseDate;
  return query;
}

function movieFilter(filters = {}) {
  const query = {};
  if (filters.region && filters.region !== 'all') query.region_id = integerOrNull(filters.region);
  return addCommonFilters(query, filters);
}

function songFilter(filters = {}) {
  const query = {};
  if (filters.category && filters.category !== 'normal') query.category = filters.category;
  return addCommonFilters(query, filters);
}

function songThumbnailLookup() {
  return [
    { $lookup: { from: 'movies', localField: 'movie_id', foreignField: 'id', as: 'movie' } },
    { $unwind: { path: '$movie', preserveNullAndEmptyArrays: true } },
    { $project: { _id: 0, id: 1, title: 1, thumbnail: '$movie.thumbnail' } },
  ];
}

async function listMovies(db, filters = {}) {
  const moviesCollection = db.collection('movies');
  const [movies, regions, languages] = await Promise.all([
    moviesCollection.find(movieFilter(filters), {
      projection: { _id: 0, id: 1, title: 1, thumbnail: 1, category: 1, language: 1, release_date: 1, region_id: 1 },
    }).toArray(),
    db.collection('regions').find({}, { projection: { _id: 0, id: 1, name: 1 } }).toArray(),
    moviesCollection.distinct('language'),
  ]);
  return { movies: movies.map(withThumbnail), regions, languages };
}

async function listSongs(db, filters = {}) {
  const songs = await db.collection('songs').find(songFilter(filters), { projection: { _id: 0 } }).toArray();
  const movieIds = [...new Set(songs.map((song) => song.movie_id).filter((id) => id != null))];
  const [movies, categories] = await Promise.all([
    movieIds.length ? db.collection('movies').find({ id: { $in: movieIds } }, { projection: { _id: 0, id: 1, thumbnail: 1 } }).toArray() : [],
    db.collection('categories').find({}, { projection: { _id: 0, Category_song: 1 } }).toArray(),
  ]);
  const thumbnails = new Map(movies.map((movie) => [movie.id, encodeThumbnail(movie.thumbnail)]));
  return { songs: songs.map((song) => ({ ...song, thumbnail: thumbnails.get(song.movie_id) || '' })), categories };
}

async function getMovieDetails(db, movieId) {
  const movie = await db.collection('movies').findOne({ id: movieId });
  if (!movie) return null;
  const [ratings, comments, songs] = await Promise.all([
    db.collection('ratings').aggregate([
      { $match: { movie_id: movieId } },
      { $group: { _id: '$movie_id', average_rating: { $avg: '$rating' }, total_ratings: { $sum: 1 } } },
    ]).toArray(),
    db.collection('comments').aggregate([
      { $match: { movie_id: movieId } },
      { $sort: { timestamp: -1 } },
      { $lookup: { from: 'users', localField: 'user_id', foreignField: 'id', as: 'user' } },
      { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
      { $project: { comment_id: '$id', comment: 1, timestamp: 1, username: '$user.username' } },
    ]).toArray(),
    db.collection('songs').find({ movie_id: movieId }).toArray(),
  ]);
  return {
    movie: withThumbnail(movie),
    average_rating: ratings[0]?.average_rating ?? 0,
    total_ratings: ratings[0]?.total_ratings ?? 0,
    comments,
    songs,
  };
}

async function searchCatalog(db, term = '') {
  if (typeof term !== 'string' || term.length > 200) throw new TypeError('Search query must be a string of at most 200 characters');
  const escapedTerm = term.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const query = { title: { $regex: escapedTerm, $options: 'i' } };
  const [movies, songs] = await Promise.all([
    db.collection('movies').find(query, { projection: { _id: 0, id: 1, title: 1, thumbnail: 1 } }).toArray(),
    db.collection('songs').aggregate([{ $match: query }, ...songThumbnailLookup()]).toArray(),
  ]);
  return { movies: movies.map(withThumbnail), songs: songs.map(withThumbnail) };
}

async function getRecommendations(db, userId) {
  if (!userId) return { movies: [], songs: [] };
  const preferences = await db.collection('user_preferences').find({ user_id: userId }, { projection: { genre: 1, _id: 0 } }).toArray();
  const movieProjection = { _id: 0, id: 1, title: 1, genre: 1, thumbnail: 1 };
  const moviesCollection = db.collection('movies');
  const moviesPromise = preferences.length
    ? moviesCollection.find({ genre: { $in: preferences.map((preference) => preference.genre).filter(Boolean) } }, { projection: movieProjection }).limit(5).toArray()
    : moviesCollection.aggregate([{ $sample: { size: 5 } }, { $project: movieProjection }]).toArray();
  const songsPromise = db.collection('songs').aggregate([
    ...songThumbnailLookup().slice(0, 2),
    { $sample: { size: 5 } },
    songThumbnailLookup()[2],
  ]).toArray();
  const [movies, songs] = await Promise.all([moviesPromise, songsPromise]);
  return { movies: movies.map(withThumbnail), songs: songs.map(withThumbnail) };
}

module.exports = { listMovies, listSongs, getMovieDetails, searchCatalog, getRecommendations, movieFilter, songFilter, encodeThumbnail };
