import { NextRequest, NextResponse } from 'next/server';
import { getDatabase } from '@/lib/db';
import { getSession } from '@/lib/session';
import fs from 'fs';
import path from 'path';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const mediaId = parseInt(params.id);
    const mediaType = request.nextUrl.searchParams.get('type') || 'movie';

    const session = await getSession();

    const db = await getDatabase();

    // Get media info
    let media;
    if (mediaType === 'movie') {
      const moviesCol = db.collection('movies');
      media = await moviesCol.findOne({ id: mediaId });

      if (!media) {
        return NextResponse.json(
          { error: 'Movie not found' },
          { status: 404 }
        );
      }

      // Check subscription if premium
      if (media.is_premium && session.user) {
        const usersCol = db.collection('users');
        const user = await usersCol.findOne({ id: session.user.user_id });
        if (user?.subscription_status !== 'premium') {
          return NextResponse.json(
            { error: 'This is premium content. Subscribe to watch.' },
            { status: 403 }
          );
        }
      }
    } else {
      const songsCol = db.collection('songs');
      media = await songsCol.findOne({ id: mediaId });

      if (!media) {
        return NextResponse.json(
          { error: 'Song not found' },
          { status: 404 }
        );
      }
    }

    // Log activity
    if (session.user) {
      const activityCol = db.collection('user_activity');
      const activityId = await require('@/lib/db').getNextSequence('user_activity');

      await activityCol.insertOne({
        id: activityId,
        user_id: session.user.user_id,
        action: 'play',
        content_id: mediaId,
        content_type: mediaType,
        created_at: new Date(),
      });
    }

    // Get file URL (this would be from Vercel Blob or S3 in production)
    const fileUrl = media.video_url || media.audio_url;

    // For demo, return mock stream info
    return NextResponse.json({
      url: fileUrl,
      title: media.title,
      duration: media.duration,
      contentType: mediaType === 'movie' ? 'video/mp4' : 'audio/mpeg',
    });
  } catch (error) {
    console.error('Stream error:', error);
    return NextResponse.json(
      { error: 'Failed to stream media' },
      { status: 500 }
    );
  }
}
