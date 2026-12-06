/**
 * The client network used for per-IP rate limits. Off ('gateway', one shared bucket) unless TRUSTED_PROXY_HOPS is set.
 * Behind the Google load balancer (ingress is restricted to it) X-Forwarded-For ends with "<client>,<load balancer>", so the
 * client is the 2nd entry from the end (TRUSTED_PROXY_HOPS=2). Entries before that are client-supplied and ignored.
 * IPv6 addresses are grouped by /64, since one household or phone usually holds a whole /64.
 */
export const networkKey=(request:Request)=>{
 const hops=Number(process.env.TRUSTED_PROXY_HOPS||0);if(!Number.isInteger(hops)||hops<1||hops>5)return 'gateway';
 const parts=(request.headers.get('x-forwarded-for')||'').split(',').map(x=>x.trim()).filter(Boolean),ip=parts[parts.length-hops]||'';
 if(/^\d{1,3}(\.\d{1,3}){3}$/.test(ip))return ip;
 if(/^[0-9a-f:]+$/i.test(ip)&&ip.includes(':'))return ip.toLowerCase().split(':').slice(0,4).join(':')+'::/64';
 return 'gateway';
};
