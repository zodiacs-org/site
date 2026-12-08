/** Browser QA for /apps/chatgpt/ (ZOD-446), as tests/apps-showcase-drive.mjs checks /apps/. BASE_URL defaults to the local review server. */
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { findChromium, STABLE_CHROMIUM_ARGS } from './visual/browser.mjs';
const base=process.env.BASE_URL??'http://127.0.0.1:56640';
const listing='https://chatgpt.com/plugins/plugin_asdk_app_6ad073182c5c8191ac05ef000b65058c';
const captures=JSON.parse(await readFile(new URL('../src/data/apps-chatgpt-showcase-images.json',import.meta.url),'utf8'));
// Every picture the page may show, by file, with the size the page must reserve for it.
const sizes=new Map(captures.images.flatMap(image=>[image,image.preview,image.hero].filter(Boolean).map(picture=>[picture.file,{width:picture.width,height:picture.height}])));
const DASHES=new RegExp(`[${String.fromCharCode(0x2013)}${String.fromCharCode(0x2014)}]`,'u');
const out=process.env.APPS_QA_OUT??'/tmp/zodiacs-apps-chatgpt-qa';await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:await findChromium(),args:STABLE_CHROMIUM_ARGS,headless:true});
const checks=[];
try{
 for(const [width,height,motion,slowFonts] of [[390,844,'reduce',false],[430,932,'reduce',false],[768,1024,'reduce',false],[1280,720,'reduce',false],[1440,900,'reduce',false],[390,844,'no-preference',true]]){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,reducedMotion:motion,colorScheme:'dark',permissions:['clipboard-read','clipboard-write']});
  await context.addInitScript(()=>{window.__appsCLS=0;window.__appsShifts=[];new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput){window.__appsCLS+=e.value;window.__appsShifts.push({value:e.value,time:e.startTime,sources:e.sources?.map(s=>({node:s.node?.outerHTML?.slice(0,250),from:s.previousRect,to:s.currentRect}))});}}).observe({type:'layout-shift',buffered:true});});
  const page=await context.newPage(),errors=[],offsite=[];if(slowFonts)await page.route('**/*.woff2',async route=>{await new Promise(r=>setTimeout(r,300));await route.continue();});page.on('pageerror',e=>errors.push(e.message));
  // The page links out to chatgpt.com but must load nothing from it.
  page.on('request',r=>{if(/chatgpt\.com/u.test(new URL(r.url()).hostname))offsite.push(r.url());});
  await page.goto(base+'/apps/chatgpt/',{waitUntil:'networkidle'});
  await page.evaluate(()=>document.fonts.ready);
  const label=width+'x'+height+(slowFonts?' slow fonts':'');
  await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:out+'/chatgpt-'+width+'x'+height+(slowFonts?'-slow-fonts':'')+'-fold.png'});
  assert.equal(await page.locator('h1').count(),1,'One h1');
  assert.equal(await page.locator('.cg-examples article').count(),4,'Four cards');
  assert.equal(await page.locator('.cg-starters blockquote').count(),3,'Three starters');
  assert.equal(await page.locator('#ask').count(),1);assert.equal(await page.locator('#connect').count(),1);
  // The listing opens in a new tab from the hero button and the first step, and nowhere else.
  assert.equal(await page.locator(`.cg-hero a.btn[href="${listing}"][target="_blank"][rel~="noopener"]`).count(),1,'Hero listing button');
  assert.equal(await page.locator(`.cg-hero a.btn[href="${listing}"]`).getAttribute('aria-label'),'Open Zodiacs in ChatGPT, opens chatgpt.com in a new tab');
  assert.equal(await page.locator(`#connect a[href="${listing}"][target="_blank"][rel~="noopener"]`).count(),1,'Connect listing link');
  assert.equal(await page.locator(`a[href="${listing}"]`).count(),2,'Two listing links');
  assert.deepEqual(offsite,[],'Nothing is loaded from chatgpt.com');
  // The hero picture loads first; every other picture waits until it is near.
  const hero=page.locator('.cg-hero__image img');
  assert.equal(await hero.getAttribute('loading'),'eager');assert.equal(await hero.getAttribute('fetchpriority'),'high');
  assert.deepEqual(await page.locator('.cg-page img:not(.cg-hero__image img)').evaluateAll(images=>images.map(image=>image.getAttribute('loading'))),['lazy','lazy','lazy','lazy']);
  for(const img of await page.locator('.cg-page img').all()){
   await img.scrollIntoViewIfNeeded();await img.evaluate(async image=>{if(!image.complete)await image.decode();});
   const seen=await img.evaluate(image=>({src:image.getAttribute('src'),width:Number(image.getAttribute('width')),height:Number(image.getAttribute('height')),naturalWidth:image.naturalWidth,naturalHeight:image.naturalHeight,alt:image.alt}));
   assert.ok(seen.src.startsWith('/assets/ai/showcase/20261208/'),seen.src);
   const size=sizes.get(seen.src.split('/').pop());assert.ok(size,seen.src+' is in the manifest');
   assert.deepEqual({width:seen.width,height:seen.height},size,seen.src+' reserves its size');
   assert.deepEqual({width:seen.naturalWidth,height:seen.naturalHeight},size,seen.src+' decoded at its size');
   assert.ok(seen.alt.length>40&&!DASHES.test(seen.alt),seen.src+' alt');
  }
  // Seven prompts copy exactly their words, and the server address copies itself.
  for(const name of ['Copy the sky fact prompt','Copy the chart twins prompt','Copy the two charts prompt','Copy the year ahead prompt','Copy starter 1','Copy starter 2','Copy starter 3']){
   const button=page.getByRole('button',{name,exact:true});await button.click();
   const expected=await page.locator('#'+await button.getAttribute('data-copy-prompt')).textContent();
   assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),expected.trim(),name);
   assert.equal(await page.locator('.cg-copy-status').textContent(),'Prompt copied. Paste it into a conversation with Zodiacs enabled.');
  }
  await page.getByRole('button',{name:'Copy Zodiacs server address',exact:true}).click();
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'https://zodiacs.org/mcp');
  assert.equal(await page.locator('.cg-copy-status').textContent(),'Server address copied.');
  // No dash in anything the page says: its text, title, meta tags, picture descriptions and structured data.
  const words=await page.evaluate(()=>[document.querySelector('.cg-page').innerText,document.title,...[...document.querySelectorAll('meta[content]')].map(meta=>meta.getAttribute('content')),...[...document.querySelectorAll('.cg-page [alt], .cg-page [aria-label]')].map(element=>element.getAttribute('alt')??element.getAttribute('aria-label')),...[...document.querySelectorAll('script[type="application/ld+json"]')].map(script=>script.textContent)].join('\n'));
  assert.equal(DASHES.test(words),false,'No en or em dash');
  assert.equal(/in review/iu.test(await page.locator('.cg-page').innerText()),false,'Nothing on the page is in review but Claude, worded as awaiting review');
  const graph=await page.locator('script[type="application/ld+json"]').evaluateAll(scripts=>scripts.flatMap(script=>{const data=JSON.parse(script.textContent);return data['@graph']??[data];}));
  const app=graph.find(node=>node['@type']==='SoftwareApplication');assert.equal(app?.installUrl,listing);assert.equal(app?.publisher?.name,'Zodiacs LLC');
  assert.equal(graph.find(node=>node['@type']==='FAQPage')?.mainEntity?.length,6,'Six questions');
  const links=await page.locator('.cg-page a[href^="/"]').evaluateAll(a=>a.map(x=>x.getAttribute('href')));
  for(const href of [...new Set(links)])assert.equal((await page.request.get(base+href)).status(),200,href);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,label+' no horizontal overflow');
  const cls=await page.evaluate(()=>window.__appsCLS);await writeFile(out+'/shifts-'+width+'x'+height+(slowFonts?'-slow-fonts':'')+'.json',JSON.stringify(await page.evaluate(()=>window.__appsShifts),null,2));assert.equal(cls,0,label+' CLS exactly zero');
  await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:out+'/chatgpt-'+width+'x'+height+(slowFonts?'-slow-fonts':'')+'.png',fullPage:true});
  assert.deepEqual(errors,[],label+' no browser errors');
  checks.push({width,height,cls,overflow:false,imagesDecoded:true,copyPrompts:7,copyEndpoint:true,listingLinks:2,ownedLinks200:links.length,reducedMotion:motion==='reduce',slowFonts,errors});
  await context.close();
 }
 // The first screen at 1280 x 800, as a reviewer sees it before scrolling.
 const context=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1,reducedMotion:'reduce',colorScheme:'dark'});
 const page=await context.newPage();await page.goto(base+'/apps/chatgpt/',{waitUntil:'networkidle'});await page.evaluate(()=>document.fonts.ready);
 await page.screenshot({path:out+'/chatgpt-1280x800-fold.png'});await context.close();
}finally{await browser.close();}
await writeFile(out+'/checks.json',JSON.stringify({checkedAt:new Date().toISOString(),base,checks},null,2)+'\n');console.log(JSON.stringify(checks));
