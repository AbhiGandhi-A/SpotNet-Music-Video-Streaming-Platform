import { del, get, head } from '@vercel/blob';
import { handleUpload } from '@vercel/blob/client';
import { NextResponse } from 'next/server';
import { getAdminContext } from '../../../../lib/admin';
import { getDb } from '../../../../lib/db';
import { nextSequence } from '../../../../lib/users';

const MAX_MOVIE_BYTES = 10 * 1024 * 1024 * 1024;
const MAX_SONG_BYTES = 1024 * 1024 * 1024;
const MEDIA_TYPES = {
  movie: { extensions: ['mp4', 'webm'], types: ['video/mp4', 'video/webm'] },
  song: { extensions: ['mp3', 'm4a', 'wav'], types: ['audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/x-wav'] },
};

function validText(value, max, required = true) {
  if (typeof value !== 'string') return required ? null : '';
  const text = value.trim();
  return text.length <= max && (!required || text.length > 0) ? text : null;
}

function mediaSignatureMatches(kind, type, bytes) {
  if (!bytes || bytes.length < 12) return false;
  if (kind === 'movie' && type === 'video/mp4') return bytes.toString('ascii', 4, 8) === 'ftyp';
  if (kind === 'movie' && type === 'video/webm') return bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  if (kind === 'song' && type === 'audio/wav') return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WAVE';
  if (kind === 'song' && type === 'audio/mpeg') return bytes.toString('ascii', 0, 3) === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
  if (kind === 'song' && type === 'audio/mp4') return bytes.toString('ascii', 4, 8) === 'ftyp';
  return false;
}

function validPathname(pathname, kind) {
  if (typeof pathname !== 'string') return false;
  const match = /^spotnet\/(movies|songs)\/([a-f0-9-]{36})\.(mp4|webm|mp3|m4a|wav)$/.exec(pathname);
  return Boolean(match && match[1] === (kind === 'movie' ? 'movies' : 'songs') && MEDIA_TYPES[kind].extensions.includes(match[3]));
}

function parseMetadata(clientPayload) {
  try {
    const value = JSON.parse(clientPayload || '');
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    return value;
  } catch {
    return null;
  }
}

async function finalizeMediaUpload(db, intent, blob) {
  if (!intent || !['movie', 'song'].includes(intent.kind) || !validPathname(intent.pathname, intent.kind)) {
    throw new Error('Invalid media upload intent');
  }
  if (intent.status === 'rejected') throw new Error('This media upload was rejected');
  if (blob.pathname !== intent.pathname || blob.contentType !== intent.contentType || !Number.isSafeInteger(blob.size) || blob.size <= 0 || blob.size > (intent.kind === 'movie' ? MAX_MOVIE_BYTES : MAX_SONG_BYTES)) {
    throw new Error('Uploaded media does not match its catalog record');
  }

  const collection = db.collection(intent.kind === 'movie' ? 'movies' : 'songs');
  if (intent.status === 'completed') {
    const existing = await collection.findOne({ id: intent.media_id, file_path: intent.pathname }, { projection: { id: 1 } });
    if (existing) return;
  } else if (intent.status !== 'pending') {
    throw new Error('Media upload is not pending');
  }

  const stored = await get(blob.pathname, { access: 'private' });
  if (!stored?.stream) throw new Error('Uploaded media is missing');
  const reader = stored.stream.getReader();
  const chunks = [];
  let bytesRead = 0;
  try {
    while (bytesRead < 12) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value?.length) {
        chunks.push(Buffer.from(value));
        bytesRead += value.length;
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }

  if (!mediaSignatureMatches(intent.kind, blob.contentType, Buffer.concat(chunks, bytesRead).subarray(0, 12))) {
    await del(blob.pathname).catch(() => {});
    await db.collection('media_upload_intents').updateOne({ id: intent.id }, { $set: { status: 'rejected', updated_at: new Date() } });
    throw new Error('Uploaded file does not match its media type');
  }

  const record = {
    id: intent.media_id,
    title: intent.title,
    category: intent.category,
    language: intent.language,
    file_path: blob.pathname,
    content_type: blob.contentType,
    file_size: blob.size,
    release_date: intent.release_date,
    created_at: new Date(),
  };
  if (intent.kind === 'movie') Object.assign(record, { description: intent.description, region_id: intent.region_id, visibility: 'public' });
  else Object.assign(record, { song_name: intent.song_name, movie_id: intent.movie_id });
  await collection.updateOne({ id: record.id }, { $setOnInsert: record }, { upsert: true });
  await db.collection('media_upload_intents').updateOne({ id: intent.id }, { $set: { status: 'completed', completed_at: new Date() } });
}

export async function POST(request) {
  try {
    const body = await request.json();
    const eventType = body?.type;
    if (eventType === 'spotnet.finalize-upload') {
      const origin = request.headers.get('origin');
      if (!origin || origin !== new URL(request.url).origin) return NextResponse.json({ error: 'Untrusted request origin.' }, { status: 403 });
      const context = await getAdminContext();
      if (context.status === 401) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
      if (context.status === 403) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
      const pathname = body.pathname;
      if (typeof pathname !== 'string') return NextResponse.json({ error: 'Invalid media upload path.' }, { status: 400 });
      const intent = await context.db.collection('media_upload_intents').findOne({ pathname, uploaderId: context.session.user_id });
      if (!intent) return NextResponse.json({ error: 'No matching media upload was found.' }, { status: 404 });
      const blob = await head(pathname, { access: 'private' });
      await finalizeMediaUpload(context.db, intent, blob);
      return NextResponse.json({ ok: true });
    }
    if (eventType === 'blob.generate-client-token') {
      const origin = request.headers.get('origin');
      if (!origin || origin !== new URL(request.url).origin) return NextResponse.json({ error: 'Untrusted request origin.' }, { status: 403 });
      const context = await getAdminContext();
      if (context.status === 401) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
      if (context.status === 403) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
    }

    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const context = await getAdminContext();
        if (context.status !== undefined) throw new Error('Administrator authorization required');
        const metadata = parseMetadata(clientPayload);
        const kind = metadata?.kind;
        if (!['movie', 'song'].includes(kind) || !validPathname(pathname, kind)) throw new Error('Invalid media upload request');
        const contentType = metadata.contentType;
        if (!MEDIA_TYPES[kind].types.includes(contentType)) throw new Error('Unsupported media type');
        const title = validText(metadata.title, 200);
        const description = validText(metadata.description || '', 4000, false);
        const category = validText(metadata.category, 100);
        const language = validText(metadata.language, 80);
        if (!title || description === null || !category || !language) throw new Error('Media details are invalid');

        const data = { kind, title, description, category, language, pathname, contentType, uploaderId: context.session.user_id };
        if (kind === 'movie') {
          const regionId = metadata.region_id ? Number(metadata.region_id) : null;
          if (regionId !== null && (!Number.isSafeInteger(regionId) || regionId <= 0 || !(await context.db.collection('regions').findOne({ id: regionId }, { projection: { id: 1 } })))) throw new Error('Choose a valid region');
          data.region_id = regionId;
          const releaseDate = metadata.release_date ? new Date(`${metadata.release_date}T00:00:00.000Z`) : null;
          if (metadata.release_date && (Number.isNaN(releaseDate.getTime()) || releaseDate.toISOString().slice(0, 10) !== metadata.release_date)) throw new Error('Invalid release date');
          data.release_date = releaseDate;
        } else {
          data.song_name = validText(metadata.song_name || title, 200);
          const movieId = metadata.movie_id ? Number(metadata.movie_id) : null;
          if (metadata.movie_id && (!Number.isSafeInteger(movieId) || movieId <= 0 || !(await context.db.collection('movies').findOne({ id: movieId }, { projection: { id: 1 } })))) throw new Error('Choose a valid associated movie');
          data.movie_id = movieId;
          data.release_date = metadata.release_date ? new Date(`${metadata.release_date}T00:00:00.000Z`) : null;
          if (metadata.release_date && Number.isNaN(data.release_date.getTime())) throw new Error('Invalid release date');
        }

        const intentId = await nextSequence('media_upload_intents');
        const mediaId = await nextSequence(kind === 'movie' ? 'movies' : 'songs');
        await context.db.collection('media_upload_intents').insertOne({ id: intentId, media_id: mediaId, status: 'pending', ...data, created_at: new Date(), expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000) });
        return {
          allowedContentTypes: MEDIA_TYPES[kind].types,
          maximumSizeInBytes: kind === 'movie' ? MAX_MOVIE_BYTES : MAX_SONG_BYTES,
          validUntil: Date.now() + 60 * 60 * 1000,
          addRandomSuffix: false,
          allowOverwrite: false,
          callbackUrl: new URL('/api/admin/media-upload', request.url).toString(),
          tokenPayload: JSON.stringify({ intentId, userId: context.session.user_id }),
        };
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        const claim = parseMetadata(tokenPayload);
        if (!claim || !Number.isSafeInteger(claim.intentId) || !Number.isSafeInteger(claim.userId)) throw new Error('Invalid upload completion claim');
        const db = await getDb();
        const admin = await db.collection('users').findOne({ id: claim.userId }, { projection: { id: 1, role: 1, is_admin: 1 } });
        if (!admin || !(admin.is_admin === true || admin.role === 'admin')) throw new Error('Administrator access is no longer valid');
        const intent = await db.collection('media_upload_intents').findOne({ id: claim.intentId, uploaderId: claim.userId });
        await finalizeMediaUpload(db, intent, blob);
      },
    });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: 'Media upload authorization or completion failed.' }, { status: 400 });
  }
}
