// Real WebRTC voice chat between two browsers through the game server.
// Fake microphones (Chromium test tone).  Run: BASE=http://localhost:8080 node test/e2e/voice_e2e.js
const {chromium}=require('playwright');
const BASE=process.env.BASE||'http://localhost:8095';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0; const assert=(c,m)=>{if(!c){fails++;console.log('FAIL',m)}else console.log('ok  ',m)};
async function api(page,a,p){return page.evaluate(([a,p])=>new Promise(res=>apiCall(a,p,(e,j)=>res(j))),[a,p]);}
(async()=>{
  const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required','--disable-features=WebRtcHideLocalIpsWithMdns']});
  const errs=[];
  const mk=async()=>{const ctx=await b.newContext({viewport:{width:960,height:720},permissions:['microphone']});const p=await ctx.newPage();
    p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,200))});p.on('response',r=>{if(r.status()>=400)errs.push('URL '+r.status()+' '+r.url())});
    await p.goto(BASE+'/war_room.html');await sleep(1500);await p.keyboard.press('Space');await sleep(800);return p;};
  const A=await mk(),B=await mk();
  const n=Date.now()%100000;
  const ra=await api(A,'register',{name:'Vox'+n,pass:'secret12',age13:'1'}),rb=await api(B,'register',{name:'Echo'+n,pass:'secret12',age13:'1'});
  assert(ra.ok&&rb.ok,'two accounts');
  for(const [p,r] of [[A,ra],[B,rb]]) await p.evaluate(([t,d])=>{finishLogin(d.name,t,'server',d,true);if(typeof closeAuthScreen==='function')closeAuthScreen();introChecked=true;welcomeChecked=true;gameState='menu';menuPage='together';},[r.token,r]);
  await sleep(2500);
  assert(await A.evaluate(()=>net.state)==='on'&&await B.evaluate(()=>net.state)==='on','both online');
  await A.evaluate(()=>{settings.vc.enabled=true;saveVc()}); await B.evaluate(()=>{settings.vc.enabled=true;saveVc()});
  await A.evaluate(()=>netSend({t:'lobby_create',char:'crimson'})); await sleep(700);
  const code=await A.evaluate(()=>net.lobby.code);
  await B.evaluate(c=>netSend({t:'lobby_join',code:c,char:'ranger'}),code);
  let st='';
  for(let i=0;i<40;i++){await sleep(250);st=await A.evaluate(()=>vc.state)+'/'+await B.evaluate(()=>vc.state);if(st==='connected/connected')break;}
  assert(st==='connected/connected','voice connects peer to peer ('+st+')');
  await A.screenshot({path:require('os').tmpdir()+'/wr_vc_lobby.png'});
  // push to talk: B hears A only while V is held
  await sleep(600);
  const peak0=async(p)=>p.evaluate(()=>new Promise(r=>{let m=0,n=0;const i=setInterval(()=>{m=Math.max(m,vc.partnerLevel);if(++n>20){clearInterval(i);r(m)}},50)}));
  const quiet=await peak0(B);
  assert(await A.evaluate(()=>vc.track.enabled)===false,'A silent until talking');
  await A.keyboard.down('KeyV'); await sleep(1500);
  const peak=async(p)=>p.evaluate(()=>new Promise(r=>{let m=0,t=0,n=0;const i=setInterval(()=>{m=Math.max(m,vc.partnerLevel);t=t||vc.partnerTalking;if(++n>20){clearInterval(i);r([m,t])}},50)}));
  const [loud,talk]=await peak(B);
  await B.screenshot({path:require('os').tmpdir()+'/wr_vc_talking.png'});
  await A.keyboard.up('KeyV'); await sleep(1500);
  const [after]=await peak(B);
  console.log('levels quiet/loud/after',quiet.toFixed(3),loud.toFixed(3),after.toFixed(3));
  assert(loud>0.01&&loud>quiet*3&&talk,'partner hears push-to-talk audio');
  assert(after<loud/3,'released: silent again');
  // mute partner on B: the audio element is muted
  await B.evaluate(()=>{settings.vc.mutePartner=true;saveVc()}); await sleep(200);
  assert(await B.evaluate(()=>vc.el.muted)===true,'mute partner mutes playback');
  await B.evaluate(()=>{settings.vc.mutePartner=false;settings.vc.partnerVol=0.3;saveVc()}); await sleep(200);
  assert(await B.evaluate(()=>Math.abs(vc.el.volume-0.3*(settings.volMaster===undefined?1:settings.volMaster))<0.01),'partner volume applied');
  // match start keeps voice up
  await B.evaluate(()=>netSend({t:'lobby_me',ready:true})); await sleep(300);
  await A.evaluate(()=>netSend({t:'start'})); await sleep(2500);
  assert(await A.evaluate(()=>vs.phase)!=='lobby'&&await A.evaluate(()=>vc.state)==='connected','voice stays connected into the match');
  await A.evaluate(()=>{settings.vc.mode='open';saveVc()}); await sleep(1500);
  assert((await peak0(B))>0.01,'open mic during the match');
  await A.screenshot({path:require('os').tmpdir()+'/wr_vc_match.png'});
  // B leaves: A's call closes and waits
  await B.evaluate(()=>leaveVersus('together')); await sleep(1500);
  assert(await B.evaluate(()=>vc.state)==='off'&&await B.evaluate(()=>vc.raw===null),'leaving ends voice and releases the mic');
  assert(await A.evaluate(()=>vc.pc===null),'partner side closes the call');
  console.log(errs.length?errs.join('\n'):'no page errors');
  assert(!errs.filter(e=>!/ERR_CONNECTION|stun/i.test(e)).length,'no page errors');
  await b.close();
  console.log(fails?'FAILED '+fails:'ALL PASSED'); process.exit(fails?1:0);
})();
