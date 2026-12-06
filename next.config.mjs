// One policy for every page. Module videos (YouTube, privacy-enhanced domain) are allowed on the signed-in learner course page and the staff video screen only, and only while MODULE_VIDEOS_ENABLED is on:
// proxy.ts then sends csp(true) (as lib/features.ts videoPolicy) on those pages. The static headers below never include YouTube, so the feature ships dark.
export const csp=(video=false)=>"default-src 'self'; script-src 'self' 'unsafe-inline'"+(process.env.NODE_ENV==='production'?'':" 'unsafe-eval'")+(video?' https://www.youtube.com':'')+"; style-src 'self' 'unsafe-inline'; img-src 'self' data:"+(video?' https://i.ytimg.com':'')+"; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"+(video?"; frame-src https://www.youtube-nocookie.com":'');
export const videoPages=['/learn/course/:id','/admin/videos'];
const headers=[
 {key:'X-Content-Type-Options',value:'nosniff'},
 {key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},
 {key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=()'},
 {key:'X-Frame-Options',value:'DENY'},
 {key:'Strict-Transport-Security',value:'max-age=31536000; includeSubDomains'},
 {key:'Cross-Origin-Opener-Policy',value:'same-origin'},
 {key:'Cross-Origin-Resource-Policy',value:'same-site'},
 {key:'X-Permitted-Cross-Domain-Policies',value:'none'},
 {key:'Content-Security-Policy',value:csp()}
];
// Public marketing pages are identical for every visitor (who is signed in, and any staff-only notes, are fetched by the browser after the page loads), so a shared cache
// such as Cloud CDN may keep them briefly. Browsers always revalidate (max-age=0) so nobody holds old page scripts after a release. Never listed here: sign-in, workspaces,
// /verify/<code>, /passport/<token>, APIs and anything else that differs per person.
const publicCache='public, max-age=0, s-maxage=120, stale-while-revalidate=300';
export const publicPages=['/','/services','/readiness','/contact','/privacy','/terms','/school','/school/learning-paths','/school/courses','/school/courses/:id','/school/how-you-learn','/school/certificates','/school/path','/school/help','/school/contact','/school/privacy','/school/sample','/school/proof','/school/clinic','/school/admissions','/school/programmes','/tcps','/tcps/courses','/tcps/courses/:id','/tcps/contact','/tcps/privacy'];
// The certificate PDF (/api/certs?op=pdf) may be shown inside our own pages (an inline viewer) but nowhere else.
// Downloaded user files (/api/files) get a sandboxing policy so they can never run script in our origin.
export default {distDir:process.env.NEXT_DIST_DIR||'.next',output:'standalone',experimental:{proxyClientMaxBodySize:'30mb'},agentRules:false,outputFileTracingRoot:process.cwd(),poweredByHeader:false,serverExternalPackages:['pg','nodemailer'],transpilePackages:['@tech-adivas-tass/platform-kit'],async redirects(){return [{source:'/school/placements',destination:'/school',permanent:true},{source:'/recruiter',destination:'/school',permanent:true},{source:'/learn/placements',destination:'/learn/home',permanent:true},{source:'/learn/resume',destination:'/learn/home',permanent:true},{source:'/learn/passport',destination:'/learn/home',permanent:true},{source:'/learn/launchpad',destination:'/learn/home',permanent:true},{source:'/admin/placements',destination:'/admin',permanent:true},{source:'/school/courses/complete-beginner-complete-beginner-office-programme',destination:'/school/courses',permanent:true},{source:'/school/courses/ai-content-design',destination:'/school/courses/digital-marketing',permanent:true}]},async headers(){return [{source:'/:path*',headers},...publicPages.map(source=>({source,headers:[{key:'Cache-Control',value:publicCache}]})),{source:'/api/files',headers:[{key:'Content-Security-Policy',value:"default-src 'none'; sandbox"}]},{source:'/api/certs',headers:[{key:'X-Frame-Options',value:'SAMEORIGIN'},{key:'Content-Security-Policy',value:"frame-ancestors 'self'"}]}]}};
