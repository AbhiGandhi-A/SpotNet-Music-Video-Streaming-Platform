import { nextSequence } from './db';

export async function upsertUserActivity(db, { userId, movieId = null, songId = null, activityType }) {
  const activities = db.collection('user_activity');
  const filter = { user_id: userId, timestamp: { $exists: true } };
  if (movieId) filter.movie_id = movieId;
  if (songId) filter.song_id = songId;

  const now = new Date();
  const existing = await activities.findOne(filter);
  if (existing) {
    await activities.updateOne(
      { _id: existing._id },
      { $set: { activity_type: activityType, timestamp: now } },
    );
    return;
  }

  await activities.insertOne({
    id: await nextSequence(db, 'user_activity'),
    user_id: userId,
    movie_id: movieId,
    song_id: songId,
    activity_type: activityType,
    timestamp: now,
  });
}
