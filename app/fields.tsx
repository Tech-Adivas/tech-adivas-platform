'use client';
/** Inline field messages. A form keeps `errors` ({field: message}); each input shows its own message and is marked invalid for assistive technology. */
export const fieldId = (form: string, name: string) => `${form}-${name}-err`;
export const aria = (id: string, error?: string) => ({'aria-invalid': error ? (true as const) : undefined, 'aria-describedby': error ? id : undefined});
export function FieldError({id, error}: {id: string; error?: string}) {
  return error ? <small id={id} className="fld-err" role="alert">{error}</small> : null;
}
/** Pulls per-field messages out of an API error body ({error, fields}); an empty object when the server gave none. */
export const serverFields = (j: unknown): Record<string, string> => (j && typeof j === 'object' && (j as any).fields && typeof (j as any).fields === 'object' ? (j as any).fields : {});
