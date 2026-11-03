// Email is untrusted evidence. This parser suggests fields; it never posts money or follows links.
export function suggestEmail({subject='',body='',receivedAt}){
 const text=(subject+'\n'+body).slice(0,20000),matches=[...text.matchAll(/(?:INR|Rs\.?|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)(?![\d.])/gi)];
 const amounts=[...new Set(matches.map(m=>{const raw=m[1].replaceAll(',','');const [a,b='']=raw.split('.');const n=BigInt(a)*100n+BigInt(b.padEnd(2,'0'));return n>0n&&n<=9000000000000n?String(n):null;}).filter(Boolean))];
 const debit=/\b(debited|paid|payment successful|spent)\b/i.test(text),credit=/\b(credited|received)\b/i.test(text);
 const invoice=/\b(invoice|amount due|payment due|bill due|failed|declined|reversed|refund|OTP|one.time.password)\b/i.test(text);
 return {amountPaise:amounts.length===1?Number(amounts[0]):null,kind:!invoice&&debit!==credit?(debit?'payment':'receipt'):null,
 date:receivedAt?new Date(receivedAt).toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'}):null,
 reference:(text.match(/\b(?:UTR|transaction (?:id|reference)|ref(?:erence)?(?: no)?)[\s:#.-]+([A-Z0-9-]{6,80})\b/i)||[])[1]||'',
 needsReview:true,note:invoice?'Check whether money moved. Bills and failed payments are not cash entries.':amounts.length!==1?'Check the amount against the source email.':'Check the amount, account and payment date before saving.'};
}
export function gmailMessage(message){
 const headers=message.payload?.headers||[],header=n=>headers.find(h=>h.name.toLowerCase()===n.toLowerCase())?.value||'';
 function plain(p){if(p.mimeType==='text/plain'&&p.body?.data)return Buffer.from(p.body.data,'base64url').toString('utf8');return (p.parts||[]).map(plain).filter(Boolean).join('\n');}
 return {messageId:message.id,sender:header('From'),subject:header('Subject'),receivedAt:new Date(Number(message.internalDate)).toISOString(),body:plain(message.payload||{})||message.snippet||''};
}
