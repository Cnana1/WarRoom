// v7 in a real browser: password eye, minigame start card, trap key after the waves,
// room characters, click-and-hold in quiet rooms, reload before the exit door.
const {chromium,SHOTS,sleep,assert,open,canvasAt,finish}=require('./common');
(async()=>{
  const b=await chromium.launch(); const errs=[];
  const p=await open(b,errs);
  // ---- password eye
  const hasEye=await p.evaluate(()=>!!document.querySelector('#authPass')&&!!document.querySelector('#authPass').parentNode.querySelector('.pwEye'));
  assert(hasEye,'the password box has a show/hide button');
  await p.fill('#authPass','hunter22');
  await p.click('#authPass ~ .pwEye').catch(async()=>{await p.evaluate(()=>document.querySelector('#authPass').parentNode.querySelector('.pwEye').click())});
  assert(await p.evaluate(()=>document.querySelector('#authPass').type)==='text','click shows the password');
  await p.evaluate(()=>document.querySelector('#authPass').parentNode.querySelector('.pwEye').click());
  assert(await p.evaluate(()=>document.querySelector('#authPass').type)==='password','click again hides it');
  await p.click('#authGuest').catch(()=>{}); await sleep(400);
  const at=await canvasAt(p);
  // ---- minigame start card
  await p.evaluate(()=>{introChecked=true;welcomeChecked=true;startArcade('shells')}); await sleep(900);
  assert(await p.evaluate(()=>!!mg&&mg.waiting),'the minigame waits on its start card');
  await p.screenshot({path:SHOTS+'v7_mgcard.png'});
  await p.mouse.click(...at(320,300)); await sleep(150);
  const early=await p.evaluate(()=>!!hudFx.titleCard), stillWaiting=await p.evaluate(()=>mg.waiting);
  assert(!early||stillWaiting,'clicking under the title card does not start it');
  for(let i=0;i<60&&await p.evaluate(()=>!!hudFx.titleCard);i++) await sleep(100);
  const t0=await p.evaluate(()=>mg.t); await sleep(600);
  assert(await p.evaluate(()=>mg.waiting)&&await p.evaluate(()=>mg.t)===t0,'nothing runs before you click Start');
  await p.mouse.click(...at(320,300)); await sleep(300);
  if(await p.evaluate(()=>mg.waiting)) { await p.keyboard.press('Space'); await sleep(200); }
  assert(await p.evaluate(()=>!mg.waiting),'click / Space starts it');
  await p.evaluate(()=>{mgClose&&mgClose();gameState='menu';menuPage='main'}); await sleep(300);
  // ---- trap key appears only after the waves; 10 s timer
  await p.evaluate(()=>{eliteSpawnSuppressed=true;settings.cutscenes=false;startNewCampaign();level=2;gameState='revealing';startEncounter('trap');playerHealth=maxHealth=99999}); await sleep(1500);
  assert(await p.evaluate(()=>!!keyStash),'the key is hidden during the waves');
  assert(await p.evaluate(()=>!!pellCage),'Pell is caged in the trap room');
  await p.evaluate(()=>{wave.index=TRAP_WAVES.length-1;wave.queue=[];enemies.length=0}); await sleep(1200);
  assert(await p.evaluate(()=>!keyStash&&roomKey&&!roomKey.found),'all waves cleared: the key appears');
  const kh=await p.evaluate(()=>keyHunt&&keyHunt.max);
  assert(kh===200,'10 second key timer: 200 steps at 20 a second ('+kh+')');
  await p.evaluate(()=>{hudFx.titleCard=null;PlayerX=pellCage.x-PlayerWidth/2;PlayerY=pellCage.y+44-PlayerHeight/2}); await sleep(300);
  await p.keyboard.press('KeyF'); await sleep(400);
  assert(await p.evaluate(()=>gameState==='cutscene'&&cutscene.id==='room_pell'),'F talks to Pell');
  await p.evaluate(()=>{cutscene.i=cutscene.def.panels.length-1;cutscene.t=9999;cutscene.choiceT=99}); await sleep(200);
  await p.keyboard.press('Digit1'); await sleep(300);
  for(let i=0;i<5&&await p.evaluate(()=>gameState==='cutscene');i++){await p.keyboard.press('Enter');await sleep(250);}
  assert(await p.evaluate(()=>gameState)==='encounter'&&await p.evaluate(()=>rs().pellFreed)===1,'freed Pell, back in the room');
  // hunters give nothing
  await p.evaluate(()=>{keyHunt.t=1}); await sleep(600);
  const hs=await p.evaluate(()=>enemies.filter(e=>!e.dead&&e.noXp).length);
  assert(hs>0,'time up: hunters arrive ('+hs+')');
  const xp0=await p.evaluate(()=>levelXp); await p.evaluate(()=>{enemies.filter(e=>e.noXp).forEach(e=>killEnemy(e))}); await sleep(400);
  assert(await p.evaluate(()=>levelXp)===xp0&&await p.evaluate(()=>pickups.length)===0,'hunters drop no XP and nothing helpful');
  // reload before the exit door
  await p.evaluate(()=>{PlayerX=roomKey.x-PlayerWidth/2;PlayerY=roomKey.y-PlayerHeight/2}); await sleep(500);
  assert(await p.evaluate(()=>gameState)==='exitReady','key found: exit ready');
  await p.evaluate(()=>{switchWeapon(1);ammo.pistol.mag=1;ammo.pistol.reserve=40;reloadTimer=0}); await sleep(100);
  await p.keyboard.press('KeyR'); await sleep(100);
  assert(await p.evaluate(()=>reloadTimer>0||ammo.pistol.mag>1),'R reloads after the level is won, before the exit door');
  // ---- war room: Captain Vey
  await p.evaluate(()=>{level=3;gameState='revealing';startEncounter('warroom')}); await sleep(400);
  assert(await p.evaluate(()=>gameState==='cutscene'&&cutscene.id==='room_vey'),'Captain Vey briefs you in the war room');
  await p.evaluate(()=>{cutscene.i=1;cutscene.t=9999;cutscene.choiceT=99}); await sleep(200); await p.keyboard.press('Digit1'); await sleep(300);
  for(let i=0;i<8&&await p.evaluate(()=>gameState==='cutscene');i++){await p.evaluate(()=>{cutscene.t=9999;cutscene.choiceT=99});await p.keyboard.press('Enter');await sleep(250);}
  assert(await p.evaluate(()=>gameState==='encounter'&&encounterType==='warroom'),'then the boss fight');
  // ---- power-up room: Sefa, solid altars, hold to move
  await p.evaluate(()=>{level=4;gameState='revealing';startEncounter('powerup')}); await sleep(1500);
  assert(await p.evaluate(()=>!!sefaSpot),'Mother Sefa is in the power-up room');
  await p.evaluate(()=>{hudFx.titleCard=null;PlayerX=320-PlayerWidth/2;PlayerY=430-PlayerHeight/2;floatTexts=[]}); await sleep(200);
  const x0=await p.evaluate(()=>PlayerX);
  await p.mouse.move(...at(560,430)); await p.mouse.down(); await sleep(700); await p.mouse.up(); await sleep(100);
  assert(await p.evaluate(()=>PlayerX)>x0+20,'click and hold walks toward the cursor where you can\'t fight');
  assert(!await p.evaluate(()=>floatTexts.some(f=>/No fighting/.test(f.text))),'no "No fighting here" spam');
  await p.screenshot({path:SHOTS+'v7_powerup.png'});
  await finish(errs,b);
})();
