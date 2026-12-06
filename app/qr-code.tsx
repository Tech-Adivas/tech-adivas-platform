'use client';
import {useEffect, useState} from 'react';
import QRCode from 'qrcode';

/** Draws a QR code in the browser. The value never leaves the page: no external service is used. */
export function QrCode({value, label, size = 208}: {value: string; label: string; size?: number}) {
  const [svg, setSvg] = useState(''), [failed, setFailed] = useState(false);
  useEffect(() => { let live = true; QRCode.toString(value, {type: 'svg', margin: 1, width: size, errorCorrectionLevel: 'M', color: {dark: '#14161b', light: '#ffffff'}}).then(s => { if (live) setSvg(s); }).catch(() => { if (live) setFailed(true); }); return () => { live = false; }; }, [value, size]);
  if (failed) return <p role="alert">The QR code could not be drawn. Use the key below instead.</p>;
  return <div className="au-qr" role="img" aria-label={label} style={{width: size, height: size}} dangerouslySetInnerHTML={{__html: svg}} />;
}
