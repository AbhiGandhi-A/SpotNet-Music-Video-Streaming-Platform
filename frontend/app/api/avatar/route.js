import { NextResponse } from 'next/server';
import { getSession } from '../../../lib/auth';
import { detectImageType } from '../../../lib/forms';
import { findUserById } from '../../../lib/users';

export async function GET(request) {
  const session = await getSession();
  if (!session) return new Response('Unauthorized', { status: 401 });

  const user = await findUserById(session.user_id);
  const image = user?.profile_image;
  if (!image) return NextResponse.redirect(new URL('/default-avatar.png', request.url));

  const bytes = Buffer.from(image.buffer).subarray(0, image.position);
  return new Response(bytes, {
    headers: {
      'Content-Type': detectImageType(bytes) ?? 'application/octet-stream',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
