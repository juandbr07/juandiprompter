// Reliability core: pure functions, no DOM or network. Compatible payload with v5.
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.JPReliability=api;})(globalThis,()=>{
  'use strict';
  const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const clone=x=>JSON.parse(JSON.stringify(x));
  const canonical=x=>Array.isArray(x)?x.map(canonical):object(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
  const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
  const empty=()=>({scripts:[],folders:[]});
  function validFormats(formats,text){
    return formats==null || Array.isArray(formats)&&formats.every(r=>object(r)&&Number.isInteger(r.start)&&Number.isInteger(r.end)&&r.start>=0&&r.end>r.start&&r.end<=text.length&&(r.style===undefined||object(r.style)));
  }
  function validate(data){
    if(!object(data)||!Array.isArray(data.scripts)||!Array.isArray(data.folders))throw Error('Biblioteca inválida: faltan guiones o carpetas.');
    for(const [kind,items] of [['folders',data.folders],['scripts',data.scripts]]){
      const ids=new Set();
      for(const x of items){
        if(!object(x)||typeof x.id!=='string'||!x.id.trim()||ids.has(x.id)||typeof x.name!=='string')throw Error('Biblioteca con identificadores inválidos o duplicados.');
        ids.add(x.id);
        if(kind==='scripts'){
          if(typeof x.text!=='string'||(x.folder!==undefined&&x.folder!==null&&typeof x.folder!=='string')||!validFormats(x.formats,x.text))throw Error('Guion o formato inválido: '+x.name.slice(0,80));
          if(x.history!=null&&(!Array.isArray(x.history)||!x.history.every(h=>object(h)&&typeof h.text==='string'&&validFormats(h.formats,h.text))))throw Error('Historial inválido: '+x.name.slice(0,80));
        }
      }
    }
    return data;
  }
  // Merge by ID. Preserve remote originals and local copies. Conflicting folder rename
  // stays one ID, so all scripts remain associated; conflicts are explicitly reported.
  function merge(base,local,remote,uid){
    [base,local,remote].forEach(validate);
    const conflicts=[];
    const root={};
    for(const k of new Set([...Object.keys(base),...Object.keys(local),...Object.keys(remote)])){
      if(k==='scripts'||k==='folders')continue;
      const b=base[k],l=local[k],r=remote[k];
      if(l!==undefined&&r!==undefined&&!same(l,r)&&!same(l,b)&&!same(r,b))throw Error('Metadato en conflicto: '+k+'; no se sobrescribió ninguna biblioteca.');
      const winner=l===undefined?r:r===undefined?l:same(l,r)?l:same(l,b)?r:l;
      if(winner!==undefined)Object.defineProperty(root,k,{value:clone(winner),enumerable:true,writable:true,configurable:true});
    }
    function items(kind){
      const b=new Map(base[kind].map(x=>[x.id,x])),l=new Map(local[kind].map(x=>[x.id,x])),r=new Map(remote[kind].map(x=>[x.id,x]));
      const out=[],all=new Set([...r.keys(),...l.keys(),...b.keys()]);
      for(const id of all){
        const old=b.get(id),a=l.get(id),c=r.get(id);
        if(same(a,c)){if(a)out.push(a);continue;}
        if(same(a,old)){if(c)out.push(c);continue;}
        if(same(c,old)){if(a)out.push(a);continue;}
        conflicts.push((kind==='folders'?'Carpeta':'Guion')+': '+(a||c||old).name);
        if(kind==='folders'){if(a&&c)conflicts.push('Nombres: '+a.name+' / '+c.name);if(c||a)out.push(c||a);continue;}
        if(c)out.push(c);
        if(a&&!c){out.push(a);continue;}
        if(a){const name=a.name+' (conflicto local)';if(!remote.scripts.some(x=>same(x,{...a,id:x.id,name}))) {let id2;do{id2=uid();}while(all.has(id2)||out.some(x=>x.id===id2));out.push({...a,id:id2,name});}}
      }
      return out;
    }
    const folders=items('folders'),ids=new Set(folders.map(f=>f.id));
    const scripts=items('scripts').map(s=>s.folder&&!ids.has(s.folder)?{...s,folder:''}:s);
    return {library:validate({...root,scripts,folders}),conflicts};
  }
  // Import is additive; existing IDs and user data never replaced. Conflicts retain a copy.
  function importLibrary(current,incoming,uid){
    validate(current);validate(incoming);
    const result=clone(current);for(const k of Object.keys(incoming)){if(!['scripts','folders','backupVersion','prefs','profiles','profile','positions','keys','clickAction'].includes(k)&&!Object.hasOwn(result,k))Object.defineProperty(result,k,{value:clone(incoming[k]),enumerable:true,writable:true,configurable:true});}
    const folderMap=new Map(), fids=new Set(result.folders.map(f=>f.id)),sids=new Set(result.scripts.map(s=>s.id));
    for(const f of incoming.folders){
      const existing=result.folders.find(x=>x.id===f.id);
      if(!existing){result.folders.push(clone(f));fids.add(f.id);folderMap.set(f.id,f.id);}
      else if(same(existing,f))folderMap.set(f.id,f.id);
      else {const name=f.name+' (copia)',prior=result.folders.find(x=>same(x,{...f,id:x.id,name}));if(prior){folderMap.set(f.id,prior.id);continue;}let id;do{id=uid();}while(fids.has(id));fids.add(id);folderMap.set(f.id,id);result.folders.push({...clone(f),id,name});}
    }
    let added=0,conflicts=0;
    for(const s of incoming.scripts){
      const mapped={...clone(s),folder:folderMap.get(s.folder)??(fids.has(s.folder)?s.folder:'')};
      const existing=result.scripts.find(x=>x.id===s.id);
      if(existing&&same({...existing,folder:existing.folder||''},mapped))continue;
      if(existing){const name=mapped.name+' (copia)';if(result.scripts.some(x=>same(x,{...mapped,id:x.id,name})))continue;let id;do{id=uid();}while(sids.has(id));mapped.id=id;mapped.name=name;conflicts++;}
      result.scripts.push(mapped);sids.add(mapped.id);added++;
    }
    return {library:validate(result),added,conflicts};
  }
  // A single atomic storage item, including sync base. Do not overwrite stale or corrupt data.
  function read(storage,key,legacy){
    const raw=storage.getItem(key);
    if(raw===null)return {raw,library:validate(legacy.library),base:validate(legacy.base)};
    const env=JSON.parse(raw);
    if(!object(env)||env.version!==1)throw Error('Copia local incompatible; exporta tus datos antes de continuar.');
    return {raw,library:validate(env.library),base:validate(env.base===null?env.library:env.base)};
  }
  function write(storage,key,expected,library,base){
    validate(library);validate(base);
    if(storage.getItem(key)!==expected)throw Error('Otra pestaña cambió la biblioteca. Recarga antes de guardar; tus cambios siguen abiertos.');
    const raw=JSON.stringify({version:1,library,base:same(library,base)?null:base});
    if(raw!==expected)storage.setItem(key,raw);
    if(storage.getItem(key)!==raw)throw Error('Escritura concurrente detectada. No cierres esta ventana; exporta tus cambios.');
    return raw;
  }
  function previousBlock(offsets,here){if(!offsets.length)return 0;let current=0;for(let i=0;i<offsets.length;i++){if(offsets[i]<=here+2)current=i;else break;}return offsets[Math.max(0,current-1)];}
  function fresh(timestamp,now=Date.now()){const t=Date.parse(timestamp),age=now-t;return Number.isFinite(age)&&age>=-3000&&age<10000;}
  function safePrefs(raw){
    if(!object(raw))return null;
    const out={};
    const bounds={speed:[40,320],size:[22,100],width:[15,100],line:[1,2.5],guidePos:[5,95],guideWeight:[1,10],guideAlpha:[10,100],voiceSmooth:[0,100],voiceLead:[0,15],horizontal17:[0,100],maxWidth17:[0,4000]};
    const choices={delay:[0,3,5,10],retakeDelay:[0,3,5,10],flip:['none','x','y','xy'],font:['Arial','Verdana','Georgia','system-ui','monospace'],readingMode:['auto','voice'],voiceLang:['es-CO','es-ES','es-MX','en-US']};
    for(const [k,v] of Object.entries(raw)){
      if(Object.hasOwn(bounds,k)){const [min,max]=bounds[k];if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)return null;out[k]=v;}
      else if(Object.hasOwn(choices,k)){if(!choices[k].includes(v))return null;out[k]=v;}
      else if(['guide','keepAwake','retake','edges17'].includes(k)){if(typeof v!=='boolean')return null;out[k]=v;}
      else if(['fg','bg','guideColor'].includes(k)){if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))return null;out[k]=v;}
    }
    return out;
  }
  return {empty,validate,validFormats,same,merge,importLibrary,read,write,previousBlock,fresh,safePrefs};
});
