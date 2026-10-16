// Prints the current authenticator code for a local demo account:  npm run totp -- admin@adivas.test
import {readFileSync} from 'node:fs';
import {loadLib} from '../tests/load-ts.mjs';
const email = (process.argv[2] || '').toLowerCase();
const file = JSON.parse(readFileSync('.local/test-credentials.json', 'utf8'));
const acct = file.accounts.find(a => a.email.toLowerCase() === email);
if (!acct) { console.error('No such demo account. Known: ' + file.accounts.map(a => a.email).join(', ')); process.exit(1); }
if (!acct.secret) { console.error(acct.email + ' does not use an authenticator.'); process.exit(1); }
const mfa = await (await loadLib(['rbac', 'passwords', 'mfa']))('mfa');
const step = mfa.timeStep(Date.now());
console.log(mfa.hotp(mfa.base32Decode(acct.secret), step), `(valid for about ${30 - (Math.floor(Date.now() / 1000) % 30)} more seconds)`);
