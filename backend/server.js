'use strict';

const http = require('node:http');
const { createMongoConnection } = require('./services/mongodb');
const { listMovies, listSongs } = require('./services/catalog');

function publicSong(song) {
  const { id, title, category, language, release_date, thumbnail } = song;
  return { id, title, category, language, release_date, thumbnail };
}

function send(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  res.end(JSON.stringify(data));
}

function createServer({ getDatabase }) {
  return http.createServer(async (req, res) => {
    if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' });
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/health') return send(res, 200, { status: 'ok' });
    if (url.pathname !== '/api/movies' && url.pathname !== '/api/songs') return send(res, 404, { error: 'Not found' });
    const filters = {};
    for (const name of ['region', 'category', 'language', 'release_date']) {
      const values = url.searchParams.getAll(name);
      if (values.length > 1 || (values[0] && values[0].length > 100)) return send(res, 400, { error: 'Invalid filter' });
      if (values[0]) filters[name] = values[0];
    }
    try {
      const db = await getDatabase();
      if (url.pathname === '/api/movies') return send(res, 200, await listMovies(db, filters));
      const result = await listSongs(db, filters);
      return send(res, 200, { ...result, songs: result.songs.map(publicSong) });
    } catch {
      return send(res, 503, { error: 'Catalog is temporarily unavailable' });
    }
  });
}

if (require.main === module) {
  const connection = createMongoConnection();
  const server = createServer({ getDatabase: connection.getDatabase });
  const port = Number(process.env.PORT || 4000);
  server.listen(port, '0.0.0.0', () => console.log(`SpotNet API listening on port ${port}`));
  const shutdown = () => server.close(() => connection.close().finally(() => process.exit(0)));
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

module.exports = { createServer };
