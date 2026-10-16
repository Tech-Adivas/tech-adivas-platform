'use client';
import {useEffect, useState} from 'react';
import {Monitor, Moon, Sun} from 'lucide-react';

export type Theme = 'system' | 'light' | 'dark';
const KEY = 'adivas-theme';
const read = (): Theme => { try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : 'system'; } catch { return 'system'; } };
const dark = (t: Theme) => t === 'dark' || (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
/** Applies the choice to the page. The corporate website is light only, so it never gets the dark attribute. */
export function applyTheme(t: Theme) {
  const el = document.documentElement;
  // The Tech Adivas pages are light only (they are the whole site on the corporate address, and a few pages on a shared one).
  if (el.dataset.surface === 'corporate' || /^\/(services|readiness|contact|privacy|engineering)?\/?$/.test(location.pathname) || !dark(t)) delete el.dataset.theme; else el.dataset.theme = 'dark';
}
export function setTheme(t: Theme) { try { if (t === 'system') localStorage.removeItem(KEY); else localStorage.setItem(KEY, t); } catch { /* the choice lasts for this page only */ } applyTheme(t); }

export function useTheme(): [Theme, (t: Theme) => void] {
  const [t, set] = useState<Theme>('system');
  useEffect(() => {
    set(read());
    const mq = window.matchMedia('(prefers-color-scheme: dark)'), on = () => { if (read() === 'system') applyTheme('system'); };
    mq.addEventListener('change', on); return () => mq.removeEventListener('change', on);
  }, []);
  return [t, (n: Theme) => { set(n); setTheme(n); }];
}

/** One button: light becomes dark and back. (Until the person chooses, the page follows the device setting.) */
export function ThemeButton() {
  const [t, set] = useTheme(), [isDark, setIsDark] = useState(false);
  useEffect(() => { setIsDark(document.documentElement.dataset.theme === 'dark'); }, [t]);
  return <button type="button" className="theme-btn" aria-label={isDark ? 'Switch to the light theme' : 'Switch to the dark theme'} aria-pressed={isDark} onClick={() => set(isDark ? 'light' : 'dark')}>{isDark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}</button>;
}

/** System, light or dark, for the account menu: a three-way switch with an icon for each choice. */
export function ThemeChoice() {
  const [t, set] = useTheme();
  const opts: {id: Theme; label: string; hint: string; Icon: typeof Sun}[] = [{id: 'system', label: 'Auto', hint: 'Match my device', Icon: Monitor}, {id: 'light', label: 'Light', hint: 'Light', Icon: Sun}, {id: 'dark', label: 'Dark', hint: 'Dark', Icon: Moon}];
  return (
    <div className="theme-choice" role="group" aria-label="Appearance">
      <small>Appearance</small>
      <div className="theme-seg" role="radiogroup" aria-label="Appearance">
        {opts.map(({id, label, hint, Icon}) => <button key={id} type="button" role="radio" aria-checked={t === id} aria-label={hint} title={hint} className={t === id ? 'on' : ''} onClick={() => set(id)}><Icon size={16} aria-hidden="true" /><span>{label}</span></button>)}
      </div>
    </div>
  );
}
