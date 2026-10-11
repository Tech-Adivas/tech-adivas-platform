import {supportsPlatformOwner} from '@/lib/platform';
import {staffIdentity} from '@/lib/security';
import {chatGPTSignInPath} from '../chatgpt-auth';
import {Admin} from './panel';
import {EducationHeader,EducationFooter} from '../education';
export const dynamic='force-dynamic';
export const metadata={title:{absolute:'ADIVAS · Admin & Staff Dashboard'},icons:{icon:"/favicon.svg"},robots:{index:false,follow:false}};
export default async function Page(){const staff=await staffIdentity();if(!staff)return <><EducationHeader/><main id="main" className="wrap admin-access"><span className="eyebrow">ADIVAS / ADMIN & STAFF DASHBOARDS</span><h1>The right access.<br/><span>A clear responsibility.</span></h1><p>This dashboard is restricted to Admin and assigned Staff. Students use their own learning dashboard. Sign in with your institute account.</p><a className="button primary" href="/learn">Institute sign-in ↗</a><p><a className="text-link" href="/school/access">Understand access and roles ↗</a></p>{supportsPlatformOwner&&<p className="form-note"><a href={chatGPTSignInPath('/admin')} target="_top">Sites owner sign-in ↗</a></p>}</main><EducationFooter/></>;return <Admin/>;}
