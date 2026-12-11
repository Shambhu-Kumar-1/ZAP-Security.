import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/firebase';
import { getUserByEmail, hashPassword, signSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth';
const RegisterSchema = z.object({
    email: z.string().email(),
    password: z.string().min(6, 'Password must be at least 6 characters long'),
    name: z.string().optional(),
});
export async function POST(req) {
    try {
        const body = await req.json();
        const parsed = RegisterSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
        }
        const { email, password, name } = parsed.data;
        const normalizedEmail = email.toLowerCase().trim();
        // Check if user already exists
        const existing = await getUserByEmail(normalizedEmail);
        if (existing) {
            return NextResponse.json({ error: 'User with this email already exists' }, { status: 409 });
        }
        // Hash password
        const passwordHash = await hashPassword(password);
        const now = new Date().toISOString();
        // Create user in Firestore
        const userRef = db.collection('users').doc();
        const userData = {
            email: normalizedEmail,
            passwordHash,
            name: name || '',
            role: 'user',
            createdAt: now,
            updatedAt: now,
        };
        await userRef.set(userData);
        // Create JWT session
        const sessionPayload = {
            userId: userRef.id,
            email: normalizedEmail,
            name: name || '',
            role: 'user',
        };
        const token = signSessionToken(sessionPayload);
        const response = NextResponse.json({
            success: true,
            user: { id: userRef.id, email: normalizedEmail, name: name || '', role: 'user' },
        });
        response.cookies.set({
            name: SESSION_COOKIE_NAME,
            value: token,
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 7 * 24 * 60 * 60, // 7 days
            path: '/',
        });
        return response;
    }
    catch (error) {
        console.error('Registration error:', error);
        return NextResponse.json({ error: 'Internal server error during registration' }, { status: 500 });
    }
}
