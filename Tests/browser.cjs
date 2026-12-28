/*
 Offline integration suite for a local HTTP server.
 PLAYWRIGHT_MODULE=/path/to/playwright CHROMIUM_PATH=/path/to/chrome node Tests/browser.cjs
*/
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:390,height:844}});
let checks=0;const errors=[];
function ok(c,msg){assert.ok(c,msg);console.log('OK',msg);checks++;}
page.on('pageerror',e=>errors.push(e.message));
try{
await page.route('https://**/*',r=>r.abort());
await page.goto(process.env.JP_TEST_URL||'http://127.0.0.1:8767');
await page.waitForFunction(()=>typeof JPRetake!=='undefined'&&typeof retakeApply==='function');
await page.evaluate(()=>openReader({id:'retake-qa',name:'Smart Retake QA',text:'Primera frase. '.repeat(40)+'\n\n'+'Segundo bloque. '.repeat(40)+'\n\n'+'Tercer bloque. '.repeat(40)}));
await page.waitForFunction(()=>blocks.length===3&&retakeOffsets()[1]>100);
const snapshot=()=>page.evaluate(()=>({playing,waiting,repeat:retakeClock.active,count:$('count').textContent,hidden:$('count').hidden,offset:$('scroll').scrollTop,target:retakeOffsets()[1]}));
const towardSecond=()=>page.evaluate(()=>{stop();jump(retakeOffsets()[1]+150);});
await towardSecond();
await page.locator('#repeatLocal').click();
let st=await snapshot();ok(!st.playing&&!st.waiting&&Math.abs(st.offset-st.target)<2,'manual repeat resumes at exact block start and pauses');
await page.evaluate(()=>{prefs.retake=true;prefs.retakeDelay=0;apply();jump(retakeOffsets()[1]+150);});
await page.locator('#repeatLocal').click();
st=await snapshot();ok(st.playing&&!st.waiting,'0 s starts immediately after seek');
await towardSecond();await page.evaluate(()=>{prefs.retakeDelay=3;apply();jump(retakeOffsets()[1]+150);});
await page.locator('#repeatLocal').click();
st=await snapshot();ok(st.waiting&&!st.playing&&st.count==='3'&&Math.abs(st.offset-st.target)<2,'3 s starts at block start');
const badge=await page.evaluate(()=>{const c=$('count').getBoundingClientRect(),v=$('viewport').getBoundingClientRect();return [Math.abs((c.x+c.width/2)-(v.x+v.width/2)),Math.abs((c.y+c.height/2)-(v.y+v.height/2)),c.width,c.height];});
ok(badge[0]<2&&badge[1]<2&&badge[2]<180&&badge[3]<180,'centered compact badge in portrait');
await page.waitForFunction(()=>playing&&!waiting,{},{timeout:4500});
ok((await snapshot()).hidden,'resumes once and hides counter');
await towardSecond();await page.locator('#repeatLocal').click();
await page.locator('#play').click();await page.waitForTimeout(3150);
st=await snapshot();ok(!st.playing&&!st.waiting&&st.hidden,'pause cancels countdown permanently');
await towardSecond();await page.locator('#repeatLocal').click();await page.waitForTimeout(1200);
await page.locator('#repeatLocal').click();await page.waitForTimeout(2100);
ok((await snapshot()).waiting,'second repeat replaces old timer');
await page.waitForFunction(()=>playing&&!waiting,{},{timeout:2000});ok((await snapshot()).playing,'latest countdown finishes');
await towardSecond();await page.locator('#repeatLocal').click();await page.evaluate(()=>$('scroll').dispatchEvent(new WheelEvent('wheel',{deltaY:100})));ok(!(await snapshot()).waiting,'manual scroll cancels');
await page.setViewportSize({width:844,height:390});await page.waitForTimeout(150);
await page.evaluate(()=>{stop();jump(retakeOffsets()[1]+100);repeatLocalBlock();$('reader').classList.add('clean');});
const landscape=await page.evaluate(()=>{const c=$('count').getBoundingClientRect(),v=$('viewport').getBoundingClientRect();return [Math.abs(c.x+c.width/2-v.x-v.width/2),Math.abs(c.y+c.height/2-v.y-v.height/2),getComputedStyle($('count')).display];});
ok(landscape[0]<2&&landscape[1]<2&&landscape[2]!=='none','landscape and clean view keep countdown visible');
await page.evaluate(()=>{stop();$('reader').classList.remove('clean');});
let wire=await page.evaluate(()=>{const a=remoteExecute('set:retake:1'),b=remoteExecute('set:retakeDelay:5'),c=remoteExecute('set:retakeDelay:2');return {a,b,c,state:remoteState()};});
ok(wire.a.startsWith('Aplicado:')&&wire.b.startsWith('Aplicado:')&&!wire.c.startsWith('Aplicado:')&&wire.state.retake===1&&wire.state.retakeDelay===5,'web receiver settings validate and publish values');
const remoteResult=await page.evaluate(()=>{jump(retakeOffsets()[1]+100);const r=remoteExecute('repeat');return [r,remoteState().repeating,remoteState().countRemaining];});
ok(remoteResult[0].startsWith('Aplicado:')&&remoteResult[1]&&remoteResult[2]===5,'remote repeat starts receiver timer');
ok((await page.evaluate(()=>remoteExecute('pause'))).startsWith('Aplicado:'),'remote pause cancels retake');
const panel=await page.evaluate(()=>{remoteRole='controller';remoteRow={code:'QA',seq:1,ack:1,heartbeat:new Date().toISOString(),state:{smartRetake:true,retake:1,retakeDelay:5}};retakeRemoteUI(remoteRow);const r=[$('remoteRetake').hidden,$('remoteRetakeEnabled').checked,$('remoteRetakeDelay').value,$('remoteRetakeEnabled').disabled];remoteRole='';remoteRow=null;return r;});
ok(panel[0]===false&&panel[1]===true&&panel[2]==='5'&&panel[3]===false,'controller shows receiver settings');
const old=await page.evaluate(()=>{retakeRemoteUI({state:{platform:'ios',protocol:2}});return $('remoteRetake').hidden;});ok(old,'legacy receivers do not show unsupported settings');
await page.evaluate(()=>{prefs.readingMode='voice';apply();startVoice=()=>{playing=true;};}); // voice input simulated; no real audio
const refused=await page.evaluate(()=>remoteExecute('repeat'));ok(refused.startsWith('Modo voz:'),'remote does not activate microphone without local initiation');
await page.evaluate(()=>{prefs.readingMode='auto';apply();pageMode16=true;repeatLocalBlock();});ok(!(await snapshot()).waiting,'page mode remains manual');
await page.evaluate(()=>{stop();pageMode16=false;apply();});
const cached=await page.evaluate(async()=>{await navigator.serviceWorker.ready;return (await (await caches.open('juandiprompter-v2.5.0')).match('./retake-core.js?v=2.5.0'))?.ok;});ok(cached,'PWA caches new module');
ok(errors.length===0,'no uncaught browser exceptions: '+errors.join('; '));
console.log(checks+' browser checks');
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
