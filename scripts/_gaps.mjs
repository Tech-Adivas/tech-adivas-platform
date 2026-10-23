import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox']});
const pages = ['/school', '/school/courses', '/school/courses/cloud-devops', '/school/path', '/school/help', '/school/how-you-learn', '/school/contact'];
for (const w of [1440, 390]) {
  const p = await b.newPage(); await p.setViewport({width: w, height: 900});
  for (const u of pages) {
    await p.goto('http://localhost:3112' + u, {waitUntil: 'networkidle2'}); await new Promise(r => setTimeout(r, 700));
    const r = await p.evaluate(() => {
      const main = document.querySelector('main') || document.body, out = [];
      const blocks = [...main.querySelectorAll(':scope > section, :scope > div > section, :scope > header, :scope > div')].filter(e => e.offsetHeight > 40);
      let prev = null; const hdr = document.querySelector('header')?.getBoundingClientRect().bottom || 0;
      for (const e of blocks) { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); if (prev && r.top - prev.bottom > 2) out.push(['gap', Math.round(r.top - prev.bottom), (e.className || e.tagName).toString().slice(0, 30)]);
        out.push(['pad', (e.className || e.tagName).toString().slice(0, 30), cs.paddingTop + '/' + cs.paddingBottom, 'h' + Math.round(r.height)]); prev = r; }
      const first = blocks[0]; const ft = first ? first.getBoundingClientRect().top - hdr : 0;
      return {firstGapUnderHeader: Math.round(ft), blocks: out.slice(0, 14)};
    });
    console.log(w, u, JSON.stringify(r));
  }
  await p.close();
}
await b.close();
