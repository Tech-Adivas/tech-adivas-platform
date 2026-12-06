import {supportsPlatformOwner} from '@tech-adivas-tass/platform-kit/lib/platform';
import {staffIdentity} from '@tech-adivas-tass/platform-kit/lib/security';
import {chatGPTSignInPath} from '../chatgpt-auth';
import {Admin} from './panel';
export const dynamic='force-dynamic';
export const metadata={title:{absolute:'ADIVAS · Staff Workspace'},robots:{index:false,follow:false}};
export default async function Page(){const staff=await staffIdentity();if(!staff)return <main id="main" className="admin-access"><span className="eyebrow">ADIVAS / STAFF WORKSPACE</span><h1>Staff sign-in required.</h1><p>Use the staff account provided by the institute. We will bring you back to this page afterwards.</p><a className="button primary" href="/learn?next=/admin">Staff email sign-in ↗</a>{supportsPlatformOwner&&<p className="form-note"><a href={chatGPTSignInPath('/admin')} target="_top">Sites owner sign-in ↗</a></p>}</main>;return <Admin/>;}
