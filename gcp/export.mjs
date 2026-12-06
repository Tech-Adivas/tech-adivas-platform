import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const target=resolve(process.argv[2]||'outputs/gcp-source');
if(target===resolve('.'))throw new Error('Choose a separate export directory');
await mkdir(target,{recursive:true});
for(const folder of ['app','lib','public'])await cp(folder,join(target,folder),{recursive:true});
await cp('gcp',join(target,'gcp'),{recursive:true});
await cp('docs',join(target,'docs'),{recursive:true});
await writeFile(join(target,'lib/platform.ts'),await readFile('gcp/postgres-adapter.ts.in','utf8'));
// The live proxy and config are exported as they are (including the TCPS surface rules); there are no second copies to drift.
await cp('next.config.mjs',join(target,'next.config.mjs'));
await cp('proxy.ts',join(target,'proxy.ts'));
await cp('gcp/Dockerfile',join(target,'Dockerfile'));
await cp('gcp/.dockerignore',join(target,'.dockerignore'));
await cp('pnpm-workspace.yaml',join(target,'pnpm-workspace.yaml'));
const root=JSON.parse(await readFile('package.json','utf8'));
for(const k of ['next','react','react-dom','lucide-react','pg'])root.dependencies[k]=JSON.parse(await readFile('node_modules/'+k+'/package.json','utf8')).version;
for(const k of ['typescript','@types/node','@types/react','@types/react-dom','@types/pg'])root.devDependencies[k]=JSON.parse(await readFile('node_modules/'+k+'/package.json','utf8')).version;
const pkg={name:'adivas-lms',version:'1.0.0',private:true,type:'module',packageManager:'pnpm@11.25.0',engines:{node:'>=24'},scripts:{build:'next build --webpack',start:'next start -H 0.0.0.0 -p 8080',migrate:'node gcp/scripts/db-job.mjs migrate',bootstrap:'node gcp/scripts/db-job.mjs bootstrap-admin',cleanup:'node gcp/scripts/db-job.mjs cleanup'},dependencies:Object.fromEntries(['next','react','react-dom','lucide-react','pg'].map(k=>[k,root.dependencies[k]])),devDependencies:Object.fromEntries(['typescript','@types/node','@types/react','@types/react-dom','@types/pg'].map(k=>[k,root.devDependencies[k]]))};
if(Object.values(pkg.dependencies).some(x=>!x)||Object.values(pkg.devDependencies).some(x=>!x))throw new Error('Install the PostgreSQL packages before exporting');
await writeFile(join(target,'package.json'),JSON.stringify(pkg,null,2)+'\n');
try{await cp('gcp/pnpm-lock.yaml',join(target,'pnpm-lock.yaml'))}catch(e){if(e.code!=='ENOENT')throw e}
const ts=JSON.parse(await readFile('tsconfig.json','utf8'));ts.compilerOptions.types=['node'];ts.exclude=['node_modules','gcp'];await writeFile(join(target,'tsconfig.json'),JSON.stringify(ts,null,2)+'\n');
await writeFile(join(target,'next-env.d.ts'),'/// <reference types="next" />\n/// <reference types="next/image-types/global" />\n');
// Sites connector scaffolding is outside the authored LMS. It requires the Worker runtime and is not exported.
const {rm}=await import('node:fs/promises');
for(const file of ['connector-errors.mts','connectors.ts','connector-context.ts','connector-contract.mts','connector-preview.d.ts','utils.ts'])await rm(join(target,'lib',file),{force:true});
console.log('GCP source exported to '+target);
