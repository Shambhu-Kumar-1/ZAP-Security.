import { NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { db } from '@/lib/firebase';
import { getCurrentSession } from '@/lib/auth';
import { validateScanTargetUrl } from '@/lib/ssrf';
/**
 * POST /api/ownership/register
 * Generates a unique verification token for a domain and stores it in Firestore.
 * The user must then embed the token as a meta tag on their website.
 */
export async function POST(req) {
    try {
        const session = await getCurrentSession();
        if (!session) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const body = await req.json();
        const { url } = body;
        if (!url) {
            return NextResponse.json({ error: 'URL is required' }, { status: 400 });
        }
        // Validate and normalize the URL
        const validation = validateScanTargetUrl(url);
        if (!validation.valid) {
            return NextResponse.json({ error: validation.reason }, { status: 400 });
        }
        const normalizedUrl = validation.normalizedUrl;
        const parsed = new URL(normalizedUrl);
        // Canonical domain = scheme + hostname (no path)
        const domain = `${parsed.protocol}//${parsed.hostname}`;
        // Check if this domain was already registered by this user
        const existing = await db
            .collection('domain_verifications')
            .where('userId', '==', session.userId)
            .where('domain', '==', domain)
            .limit(1)
            .get();
        if (!existing.empty) {
            const doc = existing.docs[0];
            const data = doc.data();
            // Return existing record (token stays the same so the meta tag doesn't need to change)
            return NextResponse.json({
                success: true,
                verification: { id: doc.id, ...data },
            });
        }
        // Create a new verification record
        const token = `zap-verify-${uuidv4()}`;
        const now = new Date().toISOString();
        const verificationDoc = {
            userId: session.userId,
            userEmail: session.email,
            domain,
            token,
            verified: false,
            verifiedAt: null,
            createdAt: now,
            lastCheckedAt: null,
        };
        const docRef = db.collection('domain_verifications').doc();
        await docRef.set(verificationDoc);
        return NextResponse.json({
            success: true,
            verification: { id: docRef.id, ...verificationDoc },
        });
    }
    catch (error) {
        console.error('Error registering domain:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
/**
 * GET /api/ownership/register
 * Lists all domain verifications for the current user.
 */
export async function GET(req) {
    try {
        const session = await getCurrentSession();
        if (!session) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const snapshot = await db
            .collection('domain_verifications')
            .where('userId', '==', session.userId)
            .get();
        const verifications = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        return NextResponse.json({ verifications });
    }
    catch (error) {
        console.error('Error fetching verifications:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
