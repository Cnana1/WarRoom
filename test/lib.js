const fs=require('fs'),vm=require('vm');
const root=require('path').join(__dirname,'..')+'/';
module.exports=function setup(files,opts){
opts=opts||{};
const noop=()=>{};
const grad={addColorStop:noop};
const ctxStub=new Proxy({}, {get:(t,k)=>k in t?t[k]:(k==='measureText'?()=>({width:100}):(k==='createLinearGradient'||k==='createRadialGradient')?()=>grad:noop),set:(t,k,v)=>{t[k]=v;return true}});
const store={}; const sstore={};
const mkCanvas=()=>({width:960,height:720,style:{},getContext:()=>ctxStub,addEventListener:noop,focus:noop,getBoundingClientRect:()=>({left:0,top:0,width:960,height:720})});
const canvasStub=mkCanvas();
const domReady=[]; const listeners={}; const canvasL={}; const winL={};
canvasStub.addEventListener=(e,f)=>{(canvasL[e]=canvasL[e]||[]).push(f)};
const sandbox={console,Math,JSON,Date,setInterval:noop,fetch:()=>Promise.reject(),URLSearchParams,encodeURIComponent,
 localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=v},removeItem:k=>{delete store[k]}},
 sessionStorage:{getItem:k=>sstore[k]||null,setItem:(k,v)=>{sstore[k]=v},removeItem:k=>{delete sstore[k]}},
 location:{protocol:'http:'}, performance:{now:()=>Date.now()}, navigator:{getGamepads:()=>globalThis.__pads||[]}, setTimeout:(f,t)=>{if(!t||t<100)f();return 0}, Promise,
 Image:function(){this.complete=true;this.naturalWidth=64},
 window:{addEventListener:(e,f,c)=>{listeners[e]=f;f.cap=!!c;(winL[e]=winL[e]||[]).push(f)}},
 document:{createElement:()=>mkCanvas(),getElementById:id=>id==='theCanvas'?canvasStub:null,addEventListener:(e,f)=>{if(e==='DOMContentLoaded')domReady.push(f)}}};
vm.createContext(sandbox);
for(const f of files) vm.runInContext(fs.readFileSync(root+f,'utf8'),sandbox,{filename:f});
domReady.forEach(f=>f());
const run=c=>vm.runInContext("(function(){return eval("+JSON.stringify(c)+")})()",sandbox);
const press=code=>sandbox.document.onkeydown({code,target:{},preventDefault:noop});
const rel=code=>sandbox.document.onkeyup({code,target:{}});
const ticks=n=>{for(let i=0;i<n;i++)run('Tick()')};
let fails=0;const assert=(c,m)=>{if(!c){fails++;console.log('FAIL',m)}else console.log('ok  ',m)};
const click=(x,y)=>{(canvasL.click||[]).forEach(f=>f({button:0,clientX:x*1.5,clientY:y*1.5}))};
const skipScenes=(pick)=>{run("var _n=0;while(gameState==='cutscene'&&_n++<12){cutscene.i=cutscene.def.panels.length-1;cutscene.t=9999;cutscene.choiceT=99;if(typeof pendingChoice==='function'&&pendingChoice())makeChoice(Math.min("+(pick||0)+",pendingChoice().length-1));else finishCutscene();}");ticks(2)};
const api={sandbox,canvasL,winL,run,press,rel,ticks,assert,click,store,canvasStub,skipScenes,
 done:()=>{console.log(fails?('FAILED '+fails):'ALL PASSED');process.exitCode=fails?1:0}};
if(!opts.fresh) run("if(typeof welcomeChecked!=='undefined'){welcomeChecked=true;if(!settings.scheme)settings.scheme='kbm';var __fl=finishLogin;finishLogin=function(){var r=__fl.apply(this,arguments);welcomeChecked=true;return r};}");
run("globalThis.resetBuild=function(){resetPerks();recomputeStats();playerHealth=maxHealth;playerArmor=stats.startArmor;resetPlayerStatus();resetWeapons();}");
return api;
};
