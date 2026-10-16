/** Original ruled-surface monogram. Deterministic geometry keeps server and client renders identical. */
export type FoldFocus = 'software'|'ai'|'cloud';
export type Point3 = {x:number;y:number;z:number};
const round=(v:number)=>Math.round(v*100)/100;
export function foldPoint(band:number,t:number,v:number,focus:FoldFocus):Point3 {
  const tension=focus==='ai'?1.35:focus==='cloud'?.7:1;
  const s=Math.sin(Math.PI*t), twist=Math.sin(Math.PI*(t*1.15+band*.4));
  let x=0,y=0,z=0,dx=0,dy=0;
  if(band===0){x=-155+150*t;y=170-345*t;z=45*s*tension;dx=345;dy=150;}
  else if(band===1){x=-5+165*t;y=-175+345*t;z=-35+70*s*tension;dx=-345;dy=165;}
  else{x=-96+201*t;y=45-22*s;z=65*s*tension+12;dx=0;dy=201;}
  const norm=Math.hypot(dx,dy),width=band===2?29:39;
  const angle=twist*.65*tension;
  return {x:x+dx/norm*v*width*Math.cos(angle),y:y+dy/norm*v*width*Math.cos(angle),z:z+v*width*Math.sin(angle)+Math.cos(v*Math.PI/2)*15*s};
}
export function projectFold(p:Point3){return {x:round(294+p.x+p.z*.52),y:round(260+p.y*.82-p.z*.42)};}
export function foldPath(band:number,v:number,focus:FoldFocus){return Array.from({length:49},(_,i)=>{const p=projectFold(foldPoint(band,i/48,v,focus));return `${i?'L':'M'}${p.x},${p.y}`}).join(' ');}
export function foldFaces(focus:FoldFocus){
  const faces:{id:string;points:string;depth:number;fill:string;band:number}[]=[];
  for(let band=0;band<3;band++)for(let i=0;i<36;i++)for(let j=0;j<6;j++){
    const t=i/36,v=-1+j/3,pts=[foldPoint(band,t,v,focus),foldPoint(band,(i+1)/36,v,focus),foldPoint(band,(i+1)/36,v+1/3,focus),foldPoint(band,t,v+1/3,focus)];
    const shade=Math.round(13*Math.sin(t*Math.PI)-18*Math.abs(v)+j*2),base=band===0?[216,213,203]:band===1?[49,61,70]:[208,39,33];
    faces.push({id:`${band}-${i}-${j}`,band,depth:pts.reduce((n,p)=>n+p.z,0)/4,points:pts.map(p=>{const a=projectFold(p);return `${a.x},${a.y}`}).join(' '),fill:`rgb(${base.map(n=>Math.max(0,Math.min(255,n+shade))).join(',')})`});
  }
  return faces.sort((a,b)=>a.depth-b.depth);
}
