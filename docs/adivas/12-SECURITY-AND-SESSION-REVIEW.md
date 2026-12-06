# Security and session-management review

Reviewed 12 October 2026 against the code and the live sites. "Verified" means a test or a request to the live site showed it.

## Sessions and sign-in
| Area | Finding | Status |
|---|---|---|
| Session token | 256-bit random value; only its SHA-256 hash is stored, so a database leak does not reveal live sessions | Verified |
| Cookie | `HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age` set | Verified (end-to-end test) |
| Fixation | A new token is issued at every sign-in; tokens are never accepted from the client | Verified |
| Lifetime | Staff 8 hours with 1 hour idle timeout; learners and parents 7 days; privileged accounts wait for the second factor for at most 15 minutes | Verified |
| Concurrent sessions | **New:** at most five live sessions per account; a sixth sign-in ends the least recently used | Fixed, tested |
| Logout | Ends the session on the server; the old cookie is useless | Verified |
| Password change or reset | All other sessions of the account are ended | Verified |
| Deactivation | A deactivated account loses its sessions immediately and cannot sign in | Verified |
| Tampering | An altered cookie is refused | Verified |
| Cross-site requests | `SameSite=Strict` plus an Origin check on every JSON request; a request from another website is refused and changes nothing | Verified |
| User enumeration | A wrong password and an unknown account give the same message and no cookie; unknown accounts cost the same hashing time | Verified |
| Password storage | PBKDF2, 600,000 iterations, per-user salt | Existing |
| MFA | Built and tested (QR code set-up, single-use codes, recovery codes, 8 attempts per 15 minutes) but **switched off by decision on 13 Oct 2026**: everyone signs in with email and password only. Turn on with `MFA_REQUIRED=1`; administrator-level roles are then asked to set it up. While it is off, administrator accounts rely on the password and the sign-in limits alone, so choose strong passwords for them. | Verified (when on) |
| Throttling | Per account: 10 failed sign-ins per 15 minutes. Per source address: see "Open items" | Partly |

## Transport and headers (live)
TLS 1.3 with a valid certificate; HTTP redirects to HTTPS; HSTS; `X-Frame-Options: DENY`; `X-Content-Type-Options: nosniff`; strict referrer and permissions policies; a Content-Security-Policy that blocks framing, plugins and third-party connections; API responses are `no-store`.
**New in this release:** HSTS now includes subdomains; `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-site` and `X-Permitted-Cross-Domain-Policies: none`.

## Open items (need a decision or an infrastructure change)
1. **Per-address sign-in throttling.** Behind the load balancer the application cannot see the client address, so its "per address" limit is one shared bucket. A shared bucket lets one attacker lock everyone out, so it was raised from 300 to 3,000 per 15 minutes and the per-account limit remains the real control. The edge policy `adivas-edge` only limits to 600 requests a minute per address overall. **Applied 13 Oct 2026:** Cloud Armor rule 900 on `adivas-edge` throttles `POST /api/portal` and `POST /api/auth` to 30 requests a minute per address (excess answered with HTTP 429). Tested live: a burst of 90 attempts saw 32 blocked at the edge. Trade-off: many people behind one shared network (for example a classroom) share that allowance; raise it with `gcloud compute security-policies rules update 900 --security-policy adivas-edge --rate-limit-threshold-count N` if it ever blocks real users. Remove with `gcloud compute security-policies rules delete 900 --security-policy adivas-edge`.
2. **Content-Security-Policy still allows inline scripts** (`script-src 'unsafe-inline'`), because the framework injects inline bootstrap scripts. Removing it requires nonce-based rendering for every page, which would end static caching. Mitigated by the other restrictions (same-origin connections only, no plugins, no framing), but not eliminated.
3. **Cookie name prefix** (`__Host-`) would add a browser-enforced guarantee that the cookie is host-only. It changes the cookie name everywhere and signs everyone out once; deferred.
4. **Learner session length** is seven days with no idle timeout. Acceptable for a learning site, but shorter is safer on shared computers.
5. **Sign-in events** are not yet recorded or alerted (failed bursts, new-device sign-ins for staff).
