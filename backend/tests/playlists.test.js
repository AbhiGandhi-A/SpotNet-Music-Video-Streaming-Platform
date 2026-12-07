'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createPlaylistService } = require('../services/playlists');

function matches(document, filter) {
  return Object.entries(filter).every(([key, expected]) => {
    if (expected && typeof expected === 'object') {
      return ('$exists' in expected ? (key in document) === expected.$exists : true)
        && ('$ne' in expected ? document[key] !== expected.$ne : true);
    }
    return document[key] === expected;
  });
}

function setup(principal = { appUserId: 1 }) {
  const data = {
    users: [{ id: 1 }, { id: 2 }],
    playlists: [{ id: 10, name: 'Mine', user_id: 1 }, { id: 20, name: 'Theirs', user_id: 2 }],
    playlist_items: [{ id: 1, playlist_id: 10, movie_id: 5 }, { id: 2, playlist_id: 10, song_id: 6 }, { id: 3, playlist_id: 20, movie_id: 5 }],
    movies: [{ id: 5, title: 'Film' }], songs: [{ id: 6, title: 'Song' }],
    counters: [{ _id: 'playlists', seq: 20 }, { _id: 'playlist_items', seq: 3 }],
  };
  const operations = [];
  const db = {
    collection(name) {
      const rows = data[name];
      return {
        async findOne(filter) { operations.push([name, 'findOne', filter]); return rows.find((row) => matches(row, filter)) || null; },
        find(filter) { operations.push([name, 'find', filter]); return { async toArray() { return rows.filter((row) => matches(row, filter)).map((row) => ({ ...row })); } }; },
        aggregate(pipeline) { operations.push([name, 'aggregate', pipeline]); return { async toArray() { return rows.filter((row) => matches(row, pipeline[0].$match)).map((row) => ({ ...row })); } }; },
        async findOneAndUpdate(filter, update) { operations.push([name, 'findOneAndUpdate', filter]); let row = rows.find((item) => matches(item, filter)); if (!row) { row = { ...filter, seq: 0 }; rows.push(row); } row.seq += update.$inc.seq; return { ...row }; },
        async insertOne(document) { operations.push([name, 'insertOne', document]); rows.push({ ...document }); return { acknowledged: true }; },
        async deleteOne(filter) { operations.push([name, 'deleteOne', filter]); const index = rows.findIndex((row) => matches(row, filter)); if (index < 0) return { deletedCount: 0 }; rows.splice(index, 1); return { deletedCount: 1 }; },
        async deleteMany(filter) { operations.push([name, 'deleteMany', filter]); let count = 0; for (let i = rows.length - 1; i >= 0; i--) if (matches(rows[i], filter)) { rows.splice(i, 1); count++; } return { deletedCount: count }; },
        async updateMany(filter, update) { operations.push([name, 'updateMany', filter]); for (const row of rows) if (matches(row, filter)) Object.assign(row, update.$set); },
      };
    },
  };
  const service = createPlaylistService({ db, getPrincipal: async () => principal, withTransaction: async (operation) => operation({ transaction: true }) });
  return { service, data, operations };
}

async function rejectsCode(promise, code) {
  await assert.rejects(promise, (error) => error.code === code);
}

test('requires a verified-principal resolver and transaction runner', () => {
  assert.throws(() => createPlaylistService({ db: { collection() {} } }), TypeError);
});

test('anonymous and deleted users cannot read or mutate playlists', async () => {
  for (const principal of [null, { appUserId: 99 }, { appUserId: '1' }]) {
    const { service, operations } = setup(principal);
    await rejectsCode(service.list(), 'UNAUTHENTICATED');
    await rejectsCode(service.create('New'), 'UNAUTHENTICATED');
    assert.equal(operations.some((operation) => operation[1] === 'insertOne'), false);
  }
});

test('lists and reads only the authenticated user playlists', async () => {
  const { service } = setup();
  assert.deepEqual((await service.list()).map((item) => item.id), [10]);
  assert.equal((await service.details(10)).playlist.name, 'Mine');
  await rejectsCode(service.details(20), 'NOT_FOUND');
});

test('blocks other users from deleting, adding, removing and moving items', async () => {
  const { service, data, operations } = setup();
  await rejectsCode(service.remove(20), 'NOT_FOUND');
  await rejectsCode(service.addItem(20, 5, 'movie'), 'NOT_FOUND');
  await rejectsCode(service.removeItem(20, 5, 'movie'), 'NOT_FOUND');
  await rejectsCode(service.moveMovies(20, 'Stolen'), 'NOT_FOUND');
  assert.equal(data.playlists.find((playlist) => playlist.id === 20).name, 'Theirs');
  assert.equal(data.playlist_items.find((item) => item.id === 3).playlist_id, 20);
  assert.equal(operations.some((operation) => ['deleteOne', 'deleteMany', 'updateMany', 'insertOne'].includes(operation[1])), false);
});

test('owner can create, add, remove and delete a playlist', async () => {
  const { service, data } = setup();
  const playlist = await service.create('  Favorites  ');
  assert.deepEqual(playlist, { id: 21, name: 'Favorites' });
  const entry = await service.addItem(playlist.id, 5, 'movie');
  assert.equal(entry.id, 4);
  assert.equal(entry.movie_id, 5);
  await service.addItem(playlist.id, 6, 'song');
  await service.removeItem(playlist.id, 5, 'movie');
  assert.equal(data.playlist_items.filter((item) => item.playlist_id === playlist.id).length, 1);
  await service.remove(playlist.id);
  assert.equal(data.playlists.some((item) => item.id === playlist.id), false);
  assert.equal(data.playlist_items.some((item) => item.playlist_id === playlist.id), false);
});

test('moving movies preserves songs and rejects existing names', async () => {
  const { service, data } = setup();
  await rejectsCode(service.moveMovies(10, 'Mine'), 'CONFLICT');
  const playlist = await service.moveMovies(10, 'Movies');
  assert.equal(data.playlist_items.some((item) => item.id === 1), false);
  assert.deepEqual(data.playlist_items.find((item) => item.playlist_id === playlist.id), { id: 4, playlist_id: playlist.id, movie_id: 5 });
  assert.equal(data.playlist_items.find((item) => item.id === 2).playlist_id, 10);
});

test('validates inputs and refuses missing media and playlist items', async () => {
  const { service } = setup();
  await rejectsCode(service.create('  '), 'INVALID_INPUT');
  await rejectsCode(service.create('x'.repeat(101)), 'INVALID_INPUT');
  await rejectsCode(service.addItem(10, 5, 'video'), 'INVALID_INPUT');
  await rejectsCode(service.addItem(10, { $ne: null }, 'movie'), 'INVALID_INPUT');
  await rejectsCode(service.addItem(10, 999, 'movie'), 'NOT_FOUND');
  await rejectsCode(service.removeItem(10, 999, 'song'), 'NOT_FOUND');
});
