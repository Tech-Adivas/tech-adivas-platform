import {supportsPlatformOwner} from '@/lib/platform';
import {staffIdentity} from '@/lib/security';
import {chatGPTSignInPath} from '../chatgpt-auth';
import {Admin} from './panel';
import {EducationHeader,EducationFooter} from '../education';
export const dynamic='force-dynamic';
export const metadata={title:{absolute:'ADIVAS · Staff Workspace'},robots:{index:false,follow:false}};
export default async function Page(){const staff=await staffIdentity();if(!staff)return <><EducationHeader/><main id="main" className="wrap admin-access"><span className="eyebrow">ADIVAS / STAFF WORKSPACE</span><h1>The right access.<br/><span>A clear responsibility.</span></h1><p>Administrators, trainers and counsellors have different permissions. Use the staff account provided by the institute.</p><a className="button primary" href="/learn">Staff email sign-in ↗</a>{supportsPlatformOwner&&<p className="form-note"><a href={chatGPTSignInPath('/admin')} target="_top">Sites owner sign-in ↗</a></p>}</main><EducationFooter/></>;return <Admin/>;}
