/* Course illustrations: flat, transparent-background, text-free inline SVGs (64x64), one per school course, all decorative (aria-hidden).
   Colours come from CSS variables (--ca-a/b/c, set in school-art.css from the Canvas ribbon palette) so the same markup works on light and dark; strokes use currentColor.
   Classes: a/b/c = brand fills, w = surface fill, s = stroke, k = light stroke on a coloured fill. Each drawing is well under 3 KB. docs/adivas/45-CANVAS-THEME.md */
import type {ReactNode} from 'react';

const Spark = ({x, y, k = 1, c = 'b'}: {x: number; y: number; k?: number; c?: string}) => <path className={c} d="M0-8 2.4-2.4 8 0 2.4 2.4 0 8-2.4 2.4-8 0-2.4-2.4z" transform={`translate(${x} ${y}) scale(${k})`} />;
const Gear = ({x, y, r, c = 'a'}: {x: number; y: number; r: number; c?: string}) => <g><circle className={'s ' + c + '-ring'} cx={x} cy={y} r={r} strokeWidth={r * 0.55} strokeDasharray={`${r * 0.52} ${r * 0.52}`} /><circle className={c} cx={x} cy={y} r={r * 0.78} /><circle className="w" cx={x} cy={y} r={r * 0.32} /></g>;
const Dot = ({x, y, r = 4.5, c = 'a'}: {x: number; y: number; r?: number; c?: string}) => <circle className={c} cx={x} cy={y} r={r} />;

const ART: Record<string, ReactNode> = {
  'python-full-stack-genai': <>
    <rect className="w s" x="5" y="9" width="40" height="32" rx="5" /><path className="a" d="M5 14a5 5 0 0 1 5-5h30a5 5 0 0 1 5 5v3H5z" /><Dot x={11} y={13} r={1.4} c="w" /><Dot x={16} y={13} r={1.4} c="w" />
    <path className="s" d="m19 25-5 5 5 5m12-10 5 5-5 5m-8-12-3 14" />
    <rect className="b" x="41" y="36" width="20" height="7" rx="3.5" /><rect className="a" x="41" y="45" width="20" height="7" rx="3.5" /><rect className="c" x="41" y="54" width="20" height="7" rx="3.5" />
    <Spark x={52} y={14} k={1.2} c="c" />
  </>,
  'java-full-stack-ai': <>
    <path className="c" d="M32 36 56 47 32 58 8 47z" /><path className="a" d="M32 26 56 37 32 48 8 37z" /><path className="b" d="M32 16 56 27 32 38 8 27z" />
    <path className="s" d="M8 27 32 16l24 11-24 11zm0 10 24 11 24-11M8 47l24 11 24-11" /><Spark x={32} y={8} k={0.9} c="c" />
  </>,
  'generative-ai': <>
    <path className="a" d="M12 8h26a8 8 0 0 1 8 8v8a8 8 0 0 1-8 8H24l-9 7v-7h-3a8 8 0 0 1-8-8v-8a8 8 0 0 1 8-8z" /><path className="k" d="M13 17h20M13 23h12" />
    <path className="w s" d="M28 34h20a8 8 0 0 1 8 8v4a8 8 0 0 1-8 8h-2v6l-8-6H28a8 8 0 0 1-8-8v-4a8 8 0 0 1 8-8z" /><path className="s" d="M29 44h18" />
    <Spark x={52} y={11} k={1.3} />
  </>,
  'data-science': <>
    <path className="s" d="M8 8v48h48" /><path className="a-line" d="m14 44 12-10 9 5 15-17" />
    <Dot x={18} y={38} r={3.5} c="b" /><Dot x={28} y={46} r={3.5} c="c" /><Dot x={36} y={32} r={3.5} c="b" /><Dot x={46} y={40} r={3.5} c="c" /><Dot x={52} y={20} r={4.5} c="a" /><Dot x={14} y={44} r={3.5} c="a" />
    <path className="s" d="M48 10l8 6m-8-6 2 9" opacity=".6" />
  </>,
  'ai-machine-learning': <>
    <path className="s" d="M12 18 32 12M12 18l20 22M12 32l20-20m-20 20 20 8M12 46l20-34m-20 34 20-6M32 12l20 14M32 24l20 2m-20 16 20-16M32 40l20 18M32 40l20-14M32 24l20 32M32 24l20-30" opacity=".4" />
    {[18, 32, 46].map(y => <Dot key={y} x={12} y={y} c="a" />)}{[12, 24, 40].map((y, i) => <Dot key={y} x={32} y={y} r={5} c={['b', 'c', 'b'][i]} />)}{[26, 42].map(y => <Dot key={y} x={52} y={y} c="a" />)}
  </>,
  'cloud-devops': <>
    <path className="a" d="M18 38a9 9 0 0 1 1-18 12 12 0 0 1 23-3 10 10 0 0 1 3 21z" /><path className="k" d="M22 30h20" />
    <path className="s" d="M8 52h42m-6-6 6 6-6 6" /><Dot x={16} y={52} r={4} c="b" /><Dot x={30} y={52} r={4} c="c" />
  </>,
  'ai-security-reliability': <>
    <path className="a" d="M32 5 54 13v16c0 14-9 24-22 30C19 53 10 43 10 29V13z" />
    <rect className="w s" x="22" y="28" width="20" height="16" rx="4" /><path className="s" d="M26 28v-4a6 6 0 0 1 12 0v4" /><circle className="b" cx="32" cy="36" r="2.8" /><path className="s" d="M32 38v3" />
  </>,
  'rag-quality-evaluation': <>
    <rect className="w s" x="8" y="12" width="26" height="34" rx="4" transform="rotate(-8 21 29)" /><rect className="w s" x="16" y="8" width="26" height="34" rx="4" /><path className="s" d="M22 18h14M22 25h14M22 32h8" /><rect className="c" x="22" y="34" width="6" height="3" rx="1.5" />
    <circle className="s b-ring" cx="42" cy="40" r="11" strokeWidth="5" /><circle className="w" cx="42" cy="40" r="8" opacity=".4" /><path className="s" d="m50 48 9 9" strokeWidth="5" />
  </>,
  'ai-agents-builder': <>
    <path className="s" d="M15 20v8h17m17-8v8H32m0 0v14" /><rect className="a" x="6" y="8" width="20" height="12" rx="4" /><rect className="c" x="39" y="8" width="20" height="12" rx="4" /><rect className="b" x="22" y="42" width="20" height="12" rx="4" />
    <Gear x={52} y={48} r={8} c="a" /><Spark x={14} y={52} k={0.9} c="c" />
  </>,
  'ai-workflow-automation': <>
    <Gear x={22} y={22} r={11} c="a" /><Gear x={44} y={36} r={8} c="b" />
    <path className="s" d="M8 54h40m-6-6 6 6-6 6" /><Dot x={12} y={54} r={3.5} c="c" /><Dot x={26} y={54} r={3.5} c="c" /><Spark x={52} y={12} k={1.1} c="c" />
  </>,
  'ai-business-data-analysis': <>
    <rect className="w s" x="5" y="8" width="34" height="40" rx="4" /><path className="a" d="M5 12a4 4 0 0 1 4-4h26a4 4 0 0 1 4 4v7H5z" /><path className="s" d="M5 29h34M5 38h34M18 19v29" />
    <rect className="b" x="40" y="38" width="7" height="16" rx="2" /><rect className="c" x="49" y="28" width="7" height="26" rx="2" /><path className="s" d="M38 56h22" />
  </>,
  'data-analytics-power-bi': <>
    <rect className="w s" x="6" y="8" width="52" height="44" rx="5" /><rect className="b" x="13" y="32" width="8" height="14" rx="2" /><rect className="a" x="26" y="22" width="8" height="24" rx="2" /><rect className="c" x="39" y="14" width="8" height="32" rx="2" />
    <Dot x={52} y={14} r={3} c="b" />
  </>,
  'ai-for-finance': <>
    <rect className="a" x="6" y="8" width="30" height="46" rx="4" /><path className="k" d="M12 8v46M18 20h12M18 28h12M18 36h8" />
    <rect className="b" x="40" y="38" width="7" height="16" rx="2" /><rect className="c" x="49" y="26" width="7" height="28" rx="2" /><path className="s" d="M39 58h20M41 22l8-8m0 0h-6m6 0v6" />
  </>,
  'ai-for-managers': <>
    <rect className="a" x="5" y="8" width="25" height="18" rx="4" /><rect className="w s" x="34" y="8" width="25" height="18" rx="4" /><rect className="w s" x="5" y="30" width="25" height="26" rx="4" /><rect className="c" x="34" y="30" width="25" height="26" rx="4" />
    <path className="k" d="M11 17h10M11 21h6" /><path className="s" d="m9 48 6-7 6 4 6-9M40 20h12" /><circle className="w" cx="46" cy="43" r="8" /><path className="s" d="M46 35v8h8" />
  </>,
  'ai-for-hr': <>
    <rect className="w s" x="5" y="12" width="26" height="38" rx="5" /><circle className="a" cx="18" cy="26" r="6" /><path className="a" d="M8 44a10 9 0 0 1 20 0z" />
    <rect className="w s" x="33" y="20" width="26" height="38" rx="5" /><circle className="b" cx="46" cy="34" r="6" /><path className="c" d="M36 52a10 9 0 0 1 20 0z" /><Spark x={52} y={10} k={1} c="c" />
  </>,
  'ai-for-sales-marketing': <>
    <path className="a" d="M5 18h54L40 36v14l-16 8V36z" /><path className="k" d="M15 25h34" /><Dot x={18} y={8} r={3.5} c="b" /><Dot x={32} y={6} r={3.5} c="c" /><Dot x={46} y={8} r={3.5} c="b" /><Dot x={32} y={54} r={4} c="c" />
  </>,
  'ai-for-teachers': <>
    <rect className="w s" x="5" y="10" width="46" height="32" rx="4" /><path className="s" d="M12 20h20M12 28h28M12 35h14M22 42l-5 14m21-14 5 14" /><rect className="a" x="38" y="16" width="9" height="9" rx="2" /><Spark x={54} y={12} k={1.4} c="b" /><Dot x={54} y={50} r={4} c="c" />
  </>,
  'ai-content-design': <>
    <rect className="w s" x="6" y="8" width="38" height="38" rx="5" /><circle className="c" cx="19" cy="22" r="6" /><path className="b" d="m24 40 9-14 9 14z" />
    <g transform="rotate(40 48 38)"><rect className="a" x="43" y="14" width="10" height="28" rx="3" /><path className="b" d="M43 44h10l-5 10z" /></g>
  </>,
  'ai-productivity': <>
    <rect className="w s" x="11" y="8" width="42" height="48" rx="6" /><rect className="a" x="22" y="4" width="20" height="9" rx="4" />
    <rect className="c" x="17" y="20" width="9" height="9" rx="3" /><path className="k" d="m19 24.5 2 2 3-4" /><rect className="c" x="17" y="33" width="9" height="9" rx="3" /><path className="k" d="m19 37.5 2 2 3-4" /><rect className="s" x="17" y="46" width="9" height="6" rx="3" opacity=".6" />
    <path className="s" d="M31 25h16M31 38h12M31 49h8" />
  </>,
  'ai-mock-interview': <>
    <path className="a" d="M12 6h24a7 7 0 0 1 7 7v6a7 7 0 0 1-7 7H24l-8 6v-6h-4a7 7 0 0 1-7-7v-6a7 7 0 0 1 7-7z" /><path className="k" d="M13 16h20" />
    
    <rect className="b" x="46" y="22" width="12" height="22" rx="6" /><path className="s" d="M42 38a10 10 0 0 0 20 0M52 48v8M46 56h12" /><Spark x={12} y={46} k={1.1} c="c" />
  </>,
  'digital-marketing': <>
    <path className="a" d="M8 26h11l22-13v36L19 38H8z" /><path className="b" d="M19 38l4 15h7l-3-15z" /><path className="s" d="M47 24a10 10 0 0 1 0 16m5-22a18 18 0 0 1 0 28" /><Spark x={54} y={52} k={1} c="c" />
  </>,
  'frontend-development-with-ai': <>
    <rect className="w s" x="5" y="8" width="54" height="42" rx="5" /><path className="a" d="M5 13a5 5 0 0 1 5-5h44a5 5 0 0 1 5 5v4H5z" /><Dot x={11} y={12.5} r={1.4} c="w" /><Dot x={16} y={12.5} r={1.4} c="w" />
    <rect className="b" x="11" y="24" width="16" height="8" rx="4" /><rect className="c" x="33" y="22" width="20" height="16" rx="3" /><path className="s" d="M11 40h14M33 44h14" /><Spark x={56} y={52} k={1.4} c="b" />
  </>,
  'mern-full-stack': <>
    <rect className="c" x="6" y="45" width="40" height="11" rx="4" /><rect className="b" x="12" y="32" width="40" height="11" rx="4" /><rect className="a" x="6" y="19" width="40" height="11" rx="4" /><rect className="w s" x="12" y="6" width="40" height="11" rx="4" />
    <Dot x={40} y={50.5} r={2} c="w" /><Dot x={46} y={37.5} r={2} c="w" /><Dot x={40} y={24.5} r={2} c="w" /><Dot x={46} y={11.5} r={2} c="a" /><path className="s" d="M56 22v30m-4-4 4 4 4-4" opacity=".7" />
  </>,
  'ai-explorers-kids': <>
    <path className="s" d="M32 14V7" /><Dot x={32} y={6} r={3.5} c="b" /><rect className="c" x="5" y="24" width="6" height="12" rx="3" /><rect className="c" x="53" y="24" width="6" height="12" rx="3" />
    <rect className="a" x="12" y="14" width="40" height="32" rx="10" /><circle className="w" cx="24" cy="29" r="5" /><circle className="w" cx="40" cy="29" r="5" /><circle className="s-fill" cx="24" cy="29" r="2" /><circle className="s-fill" cx="40" cy="29" r="2" /><path className="k" d="M26 39q6 5 12 0" />
    <rect className="b" x="14" y="50" width="12" height="9" rx="3" /><rect className="c" x="28" y="50" width="12" height="9" rx="3" /><rect className="w s" x="42" y="50" width="9" height="9" rx="3" />
  </>,
  'ai-creative-coding-teens': <>
    <path className="s" d="m22 6-8 7 8 7m20-14 8 7-8 7m-7-16-6 18" />
    <path className="w s" d="M18 28h28c8 0 14 7 14 15s-5 13-11 13c-5 0-6-6-12-6h-10c-6 0-7 6-12 6-6 0-11-5-11-13s6-15 14-15z" />
    <rect className="a" x="14" y="39" width="12" height="4" rx="2" /><rect className="a" x="18" y="35" width="4" height="12" rx="2" /><Dot x={44} y={37} r={3.2} c="b" /><Dot x={51} y={44} r={3.2} c="c" />
  </>,
};

const GENERIC = <>
  <rect className="a" x="14" y="14" width="36" height="36" rx="9" /><path className="s" d="M24 6v8m16-8v8M24 50v8m16-8v8M6 24h8m-8 16h8m36-16h8m-8 16h8" />
  <path className="w" d="M32 21l2.6 6.4L41 30l-6.4 2.6L32 39l-2.6-6.4L23 30l6.4-2.6z" /><Spark x={52} y={12} k={0.9} c="b" />
</>;

/** The illustration for a course id, or a generic AI glyph for ids without one. Decorative only. */
export function courseArt(id: string, className = ''): ReactNode {
  return <svg className={('ca ' + className).trim()} viewBox="0 0 64 64" aria-hidden="true" focusable="false">{ART[id] ?? GENERIC}</svg>;
}
export function CourseArt({id, className}: {id: string; className?: string}) { return <>{courseArt(id, className)}</>; }
export const COURSE_ART_IDS = Object.keys(ART);
