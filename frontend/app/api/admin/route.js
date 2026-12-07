import { del } from '@vercel/blob';
import { NextResponse } from 'next/server';
import { getAdminContext, getAdminDashboard } from '../../../lib/admin';
import { nextSequence } from '../../../lib/users';

const positiveId = (value) => { const id = Number(value); return Number.isSafeInteger(id) && id > 0 ? id : null; };
const text = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max ? value.trim() : null;

function errorResponse(status) {
  if (status === 401) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  if (status === 403) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  return null;
}

export async function GET() {
  try {
    const context = await getAdminContext();
    const denied = errorResponse(context.status);
    if (denied) return denied;
    return NextResponse.json(await getAdminDashboard(context.db), { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json({ error: 'Admin data is temporarily unavailable.' }, { status: 503 });
  }
}

export async function POST(request) {
  try {
    const context = await getAdminContext();
    const denied = errorResponse(context.status);
    if (denied) return denied;
    const { db, session } = context;
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });

    if (body.action === 'update-user') {
      const id = positiveId(body.id);
      const username = text(body.username, 40);
      const email = text(body.email, 254);
      const name = text(body.name, 100);
      const role = body.role;
      if (!id || !username || !email || !name || !['user', 'admin'].includes(role) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: 'Provide a valid name, username, email, and role.' }, { status: 400 });
      if (id === session.user_id && role !== 'admin') return NextResponse.json({ error: 'You cannot remove your own administrator access.' }, { status: 409 });
      const duplicate = await db.collection('users').findOne({ id: { $ne: id }, $or: [{ username }, { email }] }, { projection: { id: 1 } });
      if (duplicate) return NextResponse.json({ error: 'Username or email is already in use.' }, { status: 409 });
      if (role !== 'admin') {
        const target = await db.collection('users').findOne({ id }, { projection: { is_admin: 1, role: 1 } });
        if (target && (target.is_admin || target.role === 'admin') && await db.collection('users').countDocuments({ $or: [{ is_admin: true }, { role: 'admin' }] }) <= 1) return NextResponse.json({ error: 'The last administrator cannot be demoted.' }, { status: 409 });
      }
      const result = await db.collection('users').updateOne({ id }, { $set: { name, username, email, role, is_admin: role === 'admin' } });
      if (!result.matchedCount) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
      return NextResponse.json({ ok: true });
    }

    if (body.action === 'delete-user') {
      const id = positiveId(body.id);
      if (!id) return NextResponse.json({ error: 'Invalid user ID.' }, { status: 400 });
      if (id === session.user_id) return NextResponse.json({ error: 'You cannot delete your own account from this page.' }, { status: 409 });
      const target = await db.collection('users').findOne({ id }, { projection: { is_admin: 1, role: 1 } });
      if (!target) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
      if ((target.is_admin || target.role === 'admin') && await db.collection('users').countDocuments({ $or: [{ is_admin: true }, { role: 'admin' }] }) <= 1) return NextResponse.json({ error: 'The last administrator cannot be deleted.' }, { status: 409 });
      const [playlistRows, sessionRows, participantRows, chatRows] = await Promise.all([
        db.collection('playlists').find({ user_id: id }, { projection: { id: 1 } }).toArray(),
        db.collection('movie_sessions').find({ $or: [{ sender_id: id }, { receiver_id: id }] }, { projection: { id: 1 } }).toArray(),
        db.collection('movie_participants').find({ user_id: id }, { projection: { session_id: 1 } }).toArray(),
        db.collection('chat_rooms').find({ $or: [{ user_ids: id }, { room_name: { $regex: `^chat_(?:${id}_[0-9]+|[0-9]+_${id})$` } }] }, { projection: { id: 1 } }).toArray(),
      ]);
      const playlistIds = playlistRows.map((playlist) => playlist.id);
      const sessionIds = [...new Set([...sessionRows.map((room) => room.id), ...participantRows.map((row) => row.session_id)])];
      const sessionDetails = sessionIds.length ? await db.collection('movie_sessions').find({ id: { $in: sessionIds } }, { projection: { id: 1, room_id: 1 } }).toArray() : [];
      const roomIds = sessionDetails.map((room) => room.room_id);
      const chatRoomIds = chatRows.map((room) => room.id);
      await Promise.all([
        db.collection('users').deleteOne({ id }),
        db.collection('user_subscriptions').deleteMany({ user_id: id }),
        db.collection('playlists').deleteMany({ user_id: id }),
        db.collection('playlist_items').deleteMany({ playlist_id: { $in: playlistIds } }),
        db.collection('friends').deleteMany({ $or: [{ user_id: id }, { friend_id: id }] }),
        db.collection('friend_requests').deleteMany({ $or: [{ sender_id: id }, { receiver_id: id }] }),
        db.collection('notifications').deleteMany({ $or: [{ user_id: id }, { related_id: { $in: sessionIds } }] }),
        db.collection('user_activity').deleteMany({ user_id: id }),
        db.collection('user_preferences').deleteMany({ user_id: id }),
        db.collection('movie_sessions').deleteMany({ id: { $in: sessionIds } }),
        db.collection('movie_participants').deleteMany({ $or: [{ user_id: id }, { session_id: { $in: sessionIds } }] }),
        db.collection('movie_rooms').deleteMany({ id: { $in: roomIds } }),
        db.collection('chat_rooms').deleteMany({ id: { $in: chatRoomIds } }),
        db.collection('messages').deleteMany({ $or: [{ sender_id: id }, { session_id: { $in: sessionIds } }, { room_id: { $in: [...roomIds, ...chatRoomIds] } }] }),
        db.collection('ratings').deleteMany({ user_id: id }),
        db.collection('comments').deleteMany({ user_id: id }),
      ]);
      return NextResponse.json({ ok: true });
    }

    if (body.action === 'update-media') {
      const id = positiveId(body.id);
      const type = body.type;
      if (!id || !['movie', 'song'].includes(type)) return NextResponse.json({ error: 'Invalid media record.' }, { status: 400 });
      const fields = {};
      for (const key of ['title', 'category', 'language', 'description', 'visibility']) {
        if (body[key] !== undefined) {
          const value = text(body[key], key === 'description' ? 4000 : 200);
          if (!value) return NextResponse.json({ error: `Invalid ${key}.` }, { status: 400 });
          fields[key] = value;
        }
      }
      if (body.region_id !== undefined && type === 'movie') {
        const regionId = positiveId(body.region_id);
        if (!regionId || !(await db.collection('regions').findOne({ id: regionId }, { projection: { id: 1 } }))) return NextResponse.json({ error: 'Choose a valid region.' }, { status: 400 });
        fields.region_id = regionId;
      }
      if (!Object.keys(fields).length) return NextResponse.json({ error: 'No supported fields were provided.' }, { status: 400 });
      const result = await db.collection(type === 'movie' ? 'movies' : 'songs').updateOne({ id }, { $set: fields });
      if (!result.matchedCount) return NextResponse.json({ error: 'Media record not found.' }, { status: 404 });
      return NextResponse.json({ ok: true });
    }

    if (body.action === 'create-category') {
      const name = text(body.name, 60);
      const adult = body.adult === true ? 1 : body.adult === false ? 0 : Number(body.adult ?? 0);
      if (!name || ![0, 1].includes(adult)) return NextResponse.json({ error: 'Provide a category name and valid adult flag.' }, { status: 400 });
      const existing = await db.collection('categories').findOne({ Category_song: name }, { projection: { id: 1 } });
      if (existing) return NextResponse.json({ error: 'Category already exists.' }, { status: 409 });
      const category = { id: await nextSequence('categories'), Category_song: name, name: adult ? 'Adult' : 'Normal', adult };
      await db.collection('categories').insertOne(category);
      return NextResponse.json({ id: category.id }, { status: 201 });
    }

    if (body.action === 'create-region') {
      const name = text(body.name, 80);
      if (!name) return NextResponse.json({ error: 'Region name is required.' }, { status: 400 });
      const existing = await db.collection('regions').findOne({ name }, { projection: { id: 1 } });
      if (existing) return NextResponse.json({ error: 'Region already exists.' }, { status: 409 });
      const region = { id: await nextSequence('regions'), name };
      await db.collection('regions').insertOne(region);
      return NextResponse.json({ id: region.id }, { status: 201 });
    }

    if (body.action === 'create-subscription') {
      const name = text(body.name, 100);
      const description = typeof body.description === 'string' ? body.description.trim().slice(0, 1000) : '';
      const price = Number(body.price);
      const durationDays = Number(body.duration_days);
      if (!name || !Number.isFinite(price) || price < 0 || price > 100000 || !Number.isSafeInteger(durationDays) || durationDays < 1 || durationDays > 3650) return NextResponse.json({ error: 'Provide valid subscription plan details.' }, { status: 400 });
      const plan = { id: await nextSequence('subscriptions'), name, description, price: Math.round(price * 100) / 100, duration_days: durationDays };
      await db.collection('subscriptions').insertOne(plan);
      return NextResponse.json({ id: plan.id }, { status: 201 });
    }

    if (body.action === 'delete-media') {
      const id = positiveId(body.id);
      const type = body.type;
      if (!id || !['movie', 'song'].includes(type)) return NextResponse.json({ error: 'Invalid media record.' }, { status: 400 });
      const collectionName = type === 'movie' ? 'movies' : 'songs';
      const collection = db.collection(collectionName);
      const media = await collection.findOne({ id }, { projection: { id: 1, file_path: 1 } });
      if (!media) return NextResponse.json({ error: 'Media record not found.' }, { status: 404 });
      if (type === 'movie' && await db.collection('songs').countDocuments({ movie_id: id })) return NextResponse.json({ error: 'Remove associated songs before deleting this movie.' }, { status: 409 });
      if (media.file_path) {
        if (typeof media.file_path !== 'string' || media.file_path.startsWith('/') || media.file_path.includes('\\\\') || media.file_path.split('/').includes('..')) return NextResponse.json({ error: 'Stored media path is invalid.' }, { status: 409 });
        await del(media.file_path);
      }
      await collection.deleteOne({ id });
      if (type === 'movie') {
        await Promise.all([
          db.collection('playlist_items').deleteMany({ movie_id: id }),
          db.collection('ratings').deleteMany({ movie_id: id }),
          db.collection('comments').deleteMany({ movie_id: id }),
          db.collection('carousel_images').deleteMany({ movie_id: id }),
          db.collection('platform_settings').deleteMany({ key: 'live_movie_id', value: id }),
        ]);
      } else {
        await db.collection('playlist_items').deleteMany({ song_id: id });
      }
      return NextResponse.json({ ok: true });
    }

    if (body.action === 'delete-record') {
      const id = positiveId(body.id);
      const collectionName = body.collection;
      if (!id || !['categories', 'regions', 'subscriptions', 'carousel_images'].includes(collectionName)) return NextResponse.json({ error: 'Invalid record.' }, { status: 400 });
      const collection = db.collection(collectionName);
      const record = await collection.findOne({ id });
      if (!record) return NextResponse.json({ error: 'Record not found.' }, { status: 404 });
      if (collectionName === 'categories') {
        const categoryName = record.Category_song || record.name;
        const inUse = await Promise.all([db.collection('movies').countDocuments({ category: categoryName }), db.collection('songs').countDocuments({ category: categoryName })]);
        if (inUse.some(Boolean)) return NextResponse.json({ error: 'This category is in use by catalog media.' }, { status: 409 });
      }
      if (collectionName === 'regions' && await db.collection('movies').countDocuments({ region_id: id })) return NextResponse.json({ error: 'This region is in use by movies.' }, { status: 409 });
      if (collectionName === 'subscriptions' && await db.collection('user_subscriptions').countDocuments({ subscription_id: id })) return NextResponse.json({ error: 'This plan is referenced by subscription records.' }, { status: 409 });
      if (collectionName === 'carousel_images' && record.image_path) {
        if (typeof record.image_path !== 'string' || record.image_path.startsWith('/') || record.image_path.includes('\\\\') || record.image_path.split('/').includes('..')) return NextResponse.json({ error: 'Stored image path is invalid.' }, { status: 409 });
        await del(record.image_path);
      }
      await collection.deleteOne({ id });
      return NextResponse.json({ ok: true });
    }

    if (body.action === 'set-live-movie') {
      const movieId = positiveId(body.movie_id);
      if (!movieId) return NextResponse.json({ error: 'Choose a valid movie.' }, { status: 400 });
      const movie = await db.collection('movies').findOne({ id: movieId }, { projection: { id: 1, file_path: 1 } });
      if (!movie?.file_path) return NextResponse.json({ error: 'This movie has no uploaded media to stream.' }, { status: 409 });
      await db.collection('platform_settings').updateOne({ key: 'live_movie_id' }, { $set: { value: movieId, updated_at: new Date(), updated_by: session.user_id } }, { upsert: true });
      return NextResponse.json({ liveMovieId: movieId });
    }

    return NextResponse.json({ error: 'Unsupported admin operation.' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'Admin operation is temporarily unavailable.' }, { status: 503 });
  }
}
