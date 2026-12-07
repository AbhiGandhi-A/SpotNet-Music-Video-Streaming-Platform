import { getSession } from './auth';
import { getDb } from './db';

export async function getAdminContext() {
  const session = await getSession();
  if (!session) return { status: 401 };
  const db = await getDb();
  const user = await db.collection('users').findOne({ id: session.user_id }, { projection: { id: 1, is_admin: 1, role: 1 } });
  if (!user || !(user.is_admin === true || user.role === 'admin')) return { status: 403 };
  return { db, session, user };
}

const adminCollections = {
  users: ['id', 'name', 'username', 'email', 'role', 'is_admin', 'session_active'],
  movies: ['id', 'title', 'description', 'category', 'language', 'region_id', 'visibility', 'release_date', 'file_path'],
  songs: ['id', 'title', 'song_name', 'category', 'language', 'movie_id', 'release_date', 'file_path'],
  subscriptions: ['id', 'name', 'description', 'price', 'duration_days'],
  categories: ['id', 'Category_song', 'name', 'adult'],
  regions: ['id', 'name'],
  carousel_images: ['id', 'genre', 'movie_id', 'image_path'],
};

export async function getAdminDashboard(db) {
  const names = Object.keys(adminCollections);
  const counts = await Promise.all([...names, 'user_subscriptions', 'movie_sessions', 'messages', 'notifications'].map((name) => db.collection(name).countDocuments({})));
  const entries = await Promise.all(names.map((name) => db.collection(name).find({}, { projection: Object.fromEntries(adminCollections[name].map((key) => [key, 1]).concat([['_id', 0]])) }).sort({ id: -1 }).limit(50).toArray()));
  const pendingUploads = await db.collection('media_upload_intents').find(
    { status: 'pending' },
    { projection: { _id: 0, id: 1, kind: 1, title: 1, pathname: 1, created_at: 1 } },
  ).sort({ created_at: -1 }).limit(50).toArray();
  const setting = await db.collection('platform_settings').findOne({ key: 'live_movie_id' }, { projection: { _id: 0, value: 1 } });
  return {
    stats: Object.fromEntries([...names, 'user_subscriptions', 'movie_sessions', 'messages', 'notifications'].map((name, index) => [name, counts[index]])),
    records: Object.fromEntries(names.map((name, index) => [name, entries[index]])),
    pendingUploads,
    liveMovieId: setting?.value || null,
  };
}
