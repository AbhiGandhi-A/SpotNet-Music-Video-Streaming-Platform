import { BlobNotFoundError, get } from '@vercel/blob';
import { NextResponse } from 'next/server';
import { getAdminContext } from '../../../../../../lib/admin';

export async function GET(_request, { params }) {
  try {
    const context = await getAdminContext();
    if (context.status === 401) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    if (context.status === 403) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
    const id = Number((await params).id);
    if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: 'Image not found.' }, { status: 404 });
    const image = await context.db.collection('carousel_images').findOne({ id }, { projection: { image_path: 1, content_type: 1 } });
    if (!image?.image_path) return NextResponse.json({ error: 'Image not found.' }, { status: 404 });
    const result = await get(image.image_path, { access: 'private' });
    if (!result?.stream) return NextResponse.json({ error: 'Image not found.' }, { status: 404 });
    return new Response(result.stream, { headers: { 'Content-Type': image.content_type || result.blob.contentType || 'application/octet-stream', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
  } catch (error) {
    if (error instanceof BlobNotFoundError) return NextResponse.json({ error: 'Image not found.' }, { status: 404 });
    return NextResponse.json({ error: 'Carousel image is temporarily unavailable.' }, { status: 503 });
  }
}
