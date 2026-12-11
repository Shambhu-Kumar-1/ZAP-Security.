import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { getCurrentSession } from '@/lib/auth';
import { generatePdfReport, generateCsvReport, generateJsonReport, generateHtmlReport, } from '@/lib/reports';
export async function GET(req) {
    try {
        const session = await getCurrentSession();
        if (!session) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const { searchParams } = new URL(req.url);
        const uuid = searchParams.get('uuid');
        const format = (searchParams.get('format') || 'pdf').toLowerCase();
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
        switch (format) {
            case 'csv': {
                const csvContent = generateCsvReport(scanData);
                return new NextResponse(csvContent, {
                    headers: {
                        'Content-Type': 'text/csv; charset=utf-8',
                        'Content-Disposition': `attachment; filename="zap-scan-${uuid}.csv"`,
                    },
                });
            }
            case 'json': {
                const jsonContent = generateJsonReport(scanData);
                return new NextResponse(jsonContent, {
                    headers: {
                        'Content-Type': 'application/json; charset=utf-8',
                        'Content-Disposition': `attachment; filename="zap-scan-${uuid}.json"`,
                    },
                });
            }
            case 'html': {
                const htmlContent = generateHtmlReport(scanData);
                return new NextResponse(htmlContent, {
                    headers: {
                        'Content-Type': 'text/html; charset=utf-8',
                        'Content-Disposition': `inline; filename="zap-scan-${uuid}.html"`,
                    },
                });
            }
            case 'pdf':
            default: {
                const pdfBuffer = await generatePdfReport(scanData);
                return new NextResponse(new Uint8Array(pdfBuffer), {
                    headers: {
                        'Content-Type': 'application/pdf',
                        'Content-Disposition': `attachment; filename="zap-scan-${uuid}.pdf"`,
                    },
                });
            }
        }
    }
    catch (error) {
        console.error('Report export error:', error);
        return NextResponse.json({ error: 'Failed to export report' }, { status: 500 });
    }
}
