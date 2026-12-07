'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { listMovies, listSongs, getMovieDetails, searchCatalog, getRecommendations, movieFilter, songFilter, encodeThumbnail } = require('../services/catalog');

function fixtureDatabase(results = {}) {
  const calls = [];
  const db = {
    collection(name) {
      function cursor(operation, args) {
        calls.push({ name, operation, args });
        return {
          limit(value) { calls.push({ name, operation: 'limit', args: [value] }); return this; },
          async toArray() { return results[`${name}.${operation}`] || []; },
        };
      }
      return {
        find(...args) { return cursor('find', args); },
        aggregate(...args) { return cursor('aggregate', args); },
        async findOne(...args) { calls.push({ name, operation: 'findOne', args }); return results[`${name}.findOne`] || null; },
        async distinct(...args) { calls.push({ name, operation: 'distinct', args }); return results[`${name}.distinct`] || []; },
      };
    },
  };
  return { db, calls };
}

test('movie and song filters preserve existing defaults and date handling', () => {
  assert.deepEqual(movieFilter(), {});
  assert.deepEqual(songFilter({ category: 'normal' }), {});
  assert.deepEqual(movieFilter({ region: '7', language: 'Hindi', release_date: '2024-02-29' }), {
    region_id: 7, language: 'Hindi', release_date: new Date('2024-02-29T00:00:00Z'),
  });
  assert.deepEqual(movieFilter({ region: 'invalid', release_date: '2023-02-29' }), { region_id: null });
  assert.deepEqual(songFilter({ category: 'rock', release_date: 'not-a-date' }), { category: 'rock' });
});

test('thumbnails support buffers, BSON binary values and missing data', () => {
  assert.equal(encodeThumbnail(Buffer.from('poster')), 'cG9zdGVy');
  assert.equal(encodeThumbnail({ value: () => Buffer.from('poster') }), 'cG9zdGVy');
  assert.equal(encodeThumbnail(null), '');
  assert.equal(encodeThumbnail('not binary'), '');
});

test('movie listing returns filters, regions, languages and encoded artwork', async () => {
  const { db, calls } = fixtureDatabase({
    'movies.find': [{ id: 1, thumbnail: Buffer.from('cover') }],
    'movies.distinct': ['Hindi'],
    'regions.find': [{ id: 2, name: 'India' }],
  });
  const result = await listMovies(db, { region: '2', language: 'Hindi' });
  assert.equal(result.movies[0].thumbnail, 'Y292ZXI=');
  assert.deepEqual(result.regions, [{ id: 2, name: 'India' }]);
  assert.deepEqual(result.languages, ['Hindi']);
  assert.deepEqual(calls.find((call) => call.name === 'movies' && call.operation === 'find').args[0], { region_id: 2, language: 'Hindi' });
});

test('song listing attaches associated movie thumbnails in a batch', async () => {
  const { db, calls } = fixtureDatabase({
    'songs.find': [{ id: 1, movie_id: 7 }, { id: 2, movie_id: 7 }, { id: 3, movie_id: 8 }],
    'movies.find': [{ id: 7, thumbnail: Buffer.from('art') }],
    'categories.find': [{ Category_song: 'rock' }],
  });
  const result = await listSongs(db, { category: 'rock' });
  assert.deepEqual(result.songs.map((song) => song.thumbnail), ['YXJ0', 'YXJ0', '']);
  assert.deepEqual(result.categories, [{ Category_song: 'rock' }]);
  assert.deepEqual(calls.find((call) => call.name === 'movies').args[0], { id: { $in: [7, 8] } });
});

test('movie details return ratings, comments and associated songs', async () => {
  const { db } = fixtureDatabase({
    'movies.findOne': { id: 5, title: 'Film', thumbnail: Buffer.from('a') },
    'ratings.aggregate': [{ average_rating: 4.5, total_ratings: 2 }],
    'comments.aggregate': [{ comment: 'Great', username: 'A' }],
    'songs.find': [{ id: 8, movie_id: 5 }],
  });
  const details = await getMovieDetails(db, 5);
  assert.equal(details.movie.thumbnail, 'YQ==');
  assert.equal(details.average_rating, 4.5);
  assert.equal(details.total_ratings, 2);
  assert.equal(details.comments[0].username, 'A');
  assert.equal(details.songs[0].id, 8);
  const missing = fixtureDatabase();
  assert.equal(await getMovieDetails(missing.db, 99), null);
  assert.equal(missing.calls.length, 1);
});

test('catalog search treats regex syntax as text and limits query length', async () => {
  const { db, calls } = fixtureDatabase({ 'movies.find': [{ id: 1 }], 'songs.aggregate': [{ id: 2, thumbnail: Buffer.from('a') }] });
  const result = await searchCatalog(db, 'A.*');
  assert.deepEqual(calls.find((call) => call.operation === 'find').args[0], { title: { $regex: 'a\\.\\*', $options: 'i' } });
  assert.equal(result.movies[0].thumbnail, '');
  assert.equal(result.songs[0].thumbnail, 'YQ==');
  await assert.rejects(searchCatalog(db, 'x'.repeat(201)), TypeError);
});

test('recommendations use genre preferences or five-item random samples', async () => {
  const preferred = fixtureDatabase({
    'user_preferences.find': [{ genre: 'Drama' }],
    'movies.find': [{ id: 1, thumbnail: Buffer.from('a') }],
    'songs.aggregate': [{ id: 2 }],
  });
  const result = await getRecommendations(preferred.db, 7);
  assert.equal(result.movies[0].thumbnail, 'YQ==');
  assert.deepEqual(preferred.calls.find((call) => call.name === 'movies' && call.operation === 'find').args[0], { genre: { $in: ['Drama'] } });
  assert.equal(preferred.calls.find((call) => call.operation === 'limit').args[0], 5);
  const random = fixtureDatabase();
  await getRecommendations(random.db, 7);
  assert.deepEqual(random.calls.find((call) => call.name === 'movies' && call.operation === 'aggregate').args[0][0], { $sample: { size: 5 } });
  const anonymous = fixtureDatabase();
  assert.deepEqual(await getRecommendations(anonymous.db, null), { movies: [], songs: [] });
  assert.equal(anonymous.calls.length, 0);
});
