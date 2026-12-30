// Unit tests of the actual presentation functions, executed without a live server.
// No browser or Supabase is simulated as real.
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm'), assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const extract=(a,b)=>{const start=html.indexOf(a), end=html.indexOf(b,start+1);assert.ok(start>=0&&end>start,a);return html.slice(start,end);};
const els=new Map(),writes=new Map();
function el(tag='div'){
 const o={tagName:tag.toUpperCase(),children:[],attrs:{},dataset:{},className:'',textContent:'',hidden:false,open:false,classList:{values:new Set(),toggle(k,v){v?this.values.add(k):this.values.delete(k);},contains(k){return this.values.has(k);},add(k){this.values.add(k);}},append(...children){this.children.push(...children);},replaceChildren(){this.children=[];},setAttribute(k,v){this.attrs[k]=v;},hasAttribute(k){return k==='value'?Object.hasOwn(this,'value'):Object.hasOwn(this.attrs,k);},removeAttribute(k){delete this.attrs[k];if(k==='value')delete this.value;},querySelectorAll(){return [];}};
 return o;
}
const $=id=>{if(!els.has(id))els.set(id,el());return els.get(id);};
const context=vm.createContext({$,localStorage:{setItem:(k,v)=>writes.set(k,v)},remoteKeyCapture:null,renderRemoteKeys(){},remoteSending:false,rsOnline:()=>true,document:{createElement:el},page16:'library',scripts:[{id:'one',name:'Guion <uno>',text:'primera prueba',folder:''}],folders:[],prefs:{speed:180},folderOptions(){},count:s=>s.split(' ').length,spoken16:s=>s,duration:s=>String(s),notice(){},openReader(){},edit(){},download16(){},commitScripts(){return true},uid:()=> 'new',confirm:()=>false});
const run=src=>vm.runInContext(src,context);
run(extract('function psSetCompact(', '\ntry{psSetCompact('));
run(extract('function pfSet(', '\nfunction remoteUI('));
run(extract('function remoteRender(row)', '\nfunction remoteExecute('));
run(extract('function showList()', 'function edit(s)'));
let checks=0;function ok(value,msg){assert.ok(value,msg);checks++;console.log('OK',msg);}
run('psSetCompact(true)');
ok($('remotePad').classList.contains('psCompact')&&$('psRemoteCompact').attrs['aria-pressed']==='true','compact activates with accessible state');
ok(writes.get('jp-ui-production-compact')==='1','compact persists via distinct preference key');
run('psSetCompact(false)');
ok(!$('remotePad').classList.contains('psCompact')&&$('psRemoteCompact').attrs['aria-pressed']==='false','advanced controls can return');
run('psSetCompact(true,false)');ok(writes.get('jp-ui-production-compact')==='0','restoration does not write');
run("remoteRender({code:'TEST',seq:0,ack:0,state:{progress:36,speed:183,speedStep:1}})");
ok($('psRemoteProgress').value===36&&$('remoteProgress').textContent.includes('183 ppm'),'render reports device progress and exact speed');
run("remoteRender({code:'TEST',seq:0,ack:0,state:{progress:145}})");
ok($('psRemoteProgress').value===100,'out-of-range meter bounded');
run("remoteRender({code:'TEST',seq:0,ack:0,state:{}})");
ok(!Object.hasOwn($('psRemoteProgress'),'value'),'unknown progress is not fabricated in gauge');
run("remoteStatus('Error de conexión')");ok($('remoteStatus').dataset.state==='error','errors carry visual state');
run("remoteStatus('Sin conexión · control suspendido')");ok($('remoteStatus').dataset.state==='pending','offline status distinct');
run("remoteStatus('Conectado · TEST')");ok($('remoteStatus').dataset.state==='ok','connected status distinct');
$('search').value='';$('folderFilter').value='*';
run('showList()');
const row=$('list').children[0], [info,actions]=row.children, [start,edit,menu]=actions.children;
ok(info.children[0].textContent==='Guion <uno>','title uses textContent');
ok(start.textContent==='▶ Iniciar'&&edit.textContent==='Editar','primary actions stay visible');
ok(menu.tagName==='DETAILS'&&menu.children[1].children.map(x=>x.textContent).join(',')==='Exportar,Duplicar,Mover,Borrar','all secondary actions remain accessible');
menu.open=true;menu.children[1].children[3].onclick();ok(menu.open===false,'action closes menu; destructive confirmation still used');
console.log(checks+' Production Studio checks (mock DOM)');
