import {businessIdentity,currentStudent} from '@tech-adivas-tass/platform-kit/lib/security';
import {supportsPlatformOwner} from '@tech-adivas-tass/platform-kit/lib/platform';
import {Header,Footer} from '@/app/components';
import {chatGPTSignInPath} from '@/app/chatgpt-auth';
import {BusinessInbox,BusinessAccess} from './panel';
export const dynamic='force-dynamic';
export const metadata={title:'Business enquiries',robots:{index:false,follow:false}};
export default async function Page(){
 const owner=await businessIdentity();
 if(owner)return <><Header/><BusinessInbox emailAccount={!supportsPlatformOwner}/><Footer/></>;
 if(!supportsPlatformOwner&&process.env.APP_SURFACE==='engineering'){
  const account=await currentStudent();
  return <><Header/><BusinessAccess temporary={!!account&&account.role==='admin'&&!!account.must_change}/><Footer/></>;
 }
 return <><Header/><main id="main" className="wrap business-inbox"><span className="eyebrow">TECH ADIVAS / COMPANY WORKSPACE</span><h1>Business enquiries.</h1><p>Sign in with the company owner account to review project enquiries.</p>{supportsPlatformOwner?<div className="business-access"><a className="button primary" target="_top" href={chatGPTSignInPath('/business/enquiries')}>Company owner sign-in ↗</a></div>:<p>This workspace is available on the engineering website.</p>}</main><Footer/></>;
}
