// Step 61: room-type characters - Pell (trap), Captain Vey (war room), Mother Sefa (power-up)
const T=require('./lib.js')(require('./files3.js'));
const {run,ticks,assert,done,skipScenes}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(x=>x&&x.stack?x.stack:String(x)).join(' ').slice(0,500))};
ticks(3); run("globalThis.enter=function(t){gameState='revealing';startEncounter(t)}"); run("eliteSpawnSuppressed=true;settings.cutscenes=false;introChecked=true;welcomeChecked=true;startNewCampaign();level=2");
// ---- Pell in trap rooms
run("enter('trap');playerHealth=99999;maxHealth=99999"); ticks(3);
assert(run("gameState")==='encounter','trap room starts normally');
assert(run("!!pellCage"),'Pell is caged in the trap room');
run("PlayerX=pellCage.x-PlayerWidth/2;PlayerY=pellCage.y+40-PlayerHeight/2"); ticks(1);
assert(!/Pell/.test(String(run("interactTarget()&&interactTarget().label"))),'cannot talk to him while waves remain');
// cage is solid
assert(run("arenaObstacles().some(r=>r[0]===pellCage.x+CAGE_BOX.ox&&r[1]===pellCage.y+CAGE_BOX.oy)"),'the cage is solid');
run("menuButtons=[];drawEncounterScene();drawPlayerHUD()"); assert(errs.length===0,'scene draws with the cage');
// clear the waves
run("enemies.length=0;wave.index=TRAP_WAVES.length-1;wave.queue=[];trapCleared=true"); ticks(2);
run("PlayerX=pellCage.x-PlayerWidth/2;PlayerY=pellCage.y+40-PlayerHeight/2"); ticks(1);
assert(/Talk to Pell/.test(String(run("interactTarget()&&interactTarget().label"))),'after the waves: [F] Talk to Pell');
run("playerHealth=100;maxHealth=200"); run("interactTarget().act()"); ticks(1);
assert(run("gameState")==='cutscene'&&run("cutscene.id")==='room_pell','Pell\'s scene plays');
assert(run("CUTSCENES.room_pell.panels[0].who")==='Pell'&&run("NPC_BY_NAME['Pell']")==='pell','Pell speaks with his own portrait');
run("cutscene.i=cutscene.def.panels.length-1;cutscene.t=9999;cutscene.choiceT=99;makeChoice(0)"); ticks(3);
if(run("gameState")==='cutscene') skipScenes();
assert(run("gameState")==='encounter','back in the room after the scene');
assert(run("rs().pellFreed")===1&&run("playerHealth")>=150,'freeing Pell heals 25%');
assert(run("pellCage.done")&&!/Pell/.test(String(run("interactTarget()&&interactTarget().label"))),'only once');
run("enter('trap')"); ticks(2); assert(!run("pellCage"),'once per level');
// Pell's tip: +5 s on the key hunt
run("level=3;enter('trap');playerHealth=99999;maxHealth=99999"); ticks(2);
run("rs().pellTip=1;if(!keyStash&&roomKey){keyStash=roomKey}");
if(run("!!keyStash")){ run("revealKey()"); assert(run("keyHunt&&keyHunt.t")>=290&&run("keyHunt&&keyHunt.t")<=300,'Pell\'s tip adds 5 s to the key hunt ('+run("keyHunt&&keyHunt.t")+')'); }
// leaving him twice -> betrayal: bigger waves
run("rs().pellLeft=0;CHOICE_FX.room_pell.leave();CHOICE_FX.room_pell.leave()"); assert(run("rs().betray")===1,'leaving Pell twice: he sells your route');
run("encounterType='trap'"); const qb=run("buildWaveQueue(0).length"); run("rs().betray=0"); const qa=run("buildWaveQueue(0).length");
assert(qb===qa+2,'betrayal: 2 more enemies per trap wave ('+qa+' -> '+qb+')');
// ---- Captain Vey before the war-room boss
run("startNewCampaign();level=2;enter('warroom')"); ticks(1);
assert(run("gameState")==='cutscene'&&run("cutscene.id")==='room_vey','Captain Vey briefs you before the boss');
assert(/Warden/.test(run("CUTSCENES.room_vey.panels[0].text+CUTSCENES.room_vey.panels[1].text")),'her briefing is about this level\'s boss');
run("cutscene.i=cutscene.def.panels.length-1;cutscene.t=9999;cutscene.choiceT=99;makeChoice(1)"); ticks(2); skipScenes(); ticks(5);
assert(run("gameState")==='encounter'&&run("encounterType")==='warroom','then the war room starts');
run("playerHealth=99999;maxHealth=99999"); for(let i=0;i<300&&!run("bossOf()&&bossOf()._vey");i++) ticks(1);
const b=run("bossOf()?[bossOf().hp,bossOf().maxHp]:null");
assert(b&&b[0]<=Math.ceil(b[1]*0.86),'flank: the boss starts at 85% health ('+b+')');
assert(run("rs().veyWounds")===1,'her squad is hurt');
// intel
run("level=3;enter('warroom')"); ticks(1);
run("cutscene.i=cutscene.def.panels.length-1;cutscene.t=9999;cutscene.choiceT=99;makeChoice(0)"); ticks(2); skipScenes(); ticks(240);
assert(run("bossOf()&&bossOf().veyIntel"),'intel: the boss is marked');
run("var B=bossOf();B.state=B.state==='intro'?'chase':B.state;globalThis.__h=B.hp;damageEnemy(B,100,B.x,B.y,0)"); const dealt=run("__h-bossOf().hp");
assert(dealt>=110,'intel: the boss takes +15% damage ('+dealt+')');
// two wounds -> Vey is out
run("rs().veyWounds=2;level=4;enter('warroom')"); ticks(1); assert(run("gameState")!=='cutscene'||run("cutscene.id")!=='room_vey','Vey is out after two wounds');
skipScenes();
// ---- Mother Sefa in power-up rooms
run("startNewCampaign();level=2;enter('powerup')"); ticks(3);
assert(run("gameState")==='encounter'&&run("!!sefaSpot"),'Mother Sefa waits in the power-up room');
run("PlayerX=sefaSpot.x-PlayerWidth/2;PlayerY=sefaSpot.y+34-PlayerHeight/2"); ticks(1);
assert(/Mother Sefa/.test(String(run("interactTarget()&&interactTarget().label"))),'[F] Talk to Mother Sefa');
assert(run("arenaObstacles().some(r=>r[0]===sefaSpot.x-12)"),'she is solid');
run("menuButtons=[];drawEncounterScene();drawPlayerHUD()"); assert(errs.length===0,'scene draws with Sefa');
run("recomputeStats()"); const mh0=run("maxHealth"); run("interactTarget().act()"); ticks(1);
assert(run("cutscene.id")==='room_sefa'&&run("CUTSCENES.room_sefa.panels[1].choice.length")===3,'three offerings');
run("var __p=0;for(var k in perkRanks)__p+=perkRanks[k];globalThis.__p0=__p");
run("cutscene.i=cutscene.def.panels.length-1;cutscene.t=9999;cutscene.choiceT=99;makeChoice(0)"); ticks(2); skipScenes();
assert(run("maxHealth")===mh0-10,'blood offering: -10 max health');
assert(run("var __p=0;for(var k in perkRanks)__p+=perkRanks[k];__p")===run("__p0")+1,'and +1 perk rank');
assert(run("gameState")==='encounter','back in the room');
// story: XP + a second panel
run("var x0=levelXp;globalThis.__x0=x0;CHOICE_FX.room_sefa.story()"); assert(run("levelXp")>run("__x0")&&run("!!CUTSCENES.room_sefa_story"),'story: XP and a piece of history');
// ward
run("rs().sefaOffer=2;rs().ward=0;CHOICE_FX.room_sefa.blood()"); assert(run("rs().ward")===1,'third offering: the Ward of the Shrine');
skipScenes();
run("enter('trap');playerHealth=5;playerInvuln=0"); ticks(2); run("damagePlayer(999)"); ticks(1);
assert(!run("playerDead")&&run("playerHealth")===1,'the ward saves you from one killing blow');
run("playerInvuln=0;damagePlayer(999)"); ticks(1); assert(run("playerDead"),'only once');
// not in survival
run("startSurvival(true)"); ticks(3); assert(!run("pellCage")&&!run("sefaSpot"),'campaign only');
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
