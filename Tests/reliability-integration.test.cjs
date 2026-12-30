// Executes the actual integration functions from index.html with shared fake Web Locks
// and localStorage. Browser and Supabase behavior are separately gated.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const core=require('../reliability-core.js');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const before=html.slice(html.indexOf('let relRaw='),html.indexOf('let relInitial='));
const integration=html.slice(html.indexOf('function relCommit('),html.indexOf("window.addEventListener('storage',e=>"));
const data=new Map([['jp-init','true']]);
const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
let holder=false;
const locks={request:async(name,options,callback)=>{if(holder)return await callback(null);holder=true;try{return await callback({name});}finally{holder=false;}}};
const notice=[]; const el=()=>({hidden:true,textContent:''});
function tab(){
 const ctx=vm.createContext({JPReliability:core,localStorage:storage,navigator:{locks},scope:'test',scoped:k=>k,load:(k,d)=>{try{return JSON.parse(storage.getItem(k))??d;}catch{return d}},$:el,dirty:false,window:{dispatchEvent(){}},Event:class{},sample:'demo',notice:m=>notice.push(m),cloudStatus:m=>notice.push(m),queueSync(){},store(){return true},showList(){}});
 vm.runInContext(before+'\nlet relInitial=relRead(),scripts=relInitial.scripts,folders=relInitial.folders;\n'+integration,ctx);
 return (code)=>vm.runInContext(code,ctx);
}
const flush=()=>new Promise(r=>setImmediate(r));
(async()=>{
 const A=tab(),B=tab();A('relAcquire()');B('relAcquire()');await flush();
 assert.equal(A('relWriter'),true);assert.equal(B('relWriter'),false);console.log('OK primera pestaña tiene permiso y segunda queda en lectura');
 assert.equal(A('commitScripts([{id:"a",name:"A",text:"a"}])'),true);
 assert.equal(B('commitScripts([{id:"b",name:"B",text:"b"}])'),false);
 assert.equal(core.read(storage,'jp-library-reliability-v1:test',null).library.scripts[0].id,'a');console.log('OK segunda pestaña no sobrescribe');
 A('relRelease()');await flush();B('relAcquire()');await flush();
 assert.equal(B('relWriter'),true);assert.equal(B('scripts[0].id'),'a');assert.equal(B('commitScripts([...scripts,{id:"b",name:"B",text:"b"}])'),true);
 assert.equal(core.read(storage,'jp-library-reliability-v1:test',null).library.scripts.length,2);console.log('OK transferencia del permiso recarga datos existentes');
 B('relCheckpoint({scripts:[{id:"local",name:"L",text:"cambio"}],folders:[]})');
 assert.throws(()=>B('relCheckpoint({scripts:[],folders:[]})'),/conflicto pendiente/);console.log('OK copia de conflicto no se reemplaza sin confirmación');
 B('relRelease()');await flush();
 const C=tab();C('relAcquire()');await flush();
 assert.equal(C('scripts.length'),2);console.log('OK reapertura conserva transacción completa');
 C('relRelease()');await flush();
 console.log('5 comprobaciones de integración simulada superadas');
})().catch(e=>{console.error(e);process.exitCode=1;});
