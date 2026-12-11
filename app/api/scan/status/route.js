import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { getCurrentSession } from '@/lib/auth';
import { zapService } from '@/lib/zap';
export async function GET(req) {
    try {
        const session = await getCurrentSession();
        if (!session) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const { searchParams } = new URL(req.url);
        const uuid = searchParams.get('uuid');
        if (!uuid) {
            return NextResponse.json({ error: 'Scan UUID is required' }, { status: 400 });
        }
        const docRef = db.collection('scans').doc(uuid);
        const doc = await docRef.get();
        if (!doc.exists) {
            return NextResponse.json({ error: 'Scan not found' }, { status: 404 });
        }
        const scanData = doc.data();
        // Check ownership
        if (scanData.userId !== session.userId && session.role !== 'admin') {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
        // If scan is completed or failed, return as-is
        if (scanData.status === 'completed' || scanData.status === 'failed') {
            return NextResponse.json({ scan: scanData });
        }
        let updatedStatus = scanData.status;
        let updatedProgress = scanData.progress || 0;
        let activeScanId = scanData.activeScanId;
        try {
            if (scanData.status === 'spider_in_progress' && scanData.spiderScanId) {
                const spiderStatus = await zapService.checkSpiderStatus(scanData.spiderScanId);
                updatedProgress = Math.min(Math.floor(spiderStatus / 2), 50); // Spider is 0-50% of total process
                if (spiderStatus >= 100) {
                    // Spider finished -> start Active Scan
                    updatedStatus = 'active_scan_in_progress';
                    activeScanId = await zapService.startActiveScan(scanData.url);
                }
            }
            else if (scanData.status === 'active_scan_in_progress' && activeScanId) {
                const activeStatus = await zapService.checkActiveScanStatus(activeScanId);
                updatedProgress = 50 + Math.min(Math.floor(activeStatus / 2), 50); // Active scan is 50-100%
                if (activeStatus >= 100) {
                    updatedStatus = 'completed';
                    updatedProgress = 100;
                }
            }
            // If finished, fetch alerts & calculate risk summary
            let summary = scanData.summary || { high: 0, medium: 0, low: 0, info: 0 };
            let alerts = scanData.alerts || [];
            if (updatedStatus === 'completed') {
                alerts = await zapService.getAlerts(scanData.url);
                summary = {
                    high: alerts.filter((a) => a.risk?.toLowerCase() === 'high').length,
                    medium: alerts.filter((a) => a.risk?.toLowerCase() === 'medium').length,
                    low: alerts.filter((a) => a.risk?.toLowerCase() === 'low').length,
                    info: alerts.filter((a) => a.risk?.toLowerCase() === 'informational' || a.risk?.toLowerCase() === 'info').length,
                };
            }
            const updates = {
                status: updatedStatus,
                progress: updatedProgress,
                activeScanId,
                summary,
                alerts,
                lastCheckedAt: new Date().toISOString(),
            };
            if (updatedStatus === 'completed') {
                updates.completedAt = new Date().toISOString();
            }
            await docRef.update(updates);
            return NextResponse.json({
                scan: { ...scanData, ...updates },
            });
        }
        catch (zapErr) {
            console.error('ZAP poll error:', zapErr);
            return NextResponse.json({ scan: scanData, warning: 'Failed to reach ZAP API service.' });
        }
    }
    catch (error) {
        console.error('Error fetching scan status:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
