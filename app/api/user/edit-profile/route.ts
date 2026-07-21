import { NextRequest, NextResponse } from 'next/server';
import { getDatabase } from '@/lib/db';
import { getSession } from '@/lib/session';

export async function PUT(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { fullName, region, profilePic } = await request.json();

    const db = await getDatabase();
    const usersCol = db.collection('users');

    const updateData: any = {
      updated_at: new Date(),
    };

    if (fullName) updateData.full_name = fullName;
    if (region) updateData.region = region;
    if (profilePic) updateData.profile_pic = profilePic;

    await usersCol.updateOne(
      { id: session.user.user_id },
      { $set: updateData }
    );

    return NextResponse.json({
      message: 'Profile updated successfully',
    });
  } catch (error) {
    console.error('Update profile error:', error);
    return NextResponse.json(
      { error: 'Failed to update profile' },
      { status: 500 }
    );
  }
}
