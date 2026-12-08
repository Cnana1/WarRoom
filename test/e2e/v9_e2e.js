// v9 in a real browser: the fixes found by playing the whole game through (step 66)
const {chromium,SHOTS,sleep,assert,open,canvasAt,finish}=require('./common');
(async()=>{
  const b=await chromium.launch(); const errs=[];
  const p=await open(b,errs);
  await p.click('#authGuest').catch(()=>{}); await sleep(400);
  const at=await canvasAt(p);
  // record every text drawn on the canvas for one frame
  await p.evaluate(()=>{
    const cv=document.getElementById('theCanvas');window.__tx={cur:[],last:[]};
    const _r=window.runPreFrame;window.runPreFrame=function(){__tx.last=__tx.cur;__tx.cur=[];return _r.apply(this,arguments);};
    const P=CanvasRenderingContext2D.prototype,_f=P.fillText;
    P.fillText=function(t,x,y,mw){if(this.canvas===cv){const w=this.measureText(String(t)).width;const T=this.getTransform();const al=this.textAlign;const x0=al==='center'?x-w/2:(al==='right'||al==='end')?x-w:x;__tx.cur.push({t:String(t),x:(x0*T.a+T.e)/T.a,w:w});}return _f.apply(this,arguments);};
  });
  const texts=()=>p.evaluate(()=>__tx.last);
  await p.evaluate(()=>{introChecked=true;welcomeChecked=true;eliteSpawnSuppressed=true;settings.cutscenes=false;if(cutscene)finishCutscene();startNewCampaign();level=2});
  // Vey's nameplate on screen
  await p.evaluate(()=>{buildVeyScene();startCutscene('room_vey',function(){gameState='menu'});}); await sleep(500);
  await p.evaluate(()=>{cutscene.t=9999}); await sleep(300);
  const vey=(await texts()).filter(r=>r.t==='Captain Vey');
  assert(vey.length&&vey.every(r=>r.x>=0),'"Captain Vey" nameplate is fully on screen ('+vey.map(r=>Math.round(r.x))+')');
  // a trophy during a story scene waits
  await p.evaluate(()=>{toasts.length=0;toasts.push({id:'pell',t:0})}); await sleep(600);
  assert(await p.evaluate(()=>toasts[0]&&toasts[0].t===0),'trophy toast waits while the story plays');
  assert(!(await texts()).some(r=>r.t==='TROPHY UNLOCKED'),'and is not drawn over it');
  await p.screenshot({path:SHOTS+'v9_vey.png'});
  await p.evaluate(()=>{cutscene=null;gameState='menu';toasts.length=0});
  const ic=await p.evaluate(()=>fetch('assets/sprites/ui/trophy_pell.png').then(r=>r.status));
  assert(ic===200,'Unchained trophy has its icon');
  const ch=await p.evaluate(()=>fetch('assets/sprites/hd6/enemies/sentinel/blade_idle.png').then(r=>r.status));
  assert(ch===200,"the Obsidian Champion's story close-up exists");
  // trap room: real 10 s timer, visible key, burst-fire shooters never vanish
  await p.evaluate(()=>{level=3;gameState='revealing';startEncounter('trap');playerHealth=maxHealth=99999;playerInvuln=1e9}); await sleep(1500);
  await p.evaluate(()=>{hudFx.titleCard=null;enemies.length=0;wave.queue=[];for(var i=0;i<6;i++){var e=makeEnemy(i%2?'imp':'hunter',150+i*70,260);e.state='chase';}}); await sleep(15000);
  assert(await p.evaluate(()=>enemies.every(e=>e.dead||(isFinite(e.x)&&isFinite(e.y)))),'15 s with burst-fire shooters dashing: nobody vanishes');
  for(let i=0;i<30&&await p.evaluate(()=>!!keyStash);i++){ await p.evaluate(()=>{wave.index=TRAP_WAVES.length-1;wave.queue=[];enemies.length=0}); await sleep(300); }
  assert(await p.evaluate(()=>keyHunt&&keyHunt.max)===200,'key hunt is 10 real seconds (200 steps at 20 a second)');
  assert(await p.evaluate(()=>KEYROOM.revealRange)>1000,'the key is visible once the waves are cleared');
  const t0=await p.evaluate(()=>keyHunt.t); await sleep(2000); const t1=await p.evaluate(()=>keyHunt.t);
  assert(t0-t1>=30&&t0-t1<=50,'the timer loses about 2 s in 2 s ('+(t0-t1)+' steps)');
  const ob=(await texts()).find(r=>/GRAB THE KEY/.test(r.t));
  assert(ob,'objective says GRAB THE KEY');
  await p.screenshot({path:SHOTS+'v9_key.png'});
  // challenge room objective fits beside the health readout
  await p.evaluate(()=>{level=5;chosenDoor=null;gameState='menu';startEncounter('powerup');challenge={game:'orbrush',x:320,y:300,state:'ready',t:0};altars=[];sefaSpot=null;hudFx.titleCard=null}); await sleep(600);
  const obj=(await texts()).find(r=>/ORB RUSH/.test(r.t));
  assert(obj&&obj.x>=190,'long objective no longer runs into the health readout ('+(obj&&obj.t)+' @ '+(obj&&Math.round(obj.x))+')');
  // hold the attack button with the blade: it keeps swinging
  await p.evaluate(()=>{challenge=null;enemies.length=0;var g=makeEnemy('grunt',PlayerX+50,PlayerY+20);g.state='chase';g.hp=g.maxHp=500;window.__g=g;switchWeapon(0)}); await sleep(200);
  const gp=await p.evaluate(()=>[__g.x,__g.y-8]); const q=at(gp[0],gp[1]);
  const hp0=await p.evaluate(()=>__g.hp); await p.mouse.move(q[0],q[1]); await p.mouse.down(); await sleep(2500); await p.mouse.up();
  const hp1=await p.evaluate(()=>__g.hp);
  assert(hp0-hp1>40,'holding the button with a blade keeps swinging ('+hp0+' -> '+hp1+')');
  // perk screen: owned perks line stays on screen
  await p.evaluate(()=>{enemies.length=0;PERKS.slice(0,16).forEach(pk=>perkRanks[pk.id]=1);recomputeStats();openUpgrade(2,function(){gameState='menu'})}); await sleep(800);
  const line=(await texts()).filter(r=>/  -  /.test(r.t)&&/ 1/.test(r.t));
  assert(line.length&&line.every(r=>r.x>=0&&r.x+r.w<=642),'owned-perks line fits ('+line.map(r=>r.t.slice(-24))+')');
  await p.screenshot({path:SHOTS+'v9_perks.png'});
  // a too-wide title card shrinks
  await p.evaluate(()=>{upgrade=null;gameState='menu';startEncounter('trap');showTitleCard('ALL WAVES CLEARED','FIND THE KEY  -  00:15  (PELL\'S TIP)',themeId())}); await sleep(500);
  const tc=(await texts()).filter(r=>/FIND THE KEY/.test(r.t));
  assert(tc.length&&tc.every(r=>r.x>=0&&r.x+r.w<=642),'title card fits on screen ('+tc.map(r=>r.t)+')');
  // NEW FIGHTER banner bottom-left
  await p.evaluate(()=>{hudFx.titleCard=null;unlockBanner={id:'corsair',t:30}}); await sleep(300);
  const nf=(await texts()).find(r=>r.t==='NEW FIGHTER UNLOCKED');
  assert(nf&&nf.x<240,'NEW FIGHTER banner sits bottom-left ('+(nf&&Math.round(nf.x))+')');
  // Mimic room: it wakes up, fights, can be shot and the room finishes
  await p.evaluate(()=>{unlockBanner=null;hudFx.titleCard=null;level=3;chosenDoor={type:'powerup',mimic:true};gameState='menu';startEncounter('powerup');playerHealth=maxHealth=99999;playerInvuln=1e9;switchWeapon(1);ammo.pistol.mag=99;ammo.pistol.reserve=200});
  await sleep(3500);
  const ms=await p.evaluate(()=>enemies.filter(e=>!e.dead).map(e=>[e.type,e.state]));
  assert(ms.length&&ms[0][0]==='mimic'&&ms[0][1]!=='spawn','the Mimic wakes up ('+JSON.stringify(ms)+')');
  const mh0=await p.evaluate(()=>{const m=enemies.find(e=>e.type==='mimic');m.hp=Math.min(m.hp,60);return m.hp;});
  for(let i=0;i<40&&await p.evaluate(()=>enemies.some(e=>e.type==='mimic'&&!e.dead));i++){const mp=await p.evaluate(()=>{const m=enemies.find(e=>e.type==='mimic'&&!e.dead);return m?[m.x,m.y-10]:null});if(!mp)break;const q2=at(mp[0],mp[1]);await p.mouse.move(q2[0],q2[1]);await p.mouse.down();await sleep(150);await p.mouse.up();}
  assert(await p.evaluate(()=>mimicDone||enemies.every(e=>e.type!=='mimic'||e.dead)),'shooting it kills it ('+mh0+' hp)');
  await sleep(1500);
  assert(['upgrade','exitReady'].includes(await p.evaluate(()=>gameState)),'and the room finishes ('+await p.evaluate(()=>gameState)+')');
  await finish(errs,b);
})();
