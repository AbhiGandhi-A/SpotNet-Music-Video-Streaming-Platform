'use strict';

const http = require('node:http');
const { Server: SocketServer } = require('socket.io');
const { createMongoConnection } = require('./services/mongodb');
const { listMovies, listSongs } = require('./services/catalog');
const { registerWatchTogether } = require('./services/watch-together');
const { decodeServiceToken } = require('./services/socket-auth');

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

function normalizeOrigins(value) {
  return value.split(',').map((origin) => origin.trim()).filter(Boolean).map((origin) => {
    const url = new URL(/^https?:\/\//i.test(origin) ? origin : `https://${origin}`);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('Frontend origins must use HTTP or HTTPS');
    return url.origin;
  });
}

function createServer({ getDatabase, db, resolvePrincipal }) {
  const configuredFrontend = process.env.FRONTEND_ORIGIN;
  const allowedOrigins = normalizeOrigins(configuredFrontend || 'http://localhost:3000');
  const server = http.createServer(async (req, res) => {
    if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' });
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/health') return send(res, 200, { status: 'ok' });
    if (url.pathname === '/') {
      const frontendOrigin = configuredFrontend ? allowedOrigins[0] : null;
      if (frontendOrigin) {
        res.writeHead(302, { Location: frontendOrigin, 'Cache-Control': 'no-store' });
        return res.end();
      }
    }
    if (url.pathname !== '/api/movies' && url.pathname !== '/api/songs') return send(res, 404, { error: 'Not found' });
    const filters = {};
    for (const name of ['region', 'category', 'language', 'release_date']) {
      const values = url.searchParams.getAll(name);
      if (values.length > 1 || (values[0] && values[0].length > 100)) return send(res, 400, { error: 'Invalid filter' });
      if (values[0]) filters[name] = values[0];
    }
    try {
      const database = await getDatabase();
      if (url.pathname === '/api/movies') return send(res, 200, await listMovies(database, filters));
      const result = await listSongs(database, filters);
      return send(res, 200, { ...result, songs: result.songs.map(publicSong) });
    } catch {
      return send(res, 503, { error: 'Catalog is temporarily unavailable' });
    }
  });

  if (db && typeof resolvePrincipal === 'function') {
    const io = new SocketServer(server, {
      cors: { origin: allowedOrigins, methods: ['GET', 'POST'], credentials: false },
      maxHttpBufferSize: 1024 * 1024,
    });
    registerWatchTogether(io, { db, resolvePrincipal });
    server.io = io;
  }
  return server;
}

if (require.main === module) {
  async function start() {
    const connection = createMongoConnection();
    const db = await connection.getDatabase();
    const server = createServer({
      getDatabase: connection.getDatabase,
      db,
      resolvePrincipal: async (socket) => decodeServiceToken(socket.handshake.auth?.token),
    });
    const port = Number(process.env.PORT || 4000);
    server.listen(port, '0.0.0.0', () => console.log(`SpotNet API and Socket.IO listening on port ${port}`));
    const shutdown = () => {
      const finish = () => connection.close().finally(() => process.exit(0));
      if (server.io) server.io.close(finish);
      else server.close(finish);
    };
    process.once('SIGTERM', shutdown);
    process.once('SIGINT', shutdown);
  }
  start().catch(() => {
    console.error('SpotNet backend could not start; check MONGODB_URI and MongoDB network access.');
    process.exitCode = 1;
  });
}

let connection;
async function getDatabase() {
  connection ||= createMongoConnection();
  return connection.getDatabase();
}

const serverlessServer = createServer({ getDatabase });
serverlessServer.createServer = createServer;
module.exports = serverlessServer;
