import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
const base = process.env.BLOG_TEST_URL || 'http://127.0.0.1:4000';
const {records} = JSON.parse(await readFile('.generated/catalog.json','utf8'));
const browser = await chromium.launch({channel:'chrome',headless:true});
const results=[], errors=[];
const out='artifacts/rhine/audit-routes';
await mkdir(out,{recursive:true});
try {
  for(const [width,height] of [[390,844],[1440,900]]) {
    const page=await browser.newPage({viewport:{width,height},hasTouch:width<600,serviceWorkers:'block'});
    page.setDefaultTimeout(10000);
    page.on('pageerror',error=>errors.push(error.message));
    page.on('response',r=>{ if (r.status()>=400 && r.url().startsWith(base)) errors.push(r.url()); });
    await page.addInitScript(()=>localStorage.setItem('rhine-settings',JSON.stringify({sound:false,music:false,reduced:true})));
    await page.goto(base+'/about/');
    for (const {id,route} of records) {
      await page.locator('[data-action=search]').click();
      await page.fill('#archive-search',id);
      await page.locator('.result-row').filter({hasText:id}).first().click();
      await page.waitForFunction(id=>document.querySelector('#object-id')?.textContent===id &&
        !document.querySelector('#archive-search') && document.querySelector('.blog-prose:not([aria-busy])'),id);
      await page.evaluate(()=>document.fonts.ready);
      const metrics=await page.locator('#detail-content').evaluate(el=>{
        const missed=[...document.querySelectorAll('.sheet-tools button,.system-nav button,.mobile-dock a,.mobile-dock button')].filter(btn=>{
          const r=btn.getBoundingClientRect();
          return r.width && !btn.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        }).map(btn=>btn.innerText);
        return {overflow:el.scrollWidth-el.clientWidth,missed,empty:!!el.querySelector('[data-content-retry]')};
      });
      const failed=metrics.overflow>1 || metrics.missed.length || metrics.empty || decodeURI(new URL(page.url()).pathname)!==decodeURI(route);
      results.push({width,id,route,...metrics,failed:Boolean(failed)});
      if(failed) {
        console.log('Review',width,route,metrics);
        await page.screenshot({path:out+'/'+width+'-'+id+'.png'});
      }
    }
    console.log(width,records.length,'records visited');
    await page.close();
  }
  assert.deepEqual(errors,[]);
  assert.equal(results.filter(r=>r.failed).length,0);
} finally {
  await writeFile(out+'/report.json',JSON.stringify({results,errors},null,2));
  await browser.close();
}
