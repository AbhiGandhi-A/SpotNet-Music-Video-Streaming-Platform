import { MongoClient } from 'mongodb';

const globalForMongo = globalThis;

export function getDb() {
  if (!globalForMongo.mongoClientPromise) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error('MONGODB_URI is not set');
    const client = new MongoClient(uri);
    globalForMongo.mongoClientPromise = client.connect().catch((error) => {
      globalForMongo.mongoClientPromise = undefined;
      throw error;
    });
  }
  return globalForMongo.mongoClientPromise.then((client) => client.db(process.env.MONGODB_DB || 'spotnet'));
}
