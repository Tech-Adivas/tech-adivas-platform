import {connect} from 'node:net';

/**
 * Optional virus scanning through a ClamAV daemon (clamd) over TCP, for example a sidecar. Configure CLAMAV_HOST (and CLAMAV_PORT, default 3310).
 * UPLOAD_SCAN=required makes uploads fail when the scanner is missing or unreachable; otherwise files are stored marked "unscanned".
 */
export type ScanResult = {status: 'clean' | 'infected' | 'unscanned'; signature?: string};

export function clamScan(bytes: Uint8Array, host: string, port: number, timeoutMs = 15000): Promise<{status: 'clean' | 'infected'; signature?: string}> {
  return new Promise((resolve, reject) => {
    const sock = connect({host, port}); let reply = '';
    const done = (fn: () => void) => { sock.destroy(); fn(); };
    sock.setTimeout(timeoutMs, () => done(() => reject(new Error('Scanner timed out'))));
    sock.on('error', e => done(() => reject(e)));
    sock.on('data', d => { reply += d.toString('latin1'); });
    sock.on('close', () => {
      const m = reply.replace(/\0/g, '').trim();
      if (/OK$/.test(m)) resolve({status: 'clean'});
      else if (/FOUND$/.test(m)) resolve({status: 'infected', signature: m.replace(/^stream:\s*/, '').replace(/\s*FOUND$/, '')});
      else reject(new Error('Unexpected scanner reply'));
    });
    sock.on('connect', () => {
      sock.write('zINSTREAM\0');
      for (let i = 0; i < bytes.length; i += 65536) { const chunk = bytes.subarray(i, Math.min(i + 65536, bytes.length)), len = Buffer.alloc(4); len.writeUInt32BE(chunk.length); sock.write(len); sock.write(chunk); }
      sock.write(Buffer.alloc(4));                      // zero-length chunk ends the stream
    });
  });
}

export async function scanFile(bytes: Uint8Array): Promise<ScanResult> {
  const host = process.env.CLAMAV_HOST, required = process.env.UPLOAD_SCAN === 'required';
  if (!host) { if (required) throw new Error('Virus scanning is required but not configured'); return {status: 'unscanned'}; }
  try { return await clamScan(bytes, host, Number(process.env.CLAMAV_PORT) || 3310); }
  catch (e) { if (required) throw new Error('Virus scanner unavailable'); return {status: 'unscanned'}; }
}
