import { getDb } from './db';

const TRIAL_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export async function nextSequence(name) {
  const db = await getDb();
  const counter = await db.collection('counters').findOneAndUpdate(
    { _id: name },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' }
  );
  return Number(counter.seq);
}

export async function findUserByUsername(username) {
  const db = await getDb();
  return db.collection('users').findOne({ username });
}

export async function findUserById(userId) {
  const db = await getDb();
  return db.collection('users').findOne({ id: userId });
}

export async function updateUserProfile(username, fields) {
  const db = await getDb();
  await db.collection('users').updateOne({ username }, { $set: fields });
}

export async function setSessionActive(username, active) {
  const db = await getDb();
  await db.collection('users').updateOne({ username }, { $set: { session_active: active ? 1 : 0 } });
}

export async function storePasswordHash(userId, passwordHash) {
  const db = await getDb();
  await db.collection('users').updateOne({ id: userId }, { $set: { password: passwordHash } });
}

export async function getActiveSubscription(userId) {
  const db = await getDb();
  return db.collection('user_subscriptions').findOne(
    { user_id: userId, end_date: { $gte: new Date() } },
    { sort: { end_date: -1 } }
  );
}

export async function startTrialSubscription(userId) {
  const db = await getDb();
  const startDate = new Date();
  await db.collection('user_subscriptions').insertOne({
    id: await nextSequence('user_subscriptions'),
    user_id: userId,
    subscription_id: 1,
    start_date: startDate,
    end_date: new Date(startDate.getTime() + TRIAL_DAYS * DAY_MS),
  });
}

export function daysRemaining(endDate) {
  return Math.max(0, Math.ceil((endDate.getTime() - Date.now()) / DAY_MS));
}
