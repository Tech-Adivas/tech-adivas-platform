import {Pool} from 'pg';
import {exportStep} from '../lib/cashflow-export.mjs';
const pool=new Pool({max:1,options:'-c statement_timeout=60000'});
const budget=Number(process.env.FINANCE_EXPORT_RUN_MS??45000);
try{if(!Number.isInteger(budget)||budget<1000||budget>3600000)throw new Error('FINANCE_EXPORT_RUN_MS must be from 1000 to 3600000');const client=await pool.connect();try{await client.query('DELETE FROM finance_export_jobs WHERE expires_at<now()');const until=Date.now()+budget;while(Date.now()<until)if(!await exportStep(client))break;}finally{client.release();}}catch(e){console.error('Finance export worker failed; its last chunk was rolled back. Check worker settings and database logs.');process.exitCode=1;}finally{await pool.end();}
