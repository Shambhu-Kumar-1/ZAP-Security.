import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { getCurrentSession } from '@/lib/auth';
import { verifyDomainOwnership } from '@/lib/ownership';
/**
 * POST /api/ownership/verify
 * Triggers a live ownership check:
 *  1. Fetches the domain's homepage
 *  2. Looks for <meta name="zap-site-verification" content="TOKEN">
 *  3. Optionally looks for <meta name="owner-email" content="EMAIL"> and matches it
 *     against the logged-in user's email
 */
export async function POST(req) {
    try {
        const session = await getCurrentSession();
        if (!session) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const body = await req.json();
        const { verificationId } = body;
        if (!verificationId) {
            return NextResponse.json({ error: 'verificationId is required' }, { status: 400 });
        }
        // Fetch the verification record
        const docRef = db.collection('domain_verifications').doc(verificationId);
        const doc = await docRef.get();
        if (!doc.exists) {
            return NextResponse.json({ error: 'Verification record not found' }, { status: 404 });
        }
        const data = doc.data();
        // Ownership check: only the user who registered the domain can verify it
        if (data.userId !== session.userId) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
        // Run the live ownership check
        const result = await verifyDomainOwnership(data.domain, data.token, session.email);
        // Update Firestore with the latest check result
        const now = new Date().toISOString();
        await docRef.update({
            lastCheckedAt: now,
            verified: result.verified,
            verifiedAt: result.verified ? now : null,
            lastVerificationResult: {
                tokenFound: result.tokenFound,
                emailFound: result.emailFound,
                emailMatches: result.emailMatches,
                reason: result.reason ?? null,
                checkedAt: now,
            },
        });
        return NextResponse.json({
            success: true,
            verified: result.verified,
            result,
        });
    }
    catch (error) {
        console.error('Ownership verification error:', error);
        return NextResponse.json({ error: 'Internal server error during verification' }, { status: 500 });
    }
}
