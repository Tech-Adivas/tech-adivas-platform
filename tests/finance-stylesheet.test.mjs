import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
test('all finance screens share one layout stylesheet entry and school UI components',()=>{
 const layout=read('app/finance/layout.tsx');assert.equal((layout.match(/import ['"][^'"]+\.css['"]/g)||[]).length,1);assert.ok(layout.includes('for-finance.css'));
 for(const name of readdirSync('app/finance').filter(n=>n.endsWith('.tsx')&&n!=='layout.tsx')){
  const source=read('app/finance/'+name);assert.ok(!/import\s+['"][^'"]+\.css/.test(source),name+' must not add another CSS entry');assert.ok(!/\bds-(btn|card)\b/.test(source),name+' must use the shared school UI system');
 }
 const entry=read('app/styles/for-finance.css');for(const file of ['bootstrap-grid.min.css','bootstrap-utilities.min.css','ui.css','sites/finance.css'])assert.ok(entry.includes(file));assert.ok(!entry.includes('for-workspace.css'));assert.ok(!read('app/styles/sites/workspace.css').includes('.fin-shell'));
});
test('finance layouts do not redefine shared field and button painting',()=>{
 const css=read('app/styles/sites/finance.css').replace(/\/\*[\s\S]*?\*\//g,'');
 for(const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)){
  if(/(?:input|select|textarea|\.ui-btn)\b/.test(match[1]))assert.ok(!/(?:^|;)\s*(?:height|padding|border|background|font|color)\s*:/.test(match[2]),'Control appearance belongs in shared ui.css: '+match[1]);
 }
 assert.ok(!/!important/.test(css));
});
