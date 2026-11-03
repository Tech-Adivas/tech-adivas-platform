import {Pool} from 'pg';
import {exportStep} from '../lib/cashflow-export.mjs';
const pool=new Pool({max:1,options:'-c statement_timeout=60000'});
try{const client=await pool.connect();try{await client.query('DELETE FROM finance_export_jobs WHERE expires_at<now()');for(let i=0;i<10000;i++)if(!await exportStep(client))break;}finally{client.release();}}catch(e){console.error('Finance export worker failed; its last chunk was rolled back.');process.exitCode=1;}finally{await pool.end();}
