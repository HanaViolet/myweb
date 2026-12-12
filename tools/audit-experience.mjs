import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const base = process.env.BLOG_TEST_URL || 'http://127.0.0.1:4000';
const name = process.argv[2] || 'current';
const dir='artifacts/rhine/audit-'+name;
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const report=[];
try {
  for (const [width,height] of [[1440,900],[390,844],[844,390]]) {
    const page=await browser.newPage({viewport:{width,height},hasTouch:width<1000,serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>location.protocol.startsWith('http') && localStorage.setItem('rhine-settings',JSON.stringify({sound:false,music:false,motionPreset:'full'})));
    const article='/posts/7c8a2d11/';
    await page.goto(base+article,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('#detail-content .blog-prose:not([aria-busy])',{timeout:60000});
    const result=await page.evaluate(()=>{
      const root=document.querySelector('#detail-content');
      const assets=performance.getEntriesByType('resource');
      return {width:innerWidth,height:innerHeight,readyMs:Math.round(performance.now()),
        models:assets.filter(r=>r.name.includes('.glb')).map(r=>r.encodedBodySize),
        paneHeight:Math.round(root.getBoundingClientRect().height), overflow:root.scrollWidth-root.clientWidth};
    });
    assert(await page.locator('[data-action=model-viewer]').isVisible());
    await page.waitForTimeout(5400);
    await page.screenshot({path:dir+'/article-'+width+'.png'});
    const counters=()=>page.evaluate(()=>{
      const {renderedFrames=0,reusedFrames=0}=window.rhine.stats();
      return [performance.now(),renderedFrames,reusedFrames];
    });
    const before=await counters();
    await page.waitForTimeout(2100);
    const after=await counters();
    result.idleSeconds=((after[0]-before[0])/1000).toFixed(2);
    result.draws=after[1]-before[1];
    result.reused=after[2]-before[2];
    await page.locator('#detail-content').evaluate(root=>root.scrollTop=390);
    await page.locator('[data-action=search]').click();
    await page.fill('#archive-search','关于 Sakura');
    await page.waitForTimeout(400);
    await page.screenshot({path:dir+'/directory-'+width+'.png'});
    await page.goBack();
    await page.waitForTimeout(500);
    result.backKeptArticle=new URL(page.url()).pathname===article && await page.locator('#archive-search').count()===0 &&
      await page.locator('#detail-content').evaluate(el=>el.scrollTop>350);
    if (name!=='before') {
      await page.locator('[data-action=bookmark]').click();
      await page.locator('[data-action=search]').click();
      await page.fill('#archive-search','小缘');
      await page.locator('[data-action=close-modal]').click();
      await page.locator('[data-action=saved]').click();
      await page.waitForSelector('#archive-search');
      assert.equal(await page.inputValue('#archive-search'),'');
      assert.equal(await page.locator('.result-row').count(),1);
      await page.goBack();
      await page.waitForSelector('#archive-search',{state:'detached'});
      assert.equal(await page.locator('#stage').evaluate(el=>el.scrollLeft+el.scrollTop),0);
      await page.locator('[data-action=search]').click();
      await page.waitForSelector('#archive-search');
      assert.equal(await page.inputValue('#archive-search'),'小缘');
      await page.goBack();
      await page.waitForSelector('#archive-search',{state:'detached'});
    }
    result.errors=errors;
    report.push(result);
    console.log(result);
    await page.close();
  }
  // Exercise the costly path separately so a direct-link test never warms it.
  if (name!=='before') {
    const page=await browser.newPage({viewport:{width:1366,height:768},serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>localStorage.setItem('rhine-settings',JSON.stringify({sound:false,music:false,superPerformance:true})));
    let release;
    const gate = new Promise(resolve=>{release=resolve;});
    await page.route('**/archive-cassette*.glb',async route=>{await gate; await route.continue();});
    await page.goto(base+'/posts/7c8a2d11/');
    await page.waitForSelector('.blog-prose:not([aria-busy])');
    const view=page.locator('[data-action=model-viewer]');
    await view.click();
    await page.keyboard.press('Escape');
    assert.equal(await view.textContent(),'查看模型');
    release();
    await page.waitForFunction(()=>window.rhine.stats().loaded,undefined,{timeout:60000});
    assert.equal(await page.locator('[data-viewer=close]:visible').count(),0);
    await view.click();
    await page.waitForSelector('[data-viewer=close]');
    await page.goBack();
    await page.waitForSelector('[data-viewer=close]',{state:'hidden'});
    await page.locator('[data-action=dismiss]').click();
    await page.waitForFunction(()=>window.rhine.stats().mode==='archive');
    await page.locator('.read-file').click();
    await page.waitForSelector('.blog-prose:not([aria-busy])');
    await page.waitForTimeout(5500);
    const first=await page.evaluate(()=>window.rhine.stats().renderedFrames);
    await page.waitForTimeout(2000);
    const last=await page.evaluate(()=>window.rhine.stats().renderedFrames);
    assert.equal(last,first,'Background model should be parked during reading');
    await page.locator('.sheet-tools [data-action=prev-file]').click();
    await page.waitForFunction(n=>window.rhine.stats().renderedFrames>n,first);
    assert.deepEqual(errors,[]);
    console.log('Deferred viewer, cancellation, re-opening, idle pause and wake passed');
    await page.close();
  }
  await writeFile(dir+'/report.json',JSON.stringify(report,null,2));
  if(name!=='before') for(const r of report) {
    assert.equal(r.overflow,0);
    assert.equal(r.models.length,0);
    assert.equal(r.draws,0);
    assert(r.backKeptArticle);
    assert.deepEqual(r.errors,[]);
  }
} finally {await browser.close();}
