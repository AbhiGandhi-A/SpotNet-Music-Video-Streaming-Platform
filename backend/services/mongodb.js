'use strict';

const { MongoClient } = require('mongodb');

function createMongoConnection({ uri = process.env.MONGODB_URI, databaseName = process.env.MONGODB_DB || 'spotnet', Client = MongoClient } = {}) {
  if (typeof uri !== 'string' || !uri.trim()) throw new Error('MONGODB_URI is required');
  if (typeof databaseName !== 'string' || !databaseName.trim()) throw new Error('MongoDB database name is required');
  let connection;

  async function getClient() {
    if (!connection) {
      connection = (async () => {
        let client;
        try {
          client = new Client(uri);
          await client.connect();
          return client;
        } catch (error) {
          if (client) await client.close().catch(() => {});
          if (error && (error.code === 8000 || error.code === 18)) throw new Error('MongoDB authentication failed; check MONGODB_URI credentials');
          throw new Error('MongoDB connection failed');
        }
      })();
      connection.catch(() => { connection = undefined; });
    }
    return connection;
  }

  async function getDatabase() {
    return (await getClient()).db(databaseName);
  }

  async function withTransaction(operation) {
    if (typeof operation !== 'function') throw new TypeError('Transaction operation must be a function');
    const session = (await getClient()).startSession();
    try {
      return await session.withTransaction(() => operation(session));
    } finally {
      await session.endSession();
    }
  }

  async function close() {
    if (!connection) return;
    const current = connection;
    try {
      await (await current).close();
    } finally {
      if (connection === current) connection = undefined;
    }
  }

  return { getDatabase, withTransaction, close };
}

module.exports = { createMongoConnection };
