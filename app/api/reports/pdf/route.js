import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { getCurrentSession } from '@/lib/auth';
import { generatePdfReport } from '@/lib/pdf';
export async function GET(req) {
    try {
        const session = await getCurrentSession();
        if (!session) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const { searchParams } = new URL(req.url);
        const uuid = searchParams.get('uuid');
        if (!uuid) {
            return NextResponse.json({ error: 'Scan UUID required' }, { status: 400 });
        }
        const doc = await db.collection('scans').doc(uuid).get();
        if (!doc.exists) {
            return NextResponse.json({ error: 'Scan not found' }, { status: 404 });
        }
        const scanData = doc.data();
        if (scanData.userId !== session.userId && session.role !== 'admin') {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
        const pdfBuffer = await generatePdfReport(scanData);
        return new NextResponse(new Uint8Array(pdfBuffer), {
            headers: {
                'Content-Type': 'application/pdf',
                'Content-Disposition': `attachment; filename="zap-scan-${uuid}.pdf"`,
            },
        });
    }
    catch (error) {
        console.error('PDF report generation error:', error);
        return NextResponse.json({ error: 'Failed to generate PDF report' }, { status: 500 });
    }
}
