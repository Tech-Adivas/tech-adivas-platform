const headers=[
 {key:'X-Content-Type-Options',value:'nosniff'},
 {key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},
 {key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=()'},
 {key:'X-Frame-Options',value:'DENY'},
 {key:'Strict-Transport-Security',value:'max-age=31536000'},
 {key:'Content-Security-Policy',value:"default-src 'self'; script-src 'self' 'unsafe-inline'"+(process.env.NODE_ENV==='production'?'':" 'unsafe-eval'")+"; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"}
];
export default {output:'standalone',agentRules:false,outputFileTracingRoot:process.cwd(),poweredByHeader:false,serverExternalPackages:['pg'],async headers(){return [{source:'/:path*',headers}]}};
