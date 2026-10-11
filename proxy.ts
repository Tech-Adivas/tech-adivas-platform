import {NextRequest,NextResponse} from 'next/server';
// Optional separate Cloud Run services share an image, with distinct route surfaces.
export function proxy(request:NextRequest){
 const path=request.nextUrl.pathname,surface=process.env.APP_SURFACE;
 const redirect=(origin:string|undefined,target:string)=>origin?NextResponse.redirect(new URL(target,origin)):new NextResponse('This website section is unavailable.',{status:404});
 if(surface==='engineering'){
  if(path==='/api/lms'||path.startsWith('/api/lms/'))return new NextResponse('Not found',{status:404});
  if(path.startsWith('/school')||path==='/learn'||path.startsWith('/learn/')||path==='/admin'||path.startsWith('/admin/'))return redirect(process.env.EDUCATION_URL,path+request.nextUrl.search);
 }
 if(surface==='education'){
  if(path==='/api/business'||path.startsWith('/api/business/'))return new NextResponse('Not found',{status:404});
  if(path.startsWith('/business'))return redirect(process.env.ENGINEERING_URL,path+request.nextUrl.search);
  if(path==='/')return NextResponse.redirect(new URL('/school',request.url));
  if(path==='/engineering')return redirect(process.env.ENGINEERING_URL,'/');
  if(path==='/services'||path.startsWith('/services/')||path==='/contact'||path==='/privacy')return redirect(process.env.ENGINEERING_URL,path+request.nextUrl.search);
 }
 return NextResponse.next();
}
export const config={matcher:['/((?!_next/static|_next/image|favicon.ico|brand/|fonts/).*)']};
