const assert=require('node:assert/strict');
const {delays,delay,blockAt,setting,Countdown}=require('../retake-core.js');
let count=0;
function check(condition,name){assert.ok(condition,name);console.log('OK',name);count++;}
for(const d of delays){check(delay(d)===d,'valid delay '+d);check(setting('set:retakeDelay:'+d)?.[1]===d,'command delay '+d);}
for(const d of [-1,1,2,4,6,9,11,NaN,null,'3'])check(delay(d)===3,'invalid delay '+d);
for(const cmd of ['set:retake:2','set:retake:00','set:retakeDelay:2','set:retakeDelay:03','set:retakeDelay:10x','set:retakeDelay:5:0'])check(setting(cmd)===null,'invalid '+cmd);
check(setting('set:retake:1')[1]===1,'enable');check(setting('set:retake:0')[1]===0,'disable');
check(blockAt([],0)===-1,'empty');
check(blockAt([0,100,200],99)===0,'just before next');
check(blockAt([0,100,200],100)===1,'exact start');
check(blockAt([0,100,200],199.8)===2,'subpixel start');
check(blockAt([0,100,200],3000)===2,'end');
let time=0,id=0,pending=new Map();
const clock=new Countdown({now:()=>time,schedule:(fn,ms)=>{pending.set(++id,{fn,at:time+ms});return id;},unschedule:k=>pending.delete(k)});
function advance(ms){const end=time+ms;while(true){const item=[...pending.entries()].sort((a,b)=>a[1].at-b[1].at)[0];if(!item||item[1].at>end)break;pending.delete(item[0]);time=item[1].at;item[1].fn();}time=end;}
let seen=[],done=0;clock.start(3,n=>seen.push(n),()=>done++);advance(2999);check(clock.active&&done===0&&seen.join(',')==='3,2,1','full countdown');advance(1);check(!clock.active&&done===1,'resume once');
clock.start(5,()=>{},()=>done++);advance(2000);clock.cancel();advance(10000);check(done===1&&!clock.active,'cancel');
clock.start(3,()=>{},()=>done++);advance(2000);clock.start(5,()=>{},()=>done++);advance(2999);check(done===1,'duplicate replaces timer');advance(2001);check(done===2,'latest finishes once');
clock.start(0,()=>{throw Error('zero displayed')},()=>done++);check(done===3&&!clock.active,'zero delay');
console.log(count+' checks');
