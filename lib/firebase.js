import * as admin from 'firebase-admin';
// ─── In-Memory Firestore Mock (for dev without Firebase credentials) ──────────
class MockDocumentRef {
    collectionName;
    docId;
    store;
    constructor(collectionName, docId, store) {
        this.collectionName = collectionName;
        this.docId = docId;
        this.store = store;
    }
    get id() { return this.docId; }
    async get() {
        const key = `${this.collectionName}:${this.docId}`;
        const data = this.store.get(key);
        return {
            exists: !!data,
            id: this.docId,
            data: () => (data ? { ...data } : undefined),
        };
    }
    async set(data, options) {
        const key = `${this.collectionName}:${this.docId}`;
        if (options?.merge) {
            const existing = this.store.get(key) || {};
            this.store.set(key, { ...existing, ...data });
        }
        else {
            this.store.set(key, { ...data });
        }
    }
    async update(data) {
        const key = `${this.collectionName}:${this.docId}`;
        const existing = this.store.get(key) || {};
        this.store.set(key, { ...existing, ...data });
    }
    async delete() {
        this.store.delete(`${this.collectionName}:${this.docId}`);
    }
}
class MockQuery {
    collectionName;
    store;
    filters = [];
    _limit = null;
    constructor(collectionName, store, filters) {
        this.collectionName = collectionName;
        this.store = store;
        if (filters)
            this.filters = [...filters];
    }
    where(field, op, value) {
        const next = new MockQuery(this.collectionName, this.store, [
            ...this.filters,
            { field, op, value },
        ]);
        return next;
    }
    limit(n) {
        const next = new MockQuery(this.collectionName, this.store, this.filters);
        next._limit = n;
        return next;
    }
    async get() {
        const docs = [];
        for (const [key, item] of this.store.entries()) {
            if (!key.startsWith(`${this.collectionName}:`))
                continue;
            const docId = key.split(':').slice(1).join(':');
            const matches = this.filters.every(({ field, op, value }) => {
                const v = item[field];
                if (op === '==')
                    return v === value;
                if (op === '!=')
                    return v !== value;
                if (op === '>')
                    return v > value;
                if (op === '>=')
                    return v >= value;
                if (op === '<')
                    return v < value;
                if (op === '<=')
                    return v <= value;
                return false;
            });
            if (matches) {
                docs.push({
                    id: docId,
                    exists: true,
                    data: () => ({ ...item }),
                });
            }
            if (this._limit && docs.length >= this._limit)
                break;
        }
        return {
            empty: docs.length === 0,
            docs,
            forEach: (cb) => docs.forEach(cb),
        };
    }
}
class MockCollectionRef {
    collectionName;
    store;
    constructor(collectionName, store) {
        this.collectionName = collectionName;
        this.store = store;
    }
    doc(docId) {
        const id = docId || Math.random().toString(36).substring(2, 15) + Date.now();
        return new MockDocumentRef(this.collectionName, id, this.store);
    }
    where(field, op, value) {
        return new MockQuery(this.collectionName, this.store).where(field, op, value);
    }
    async get() {
        const docs = [];
        for (const [key, item] of this.store.entries()) {
            if (!key.startsWith(`${this.collectionName}:`))
                continue;
            const docId = key.split(':').slice(1).join(':');
            docs.push({ id: docId, exists: true, data: () => ({ ...item }) });
        }
        return { empty: docs.length === 0, docs, forEach: (cb) => docs.forEach(cb) };
    }
}
class MockFirestore {
    store = new Map();
    collection(name) { return new MockCollectionRef(name, this.store); }
}
// Singleton mock store — survives hot reloads in dev
const globalMockStore = globalThis._mockFirestoreStore ||
    (globalThis._mockFirestoreStore = new MockFirestore());
// ─── Firebase Admin Initialization ────────────────────────────────────────────
const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
let privateKey = process.env.FIREBASE_PRIVATE_KEY;
let realDb = null;
if (privateKey)
    privateKey = privateKey.replace(/\\n/g, '\n');
if (projectId && clientEmail && privateKey) {
    try {
        if (!admin.apps.length) {
            admin.initializeApp({
                credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
            });
        }
        realDb = admin.firestore();
        console.log('[Firebase] Connected to Firestore project:', projectId);
    }
    catch (e) {
        console.warn('[Firebase] Admin init failed — using in-memory fallback.');
    }
}
else {
    console.warn('[Firebase] No credentials found — using in-memory store (dev mode).');
}
// ─── SafeFirestoreProxy — tries Firestore, falls back to in-memory ────────────
function buildDocProxy(name, effectiveId, realDoc) {
    return {
        id: effectiveId,
        get: async () => {
            try {
                if (realDoc)
                    return await realDoc.get();
            }
            catch { }
            return await globalMockStore.collection(name).doc(effectiveId).get();
        },
        set: async (data, opts) => {
            try {
                if (realDoc)
                    return await realDoc.set(data, opts);
            }
            catch { }
            return await globalMockStore.collection(name).doc(effectiveId).set(data, opts);
        },
        update: async (data) => {
            try {
                if (realDoc)
                    return await realDoc.update(data);
            }
            catch { }
            return await globalMockStore.collection(name).doc(effectiveId).update(data);
        },
        delete: async () => {
            try {
                if (realDoc)
                    return await realDoc.delete();
            }
            catch { }
            return await globalMockStore.collection(name).doc(effectiveId).delete();
        },
    };
}
function buildQueryProxy(name, realQuery, mockQuery) {
    return {
        where: (f, op, v) => buildQueryProxy(name, realQuery?.where(f, op, v), mockQuery.where(f, op, v)),
        limit: (n) => buildQueryProxy(name, realQuery?.limit(n), mockQuery.limit(n)),
        get: async () => {
            try {
                if (realQuery)
                    return await realQuery.get();
            }
            catch { }
            return await mockQuery.get();
        },
    };
}
class SafeFirestoreProxy {
    collection(name) {
        const realCollection = realDb?.collection(name) ?? null;
        const mockCollection = globalMockStore.collection(name);
        return {
            doc: (docId) => {
                let realDoc = null;
                try {
                    realDoc = docId ? realCollection?.doc(docId) : realCollection?.doc();
                }
                catch { }
                const effectiveId = realDoc?.id || docId || Math.random().toString(36).substring(2, 15);
                return buildDocProxy(name, effectiveId, realDoc);
            },
            where: (f, op, v) => buildQueryProxy(name, realCollection?.where(f, op, v), mockCollection.where(f, op, v)),
            get: async () => {
                try {
                    if (realCollection)
                        return await realCollection.get();
                }
                catch { }
                return await mockCollection.get();
            },
        };
    }
}
export const db = new SafeFirestoreProxy();
export { admin };
