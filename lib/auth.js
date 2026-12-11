import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';
import { db } from './firebase';
const JWT_SECRET = process.env.JWT_SECRET || 'fallback_development_secret_change_in_production';
export const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME || 'zap_session';
/**
 * Hash a plain text password
 */
export async function hashPassword(password) {
    const salt = await bcrypt.genSalt(12);
    return bcrypt.hash(password, salt);
}
/**
 * Verify a plain text password against a hash
 */
export async function verifyPassword(password, hash) {
    return bcrypt.compare(password, hash);
}
/**
 * Sign a session JWT
 */
export function signSessionToken(payload) {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}
/**
 * Verify a session JWT
 */
export function verifySessionToken(token) {
    try {
        return jwt.verify(token, JWT_SECRET);
    }
    catch (err) {
        return null;
    }
}
/**
 * Get current authenticated user session from Next.js cookies
 */
export async function getCurrentSession() {
    try {
        const cookieStore = cookies();
        const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
        if (!token)
            return null;
        return verifySessionToken(token);
    }
    catch (error) {
        return null;
    }
}
/**
 * Helper to retrieve user from Firestore by email
 */
export async function getUserByEmail(email) {
    try {
        const snapshot = await db.collection('users').where('email', '==', email.toLowerCase().trim()).limit(1).get();
        if (snapshot.empty)
            return null;
        const doc = snapshot.docs[0];
        return { id: doc.id, ...doc.data() };
    }
    catch (error) {
        console.error('Error fetching user by email:', error);
        return null;
    }
}
/**
 * Helper to retrieve user from Firestore by ID
 */
export async function getUserById(id) {
    try {
        const doc = await db.collection('users').doc(id).get();
        if (!doc.exists)
            return null;
        return { id: doc.id, ...doc.data() };
    }
    catch (error) {
        console.error('Error fetching user by id:', error);
        return null;
    }
}
