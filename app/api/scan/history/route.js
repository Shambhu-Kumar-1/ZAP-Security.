import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { getCurrentSession } from '@/lib/auth';
export async function GET(req) {
    try {
        const session = await getCurrentSession();
        if (!session) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const snapshot = await db
            .collection('scans')
            .where('userId', '==', session.userId)
            .get();
        const scans = snapshot.docs.map((doc) => doc.data());
        // Sort in memory by startedAt descending
        scans.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
        return NextResponse.json({ scans });
    }
    catch (error) {
        console.error('Error fetching scan history:', error);
        return NextResponse.json({ error: 'Failed to fetch scan history' }, { status: 500 });
    }
}
