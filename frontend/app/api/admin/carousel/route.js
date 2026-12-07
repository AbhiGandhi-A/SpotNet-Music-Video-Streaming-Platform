import { randomUUID } from 'node:crypto';
import { del, put } from '@vercel/blob';
import { NextResponse } from 'next/server';
import { getAdminContext } from '../../../../lib/admin';
import { nextSequence } from '../../../../lib/users';

function imageType(file) {
  const buffer = Buffer.from(file);
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export async function POST(request) {
  const origin = request.headers.get('origin');
  if (!origin || origin !== new URL(request.url).origin) return NextResponse.json({ error: 'Untrusted request origin.' }, { status: 403 });

  let uploadedPath = null;
  try {
    const context = await getAdminContext();
    if (context.status === 401) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    if (context.status === 403) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });

    const form = await request.formData();
    const file = form.get('image');
    const movieId = Number(form.get('movie_id'));
    const genre = typeof form.get('genre') === 'string' ? form.get('genre').trim() : '';
    if (!(file instanceof File) || file.size === 0 || file.size > 4 * 1024 * 1024) return NextResponse.json({ error: 'Choose an image up to 4 MiB.' }, { status: 400 });
    if (!Number.isSafeInteger(movieId) || movieId <= 0 || genre.length < 1 || genre.length > 60) return NextResponse.json({ error: 'Choose a valid movie and carousel category.' }, { status: 400 });
    const actualType = imageType(await file.slice(0, 16).arrayBuffer());
    if (!actualType || actualType !== file.type) return NextResponse.json({ error: 'Only valid JPEG, PNG, and WebP images are accepted.' }, { status: 400 });

    const movie = await context.db.collection('movies').findOne({ id: movieId }, { projection: { id: 1 } });
    if (!movie) return NextResponse.json({ error: 'Movie not found.' }, { status: 404 });
    const extension = actualType === 'image/jpeg' ? 'jpg' : actualType.split('/')[1];
    const blob = await put(`carousel/${movieId}/${randomUUID()}.${extension}`, file, {
      access: 'private',
      contentType: actualType,
      addRandomSuffix: true,
      allowOverwrite: false,
    });
    uploadedPath = blob.pathname;

    const record = {
      id: await nextSequence('carousel_images'),
      movie_id: movieId,
      genre,
      image_path: blob.pathname,
      content_type: actualType,
      size: file.size,
      created_at: new Date(),
    };
    await context.db.collection('carousel_images').insertOne(record);
    return NextResponse.json({ image: { id: record.id, movie_id: movieId, genre, image_path: blob.pathname } }, { status: 201 });
  } catch {
    if (uploadedPath) await del(uploadedPath).catch(() => {});
    return NextResponse.json({ error: 'Carousel image upload is temporarily unavailable.' }, { status: 503 });
  }
}
