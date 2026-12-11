import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getUserByEmail, verifyPassword, signSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth';
const LoginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1, 'Password is required'),
});
export async function POST(req) {
    try {
        const body = await req.json();
        const parsed = LoginSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
        }
        const { email, password } = parsed.data;
        const user = await getUserByEmail(email);
        if (!user) {
            return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
        }
        const isValidPassword = await verifyPassword(password, user.passwordHash);
        if (!isValidPassword) {
            return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
        }
        const sessionPayload = {
            userId: user.id,
            email: user.email,
            name: user.name || '',
            role: user.role || 'user',
        };
        const token = signSessionToken(sessionPayload);
        const response = NextResponse.json({
            success: true,
            user: { id: user.id, email: user.email, name: user.name, role: user.role },
        });
        response.cookies.set({
            name: SESSION_COOKIE_NAME,
            value: token,
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 7 * 24 * 60 * 60,
            path: '/',
        });
        return response;
    }
    catch (error) {
        console.error('Login error:', error);
        return NextResponse.json({ error: 'Internal server error during login' }, { status: 500 });
    }
}
