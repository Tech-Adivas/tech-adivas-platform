import {NextRequest,NextResponse} from 'next/server';
// Optional separate Cloud Run services share an image, with distinct route surfaces.
export function proxy(request:NextRequest){
 const path=request.nextUrl.pathname,surface=process.env.APP_SURFACE;
 const redirect=(origin:string|undefined,target:string)=>origin?NextResponse.redirect(new URL(target,origin)):new NextResponse('This website section is unavailable.',{status:404});
 // One address per site: the corporate site answers on www.techadivas.com only (CANONICAL_URL); the bare domain redirects there permanently, so search engines never see two copies.
 const canonical=process.env.CANONICAL_URL,host=(request.headers.get('host')||'').toLowerCase().split(':')[0];
 if(canonical&&['GET','HEAD'].includes(request.method)){try{const want=new URL(canonical).host.toLowerCase();if(host&&host!==want&&!/^(localhost|127\.0\.0\.1|.*\.run\.app)$/.test(host)&&(host===want.replace(/^www\./,'')||'www.'+host===want))return NextResponse.redirect(new URL(path+request.nextUrl.search,canonical),308)}catch{}}
 if(surface==='engineering'){
  if(['/api/lms','/api/recruiter','/api/fees','/api/leads','/api/desk','/api/audit','/api/question-coverage','/api/quiz','/api/learn','/api/ops','/api/certs','/api/files','/api/parent','/api/guardians','/api/studio','/api/notifications','/api/tutor','/api/interview','/api/passport','/api/placement','/api/outbox','/api/announcements','/api/ai','/api/profile','/api/exports','/api/verify'].some(p=>path===p||path.startsWith(p+'/')))return new NextResponse('Not found',{status:404});
  if(path.startsWith('/school')||path.startsWith('/trainer')||path.startsWith('/recruiter')||path.startsWith('/parent')||path.startsWith('/verify')||path==='/learn'||path.startsWith('/learn/')||path==='/admin'||path.startsWith('/admin/'))return redirect(process.env.EDUCATION_URL,path+request.nextUrl.search);
 }
 if(surface==='education'){
  if(path==='/')return NextResponse.redirect(new URL('/school',request.url));
  if(path==='/engineering')return redirect(process.env.ENGINEERING_URL,'/');
  if(path==='/services'||path.startsWith('/services/')||path==='/contact'||path==='/readiness'||path==='/privacy')return redirect(process.env.ENGINEERING_URL,path+request.nextUrl.search);
 }
 return NextResponse.next();
}
export const config={matcher:['/((?!_next/static|_next/image|favicon.ico|brand/|fonts/).*)']};
