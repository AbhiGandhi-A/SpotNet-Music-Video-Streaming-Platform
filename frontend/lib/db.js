import { MongoClient } from 'mongodb';

const globalForMongo = globalThis;

export function getDb() {
  if (!globalForMongo.mongoClientPromise) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error('MONGODB_URI is not set');
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
    globalForMongo.mongoClientPromise = client.connect().catch((error) => {
      globalForMongo.mongoClientPromise = undefined;
      throw error;
    });
  }
  return globalForMongo.mongoClientPromise.then((client) => client.db(process.env.MONGODB_DB || 'spotnet'));
}

export async function nextSequence(db, name) {
  const doc = await db
    .collection('counters')
    .findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' });
  return Number(doc.seq);
}
