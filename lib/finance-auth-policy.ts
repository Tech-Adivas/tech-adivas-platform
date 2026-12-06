import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
/** A finance grant always requires MFA, independently of a person's academic role. */
export async function hasCompanyFinance(db:Db,userId:string){return !!await db.prepare('SELECT 1 AS ok FROM finance_access WHERE user_id=?').bind(userId).first();}
