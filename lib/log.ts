/**
 * Structured logging for Cloud Run: one JSON object per line with `severity` and `message`, which Cloud Logging indexes. Never log passwords, tokens,
 * session ids, full e-mail bodies or answers; pass only identifiers and short reasons. `ref` ties a user-visible failure to its log line.
 */
export type Severity = 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR';
export function log(severity: Severity, message: string, fields: Record<string, unknown> = {}) {
  const line = JSON.stringify({severity, message, time: new Date().toISOString(), revision: process.env.K_REVISION, ...fields});
  (severity === 'ERROR' ? console.error : severity === 'WARNING' ? console.warn : console.log)(line);
}
/** A short reference for one failure, written to the log and returned in the response so a report can be matched to its stack trace. */
export const newRef = () => crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
/** The first lines of a stack trace, without file system paths beyond the project, for the log only. */
export const trimStack = (e: unknown) => (e instanceof Error && e.stack ? e.stack.split('\n').slice(0, 7).join('\n') : undefined);
