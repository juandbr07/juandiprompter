// Requires Playwright, Chromium and a local HTTP server. No real backend access.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']});
 try{
  const ctx=await browser.newContext();
  await ctx.route('https://**/*',r=>r.abort());
  const url=process.env.JP_TEST_URL||'http://127.0.0.1:8767';
  const a=await ctx.newPage(),b=await ctx.newPage(),errors=[];
  for(const p of [a,b])p.on('pageerror',e=>errors.push(e.message));
  await a.goto(url);await a.waitForFunction(()=>typeof relWriter!=='undefined'&&relWriter);
  await a.evaluate(()=>commitScripts([{id:'test-a',name:'A',text:'Primera prueba'}]));
  await b.goto(url);await b.waitForFunction(()=>typeof relWriter!=='undefined'&&!relWriter);
  assert.equal(await b.evaluate(()=>commitScripts([{id:'test-b',name:'B',text:'No debe sobrescribir'}])),false);
  await a.close();await b.waitForFunction(()=>relWriter,{},{timeout:10000});
  assert.equal(await b.evaluate(()=>scripts[0].id),'test-a');
  assert.equal(await b.evaluate(()=>commitScripts([...scripts,{id:'test-b',name:'B',text:'Segunda prueba'}])),true);
  await b.reload();await b.waitForFunction(()=>relWriter,{},{timeout:10000});
  assert.equal(await b.evaluate(()=>scripts.length),2);
  assert.deepEqual(errors,[]);
  console.log('OK dos pestañas reales, persistencia, reanudación y ausencia de errores JS');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
