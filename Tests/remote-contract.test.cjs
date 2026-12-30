const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const JPRetake=require('../retake-core.js');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const defs=html.slice(html.indexOf('const rsDefs='),html.indexOf('const rsBoolean='));
const number=html.split('\n').find(x=>x.startsWith('function rsNumber('));
const ctx=vm.createContext({JPRetake});
vm.runInContext(defs+'\n'+number,ctx);
for(const {command,valid} of require('./remote-v5-fixtures.json')){
 const p=command.split(':');let ok=false;
 if(p.length===3&&p[0]==='set'&&/^\d+$/.test(p[2])&&String(Number(p[2]))===p[2]){
   ok=vm.runInContext('rsNumber('+JSON.stringify(p[1])+','+JSON.stringify(Number(p[2]))+')!==null',ctx);
   if(p[1]==='retake'||p[1]==='retakeDelay')ok=ok&&!!JPRetake.setting(command);
 }
 assert.equal(ok,valid,command);
}
console.log('OK '+require('./remote-v5-fixtures.json').length+' comandos canónicos v5 en validadores web');
