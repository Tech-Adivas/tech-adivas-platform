import {NextRequest,NextResponse} from 'next/server';
import {PUBLIC_HIDDEN} from './lib/taxonomy';
import {networkKey} from '@tech-adivas-tass/platform-kit/lib/network';
import {automatedAgent,filtersPath,overPageRate} from './lib/bot-filter';
import {moduleVideosEnabled,isVideoAddress,isVideoPage,videoPolicy} from './lib/features';
// Pages the school site no longer has, and where each one now goes. Audience pages keep their audience filter on the course list.
const AUDIENCE_OF:Record<string,string>={college:'college',career:'college',work:'professional',restart:'professional',business:'professional','my-child':'school'};
const RETIRED_ROUTES=new Set(['data-analytics-bi','workplace-ai','ai-digital-explorer-kids','school-ai-coding']);
function retiredSchoolPage(path:string):string|null{
 const p=path.length>1?path.replace(/\/+$/,''):path;
 if(p==='/school/career')return '/school/path';
 if(p==='/school/challenge')return '/school/diagnostic';   // the Skill Challenge and the diagnostic are one entry flow
 if(p==='/school/placements')return '/school';   // the Careers page is retired: ADIVAS does not offer placement
 if(p==='/school/ai-pathways')return '/school/courses?group=ai';
 if(p==='/school/for')return '/school/courses';
 const f=p.match(/^\/school\/for\/([^/]+)$/);
 if(f){let slug=f[1];try{slug=decodeURIComponent(slug)}catch{}const tier=AUDIENCE_OF[slug];return tier?'/school/courses?audience='+tier:'/school/courses'}
 const r=p.match(/^\/school\/routes\/([^/]+)$/);
 if(r){let id=r[1];try{id=decodeURIComponent(id)}catch{}if(RETIRED_ROUTES.has(id))return '/school/routes'}
 return null;
}
// The public certificate page /verify/<code> is rate-limited per visitor address exactly like the JSON check (/api/certs?code=): the same counter and the same limits.
// Over the limit the visitor gets a plain 429 (no page, no detail). A database that cannot be reached never blocks the page.
const VERIFY_PAGE=/^\/verify\/[^/]+\/?$/;
export async function verifyPageGate(request:Request,limitedFn?:(key:string,max:number,windowMs:number)=>Promise<boolean>):Promise<NextResponse|null>{
 try{
  const limited=limitedFn??(await import('@tech-adivas-tass/platform-kit/lib/security')).limited,ip=networkKey(request);
  if(await limited('verify:'+ip,ip==='gateway'?600:60,3600000))return new NextResponse('Too many checks. Please try again later.',{status:429,headers:{'Content-Type':'text/plain; charset=utf-8','Retry-After':'3600','Cache-Control':'no-store'}});
 }catch{/* limiter unavailable: the page still answers */}
 return null;
}
// Optional separate Cloud Run services share an image, with distinct route surfaces.
export function proxy(request:NextRequest):NextResponse|Promise<NextResponse>{
 const path=request.nextUrl.pathname,surface=process.env.APP_SURFACE;
 if(surface==='finance'){
  if(path==='/')return NextResponse.rewrite(new URL('/finance',request.url));
  if(!['/finance','/api/cashflow','/api/finance-login','/api/health','/robots.txt'].includes(path))return new NextResponse('Not found',{status:404});
 }
 // Automated page fetching: scraping libraries and empty user-agents get a plain 403, and a visitor who loads pages faster than a person can read gets a 429.
 // Search engines, link previews and AI answer engines are always allowed. Turn off with BOT_FILTER=off.
 if(process.env.BOT_FILTER!=='off'&&filtersPath(path,request.method)){
  if(automatedAgent(request.headers.get('user-agent')))return new NextResponse('Automated access to these pages is not allowed. Please use a web browser, or contact us for a data request.',{status:403,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
  if(overPageRate(networkKey(request)))return new NextResponse('Too many page requests. Please slow down and try again in a minute.',{status:429,headers:{'Content-Type':'text/plain; charset=utf-8','Retry-After':'60','Cache-Control':'no-store'}});
 }
 // Module videos ship dark: until MODULE_VIDEOS_ENABLED is on, their API and staff screen do not exist (404) on any site.
 const videos=moduleVideosEnabled();
 if(!videos&&isVideoAddress(path))return new NextResponse('Not found',{status:404});
 const redirect=(origin:string|undefined,target:string)=>origin?NextResponse.redirect(new URL(target,origin)):new NextResponse('This website section is unavailable.',{status:404});
 // One address per site: the corporate site answers on www.techadivas.com only (CANONICAL_URL); the bare domain redirects there permanently, so search engines never see two copies.
 const canonical=process.env.CANONICAL_URL,host=(request.headers.get('host')||'').toLowerCase().split(':')[0];
 if(canonical&&['GET','HEAD'].includes(request.method)){try{const want=new URL(canonical).host.toLowerCase();if(host&&host!==want&&!/^(localhost|127\.0\.0\.1|.*\.run\.app)$/.test(host)&&(host===want.replace(/^www\./,'')||'www.'+host===want))return NextResponse.redirect(new URL(path+request.nextUrl.search,canonical),308)}catch{}}
 // The TCPS site is separate from the ADIVAS school site: it answers only its own pages (and the enquiry API), and no other site answers /tcps.
 if(surface==='tcps'){
  // One address per page: the home page is '/', so '/tcps' (its internal path) permanently redirects there.
  if(path==='/tcps')return NextResponse.redirect(new URL('/'+request.nextUrl.search,canonical||request.url),308);
  if(path==='/')return NextResponse.rewrite(new URL('/tcps',request.url));
  // TCPS has its own icon (no ADIVAS logo): the icon addresses are answered by app/tcps/icon.
  if(path==='/icon.png'||path==='/apple-icon.png')return NextResponse.rewrite(new URL('/tcps/icon',request.url));
  // The only API on this site is the enquiry form (POST) and the health check. Staff actions on /api/leads, /api/verify and /api/e are not offered here.
  const own=path.startsWith('/tcps/')||path==='/sitemap.xml'||path==='/robots.txt'||path==='/opengraph-image'||(path==='/api/leads'&&request.method==='POST')||(path==='/api/health'&&['GET','HEAD'].includes(request.method));
  if(!own)return new NextResponse('This website section is unavailable.',{status:404});
 }else if((surface==='education'||surface==='engineering')&&(path==='/tcps'||path.startsWith('/tcps/')))return new NextResponse('This website section is unavailable.',{status:404});
 if(surface==='engineering'){
  if(['/api/cashflow','/api/lms','/api/fees','/api/commercial','/api/courses','/api/leads','/api/desk','/api/audit','/api/question-coverage','/api/quiz','/api/learn','/api/ops','/api/certs','/api/files','/api/parent','/api/guardians','/api/studio','/api/notifications','/api/tutor','/api/interview','/api/outbox','/api/announcements','/api/ai','/api/profile','/api/exports','/api/verify','/api/work','/api/admissions','/api/calendar','/api/messaging','/api/video'].some(p=>path===p||path.startsWith(p+'/')))return new NextResponse('Not found',{status:404});
  if(path==='/finance'||path.startsWith('/finance/'))return new NextResponse('Not found',{status:404});
  if(path.startsWith('/school')||path.startsWith('/trainer')||path.startsWith('/parent')||path.startsWith('/verify')||path==='/learn'||path.startsWith('/learn/')||path==='/admin'||path.startsWith('/admin/'))return redirect(process.env.EDUCATION_URL,path+request.nextUrl.search);
 }
 if(surface==='education'){
  // The school site teaches AI and full-stack only. Every address of a course it does not show (page, curriculum, share image, anything below it) goes to the course list permanently; unknown ids stay a plain 404.
  const hid=path.match(/^\/school\/courses\/([^/]+)(?:\/.*)?$/);
  if(hid){let id=hid[1];try{id=decodeURIComponent(id)}catch{}if(PUBLIC_HIDDEN.has(id))return NextResponse.redirect(new URL('/school/courses',canonical||request.url),308)}
  // Retired and merged pages go permanently to the closest live page (old links, emails and search results keep working). The query string is not carried over.
  const gone=retiredSchoolPage(path);
  if(gone)return NextResponse.redirect(new URL(gone,canonical||request.url),308);
  if(path==='/')return NextResponse.rewrite(new URL('/school',request.url));   // the bare address shows the home page itself (readers that do not follow redirects see content); its canonical address stays /school
  if(path==='/engineering')return redirect(process.env.ENGINEERING_URL,'/');
  if(path==='/services'||path.startsWith('/services/')||path==='/contact'||path==='/readiness'||path==='/privacy'||path==='/terms')return redirect(process.env.ENGINEERING_URL,path+request.nextUrl.search);
 }
 if(surface!=='engineering'&&surface!=='tcps'&&['GET','HEAD'].includes(request.method)&&VERIFY_PAGE.test(path))return verifyPageGate(request).then(r=>r??NextResponse.next());
 // The YouTube player is allowed on the learner course page and the staff video screen only, and only while the feature is on.
 if(videos&&surface!=='engineering'&&surface!=='tcps'&&isVideoPage(path)){const r=NextResponse.next();r.headers.set('Content-Security-Policy',videoPolicy());return r}
 return NextResponse.next();
}
export const config={matcher:['/((?!_next/static|_next/image|favicon.ico|brand/|fonts/).*)']};
