// Public entry point for the Tech Adivas platform kit. Product apps import from here or from the lib/ and ui/ subpaths.
export type {Account} from './lib/security';
export {
  database, passwordIterations, sessionTtlMs, currentStudent, switchActiveRole, sessionRecord,
  staffIdentity, sessionActor, isAdmin, limited, businessIdentity,
  randomToken, digest, passwordHash, equalHash,
} from './lib/security';
// Role is defined once, in rbac.ts; security.ts re-exports the same type.
export * from './lib/rbac';
export * from './lib/roles';
export * from './lib/passwords';
export * from './lib/origin';
export * from './lib/validate';
export * from './lib/invite';
export * from './lib/invalid';
export * from './lib/audit-chain';
export * from './lib/concurrency';
export * from './lib/http-client';
export * from './lib/db-types';
export * from './lib/outbox';
export * from './lib/mailer';
export * from './lib/network';
export * from './ui/fields';
export * from './ui/form-marks';
export * from './ui/password-input';
export * from './ui/skeleton';
export * from './ui/error-shield';
