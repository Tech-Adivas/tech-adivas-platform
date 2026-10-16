import {Denied} from './rbac';

/** A 400 that names the fields at fault, so a form can show each message beside its field. */
export class Invalid extends Denied {
  constructor(public fields: Record<string, string>) { super(400, Object.values(fields)[0] || 'Please check the details and try again.'); }
}
export function assertValid<T extends {ok: boolean}>(r: T): Extract<T, {ok: true}> {
  if (!r.ok) throw new Invalid((r as any).errors);
  return r as Extract<T, {ok: true}>;
}
