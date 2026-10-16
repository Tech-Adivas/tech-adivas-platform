import {mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {dirname, join, resolve, sep} from 'node:path';

/**
 * Private object storage. Files are addressed only by random keys that never leave the server; every download goes through an
 * authorised API route. Providers: "gcs" (Google Cloud Storage), "local" (a directory; development and tests), "memory" (unit tests).
 */
export interface Storage {
  readonly name: string;
  put(key: string, bytes: Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<Uint8Array | null>;
  delete(key: string): Promise<void>;
}

const safeKey = (key: string) => { if (!/^[a-z0-9][a-z0-9/_-]{5,200}$/i.test(key) || key.includes('..') || key.includes('//')) throw new Error('Invalid storage key'); return key; };

export class MemoryStorage implements Storage {
  readonly name = 'memory'; readonly objects = new Map<string, {bytes: Uint8Array; contentType: string}>();
  async put(key: string, bytes: Uint8Array, contentType: string) { this.objects.set(safeKey(key), {bytes: new Uint8Array(bytes), contentType}); }
  async get(key: string) { return this.objects.get(safeKey(key))?.bytes ?? null; }
  async delete(key: string) { this.objects.delete(safeKey(key)); }
}

export class LocalStorage implements Storage {
  readonly name = 'local';
  constructor(private root: string) { this.root = resolve(root); }
  private path(key: string) { const p = resolve(join(this.root, safeKey(key))); if (!p.startsWith(this.root + sep)) throw new Error('Invalid storage key'); return p; }
  async put(key: string, bytes: Uint8Array) { const p = this.path(key); await mkdir(dirname(p), {recursive: true}); await writeFile(p, bytes, {mode: 0o600}); }
  async get(key: string) { try { return new Uint8Array(await readFile(this.path(key))); } catch (e: any) { if (e?.code === 'ENOENT') return null; throw e; } }
  async delete(key: string) { await rm(this.path(key), {force: true}); }
}

/**
 * Google Cloud Storage through its JSON API. Authentication uses the Cloud Run service account via the metadata server (no keys in the
 * image). The bucket must be private with uniform bucket-level access. GCS_ACCESS_TOKEN and STORAGE_EMULATOR_HOST exist for tests.
 */
export class GcsStorage implements Storage {
  readonly name = 'gcs';
  private token: {value: string; expires: number} | null = null;
  constructor(private bucket: string, private host = process.env.STORAGE_EMULATOR_HOST || 'https://storage.googleapis.com') { this.host = this.host.replace(/\/$/, ''); }

  private async auth(): Promise<Record<string, string>> {
    if (process.env.STORAGE_EMULATOR_HOST) return {};                                   // emulators do not authenticate
    if (process.env.GCS_ACCESS_TOKEN) return {Authorization: 'Bearer ' + process.env.GCS_ACCESS_TOKEN};
    if (!this.token || this.token.expires < Date.now() + 60_000) {
      const r = await fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token', {headers: {'Metadata-Flavor': 'Google'}});
      if (!r.ok) throw new Error('Could not get a storage access token');
      const j = await r.json() as {access_token: string; expires_in: number};
      this.token = {value: j.access_token, expires: Date.now() + j.expires_in * 1000};
    }
    return {Authorization: 'Bearer ' + this.token.value};
  }
  private object(key: string) { return `${this.host}/storage/v1/b/${encodeURIComponent(this.bucket)}/o/${encodeURIComponent(safeKey(key))}`; }

  async put(key: string, bytes: Uint8Array, contentType: string) {
    const r = await fetch(`${this.host}/upload/storage/v1/b/${encodeURIComponent(this.bucket)}/o?uploadType=media&name=${encodeURIComponent(safeKey(key))}`, {method: 'POST', headers: {...await this.auth(), 'Content-Type': contentType}, body: bytes as any});
    if (!r.ok) throw new Error('Storage upload failed (' + r.status + ')');
  }
  async get(key: string) {
    const r = await fetch(this.object(key) + '?alt=media', {headers: await this.auth()});
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('Storage download failed (' + r.status + ')');
    return new Uint8Array(await r.arrayBuffer());
  }
  async delete(key: string) {
    const r = await fetch(this.object(key), {method: 'DELETE', headers: await this.auth()});
    if (!r.ok && r.status !== 404) throw new Error('Storage delete failed (' + r.status + ')');
  }
}

let cached: Storage | null | undefined;
/** Returns the configured storage, or null when uploads are not configured (the rest of the platform keeps working). */
export function storageFromEnv(): Storage | null {
  if (cached !== undefined) return cached;
  const provider = process.env.STORAGE_PROVIDER || '';
  if (provider === 'gcs' && process.env.GCS_BUCKET) cached = new GcsStorage(process.env.GCS_BUCKET);
  else if (provider === 'local' && process.env.STORAGE_LOCAL_DIR && (process.env.NODE_ENV !== 'production' || process.env.STORAGE_ALLOW_LOCAL === '1')) cached = new LocalStorage(process.env.STORAGE_LOCAL_DIR);   // a local disk is not durable on Cloud Run
  else cached = null;
  return cached;
}
