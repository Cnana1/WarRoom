// v10 in a real browser: war room ammo, the shorter tutorial, the tougher Champion (step 67)
const {chromium,SHOTS,sleep,assert,open,canvasAt,finish}=require('./common');
(async()=>{
  const b=await chromium.launch(); const errs=[];
  const p=await open(b,errs);
  await p.click('#authGuest').catch(()=>{}); await sleep(400);
  const at=await canvasAt(p);
  await p.evaluate(()=>{introChecked=true;welcomeChecked=true;eliteSpawnSuppressed=true;settings.cutscenes=false;if(cutscene)finishCutscene();startNewCampaign();level=2});
  // war room: shoot the boss with the real mouse until an ammo pack drops
  await p.evaluate(()=>{gameState='menu';startEncounter('warroom');playerHealth=maxHealth=99999;playerInvuln=1e9;switchWeapon(1);ammo.pistol.mag=99;ammo.pistol.reserve=200;pickups.length=0}); await sleep(2500);
  await p.evaluate(()=>{hudFx.titleCard=null;const b=bossOf();if(b.state==='intro'||b.state==='spawn')b.state='chase';b.hp=Math.round(b.maxHp*0.82)});
  let dropped=false;
  for(let i=0;i<60&&!dropped;i++){
    const bp=await p.evaluate(()=>{const b=bossOf();return b&&!b.dead?[b.x,b.y-10]:null}); if(!bp)break;
    const q=at(bp[0],bp[1]); await p.mouse.move(q[0],q[1]); await p.mouse.down(); await sleep(200); await p.mouse.up();
    dropped=await p.evaluate(()=>pickups.some(k=>k.warAmmo==='boss'));
  }
  assert(dropped,'shooting the boss past a fifth of its health drops an ammo pack');
  await p.screenshot({path:SHOTS+'v10_ammo.png'});
  // walk onto it with the keyboard
  await p.evaluate(()=>{const b=bossOf();b.frozen=99999;ammo.pistol.reserve=0;const k=pickups.find(k=>k.warAmmo==='boss');window.__k=k;PlayerX=k.x-PlayerWidth/2-50;PlayerY=k.y-PlayerHeight/2;enemies.forEach(e=>{if(!e.boss)e.dead=true})});
  await p.keyboard.down('KeyD'); for(let i=0;i<30&&await p.evaluate(()=>pickups.indexOf(__k)>=0);i++) await sleep(100); await p.keyboard.up('KeyD');
  assert(await p.evaluate(()=>ammo.pistol.reserve)>0,'walking over it refills the gun ('+await p.evaluate(()=>ammo.pistol.reserve)+')');
  // nearly empty gun, nothing on the floor: a supply pack within ~15 s
  await p.evaluate(()=>{pickups.length=0;ammo.pistol.mag=0;ammo.pistol.reserve=0;warAmmo.t=0;const b=bossOf();b.hp=b.maxHp*0.81});
  let sup=false; const t0=Date.now(); while(Date.now()-t0<14000&&!sup){ await sleep(500); sup=await p.evaluate(()=>pickups.some(k=>k.warAmmo==='supply')); }
  const secs=(Date.now()-t0)/1000;
  assert(sup&&secs>=8.5,'a supply pack drops after about 10 s with an empty gun ('+secs.toFixed(1)+' s)');
  // Champion: tougher than the Level 7 boss
  await p.evaluate(()=>{level=7;gameState='menu';startEncounter('warroom')}); await sleep(600);
  const lev=await p.evaluate(()=>bossOf().maxHp);
  await p.evaluate(()=>{level=8;gameState='menu';startEncounter('warroom')}); await sleep(1500);
  const ch=await p.evaluate(()=>({hp:bossOf().maxHp,c:!!bossOf().champion,s:CHAMPION.summonEvery}));
  assert(ch.c&&ch.hp>lev*1.2&&ch.s===300,'the Obsidian Champion: '+ch.hp+' HP (Level 7 boss '+lev+'), help every 15 s');
  await p.screenshot({path:SHOTS+'v10_champion.png'});
  // the shorter tutorial, played with real keys
  await p.evaluate(()=>{enemies.length=0;pickups.length=0;startTutorial()}); await sleep(1500);
  assert(await p.evaluate(()=>TUT_STEPS.length)===15,'tutorial has 15 steps');
  if(await p.evaluate(()=>TUT_STEPS[tut.i].info)){ await p.keyboard.press('Enter'); await sleep(600); }
  assert(await p.evaluate(()=>TUT_STEPS[tut.i].title)==='MOVE','MOVE');
  await p.keyboard.down('KeyD'); await sleep(900); await p.keyboard.up('KeyD'); await p.keyboard.down('KeyA'); await sleep(900); await p.keyboard.up('KeyA'); await sleep(300);
  assert(await p.evaluate(()=>TUT_STEPS[tut.i].title)==='MOVE','walking alone keeps you on MOVE (sprint is part of it)');
  await p.keyboard.down('ShiftLeft'); await p.keyboard.down('KeyD'); await sleep(900); await p.keyboard.up('KeyD'); await p.keyboard.down('KeyA'); await sleep(900); await p.keyboard.up('KeyA'); await p.keyboard.up('ShiftLeft'); await sleep(800);
  assert(await p.evaluate(()=>TUT_STEPS[tut.i].title)==='AIM AND STRIKE','sprinting finishes MOVE');
  // jump to the first combined info page and read it
  await p.evaluate(()=>{tut.i=TUT_STEPS.findIndex(s=>s.title==='HOW A RUN WORKS')-1;nextTutStep()}); await sleep(800);
  await p.screenshot({path:SHOTS+'v10_tut_info.png'});
  const box=await p.evaluate(()=>tutBox);
  assert(box&&box.y+box.h<=480-62,'the info page fits in the coach box ('+JSON.stringify(box)+')');
  await p.keyboard.press('Enter'); await sleep(700);
  assert(await p.evaluate(()=>TUT_STEPS[tut.i].title)==='GOOD TO KNOW','Enter goes to GOOD TO KNOW');
  await p.screenshot({path:SHOTS+'v10_tut_info2.png'});
  await p.keyboard.press('Enter'); await sleep(700);
  assert(await p.evaluate(()=>TUT_STEPS[tut.i].title)==='KEYS AND DOORS','then the last step');
  await finish(errs,b);
})();
