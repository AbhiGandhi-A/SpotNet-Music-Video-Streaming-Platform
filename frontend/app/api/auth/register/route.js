import { Binary } from 'mongodb';
import { NextResponse } from 'next/server';
import { hashPassword } from '../../../../lib/auth';
import { getDb } from '../../../../lib/db';
import { sendWelcomeEmail } from '../../../../lib/email';
import { parseDob, readImageUpload, textField } from '../../../../lib/forms';
import { findUserByUsername, nextSequence, startTrialSubscription } from '../../../../lib/users';

export async function POST(request) {
  try {
    const form = await request.formData();
    const name = textField(form, 'name');
    const username = textField(form, 'username');
    const password = typeof form.get('password') === 'string' ? form.get('password') : '';
    const email = textField(form, 'email');
    const dob = textField(form, 'dob');
    const image = form.get('profile_image');

    if (!name || !username || !password || !dob || !email || !(image instanceof File) || image.size === 0) {
      return NextResponse.json({ error: 'All fields are required!' }, { status: 400 });
    }

    const dobDate = parseDob(dob);
    if (!dobDate) {
      return NextResponse.json({ error: 'Invalid date of birth.' }, { status: 400 });
    }

    const imageBytes = await readImageUpload(image);
    if (!imageBytes) {
      return NextResponse.json({ error: 'Profile image must be a PNG, JPEG, GIF or WebP file under 5 MB.' }, { status: 400 });
    }

    if (await findUserByUsername(username)) {
      return NextResponse.json({ error: 'Username already exists.' }, { status: 409 });
    }

    const userId = await nextSequence('users');
    const db = await getDb();
    try {
      await db.collection('users').insertOne({
        id: userId,
        name,
        username,
        password: await hashPassword(password),
        dob: dobDate,
        email,
        profile_image: new Binary(imageBytes),
        session_active: 0,
        role: 'user',
        is_admin: false,
      });
    } catch (error) {
      if (error?.code === 11000) {
        return NextResponse.json({ error: 'Username already exists.' }, { status: 409 });
      }
      throw error;
    }

    await startTrialSubscription(userId);
    await sendWelcomeEmail(email).catch((error) => console.error('Welcome email failed:', error));

    return NextResponse.json(
      { message: 'Registration successful! You have a 7-day free trial.', redirectTo: '/login' },
      { status: 201 }
    );
  } catch (error) {
    console.error('Registration failed:', error);
    return NextResponse.json({ error: 'An error occurred during registration.' }, { status: 500 });
  }
}
