import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { getCurrentSession } from '@/lib/auth';
export async function DELETE(req) {
    try {
        const session = await getCurrentSession();
        if (!session) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const { searchParams } = new URL(req.url);
        const uuid = searchParams.get('uuid');
        const clearAll = searchParams.get('all') === 'true';
        if (clearAll) {
            const snapshot = await db
                .collection('scans')
                .where('userId', '==', session.userId)
                .get();
            const deletePromises = snapshot.docs.map((docItem) => db.collection('scans').doc(docItem.id || docItem.data()?.uuid).delete());
            await Promise.all(deletePromises);
            return NextResponse.json({ success: true, message: 'All scan history deleted' });
        }
        if (!uuid) {
            return NextResponse.json({ error: 'Missing scan UUID' }, { status: 400 });
        }
        // Single item deletion
        await db.collection('scans').doc(uuid).delete();
        return NextResponse.json({ success: true, message: 'Scan item deleted' });
    }
    catch (error) {
        console.error('Error deleting scan history:', error);
        return NextResponse.json({ error: 'Failed to delete scan history' }, { status: 500 });
    }
}
