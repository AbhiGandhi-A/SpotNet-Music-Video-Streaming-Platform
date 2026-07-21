import { MongoClient, Db, ReturnDocument } from 'mongodb';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const MONGODB_DB = process.env.MONGODB_DB || 'spotnet';

let cachedClient: MongoClient | null = null;
let cachedDb: Db | null = null;

export async function connectToDatabase(): Promise<{ client: MongoClient; db: Db }> {
  if (cachedClient && cachedDb) {
    return { client: cachedClient, db: cachedDb };
  }

  const client = await MongoClient.connect(MONGODB_URI);
  const db = client.db(MONGODB_DB);

  cachedClient = client;
  cachedDb = db;

  return { client, db };
}

export async function getDatabase(): Promise<Db> {
  const { db } = await connectToDatabase();
  return db;
}

export async function getNextSequence(name: string): Promise<number> {
  const db = await getDatabase();
  const countersCol = db.collection('counters');

  const doc = await countersCol.findOneAndUpdate(
    { _id: name },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: ReturnDocument.AFTER }
  );

  return doc?.value?.seq || 1;
}

export async function ensureIndexes(): Promise<void> {
  const db = await getDatabase();

  // Create indexes on key collections
  await db.collection('users').createIndex({ email: 1 }, { unique: true });
  await db.collection('users').createIndex({ username: 1 }, { unique: true });
  await db.collection('movies').createIndex({ id: 1 }, { unique: true });
  await db.collection('songs').createIndex({ id: 1 }, { unique: true });
  await db.collection('playlists').createIndex({ user_id: 1 });
  await db.collection('friends').createIndex({ user_id: 1, friend_id: 1 });
  await db.collection('messages').createIndex({ room_id: 1 });
}
