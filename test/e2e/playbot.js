// Playthrough bot (step 66): plays the campaign / Survival / Daily / tutorial with real
// keyboard + mouse input and logs page errors, 404s, stuck states, overlapping or off-screen
// text, low FPS and memory, with a screenshot of every new screen.
//   node test/e2e/playbot.js <outdir> [--god] [--minutes=60] [--mode=campaign|survival|daily] [--tutorial] [--choices=random|first|second] [--assist=0.25]
//   (start the server first and set BASE, e.g. BASE=http://localhost:8080; default is :8095)
// War Room playthrough bot: plays the campaign with real keyboard/mouse input,
// reads game state to decide, logs bugs (errors, 404s, stuck states, text overlaps,
// off-screen text), and saves screenshots of every new screen.
// usage: node bot.js <outdir> [--god] [--fighter=soldier] [--minutes=60] [--tutorial] [--choices=random|first|second]
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const args=process.argv.slice(2);const OUT=args[0]||'/tmp/wr/play/run1';fs.mkdirSync(OUT,{recursive:true});
const opt=k=>{const a=args.find(x=>x.startsWith('--'+k));if(!a)return null;const v=a.split('=')[1];return v===undefined?true:v;};
const MODE=opt('mode')||'campaign';const GOD=!!opt('god'), MINUTES=+(opt('minutes')||60), FIGHTER=opt('fighter')||null, TUT=!!opt('tutorial'), CHOICES=opt('choices')||'random', ASSIST=opt('assist')!==null?+opt('assist'):0.25;
const BASE=process.env.BASE||'http://localhost:8095';
const log=[];const L=(...a)=>{const s=a.join(' ');log.push(new Date().toISOString().slice(11,19)+' '+s);console.log(s);};
const issues=[];const seenIssue=new Set();
const issue=(kind,msg,shot)=>{const k=kind+'|'+msg;if(seenIssue.has(k))return;seenIssue.add(k);issues.push({kind,msg,shot,t:Date.now()});L('ISSUE',kind,msg);};
(async()=>{
const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
const ctx=await b.newContext({viewport:{width:1280,height:900}});const p=await ctx.newPage();
p.on('pageerror',e=>issue('pageerror',e.message.slice(0,300)));
p.on('console',m=>{if(m.type()==='error'&&!/favicon/.test(m.text()))issue('console',m.text().slice(0,300));});
p.on('response',r=>{if(r.status()>=400&&!/favicon|\/api\//.test(r.url()))issue('http',r.status()+' '+r.url());});
await p.goto(BASE+'/war_room.html');await sleep(2500);
// ---------- in-page helpers
await p.evaluate(()=>{
  const cv=document.getElementById('theCanvas');
  window.__bot={frames:[],lastT:performance.now(),dts:[],texts:null,cur:[]};
  (function loop(){const t=performance.now();__bot.dts.push(t-__bot.lastT);if(__bot.dts.length>240)__bot.dts.shift();__bot.lastT=t;requestAnimationFrame(loop);})();
  const _rpf=window.runPreFrame;
  window.runPreFrame=function(){__bot.texts=__bot.cur;__bot.cur=[];return _rpf.apply(this,arguments);};
  const P=CanvasRenderingContext2D.prototype,_ft=P.fillText;
  P.fillText=function(t,x,y,mw){
    if(this.canvas===cv&&t!==undefined&&String(t).trim()){
      const s=String(t);let w=this.measureText(s).width;if(mw&&w>mw)w=mw;
      const m=/(\d+(?:\.\d+)?)px/.exec(this.font);const fs=m?parseFloat(m[1]):10;
      const al=this.textAlign,bl=this.textBaseline;
      let x0=(al==='center')?x-w/2:(al==='right'||al==='end')?x-w:x;
      let y0=(bl==='middle')?y-fs*0.5:(bl==='top'||bl==='hanging')?y:(bl==='bottom'||bl==='ideographic')?y-fs:y-fs*0.78;
      const T=this.getTransform();const sx=T.a,sy=T.d;
      __bot.cur.push({t:s,x:(x0*sx+T.e),y:(y0*sy+T.f),w:w*sx,h:fs*sy,a:this.globalAlpha});
    }
    return _ft.apply(this,arguments);
  };
  // BFS path for the player's feet
  window.__path=function(tx,ty){
    const F=PLAYER_FEET,G=8,W=Math.ceil(CANVAS_W/G),H=Math.ceil(CANVAS_H/G);
    const fx=PlayerX+F.ox,fy=PlayerY+F.oy;
    const free=(cx,cy)=>{const x=cx*G-F.w/2,y=cy*G-F.h/2;if(x<0||y<0||x+F.w>CANVAS_W||y+F.h>CANVAS_H)return false;return !rectBlocked(x,y,F.w,F.h);};
    const sx=Math.round((fx+F.w/2)/G),sy=Math.round((fy+F.h/2)/G);
    // target: feet centre ~ target point
    let gx=Math.round(tx/G),gy=Math.round(ty/G);
    const prev=new Int32Array(W*H).fill(-1);const q=[sy*W+sx];prev[sy*W+sx]=sy*W+sx;let best=-1,bd=1e9;
    for(let qi=0;qi<q.length&&qi<6000;qi++){const c=q[qi],cx=c%W,cy=(c/W)|0;const d=Math.hypot(cx-gx,cy-gy);if(d<bd){bd=d;best=c;}if(d<1.5)break;
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const nx=cx+dx,ny=cy+dy;if(nx<0||ny<0||nx>=W||ny>=H)continue;const n=ny*W+nx;if(prev[n]!==-1)continue;if(!free(nx,ny))continue;if(dx&&dy&&(!free(cx+dx,cy)||!free(cx,cy+dy)))continue;prev[n]=c;q.push(n);}}
    if(best<0)return null;const pts=[];let c=best;let guard=0;while(c!==prev[c]&&guard++<2000){pts.push([(c%W)*G,((c/W)|0)*G]);c=prev[c];}pts.reverse();
    // first waypoint at least ~20px away
    let wp=pts.find(pt=>Math.hypot(pt[0]-(fx+F.w/2),pt[1]-(fy+F.h/2))>18)||pts[pts.length-1]||[tx,ty];
    return {wp,len:pts.length,end:best===null?null:[(best%W)*G,((best/W)|0)*G],reach:bd<3};
  };
});
// ---------- state snapshot
const snap=()=>p.evaluate(()=>{
  const g=window;const F=PLAYER_FEET;
  const btn=menuButtons.map(b=>({k:String(b.key||b.label||'').split('|')[0],x:b.x,y:b.y,w:b.w,h:b.h}));
  const en=(enemies||[]).filter(e=>!e.dead).map(e=>({x:e.x,y:e.y,boss:!!e.boss,type:e.type,hp:e.hp,st:e.state,sub:!!((e.def&&e.def.ai==='drowned'&&e.state==='spawn'&&!e.rose)||e.state==='under'||e.state==='dive')}));
  const cs=g.cutscene?{id:cutscene.id,i:cutscene.i,n:cutscene.def.panels.length,choice:!!(cutscene.def.panels[cutscene.i]||{}).choice,nc:((cutscene.def.panels[cutscene.i]||{}).choice||[]).length,typed:cutscene.t,who:(cutscene.def.panels[cutscene.i]||{}).who||''}:null;
  const fx=PlayerX+F.ox+F.w/2,fy=PlayerY+F.oy+F.h/2;
  const o={gs:gameState,page:typeof menuPage!=='undefined'?menuPage:'',paused:!!paused,lvl:level,mode:gameMode,et:typeof encounterType!=='undefined'?encounterType:'',
    btn,en,cs,px:playerCenterX(),py:playerCenterY(),fx,fy,hp:playerHealth,mhp:maxHealth,dead:!!playerDead,
    key:(typeof roomKey!=='undefined'&&roomKey&&!roomKey.found&&!(typeof keyStash!=='undefined'&&keyStash))?[roomKey.x,roomKey.y]:null,
    exit:(typeof exitDoor!=='undefined'&&exitDoor&&!exitDoor.locked)?[exitDoor.x,exitDoor.y,exitDoor.portal?1:0]:null,
    altars:(typeof altars!=='undefined'?altars:[]).filter(a=>!a.taken).map(a=>[a.x,a.y]),
    chest:(typeof chest!=='undefined'&&chest)?{x:chest.x,y:chest.y,st:chest.state}:null,
    lock:(typeof lockpick!=='undefined'&&lockpick)?{pos:lockpick.pos,zone:lockpick.zone,w:lockpick.zoneW}:null,
    chal:(typeof challenge!=='undefined'&&challenge&&challenge.state!=='done')?{x:challenge.x,y:challenge.y,st:challenge.state,g:challenge.game}:null,
    mg:(typeof mg!=='undefined'&&mg)?{g:mg.game,w:!!mg.waiting,t:mg.t}:null,
    pell:(typeof pellCage!=='undefined'&&pellCage&&!pellCage.done)?[pellCage.x,pellCage.y]:null,
    sefa:(typeof sefaSpot!=='undefined'&&sefaSpot&&!sefaSpot.done)?[sefaSpot.x,sefaSpot.y]:null,
    med:(typeof medCrate!=='undefined'&&medCrate&&!medCrate.taken&&!medCrate.gone)?[medCrate.x,medCrate.y]:null,
    it:(typeof interactTarget==='function'&&interactTarget())?interactTarget().label:null,
    title:!!(hudFx&&hudFx.titleCard),doorsI:typeof doorsInteractive!=='undefined'?doorsInteractive:false,
    doors:(typeof doorSlots!=='undefined'?doorSlots:[]).map(d=>({x:d.x,type:d.type,rev:d.revealed})),
    ammo:(typeof ammo!=='undefined'&&ammo.pistol)?ammo.pistol.mag:null,res:(typeof ammo!=='undefined'&&ammo.pistol)?ammo.pistol.reserve:null,melee:typeof activeWeapon==='function'?!!(activeWeapon().melee||activeWeapon().gadget):false,reload:typeof reloadTimer!=='undefined'?reloadTimer:0,
    ult:typeof ultReady==='function'?!!ultReady():false,wave:(typeof wave!=='undefined'&&wave)?wave.index:null,tc:typeof trapCleared!=='undefined'?trapCleared:null,
    fps:(()=>{const d=__bot.dts.slice(-120);const m=d.reduce((a,b)=>a+b,0)/Math.max(1,d.length);return Math.round(1000/m);})(),
    xp:typeof xp!=='undefined'?xp:0,rank:typeof rankInfo==='function'?rankInfo(xp+(g.levelXp||0)).rank:0,
    mem:performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):0,tut:(gameMode==='tutorial'&&typeof tut!=='undefined'&&tut&&TUT_STEPS[tut.i])?{i:tut.i,n:TUT_STEPS.length,title:TUT_STEPS[tut.i].title,info:!!TUT_STEPS[tut.i].info,shot:!!(tut.s&&tut.s.shot),orbs:(orbs||[]).slice(0,1).map(o=>[o.x,o.y])}:null,survPick:typeof survPick!=='undefined'&&!!survPick,fl:(typeof floatTexts!=='undefined'?floatTexts.length:0),toast:(typeof net!=='undefined'&&net.toasts)?net.toasts.length:0};
  return o;});
const textCheck=()=>p.evaluate(()=>{
  const Lt=(__bot.texts||[]).filter(r=>r.a>=0.3&&r.w>1);const cv=document.getElementById('theCanvas');const hits=[];
  for(let i=0;i<Lt.length;i++)for(let j=i+1;j<Lt.length;j++){const a=Lt[i],c=Lt[j];if(a.t===c.t&&Math.abs(a.x-c.x)<4&&Math.abs(a.y-c.y)<4)continue;
    const ix=Math.min(a.x+a.w,c.x+c.w)-Math.max(a.x,c.x),iy=Math.min(a.y+a.h,c.y+c.h)-Math.max(a.y,c.y);if(ix<=2||iy<=2)continue;
    if(ix*iy/Math.min(a.w*a.h,c.w*c.h)<0.15)continue;hits.push(a.t.slice(0,40)+' X '+c.t.slice(0,40));}
  for(const r of Lt){if(r.x<-3||r.y<-3||r.x+r.w>cv.width+3||r.y+r.h>cv.height+3)hits.push('OFFSCREEN '+r.t.slice(0,50));}
  return hits;});
// ---------- input helpers
const held=new Set();
const setKeys=async(want)=>{for(const k of ['KeyW','KeyA','KeyS','KeyD']){if(want.has(k)&&!held.has(k)){await p.keyboard.down(k);held.add(k);}else if(!want.has(k)&&held.has(k)){await p.keyboard.up(k);held.delete(k);}}};
const releaseAll=async()=>{await setKeys(new Set());if(mouseDown){await p.mouse.up();mouseDown=false;}};
let mouseDown=false;
const toPage=async(x,y)=>p.evaluate(([x,y])=>{const c=canvas.getBoundingClientRect();return [c.left+x*c.width/640,c.top+y*c.height/480];},[x,y]);
const clickCanvas=async(x,y)=>{const q=await toPage(x,y);await p.mouse.click(q[0],q[1]);};
const moveToward=async(s,tx,ty)=>{const r=await p.evaluate(([x,y])=>__path(x,y),[tx,ty]);let wx=tx,wy=ty;if(r&&r.wp){wx=r.wp[0];wy=r.wp[1];}
  const dx=wx-s.fx,dy=wy-s.fy,want=new Set();if(Math.abs(dx)>4){want.add(dx>0?'KeyD':'KeyA');}if(Math.abs(dy)>4){want.add(dy>0?'KeyS':'KeyW');}await setKeys(want);return r;};
const press=async(k)=>{await p.keyboard.press(k);};
let shotN=0;const shot=async(name)=>{const f=path.join(OUT,String(++shotN).padStart(4,'0')+'_'+name.replace(/[^a-z0-9_-]+/gi,'_').slice(0,60)+'.png');await p.screenshot({path:f});return f;};
// ---------- main loop
const t0=Date.now();let last={gs:null},sameSince=Date.now(),lastPos=[0,0],stillSince=Date.now();let lastShotT=0;let refills=0;let deaths=0;
const seenCut=new Set(),seenPage=new Set();let lastTextT=0;const levelTimes={};let curLvl=0,lvlStart=Date.now();const doorPicks={trap:0,warroom:0,powerup:0};
let lockLoop=false;let lastTut=-1,tutSince=Date.now();let emptySince=Date.now();let mgSince=0;let lastF=0;let stuckNudges=0;let lastIt=null;
while(Date.now()-t0<MINUTES*60000){
  let s;try{s=await snap();}catch(e){L('snap error',e.message);await sleep(500);continue;}
  // bookkeeping
  if(s.gs!==last.gs||s.page!==last.page){L('STATE',s.gs,s.page||'',s.et||'','L'+s.lvl,'hp',Math.round(s.hp)+'/'+s.mhp,'rank',s.rank,'fps',s.fps);sameSince=Date.now();
    const key=s.gs+':'+(s.gs==='menu'?s.page:s.et);if(!seenPage.has(key)){seenPage.add(key);await sleep(350);await shot(key);} }
  if(s.lvl!==curLvl&&s.mode==='campaign'){if(curLvl)levelTimes[curLvl]=Math.round((Date.now()-lvlStart)/1000);curLvl=s.lvl;lvlStart=Date.now();L('LEVEL',s.lvl);}
  if(Date.now()-sameSince>150000&&!['encounter'].includes(s.gs)){issue('stuck','state '+s.gs+' '+(s.page||'')+' unchanged 150 s',await shot('stuck_'+s.gs));sameSince=Date.now();}
  if(s.fps<35&&s.gs==='encounter')issue('fps','low fps '+s.fps+' in L'+s.lvl+' '+s.et);
  if(s.fl>60)issue('floattext','float texts piling up: '+s.fl);
  if(Date.now()-lastTextT>900){lastTextT=Date.now();try{const h=await textCheck();for(const x of h){const k='text|'+s.gs+'|'+x;if(!seenIssue.has(k)){issue('text',s.gs+'/'+(s.page||s.et)+': '+x,await shot('text_'+s.gs));}}}catch(e){}}
  if(s.gs==='encounter'&&Date.now()-lastShotT>25000){lastShotT=Date.now();await shot('L'+s.lvl+'_'+s.et);L('mem',s.mem,'MB fps',s.fps,'L'+s.lvl,s.et,'enemies',s.en.length,'hp',Math.round(s.hp));}
  if(s.mem>900)issue('memory','JS heap '+s.mem+' MB');
  last=s;
  // god/assist
  if(s.gs==='encounter'&&!s.dead){if(GOD)await p.evaluate(()=>{playerHealth=maxHealth});else if(ASSIST>0&&s.hp<s.mhp*ASSIST){refills++;await p.evaluate(()=>{playerHealth=maxHealth});L('assist refill #'+refills,'L'+s.lvl,s.et);}}
  // ---------- decisions
  try{
  if(s.gs==='auth'){await p.click('#authGuest').catch(()=>{});await sleep(500);continue;}
  if(s.gs==='loading'){await press('Space');await sleep(600);continue;}
  if(s.gs==='cutscene'&&s.cs){await releaseAll();
    const ck=s.cs.id+'#'+s.cs.i;if(!seenCut.has(ck)){seenCut.add(ck);await sleep(300);await shot('cs_'+s.cs.id+'_'+s.cs.i);}
    if(s.cs.choice){await press('Enter');await sleep(250);const n=s.cs.nc||2;let pick=CHOICES==='first'?1:CHOICES==='second'?Math.min(2,n):1+Math.floor(Math.random()*n);L('choice',s.cs.id,pick);await press('Digit'+pick);await sleep(400);}
    else{await press('Enter');await sleep(200);await press('Enter');await sleep(250);}continue;}
  if(s.gs==='menu'){await releaseAll();
    const pol=[[/^Skip for now$/,!TUT],[/^Start the tutorial$/,TUT],[/^Use these and start the tutorial$/,true],[/^Keyboard \+ mouse$/,true],[/^PLAY$/,MODE==='campaign'],[/^Survival$/,MODE==='survival'],[/^Daily Challenge$/,MODE==='daily'],[/^New Campaign$|^Campaign$/,MODE==='campaign'],[/^New campaign|^Start a new|^New run|^Start fresh/i,true],
      [FIGHTER?new RegExp('^'+FIGHTER,'i'):/^Soldier/,true],[/^(Deploy|Start|Begin|Confirm|Choose|Play as|Go)\b/i,true],[/^Continue$/,true]];
    let did=false;for(const [re,on] of pol){if(!on)continue;const bt=s.btn.find(x=>re.test(x.k));if(bt){L('menu',s.page,'->',bt.k);await clickCanvas(bt.x+bt.w/2,bt.y+bt.h/2);did=true;await sleep(700);break;}}
    if(!did){L('menu no policy',s.page,JSON.stringify(s.btn.map(x=>x.k)));await shot('menu_'+s.page);await press('Escape');await sleep(800);}
    continue;}
  if(['upgrade','ultPick','petPick','tally','survivalOver','gameOver','survPick'].includes(s.gs)||(s.gs==='encounter'&&s.survPick)){await releaseAll();
    const k=s.gs+':'+s.lvl;if(!seenPage.has(k)){seenPage.add(k);await sleep(400);await shot(s.gs+'_L'+s.lvl);}
    let cands=s.btn.filter(x=>!/menu|quit|exit|later|skip|back|book|locker/i.test(x.k));
    if(s.gs==='tally'||s.gs==='gameOver'){cands=s.btn.filter(x=>/continue|next|retry|try again|onward|doors/i.test(x.k));if(!cands.length){await press('Enter');await sleep(600);continue;}}
    if(cands.length){const bt=cands[Math.floor(Math.random()*cands.length)];L(s.gs,'->',bt.k);await clickCanvas(bt.x+bt.w/2,bt.y+bt.h/2);await sleep(600);}else{await press('Enter');await press('Digit1');await sleep(600);}continue;}
  if(s.gs==='doors'){await releaseAll();if(!s.doorsI){await sleep(300);continue;}
    // prefer the door type picked least (types are hidden; just pick random index)
    const i=Math.floor(Math.random()*s.doors.length);const d=s.doors[i];L('door pick',i);await clickCanvas(d.x+75,140+120);await sleep(800);continue;}
  if(s.gs==='ghost'){await releaseAll();await sleep(1500);const bt=s.btn.find(x=>/retry/i.test(x.k));if(bt){L('ghost -> retry');await clickCanvas(bt.x+bt.w/2,bt.y+bt.h/2);}else{L('ghost: walking to retry door');await p.keyboard.down('KeyA');await sleep(1500);await p.keyboard.up('KeyA');await p.keyboard.down('KeyW');await sleep(2500);await p.keyboard.up('KeyW');}await sleep(800);continue;}
  if(s.gs==='revealing'||s.gs==='dying'||s.gs==='ghostFade'){await releaseAll();if(s.gs==='dying'&&!seenPage.has('dead'+s.lvl)){seenPage.add('dead'+s.lvl);deaths++;await shot('death_L'+s.lvl);}await sleep(300);continue;}
  if(s.gs==='gameComplete'){await releaseAll();await sleep(1500);await shot('gameComplete');L('GAME COMPLETE');break;}
  if(s.gs==='encounter'||s.gs==='exitReady'){
    if(s.paused){await press('Escape');await sleep(300);continue;}
    // minigame
    if(s.mg){if(!mgSince)mgSince=Date.now();await releaseAll();if(s.mg.w){if(!s.title){await shot('mg_card_'+s.mg.g);await press('Space');}await sleep(400);continue;}
      // play badly: random clicks / F
      const q=[100+Math.random()*440,160+Math.random()*260];await clickCanvas(q[0],q[1]);await press('KeyF');await sleep(300);
      if(Date.now()-mgSince>90000){issue('minigame','minigame '+s.mg.g+' still running after 90 s',await shot('mg_long_'+s.mg.g));mgSince=Date.now();}
      continue;} else mgSince=0;
    // lockpick: time the presses
    if(s.lock){await releaseAll();for(let k=0;k<400;k++){const l=await p.evaluate(()=>lockpick?{pos:lockpick.pos,zone:lockpick.zone,w:lockpick.zoneW}:null);if(!l)break;if(Math.abs(l.pos-l.zone)<l.w/4){await press('KeyF');await sleep(120);}else await sleep(8);}continue;}
    if(s.tut){const T=s.tut;if(T.i!==lastTut){lastTut=T.i;L('tutorial step',T.i+1,'/',T.n,T.title);await shot('tut_'+T.title);tutSince=Date.now();}
      if(Date.now()-tutSince>90000){issue('tutorial','stuck on tutorial step '+T.title,await shot('tutstuck'));tutSince=Date.now();}
      if(T.info){await releaseAll();await press('Enter');await sleep(400);continue;}
      const tt=T.title;
      if(tt==='MOVE'||tt==='SPRINT'){await p.keyboard.down('ShiftLeft');const t=Date.now()/700;await moveToward(s,320+Math.cos(t)*150,300+Math.sin(t)*80);await sleep(120);await p.keyboard.up('ShiftLeft');continue;}
      if(tt==='RELOAD'){await press('KeyR');await sleep(300);continue;}
      if(/SIGNATURE/.test(tt)){await press('KeyE');await sleep(300);continue;}
      if(/GADGET|THROW|GRENADE/.test(tt)){await press('KeyG');await sleep(400);}
      if(tt==='XP ORBS'&&T.orbs.length){await moveToward(s,T.orbs[0][0],T.orbs[0][1]);await sleep(90);continue;}
      if(tt==='TERRAIN'){await moveToward(s,320,222);await sleep(90);continue;}
      if(tt==='AIM AND STRIKE'){await press('Digit1');}
      if(tt==='GUN'){await press('Digit2');if(T.shot)await press('KeyR');}
    }
    const alive=s.en.filter(e=>!e.sub);
    // targets
    let tgt=null,why='';
    if(alive.length&&s.gs==='encounter'){
      // combat
      let near=null,nd=1e9;for(const e of alive){const d=Math.hypot(e.x-s.px,e.y-s.py);if(d<nd){nd=d;near=e;}}
      if(!near){issue('nan-enemy','enemy with bad position: '+JSON.stringify(alive.slice(0,3))+' player '+[s.px,s.py],await shot('nan_enemy'));near=alive[0];nd=300;if(!isFinite(near.x)){await sleep(200);continue;}}
      const aim=await toPage(near.x,near.y-8);await p.mouse.move(aim[0],aim[1]);if(s.melee){if(mouseDown){await p.mouse.up();mouseDown=false;}if(nd<70)await p.mouse.click(aim[0],aim[1]);}else if(!mouseDown){await p.mouse.down();mouseDown=true;}
      if(s.ult)await press('KeyQ');
      const dry=s.ammo===0&&s.res===0;
      if(s.melee&&!dry)await press('Digit2');
      if(dry&&!s.melee)await press('Digit1');
      if(s.ammo===0&&s.reload===0)await press('KeyR');
      // kite: keep ~150 px
      const want=new Set();const kd=(dry||s.melee)?0:(near.boss?190:140);
      if(nd<kd){const ax=s.px-near.x,ay=s.py-near.y;// pick best of 8 dirs away and free
        const best=await p.evaluate(([ax,ay])=>{let bb=null,bs=-1e9;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const F=PLAYER_FEET;const nx=PlayerX+F.ox+dx*24,ny=PlayerY+F.oy+dy*24;if(nx<0||ny<0||nx+F.w>CANVAS_W||ny+F.h>CANVAS_H||rectBlocked(nx,ny,F.w,F.h))continue;const sc=(dx*ax+dy*ay)/Math.hypot(ax,ay)/Math.hypot(dx,dy)+Math.random()*0.3;if(sc>bs){bs=sc;bb=[dx,dy];}}return bb;},[ax,ay]);
        if(best){if(best[0]>0)want.add('KeyD');if(best[0]<0)want.add('KeyA');if(best[1]>0)want.add('KeyS');if(best[1]<0)want.add('KeyW');}
        await setKeys(want);}
      else if(nd>300||((dry||s.melee)&&nd>45)){await moveToward(s,near.x,near.y);} else {// strafe a bit
        const t=Date.now()/900;const dx=Math.cos(t),dy=Math.sin(t);if(Math.abs(dx)>0.4)want.add(dx>0?'KeyD':'KeyA');if(Math.abs(dy)>0.4)want.add(dy>0?'KeyS':'KeyW');await setKeys(want);}
    } else {
      if(mouseDown){await p.mouse.up();mouseDown=false;}
      // non-combat goals in order
      if(s.it&&Date.now()-lastF>1200&&!/^Play /.test(s.it)){lastF=Date.now();L('interact:',s.it);await setKeys(new Set());await press('KeyF');await sleep(300);continue;}
      if(s.it&&/^Play /.test(s.it)&&Date.now()-lastF>1200){lastF=Date.now();L('interact:',s.it);await setKeys(new Set());await press('KeyF');await sleep(300);continue;}
      if(s.med){tgt=s.med;why='medicine';}
      else if(s.sefa){tgt=[s.sefa[0],s.sefa[1]+30];why='sefa';}
      else if(s.chest&&s.chest.st==='locked'){tgt=[s.chest.x,s.chest.y+34];why='chest';}
      else if(s.chal&&s.chal.st==='ready'){tgt=[s.chal.x,s.chal.y+30];why='pedestal';}
      else if(s.pell&&(s.tc||s.gs==='exitReady')){tgt=[s.pell[0],s.pell[1]+34];why='pell';}
      else if(s.key){tgt=s.key;why='key';}
      else if(s.altars.length&&s.gs==='encounter'){tgt=s.altars[0];why='altar';}
      else if(s.exit&&s.gs==='exitReady'){tgt=[s.exit[0],s.exit[1]+(s.exit[2]?-5:6)];why='exit';}
      if(tgt){const r=await moveToward(s,tgt[0],tgt[1]);if(r&&!r.reach&&r.len<2){issue('unreachable',why+' unreachable in L'+s.lvl+' '+s.et+' at '+tgt.map(Math.round),await shot('unreach_'+why));}}
      else await setKeys(new Set());
      // stuck detection
      if(Math.hypot(s.px-lastPos[0],s.py-lastPos[1])>3){lastPos=[s.px,s.py];stillSince=Date.now();}
      else if(tgt&&Date.now()-stillSince>12000){issue('stuck-move','player stuck going to '+why+' in L'+s.lvl+' '+s.et,await shot('stuckmove_'+why));stillSince=Date.now();
        // nudge
        stuckNudges++;await setKeys(new Set([['KeyW','KeyA','KeyS','KeyD'][stuckNudges%4]]));await sleep(500);}
    }
    if(alive.length||s.en.length)emptySince=Date.now();
    if(s.gs==='encounter'&&!alive.length&&s.en.length===0&&!tgt&&s.et==='warroom'&&Date.now()-emptySince>20000){issue('stall','war room with no enemies and no exit for 60 s',await shot('stall'));sameSince=Date.now();}
    await sleep(90);continue;}
  // unknown state
  L('unhandled state',s.gs);await releaseAll();await press('Enter');await sleep(600);
  }catch(e){L('loop error',e.message.slice(0,200));await sleep(300);}
}
if(curLvl)levelTimes[curLvl]=Math.round((Date.now()-lvlStart)/1000);
const fin=await snap().catch(()=>({}));
const rep={minutes:((Date.now()-t0)/60000).toFixed(1),final:{gs:fin.gs,lvl:fin.lvl,rank:fin.rank},refills,deaths,levelTimes,issues};
fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify(rep,null,1));fs.writeFileSync(path.join(OUT,'log.txt'),log.join('\n'));
console.log('DONE',JSON.stringify({final:rep.final,refills,deaths,levelTimes,issues:issues.length}));
await b.close();})();
