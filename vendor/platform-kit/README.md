# Tech Adivas platform kit (v0.1.0)

Shared building blocks for the Tech Adivas product suite: sign-in and sessions, roles and permissions, audit, database helpers, validation, invitations and plain form controls.

## Use

Products depend on a pinned version, for example `"@tech-adivas-tass/platform-kit": "0.1.0"`.

```ts
import {currentStudent, staffIdentity, requirePermission} from '@tech-adivas-tass/platform-kit';
import {FormMarks} from '@tech-adivas-tass/platform-kit/ui/form-marks';
```

## Contents

- `src/lib/`: server modules (security, rbac, roles, passwords, platform, origin, validate, invite, invalid, audit-chain, concurrency, http-client, db-types, outbox, mailer, network)
- `src/ui/`: form controls and error handling (fields, form-marks, password-input, skeleton, error-shield)

## Not yet included

Navigation, branding and product-specific components (`nav`, `app-bar`, `brand`, `theme-toggle`, `portal-kit`, `ds`, `cutover`) stay in the product repos until they are made configurable.

## Develop

    pnpm install
    pnpm typecheck

## Versioning

Semantic versions. A breaking change to sign-in, roles or audit needs a major version.
