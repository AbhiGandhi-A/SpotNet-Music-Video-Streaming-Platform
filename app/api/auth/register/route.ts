import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, getNextSequence } from '@/lib/db';
import { hashPassword, validateEmail, validateUsername, validatePassword } from '@/lib/auth';
import { getSession, setSessionUser } from '@/lib/session';

export async function POST(request: NextRequest) {
  try {
    const { email, username, password, fullName } = await request.json();

    // Validation
    if (!validateEmail(email)) {
      return NextResponse.json({ error: 'Invalid email format' }, { status: 400 });
    }

    if (!validateUsername(username)) {
      return NextResponse.json(
        { error: 'Username must be 3-20 characters, alphanumeric and underscore only' },
        { status: 400 }
      );
    }

    const passwordValidation = validatePassword(password);
    if (!passwordValidation.valid) {
      return NextResponse.json({ error: passwordValidation.message }, { status: 400 });
    }

    const db = await getDatabase();
    const usersCol = db.collection('users');

    // Check if user exists
    const existingUser = await usersCol.findOne({
      $or: [{ email }, { username }],
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'Email or username already exists' },
        { status: 409 }
      );
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Create user
    const userId = await getNextSequence('users');
    const newUser = {
      id: userId,
      email,
      username,
      password: hashedPassword,
      full_name: fullName || username,
      profile_pic: '/default-avatar.png',
      is_admin: false,
      region: 'US',
      subscription_status: 'free',
      subscription_expiry: null,
      created_at: new Date(),
      updated_at: new Date(),
    };

    await usersCol.insertOne(newUser);

    // Set session
    await setSessionUser({
      user_id: userId,
      email,
      username,
    });

    return NextResponse.json(
      {
        message: 'User registered successfully',
        user: {
          id: userId,
          email,
          username,
          fullName,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json(
      { error: 'Registration failed' },
      { status: 500 }
    );
  }
}
