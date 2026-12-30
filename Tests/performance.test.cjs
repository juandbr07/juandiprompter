// Measures DOM mutation attempts in the actual functions, NOT elapsed time or battery.
// Optional argument: path to the 2.6.0 index.html to measure the same fixtures.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const current=path.join(__dirname,'../index.html');
function harness(file){
 const html=fs.readFileSync(file,'utf8'), els=new Map(), metrics={writes:0,nodes:0};
 const section=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return html.slice(i,j)};
 function obj(o){return new Proxy(o,{set(t,k,v){metrics.writes++;t[k]=v;return true;}})}
 function el(tag='div'){
  const attrs={},field=obj({hidden:false}), classes=new Set();
  const node={tag,children:[],textContent:'',dataset:obj({}),style:obj({}),hidden:false,disabled:false,checked:false,open:false,value:'',max:'',scrollHeight:0,scrollTop:0,clientHeight:0,
   classList:{toggle(k,on){metrics.writes++;on?classes.add(k):classes.delete(k)},contains(k){return classes.has(k)}},
   replaceChildren(){metrics.writes++;this.children=[]},append(...x){metrics.writes++;this.children.push(...x)},closest(){return field},querySelectorAll(){return []},
   hasAttribute(k){return Object.hasOwn(attrs,k)},removeAttribute(k){metrics.writes++;delete attrs[k];if(k==='value')node.value=0;}};
  if(tag==='progress')node.value=0; // Browser progress.value === 0 while indeterminate.
  return new Proxy(node,{set(t,k,v){metrics.writes++;if(tag==='progress'&&k==='value')attrs.value=String(v);t[k]=v;return true;}});
 }
 const $=id=>{if(!els.has(id))els.set(id,el(id==='psRemoteProgress'?'progress':undefined));return els.get(id)};
 const buttons=['play','pause','slower','faster','next'].map(command=>{const b=el('button');b.dataset.command=command;return b});
 $('remotePad').querySelectorAll=q=>q.includes('slower')?buttons.filter(b=>['slower','faster'].includes(b.dataset.command)):buttons;
 const sandbox={$,document:{activeElement:null,createElement:t=>{metrics.nodes++;return el(t)}},rsOnline:()=>true,remoteSending:false,rsPreviewState:{},rsOrient:'auto',rsEvents:[],rsActive:null,rsQueue:new Map(),rsDraft:new Map(),rsLastCode:'QA',rsLastAck:0,rsClearPending(){},rsLog(){},rsSafeResult:s=>s,rsDefs:{},rsInputs:new Map(),rsBoolean:new Set(['mirror']),rsPanelOnly:new Set(),rsCapable:()=>true,rpCapable:()=>true,rsStateValue:(k,s)=>s[k]??null,JPRetake:{delay:n=>[0,3,5,10].includes(n)?n:3}};
 for(const k of ['width','size','mirror','guideThickness','horizontalPosition'])sandbox.rsInputs.set(k,{range:el('input'),num:k==='mirror'?null:el('input')});
 const context=vm.createContext(sandbox),run=s=>vm.runInContext(s,context);
 run(section(html.includes('function pfSet(')?'function pfSet(':'function remoteStatus(', '\nfunction remoteUI('));
 run(section('function remoteRender(row)','\nfunction remoteExecute('));
 run(section('function rsRenderLog(){','\nfunction '));
 run(section('function rsEffective(s,k)',html.includes('let pfPreviewStamp')?'let pfPreviewStamp':'function rsPreview(){'));
 run(section(html.includes('let pfPreviewStamp')?'let pfPreviewStamp':'function rsPreview(){','function rsSync(row)'));
 run(section('function rsSync(row)',"\n$('rpGo')"));
 run(section('function retakeRemoteUI(row)',"\n$('remoteRetakeEnabled')"));
 const row={code:'QA',seq:0,ack:0,state:{progress:36,speed:183,speedStep:1,playing:false,waiting:false,mode:'auto',orientation:'landscape',width:75,size:29,mirror:0,guideThickness:30,horizontalPosition:45,readerOnly:true,block:3,blockCount:10,smartRetake:true,retake:1,retakeDelay:3}};
 sandbox.row=row;
 $('rsFilter').value='all';
 const render=()=>run('remoteRender(row);rsSync(row)');
 const reset=()=>{metrics.writes=0;metrics.nodes=0};
 return {row,sandbox,render,reset,metrics,$,run,buttons};
}
let count=0;function ok(cond,desc){assert.ok(cond,desc);count++;console.log('OK',desc)}
function measure(h){
 h.render();h.reset();
 for(let i=0;i<1000;i++)h.render();
 const idle={...h.metrics};
 h.sandbox.rsEvents=Array.from({length:100},(_,i)=>({time:'10:00',text:'Evento '+i,count:1,level:i===99?'error':'ok'}));
 h.$('rsLogsFold').open=false;h.reset();
 for(let i=0;i<100;i++)h.run('rsRenderLog()');
 return {idle,closedLog:{...h.metrics}};
}
const h=harness(current),results=measure(h);
ok(results.idle.writes===0,'1000 estados idénticos: ninguna escritura DOM');
ok(results.closedLog.nodes===0,'100 renderizados de actividad cerrada: ningún nodo creado');
ok(h.$('psRemoteAlerts').textContent==='1 error en actividad','error sigue visible en actividad cerrada');
h.$('rsLogsFold').open=true;h.run('rsRenderLog()');
ok(h.$('rsLog').children.length===100,'al abrir: aparecen los 100 eventos');
h.$('rsFilter').value='error';h.run('rsRenderLog()');
ok(h.$('rsLog').children.length===1,'filtro de errores');
h.sandbox.rsEvents=[];h.run('rsRenderLog()');
ok(h.$('rsLog').children.length===0&&h.$('psRemoteAlerts').textContent==='','limpiar restablece alerta y lista');
h.row.state.progress=0;h.render();
ok(h.$('psRemoteProgress').hasAttribute('value')&&h.$('psRemoteProgress').value===0,'avance conocido de 0%');
delete h.row.state.progress;h.render();
ok(!h.$('psRemoteProgress').hasAttribute('value'),'avance desconocido sin inventar 0%');
h.row.state.progress=0;h.render();
ok(h.$('psRemoteProgress').hasAttribute('value'),'0% tras estado desconocido');
h.row.state.width=60;h.row.state.horizontalPosition=25;h.row.state.readerOnly=false;h.render();
ok(h.$('rsTextPanel').style.width==='60%'&&h.$('rsTextPanel').style.left==='10%','vista previa responde a ancho y posición');
h.row.state.mirror=1;h.row.state.guideFull=0;h.render();
ok(h.$('rsWords').style.transform==='scaleX(-1)'&&h.$('rsGuide').classList.contains('rsShort'),'espejo y guía parcial');
h.row.state.orientation='portrait';h.render();
ok(h.$('rsTextPanel').style.left==='20%'&&h.$('rsPhone').dataset.landscape==='false','rotación reubica el cuadro');
const width=h.sandbox.rsInputs.get('width');
width.num.value='89';h.sandbox.document.activeElement=width.num;h.row.state.width=65;h.render();
ok(width.num.value==='89','poll no pisa un campo en edición');
h.sandbox.document.activeElement=null;h.render();
ok(width.num.value==='65','campo se sincroniza al perder foco');
h.sandbox.rsDraft.set('width',82);h.render();
ok(h.$('rsTextPanel').style.width==='82%'&&width.num.value==='65','borrador modifica simulación sin ser pisado por el receptor');
h.sandbox.rsDraft.clear();h.render();
ok(h.$('rsTextPanel').style.width==='65%','cancelar borrador devuelve estado del receptor');

h.row.state.repeating=true;h.row.state.countRemaining=3;h.row.state.waiting=true;h.render();
ok(h.$('remoteRetakeInfo').textContent==='Repite en 3 s','cuenta regresiva continúa actualizando');
h.row.seq=1;h.render();
ok(h.buttons.find(b=>b.dataset.command==='play').disabled&&!h.buttons.find(b=>b.dataset.command==='pause').disabled,'orden pendiente no bloquea pausa');
h.row.ack=1;h.row.state.waiting=false;h.render();
ok(!h.buttons.find(b=>b.dataset.command==='play').disabled,'ACK vuelve a habilitar comandos');
console.log(count+' Performance checks (mock DOM)');
console.log('2.6.1',JSON.stringify(results));
if(process.argv[2]){
 const old=measure(harness(process.argv[2]));
 console.log('2.6.0',JSON.stringify(old));
}
