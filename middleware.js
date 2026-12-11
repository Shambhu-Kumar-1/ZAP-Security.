import { NextResponse } from 'next/server';
const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME || 'zap_session';
export function middleware(req) {
    const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    const { pathname } = req.nextUrl;
    const isAuthPage = pathname.startsWith('/login') || pathname.startsWith('/register');
    const isProtectedPage = pathname.startsWith('/dashboard') || pathname.startsWith('/verify-domain');
    const isProtectedApi = pathname.startsWith('/api/scan') ||
        pathname.startsWith('/api/reports') ||
        pathname.startsWith('/api/ownership');
    if (isAuthPage && token) {
        return NextResponse.redirect(new URL('/dashboard', req.url));
    }
    if ((isProtectedPage || isProtectedApi) && !token) {
        if (isProtectedApi) {
            return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
        }
        return NextResponse.redirect(new URL('/login', req.url));
    }
    return NextResponse.next();
}
export const config = {
    matcher: [
        '/dashboard/:path*',
        '/verify-domain/:path*',
        '/verify-domain',
        '/login',
        '/register',
        '/api/scan/:path*',
        '/api/reports/:path*',
        '/api/ownership/:path*',
    ],
};
