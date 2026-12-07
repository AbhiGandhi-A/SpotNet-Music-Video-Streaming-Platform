import { BlobNotFoundError, get, head } from '@vercel/blob';
import { NextResponse } from 'next/server';
import { upsertUserActivity } from './activity';
import { getSession } from './auth';
import { getDb } from './db';

const MEDIA_KINDS = {
  movie: {
    collection: 'movies',
    label: 'Movie',
    extension: 'mp4',
    fallbackMime: 'video/mp4',
  },
  song: {
    collection: 'songs',
    label: 'Song',
    extension: 'mp3',
    fallbackMime: 'audio/mpeg',
  },
};

async function hasActiveSubscription(db, userId) {
  const subscription = await db
    .collection('user_subscriptions')
    .findOne({ user_id: userId, end_date: { $gte: new Date() } });
  return subscription !== null;
}

function safeFilename(title, extension) {
  const base = String(title || 'file').replace(/[^\w .-]/g, '_').trim() || 'file';
  return `${base}.${extension}`;
}

function contentDisposition(filename) {
  const asciiName = filename.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '');
  return `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

function parseByteRange(value, size) {
  if (typeof value !== 'string' || !Number.isSafeInteger(size) || size <= 0 || value.includes(',')) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(value.trim());
  if (!match || (!match[1] && !match[2])) return null;
  let start;
  let end;
  if (!match[1]) {
    const suffixLength = Number(match[2]);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) return null;
    start = Math.max(0, size - suffixLength);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Number(match[2]) : size - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || end < start) return null;
    end = Math.min(end, size - 1);
  }
  return { start, end };
}

async function streamPrivateFile(pathname, { fallbackMime, downloadName, rangeHeader }) {
  let range = null;
  if (rangeHeader) {
    let metadata;
    try {
      metadata = await head(pathname, { access: 'private' });
    } catch (error) {
      if (error instanceof BlobNotFoundError) return null;
      throw error;
    }
    range = parseByteRange(rangeHeader, metadata.size);
    if (!range) {
      return new Response(null, {
        status: 416,
        headers: { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes */${metadata.size}`, 'Cache-Control': 'private, no-store' },
      });
    }
  }

  let result;
  try {
    result = await get(pathname, {
      access: 'private',
      ...(range ? { headers: { Range: `bytes=${range.start}-${range.end}` } } : {}),
    });
  } catch (error) {
    if (error instanceof BlobNotFoundError) return null;
    throw error;
  }
  if (!result?.stream) return null;

  const headers = new Headers({
    'Content-Type': result.blob.contentType || fallbackMime,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'private, no-store',
    'Accept-Ranges': 'bytes',
  });
  for (const name of ['content-length', 'content-range', 'last-modified', 'etag']) {
    const value = result.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (downloadName) headers.set('Content-Disposition', contentDisposition(downloadName));
  return new Response(result.stream, { status: result.headers.has('content-range') ? 206 : 200, headers });
}

function subscriptionRedirect(request) {
  return NextResponse.redirect(new URL('/purchase_subscription', request.url));
}

export async function handleMediaRequest(request, { kind, rawId, action }) {
  const session = await getSession();
  const db = await getDb();

  if (!session || !(await hasActiveSubscription(db, session.user_id))) {
    return subscriptionRedirect(request);
  }

  const config = MEDIA_KINDS[kind];
  const itemId = Number(rawId);
  if (!Number.isInteger(itemId)) {
    return NextResponse.json({ error: `${config.label} not found` }, { status: 404 });
  }

  const item = await db.collection(config.collection).findOne({ id: itemId });
  if (!item) {
    return NextResponse.json({ error: `${config.label} not found` }, { status: 404 });
  }
  if (!item.file_path) {
    return NextResponse.json({ error: `${config.label} file not set` }, { status: 404 });
  }

  if (action === 'play') {
    await upsertUserActivity(db, {
      userId: session.user_id,
      movieId: kind === 'movie' ? itemId : null,
      songId: kind === 'song' ? itemId : null,
      activityType: 'play',
    });
  }

  let response;
  try {
    response = await streamPrivateFile(item.file_path, {
      fallbackMime: config.fallbackMime,
      downloadName: action === 'download' ? safeFilename(item.title, config.extension) : undefined,
      rangeHeader: request.headers.get('range'),
    });
  } catch {
    return NextResponse.json({ error: `${config.label} storage is temporarily unavailable` }, { status: 503 });
  }
  if (!response) {
    return NextResponse.json({ error: `${config.label} file not found` }, { status: 404 });
  }
  return response;
}
