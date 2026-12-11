import { NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { db } from '@/lib/firebase';
import { getCurrentSession } from '@/lib/auth';
import { validateScanTargetUrl } from '@/lib/ssrf';
import { zapService } from '@/lib/zap';
export async function POST(req) {
    try {
        const session = await getCurrentSession();
        if (!session) {
            return NextResponse.json({ error: 'Unauthorized. Please login.' }, { status: 401 });
        }
        const body = await req.json();
        const { url } = body;
        if (!url) {
            return NextResponse.json({ error: 'Target URL is required.' }, { status: 400 });
        }
        // SSRF Security Check
        const targetValidation = validateScanTargetUrl(url);
        if (!targetValidation.valid) {
            return NextResponse.json({ error: targetValidation.reason }, { status: 400 });
        }
        const targetUrl = targetValidation.normalizedUrl;
        const parsed = new URL(targetUrl);
        const domain = `${parsed.protocol}//${parsed.hostname}`;
        // ── Ownership Gate ──────────────────────────────────────────────────────────
        // The user must have a *verified* domain_verifications record for this domain.
        const verificationSnapshot = await db
            .collection('domain_verifications')
            .where('userId', '==', session.userId)
            .where('domain', '==', domain)
            .where('verified', '==', true)
            .limit(1)
            .get();
        if (verificationSnapshot.empty) {
            return NextResponse.json({
                error: 'Domain ownership not verified. Please verify that you own this domain before scanning.',
                requiresVerification: true,
                domain,
            }, { status: 403 });
        }
        // ───────────────────────────────────────────────────────────────────────────
        const scanUuid = uuidv4();
        const now = new Date().toISOString();
        // Trigger ZAP Spider Scan
        let spiderScanId = '';
        try {
            spiderScanId = await zapService.startSpiderScan(targetUrl);
        }
        catch (zapError) {
            console.error('Failed to initiate ZAP scan:', zapError);
            return NextResponse.json({
                error: `Could not connect to ZAP API at ${process.env.ZAP_API_URL || 'http://localhost:8080'}. Ensure your ZAP instance is running.`,
            }, { status: 503 });
        }
        const scanDoc = {
            uuid: scanUuid,
            userId: session.userId,
            url: targetUrl,
            domain,
            startedAt: now,
            completedAt: null,
            status: 'spider_in_progress',
            progress: 0,
            spiderScanId,
            activeScanId: null,
            error: null,
            summary: { high: 0, medium: 0, low: 0, info: 0 },
            alerts: [],
        };
        await db.collection('scans').doc(scanUuid).set(scanDoc);
        return NextResponse.json({ success: true, scan: scanDoc });
    }
    catch (error) {
        console.error('Error starting scan:', error);
        return NextResponse.json({ error: 'Failed to start security scan' }, { status: 500 });
    }
}
