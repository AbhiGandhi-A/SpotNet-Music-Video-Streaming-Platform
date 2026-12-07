import { getDb } from './db';

function binaryToBuffer(value) {
  if (!value) return null;
  if (value._bsontype === 'Binary') return Buffer.from(value.buffer.subarray(0, value.position));
  return Buffer.from(value);
}

function posterDataUrl(value) {
  const bytes = binaryToBuffer(value);
  return bytes?.length ? `data:image/jpeg;base64,${bytes.toString('base64')}` : null;
}

function formatTimestamp(date) {
  return date ? date.toLocaleString('en-US', { timeZone: 'UTC', dateStyle: 'medium', timeStyle: 'short' }) : '';
}

export async function getMovieDetails(movieId) {
  const db = await getDb();
  const movie = await db.collection('movies').findOne({ id: movieId });
  if (!movie) return null;

  const [ratingStats] = await db
    .collection('ratings')
    .aggregate([
      { $match: { movie_id: movieId } },
      { $group: { _id: null, average: { $avg: '$rating' }, total: { $sum: 1 } } },
    ])
    .toArray();

  const comments = await db
    .collection('comments')
    .aggregate([
      { $match: { movie_id: movieId } },
      { $sort: { timestamp: -1 } },
      { $lookup: { from: 'users', localField: 'user_id', foreignField: 'id', as: 'user' } },
      { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
      { $project: { _id: 0, id: 1, comment: 1, timestamp: 1, username: '$user.username' } },
    ])
    .toArray();

  const songs = await db
    .collection('songs')
    .find({ movie_id: movieId }, { projection: { _id: 0, id: 1, song_name: 1 } })
    .toArray();

  return {
    movie: {
      id: movie.id,
      title: movie.title,
      description: movie.description,
      language: movie.language,
      category: movie.category,
      posterDataUrl: posterDataUrl(movie.thumbnail),
    },
    averageRating: ratingStats?.average ?? 0,
    totalRatings: ratingStats?.total ?? 0,
    comments: comments.map((comment) => ({
      id: comment.id,
      username: comment.username ?? 'Unknown',
      comment: comment.comment,
      timestamp: formatTimestamp(comment.timestamp),
    })),
    songs: songs.map((song) => ({ id: song.id, name: song.song_name })),
  };
}
