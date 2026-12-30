// Browser acceptance: run on a machine with Playwright + Chromium, local HTTP server,
// no authenticated network. The remote state fixture is not a real iPhone connection.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:1440,height:900}});
 await ctx.route('https://**/*',r=>r.abort());
 const page=await ctx.newPage(), errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto(process.env.JP_TEST_URL||'http://127.0.0.1:8767');
  await page.waitForFunction(()=>typeof relWriter!=='undefined'&&relWriter);
  await page.evaluate(()=>{commitScripts([{id:'qa',name:'Guion de comprobación',text:'Un bloque.\n\nOtro bloque.'}]);navigate16('library');});
  await page.locator('#list .psMenu summary').click();
  assert.equal(await page.locator('#list .psMenu button').count(),4);
  await page.locator('#list .psMenu summary').click();
  await page.locator('#list button').filter({hasText:'Editar'}).click();
  await page.locator('#name').fill('Guion Production');
  await page.locator('#name').press('Control+s');
  await page.waitForFunction(()=>scripts.some(s=>s.name==='Guion Production'));
  await page.evaluate(()=>{
   navigate16('remotePage');
   remoteBusy=true;remoteRole='controller';
   remoteRow={code:'QAAB1234',seq:1,ack:1,heartbeat:new Date().toISOString(),state:{mode:'auto',playing:false,waiting:false,progress:36,speed:183,speedStep:1,smartRetake:true,retake:1,retakeDelay:3,available:true,platform:'ios',protocol:2,productionPro:true,block:2,blockCount:10}};
   remoteUI();remoteRender(remoteRow);
  });
  assert.equal(await page.locator('#psRemoteProgress').evaluate(e=>e.value),36);
  await page.locator('#psRemoteCompact').click();
  assert.equal(await page.locator('#psRemoteCompact').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('.psAdvanced').isVisible(),false);
  assert.equal(await page.locator('[data-command=pause]').isVisible(),true);
  assert.equal(await page.locator('#rsLogsFold').isVisible(),true);
  await page.locator('#psRemoteCompact').click();
  assert.equal(await page.locator('.psAdvanced').isVisible(),true);
  for(const [width,height] of [[1440,900],[1024,768],[390,844],[844,390],[320,568]]){
   await page.setViewportSize({width,height});
   await page.waitForTimeout(100);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'no horizontal overflow: '+width+'x'+height);
   assert.ok(await page.locator('[data-command=play]').isVisible());
   console.log('OK remote layout',width,height);
  }
  await page.evaluate(()=>{remoteRole='';remoteBusy=false;remoteRow=null;remoteUI();});
  await page.reload();await page.waitForFunction(()=>relWriter);
  assert.ok(await page.evaluate(()=>scripts.some(s=>s.name==='Guion Production')));
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  assert.ok(await page.evaluate(async()=>Boolean(await (await caches.open('juandiprompter-v2.6.0')).match('./index.html'))));
  assert.deepEqual(errors,[]);
  console.log('OK browser interactions, persistence and cache');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
