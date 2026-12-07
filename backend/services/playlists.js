'use strict';

class PlaylistError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'PlaylistError';
    this.code = code;
  }
}

function requireId(value, name) {
  if (!Number.isSafeInteger(value) || value <= 0) throw new PlaylistError('INVALID_INPUT', `${name} must be a positive integer`);
  return value;
}

function requireName(value) {
  if (typeof value !== 'string') throw new PlaylistError('INVALID_INPUT', 'Playlist name is required');
  const name = value.trim();
  if (!name || name.length > 100) throw new PlaylistError('INVALID_INPUT', 'Playlist name must be between 1 and 100 characters');
  return name;
}

function requireItemType(value) {
  if (value !== 'movie' && value !== 'song') throw new PlaylistError('INVALID_INPUT', 'Item type must be movie or song');
  return value;
}

function createPlaylistService({ db, getPrincipal, withTransaction }) {
  if (!db || typeof db.collection !== 'function' || typeof getPrincipal !== 'function' || typeof withTransaction !== 'function') {
    throw new TypeError('A database, verified-principal resolver, and transaction runner are required');
  }

  async function currentUser(session) {
    const principal = await getPrincipal();
    if (!principal || !Number.isSafeInteger(principal.appUserId) || principal.appUserId <= 0) {
      throw new PlaylistError('UNAUTHENTICATED', 'Authentication required');
    }
    const user = await db.collection('users').findOne({ id: principal.appUserId }, { projection: { id: 1 }, session });
    if (!user) throw new PlaylistError('UNAUTHENTICATED', 'Authentication required');
    return user.id;
  }

  async function ownedPlaylist(userId, playlistId, session) {
    const playlist = await db.collection('playlists').findOne({ id: playlistId, user_id: userId }, { projection: { _id: 0 }, session });
    if (!playlist) throw new PlaylistError('NOT_FOUND', 'Playlist not found');
    return playlist;
  }

  async function nextId(name, session) {
    const counter = await db.collection('counters').findOneAndUpdate(
      { _id: name }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after', session },
    );
    if (!counter || !Number.isSafeInteger(counter.seq) || counter.seq <= 0) throw new Error('Could not allocate an ID');
    return counter.seq;
  }

  async function list() {
    const userId = await currentUser();
    return db.collection('playlists').find({ user_id: userId }, { projection: { _id: 0, id: 1, name: 1 } }).toArray();
  }

  async function details(playlistId) {
    requireId(playlistId, 'Playlist ID');
    return withTransaction(async (session) => {
      const userId = await currentUser(session);
      const playlist = await ownedPlaylist(userId, playlistId, session);
      const items = await db.collection('playlist_items').aggregate([
        { $match: { playlist_id: playlistId } },
        { $lookup: { from: 'movies', localField: 'movie_id', foreignField: 'id', as: 'movie' } },
        { $lookup: { from: 'songs', localField: 'song_id', foreignField: 'id', as: 'song' } },
        { $unwind: { path: '$movie', preserveNullAndEmptyArrays: true } },
        { $unwind: { path: '$song', preserveNullAndEmptyArrays: true } },
        { $project: { _id: 0, id: 1, movie_title: '$movie.title', song_title: '$song.title', movie_id: '$movie.id', song_id: '$song.id' } },
      ], { session }).toArray();
      return { playlist, items };
    });
  }

  async function create(name) {
    name = requireName(name);
    return withTransaction(async (session) => {
      const userId = await currentUser(session);
      const playlist = { id: await nextId('playlists', session), name, user_id: userId };
      await db.collection('playlists').insertOne(playlist, { session });
      return { id: playlist.id, name: playlist.name };
    });
  }

  async function remove(playlistId) {
    requireId(playlistId, 'Playlist ID');
    return withTransaction(async (session) => {
      const userId = await currentUser(session);
      await ownedPlaylist(userId, playlistId, session);
      await db.collection('playlist_items').deleteMany({ playlist_id: playlistId }, { session });
      const result = await db.collection('playlists').deleteOne({ id: playlistId, user_id: userId }, { session });
      if (result.deletedCount !== 1) throw new PlaylistError('NOT_FOUND', 'Playlist not found');
    });
  }

  async function addItem(playlistId, itemId, itemType) {
    requireId(playlistId, 'Playlist ID');
    requireId(itemId, 'Item ID');
    requireItemType(itemType);
    return withTransaction(async (session) => {
      const userId = await currentUser(session);
      await ownedPlaylist(userId, playlistId, session);
      const collectionName = itemType === 'movie' ? 'movies' : 'songs';
      const item = await db.collection(collectionName).findOne({ id: itemId }, { projection: { id: 1 }, session });
      if (!item) throw new PlaylistError('NOT_FOUND', 'Item not found');
      const entry = { id: await nextId('playlist_items', session), playlist_id: playlistId, [`${itemType}_id`]: itemId };
      await db.collection('playlist_items').insertOne(entry, { session });
      return entry;
    });
  }

  async function removeItem(playlistId, itemId, itemType) {
    requireId(playlistId, 'Playlist ID');
    requireId(itemId, 'Item ID');
    requireItemType(itemType);
    return withTransaction(async (session) => {
      const userId = await currentUser(session);
      await ownedPlaylist(userId, playlistId, session);
      const result = await db.collection('playlist_items').deleteOne({ playlist_id: playlistId, [`${itemType}_id`]: itemId }, { session });
      if (result.deletedCount !== 1) throw new PlaylistError('NOT_FOUND', 'Item not found in playlist');
    });
  }

  async function moveMovies(playlistId, newName) {
    requireId(playlistId, 'Playlist ID');
    newName = requireName(newName);
    return withTransaction(async (session) => {
      const userId = await currentUser(session);
      await ownedPlaylist(userId, playlistId, session);
      const existing = await db.collection('playlists').findOne({ user_id: userId, name: newName }, { projection: { id: 1 }, session });
      if (existing) throw new PlaylistError('CONFLICT', 'Playlist with that name already exists');
      const newPlaylist = { id: await nextId('playlists', session), name: newName, user_id: userId };
      await db.collection('playlists').insertOne(newPlaylist, { session });
      const movieFilter = { playlist_id: playlistId, movie_id: { $exists: true, $ne: null } };
      const movies = await db.collection('playlist_items').find(movieFilter, { session }).toArray();
      for (const movie of movies) {
        await db.collection('playlist_items').insertOne({
          id: await nextId('playlist_items', session), playlist_id: newPlaylist.id, movie_id: movie.movie_id,
        }, { session });
      }
      if (movies.length) await db.collection('playlist_items').deleteMany(movieFilter, { session });
      return { id: newPlaylist.id, name: newPlaylist.name };
    });
  }

  return { list, details, create, remove, addItem, removeItem, moveMovies };
}

module.exports = { createPlaylistService, PlaylistError };
