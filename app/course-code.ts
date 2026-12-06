/** A short, id-like code for a course, derived from its id: 'python-full-stack-genai' becomes 'PY-FS', 'adv-da-201' stays 'ADV-DA-201'. Display only. */
export function courseCode(id: string): string {
  if (/^[a-z]{2,4}-[a-z]{2,3}-\d+$/.test(id)) return id.toUpperCase();
  const w = id.split('-').filter(Boolean);
  if (!w.length) return '';
  return [w[0].slice(0, 2), ...w.slice(1, 3).map(x => x[0])].join('').replace(/^(..)(.+)$/, '$1-$2').toUpperCase();
}
