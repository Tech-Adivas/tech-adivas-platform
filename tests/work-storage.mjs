// Minimal in-memory storage for tests (same surface as lib/storage.ts).
export class MemoryStorage { m = new Map(); async put(k, b) { this.m.set(k, b); } async get(k) { return this.m.get(k) ?? null; } async delete(k) { this.m.delete(k); } }
