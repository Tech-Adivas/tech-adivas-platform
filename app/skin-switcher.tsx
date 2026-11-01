'use client';
import {useEffect, useState} from 'react';

const SKINS = [
  {id: 'aurora', name: 'Aurora', sw: 'linear-gradient(135deg,#ff6b81,#c084fc,#7c8cff)', note: 'Midnight, coral and violet glow'},
  {id: 'solar', name: 'Solar Pop', sw: 'linear-gradient(135deg,#ffd23f,#ff5a5f,#3b5bff)', note: 'Bright, playful, cream and electric blue'},
  {id: 'flare', name: 'Flare', sw: 'linear-gradient(135deg,#ff2d95,#8a2bff,#00e5ff)', note: 'Hot magenta, ultraviolet and an electric cyan spark'},
] as const;

/**
 * A small bar for comparing the site skins. It shows only after someone opens a page with ?skin=aurora|solar|flare (or ?skin=preview), and only
 * in that browser. Visitors never see it. "Hide" removes it and clears the choice.
 */
export function SkinSwitcher() {
  const [on, setOn] = useState(false), [skin, setSkin] = useState('aurora');
  useEffect(() => {
    try { setOn(localStorage.getItem('adivas-skin-preview') === '1'); setSkin(document.documentElement.dataset.skin || 'aurora'); } catch { /* optional */ }
  }, []);
  if (!on) return null;
  const pick = (id: string) => { setSkin(id); document.documentElement.dataset.skin = id; try { localStorage.setItem('adivas-skin', id); } catch { /* optional */ } };
  const hide = () => { setOn(false); try { localStorage.removeItem('adivas-skin-preview'); localStorage.removeItem('adivas-skin'); } catch { /* optional */ } delete document.documentElement.dataset.skin; };
  return <div className="skin-bar" role="group" aria-label="Preview site themes">
    <span className="skin-bar__t">Preview theme</span>
    {SKINS.map(s => <button key={s.id} type="button" aria-pressed={skin === s.id} title={s.note} onClick={() => pick(s.id)}><i style={{background: s.sw}} aria-hidden="true" />{s.name}</button>)}
    <button type="button" className="skin-bar__x" onClick={hide} aria-label="Hide the theme preview">Hide</button>
  </div>;
}
