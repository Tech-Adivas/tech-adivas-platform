export class ApiError extends Error {constructor(message:string,public status:number){super(message)}}
export async function requestJSON(path:string,body?:unknown):Promise<any>{
  let response:Response;
  try{response=await fetch(path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'})}catch{throw new ApiError('Connection interrupted. Check your connection and try again.',0)}
  const result:any=await response.json().catch(()=>null);
  if(!response.ok||!result)throw new ApiError(result?.error||'The service is temporarily unavailable. Please try again.',response.status);
  return result;
}
