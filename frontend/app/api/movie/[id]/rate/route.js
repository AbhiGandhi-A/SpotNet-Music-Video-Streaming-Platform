import { NextResponse } from 'next/server';
import { upsertUserActivity } from '../../../../../lib/activity';
import { getSession } from '../../../../../lib/auth';
import { getDb } from '../../../../../lib/db';

export async function POST(request, { params }) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Log in to rate movies.' }, { status: 401 });
  }

  const { id } = await params;
  const movieId = Number(id);
  const body = await request.json().catch(() => null);
  const rating = Number(body?.rating);
  if (!Number.isInteger(movieId) || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    return NextResponse.json({ error: 'Choose a rating from 1 to 5.' }, { status: 400 });
  }

  const db = await getDb();
  const movie = await db.collection('movies').findOne({ id: movieId }, { projection: { _id: 1 } });
  if (!movie) {
    return NextResponse.json({ error: 'Movie not found' }, { status: 404 });
  }

  await db
    .collection('ratings')
    .updateOne({ movie_id: movieId, user_id: session.user_id }, { $set: { rating } }, { upsert: true });
  await upsertUserActivity(db, { userId: session.user_id, movieId, activityType: 'rate' });

  return NextResponse.json({ rating });
}
