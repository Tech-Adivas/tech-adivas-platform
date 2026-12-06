export const IDEAS = [
  {id:'brand', name:'My clothing brand', label:'Launch a brand', item:'Signature tee', unit:'items', price:'499', quantity:'12', capacity:30, icon:'✦', subject:'digital-business'},
  {id:'campus', name:'My smarter campus', label:'Build a smart campus', item:'Healthy lunch pass', unit:'passes', price:'75', quantity:'20', capacity:40, icon:'▦', subject:'programming'},
  {id:'academy', name:'My cricket academy', label:'Start an academy', item:'Weekend coaching session', unit:'places', price:'350', quantity:'16', capacity:24, icon:'◎', subject:'employability'},
] as const;
export const SKILLS = [
  {name:'Design the experience', why:'Turn an idea into a clear, usable interface.', subject:'cad-design', first:'No coding prerequisite for this introductory trial.'},
  {name:'Build the logic', why:'Use variables, conditions and calculations.', subject:'programming', first:'Start with a Beginner programming course if you have not coded before.'},
  {name:'Read the numbers', why:'Compare quantities and explain the result.', subject:'ai-data', first:'Basic arithmetic; spreadsheet familiarity helps.'},
  {name:'Work responsibly with AI', why:'Write a specific prompt and check its claims.', subject:'ai-data', first:'AI productivity needs no coding; developer AI courses have separate prerequisites.'},
];
export function ideaModel(price:string, quantity:string, capacity:number) {
  const valid=/^\d{1,5}(\.\d{1,2})?$/.test(price)&&/^\d{1,3}$/.test(quantity)&&Number(price)>0&&Number(quantity)>0;
  const paise=valid?Math.round(Number(price)*100):0, units=valid?Number(quantity):0;
  return {valid, units, total:paise*units/100, available:Math.max(0,capacity-units), review:units>capacity};
}
export const money=(n:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(n);
export function ideaCode(language:string, price:string, quantity:string) {
  const p=Number(price), q=Number(quantity);
  if(language==='JavaScript')return `const price = ${p};\nconst quantity = ${q};\nconst total = price * quantity;\nconsole.log(total.toFixed(2));`;
  if(language==='Java')return `double price = ${p};\nint quantity = ${q};\ndouble total = price * quantity;\nSystem.out.printf("%.2f", total);`;
  if(language==='C++')return `double price = ${p};\nint quantity = ${q};\ndouble total = price * quantity;\n// With <cstdio> included:\nstd::printf("%.2f", total);`;
  if(language==='SQL')return `SELECT ROUND(${p} * ${q}, 2) AS total;`;
  return `price = ${p}\nquantity = ${q}\ntotal = round(price * quantity, 2)\nprint(f"{total:.2f}")`;
}
