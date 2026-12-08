// shared helpers for the browser end-to-end tests
const {chromium}=require('playwright');
const BASE=process.env.BASE||'http://localhost:8095';
const SHOTS=require('os').tmpdir()+'/wr_';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0; const assert=(c,m)=>{if(!c){fails++;console.log('FAIL',m)}else console.log('ok  ',m)};
async function api(page,a,p){return page.evaluate(([a,p])=>new Promise(res=>apiCall(a,p,(e,j)=>res(j))),[a,p]);}
function watch(p,errs){p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,200))});p.on('response',r=>{if(r.status()>=400)errs.push('URL '+r.status()+' '+r.url())});}
async function open(b,errs,opts){const ctx=await b.newContext(Object.assign({viewport:{width:960,height:720}},opts||{}));const p=await ctx.newPage();watch(p,errs);
  if(opts&&opts.init) await p.addInitScript(opts.init);
  await p.goto(BASE+'/war_room.html');await sleep(1500);await p.keyboard.press('Space');await sleep(800);return p;}
async function canvasAt(p){const r=await p.evaluate(()=>{const r=canvas.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height}});return (x,y)=>[r.x+x*r.w/640,r.y+y*r.h/480];}
function finish(errs,b){const real=errs.filter(e=>!/ERR_CONNECTION|stun|favicon/i.test(e));if(real.length)console.log(real.slice(0,10).join('\n'));assert(!real.length,'no page errors / 404s');
  return b.close().then(()=>{console.log(fails?'FAILED '+fails:'ALL PASSED');process.exit(fails?1:0);});}
module.exports={chromium,BASE,SHOTS,sleep,assert,api,open,canvasAt,finish};
