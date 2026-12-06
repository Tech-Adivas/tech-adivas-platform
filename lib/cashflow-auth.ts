import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
/** Consume once, rechecking source MFA, idle expiry, activation and finance grant atomically. */
export async function consumeLogin(db:Db,codeHash:string,stateHash:string,sessionHash:string,now:number){
 return await db.prepare(`WITH used AS (DELETE FROM finance_login_codes WHERE code_hash=? AND state_hash=? AND expires>? RETURNING source_session),
  fresh AS (INSERT INTO sessions(hash,student_id,expires,mfa_ok,last_seen,active_role,mfa_verified_at)
  SELECT ?,s.student_id,least(s.expires,?::bigint),1,?,s.active_role,s.mfa_verified_at FROM used JOIN sessions s ON s.hash=used.source_session
  JOIN students u ON u.id=s.student_id JOIN finance_access f ON f.user_id=u.id
  WHERE s.expires>? AND s.mfa_ok=1 AND s.mfa_verified_at IS NOT NULL AND s.last_seen>? AND u.active=1 AND u.must_change=0 RETURNING hash) SELECT hash FROM fresh`)
  .bind(codeHash,stateHash,now,sessionHash,now+8*3600000,now,now,now-3600000).first();
}
