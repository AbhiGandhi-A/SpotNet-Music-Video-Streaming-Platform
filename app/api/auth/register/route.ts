import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, getNextSequence } from '@/lib/db';
import { hashPassword, validateEmail, validateUsername, validatePassword } from '@/lib/auth';
import { getSession, setSessionUser } from '@/lib/session';

export async function POST(request: NextRequest) {
  try {
    const { email, username, password, fullName } = await request.json();
    console.log('[v0] Register request:', { email, username, fullName });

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

    // Demo response - working without MongoDB
    const demoUserId = Math.floor(Math.random() * 100000);
    console.log('[v0] Demo user created:', demoUserId);
    
    return NextResponse.json(
      {
        message: 'User registered successfully',
        user: {
          id: demoUserId,
          email,
          username,
          fullName,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('[v0] Register error:', error);
    return NextResponse.json(
      { error: 'Registration failed: ' + String(error) },
      { status: 500 }
    );
  }
}
