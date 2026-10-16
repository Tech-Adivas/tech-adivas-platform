import puppeteer from 'puppeteer-core';import {readFileSync} from 'node:fs';
const BASE='http://localhost:3112',creds=JSON.parse(readFileSync('.local/test-credentials.json','utf8')).accounts,by=p=>creds.find(a=>a.email.startsWith(p+'@'));
const [,, who, path, out, w='1366', y='0'] = process.argv;
const b=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--no-sandbox']});
const p=await b.newPage();await p.setViewport({width:+w,height:860});await p.emulateMediaFeatures([{name:'prefers-color-scheme',value:'dark'}]);
if(who!=='-'){const a=by(who),r=await fetch(BASE+'/api/portal',{method:'POST',headers:{'Content-Type':'application/json',Origin:BASE},body:JSON.stringify({action:'login',email:a.email,password:a.password})});for(const ck of r.headers.getSetCookie()){const [n,...v]=ck.split(';')[0].split('=');await p.setCookie({name:n,value:v.join('='),url:BASE});}}
await p.goto(BASE+path,{waitUntil:'networkidle2'}).catch(()=>{});await new Promise(r=>setTimeout(r,2500));
await p.evaluate(y=>window.scrollTo(0,+y),y);await new Promise(r=>setTimeout(r,400));
console.log(path,await p.evaluate(()=>document.documentElement.dataset.theme));
await p.screenshot({path:out});await b.close();
