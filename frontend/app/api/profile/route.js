import { Binary } from 'mongodb';
import { NextResponse } from 'next/server';
import { getSession } from '../../../lib/auth';
import { parseDob, readImageUpload, textField } from '../../../lib/forms';
import { updateUserProfile } from '../../../lib/users';

export async function PUT(request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Please log in to edit your profile.' }, { status: 401 });
  }

  try {
    const form = await request.formData();
    const name = textField(form, 'name');
    const email = textField(form, 'email');
    const dob = textField(form, 'dob');
    if (!name || !email || !dob) {
      return NextResponse.json({ error: 'Name, date of birth and email are required.' }, { status: 400 });
    }

    const dobDate = parseDob(dob);
    if (!dobDate) {
      return NextResponse.json({ error: 'Invalid date of birth.' }, { status: 400 });
    }

    const update = { name, email, dob: dobDate };
    const image = form.get('profile_image');
    if (image instanceof File && image.size > 0) {
      const imageBytes = await readImageUpload(image);
      if (!imageBytes) {
        return NextResponse.json({ error: 'Profile image must be a PNG, JPEG, GIF or WebP file under 5 MB.' }, { status: 400 });
      }
      update.profile_image = new Binary(imageBytes);
    }

    await updateUserProfile(session.username, update);
    return NextResponse.json({ message: 'Profile updated successfully!' });
  } catch (error) {
    console.error('Profile update failed:', error);
    return NextResponse.json({ error: 'Profile could not be updated.' }, { status: 500 });
  }
}
