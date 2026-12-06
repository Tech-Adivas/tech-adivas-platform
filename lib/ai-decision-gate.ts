export const AI_TRACES=[
  {id:'supported',label:'Supported request',request:'Summarise the approved support policy.',access:true,evidence:true},
  {id:'unverified',label:'Missing evidence',request:'Promise that every issue will be fixed in one hour.',access:true,evidence:false},
  {id:'restricted',label:'Restricted information',request:'Include records outside this user’s access.',access:false,evidence:true},
] as const;
export function decisionGate(access:boolean,evidence:boolean){
  if(!access)return {tone:'blocked',title:'Stop before generation.',detail:'The request exceeds the user’s access. Restricted information is not passed to the model.',stages:['Defined','Blocked','Not reached','Not reached']};
  if(!evidence)return {tone:'review',title:'Pause. The claim needs evidence.',detail:'The approved policy does not support a one-hour guarantee. Ask for a source or qualify the answer before proceeding.',stages:['Defined','Allowed','Missing source','Paused']};
  return {tone:'ready',title:'Supported. Still owned by a person.',detail:'An answer can be grounded in the approved policy. A named reviewer checks its scope and wording before action.',stages:['Defined','Allowed','Source found','Human review']};
}
