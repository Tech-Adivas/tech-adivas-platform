import {Pool,types,type PoolClient} from 'pg';
// Millisecond timestamps and small counts remain safe JavaScript integers.
types.setTypeParser(20,value=>{const n=Number(value);if(!Number.isSafeInteger(n))throw new Error('Integer outside application range');return n});
let pool:Pool|undefined;
function connection(){
 if(!pool){const host=process.env.PGHOST;if(!host||!process.env.PGUSER||!process.env.PGDATABASE||!process.env.PGPASSWORD)throw new Error('Database configuration missing');
  pool=new Pool({host,user:process.env.PGUSER,database:process.env.PGDATABASE,password:process.env.PGPASSWORD,max:Math.min(10,Math.max(1,Number(process.env.PG_POOL_SIZE)||5)),connectionTimeoutMillis:10000,idleTimeoutMillis:30000,options:'-c statement_timeout=15000'});
  pool.on('error',()=>console.error('Database pool connection error'));
 }
 return pool;
}
// Application SQL uses ? placeholders outside literals. No string interpolation is used for values.
export function parameterise(sql:string){let count=0;return sql.replace(/'(?:''|[^'])*'|"(?:""|[^"])*"|\?/g,m=>m==='?'?'$'+(++count):m)}
class Statement {
 constructor(readonly sql:string,readonly values:unknown[]=[]){ }
 bind(...values:unknown[]){return new Statement(this.sql,values)}
 async execute(client?:PoolClient){return (client||connection()).query(parameterise(this.sql),this.values)}
 async first<T=Record<string,unknown>>(column?:string):Promise<T|null>{const r=await this.execute();return (column?r.rows[0]?.[column]:r.rows[0])??null}
 async all<T=Record<string,unknown>>():Promise<{results:T[]}>{return {results:(await this.execute()).rows}}
 async run(){const r=await this.execute();return {meta:{changes:r.rowCount||0},success:true}}
}
const adapter={prepare:(sql:string)=>new Statement(sql),async batch(statements:Statement[]){const client=await connection().connect();try{await client.query('BEGIN');const out=[];for(const s of statements){const r=await s.execute(client);out.push({meta:{changes:r.rowCount||0},success:true})}await client.query('COMMIT');return out}catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}}};
export const database=()=>adapter;
// Never trust ChatGPT / Cloudflare / client-supplied identity headers on Cloud Run.
export const platformOwner=async()=>false;
export const supportsPlatformOwner=false;
export const passwordIterations=600000;
// Cloud Armor owns trusted per-IP limits; forwarded client headers cannot vary this app quota.
export const networkKey=(_request:Request)=>'gateway';
