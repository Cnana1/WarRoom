// v8 in a real browser: talk to Pell after the key, Sefa after the chest, voiced room lines,
// pedestal under you + walk-through after, no emotes at the doors, the celebration + victory music.
const {chromium,SHOTS,sleep,assert,open,canvasAt,finish}=require('./common');
(async()=>{
  const b=await chromium.launch(); const errs=[];
  const p=await open(b,errs);
  await p.click('#authGuest').catch(()=>{}); await sleep(400);
  const at=await canvasAt(p);
  await p.evaluate(()=>{introChecked=true;welcomeChecked=true;eliteSpawnSuppressed=true;settings.cutscenes=false;startNewCampaign();level=2;gameState='revealing';startEncounter('trap');playerHealth=maxHealth=99999});
  await sleep(1200);
  for(let i=0;i<30&&await p.evaluate(()=>!!keyStash);i++){ await p.evaluate(()=>{wave.index=TRAP_WAVES.length-1;wave.queue=[];enemies.length=0}); await sleep(300); }
  await p.evaluate(()=>{hudFx.titleCard=null;PlayerX=roomKey.x-PlayerWidth/2;PlayerY=roomKey.y-PlayerHeight/2}); await sleep(500);
  assert(await p.evaluate(()=>gameState)==='exitReady','key taken: exit open');
  await p.evaluate(()=>{PlayerX=pellCage.x-PlayerWidth/2;PlayerY=pellCage.y+44-PlayerHeight/2}); await sleep(300);
  await p.screenshot({path:SHOTS+'v8_pell_after.png'});
  await p.keyboard.press('KeyF'); await sleep(500);
  assert(await p.evaluate(()=>gameState==='cutscene'&&cutscene.id==='room_pell'),'F talks to Pell after the key is in hand');
  // voice file for his first line loads
  const vo=await p.evaluate(()=>'cs_'+cutscene.def.panels[0].vo);
  assert(await p.evaluate((v)=>!!VOICE_DUR[v],vo),'his line is voiced ('+vo+')');
  const res=await p.evaluate((v)=>fetch('assets/audio/voice/'+v+'.mp3').then(r=>r.status),vo);
  assert(res===200,'voice file is there');
  await p.evaluate(()=>{cutscene.i=cutscene.def.panels.length-1;cutscene.t=9999;cutscene.choiceT=99}); await sleep(200);
  await p.keyboard.press('Digit1'); await sleep(300);
  for(let i=0;i<5&&await p.evaluate(()=>gameState==='cutscene');i++){await p.keyboard.press('Enter');await sleep(250);}
  assert(await p.evaluate(()=>gameState)==='exitReady','back in the won room');
  // treasure first, then Sefa
  await p.evaluate(()=>{level=3;chosenDoor={type:'powerup',treasure:true};gameState='revealing';startEncounter('powerup')}); await sleep(1200);
  assert(await p.evaluate(()=>!!chest&&!!sefaSpot),'treasure room with Mother Sefa');
  await p.evaluate(()=>{chest.state='open';chest.end=39}); await sleep(500);
  await p.evaluate(()=>{hudFx.titleCard=null;PlayerX=sefaSpot.x-PlayerWidth/2;PlayerY=sefaSpot.y+40-PlayerHeight/2}); await sleep(300);
  await p.keyboard.press('KeyF'); await sleep(500);
  assert(await p.evaluate(()=>gameState==='cutscene'&&cutscene.id==='room_sefa'),'chest opened first, then Sefa talks');
  await p.evaluate(()=>{while(gameState==='cutscene'){cutscene.i=cutscene.def.panels.length-1;cutscene.t=9999;cutscene.choiceT=99;if(pendingChoice())makeChoice(1);else finishCutscene();}}); await sleep(300);
  // pedestal: under you, then walk through after
  await p.evaluate(()=>{level=2;chosenDoor=null;gameState='menu';startEncounter('powerup');altars=[];challenge={game:'shells',x:320,y:300,state:'done',t:0};hudFx.titleCard=null;PlayerX=320-PlayerWidth/2;PlayerY=360-PlayerHeight/2}); await sleep(300);
  const y0=await p.evaluate(()=>PlayerY);
  await p.keyboard.down('KeyW'); await sleep(700); await p.keyboard.up('KeyW');
  assert(await p.evaluate(()=>PlayerY)<y0-50,'you can walk through where the pedestal stood');
  // no emotes at the doors
  await p.evaluate(()=>{challenge=null;goExitReady&&0;level=2;setupDoors(['trap','warroom','powerup'],true);gameState='doors'}); await sleep(500);
  await p.keyboard.down('KeyT'); await sleep(300);
  assert(await p.evaluate(()=>!wheel.open),'the emote wheel stays shut on the door screen');
  await p.keyboard.up('KeyT');
  // the celebration
  await p.evaluate(()=>{startNewCampaign();var R=rs();R.met={pell2:1,sefa3:1};R.veyMet=1;R.pellFreed=1;run30.flags.medicine=1;level=9;gameState='gameComplete'}); await sleep(1500);
  assert(await p.evaluate(()=>gameState==='cutscene'&&cutscene.id==='finale_party'),'after the last door: the celebration with everyone you met');
  await p.evaluate(()=>{cutscene.t=9999}); await sleep(800);
  await p.screenshot({path:SHOTS+'v8_finale.png'});
  assert(await p.evaluate(()=>SND.curName==='victory'||desiredMusic()==='victory'),'victory anthem plays');
  for(let i=0;i<12&&await p.evaluate(()=>gameState==='cutscene');i++){await p.evaluate(()=>{cutscene.t=9999});await p.keyboard.press('Enter');await sleep(200);}
  assert(await p.evaluate(()=>gameState==='gameComplete'),'then the victory hall');
  await finish(errs,b);
})();
