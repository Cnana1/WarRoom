const T=require('./lib.js')(require('./files3.js'));
const {run,press,ticks,assert,done}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(String).join(' ').slice(0,300))};
ticks(3); run("settings.cutscenes=false;settings.character='crimson';gameState='menu';menuPage='main'"); ticks(2);
// key hunt: no per-frame exit chain, no voice spam, timer + hunters
run("restartGame();level=2;startEncounter('trap');maxHealth=99999;playerHealth=99999;wave.index=TRAP_WAVES.length-1;wave.queue=[];enemies=[];wave.pause=0");
run("globalThis.__lines=[];var _s=sayLine;sayLine=function(id,e,o){var r=_s(id,e,o);if(r)__lines.push(id);return r};globalThis.__clr=0;var _cs=clearStatuses;clearStatuses=function(){__clr++;return _cs()}");
ticks(200);
assert(run('trapCleared')&&run('!!keyHunt'),'waves done -> key hunt timer running');
assert(run("__lines.filter(l=>/_win/.test(l)).length")===0,'no victory line while the key is missing ('+run('__lines.join(",")')+')');
assert(run('__clr')===0,'room-cleared clean-up no longer runs every frame');
run("keyHunt.t=1"); ticks(3);
assert(run("enemies.filter(e=>!e.dead).length")>=2&&run('keyHunt.waves')>=1,'timer out -> hunter wave spawns');
assert(run("enemies.some(e=>e.elite)"),'one hunter is elite');
run("enemies.forEach(e=>{e.state='chase';killEnemy(e,true)})"); ticks(40);
run("PlayerX=roomKey.x-12;PlayerY=roomKey.y-12"); ticks(3);
assert(run('gameState')==='exitReady','key in hand -> exit opens through the full chain');
assert(run("__lines.filter(l=>/_win/.test(l)).length")<=1,'at most one victory line');
// beat the clock trophy
run("restartGame();level=2;startEncounter('trap');maxHealth=99999;playerHealth=99999;wave.index=TRAP_WAVES.length-1;wave.queue=[];enemies=[];wave.pause=0"); ticks(5);
run("PlayerX=roomKey.x-12;PlayerY=roomKey.y-12"); ticks(3);
assert(run("hasTrophy('clock')"),'key before the timer -> Beat the Clock');
// range targets do not leak
run("startRange()"); ticks(40); run("startPractice({kind:'sandbox',level:3})"); ticks(40);
assert(!run('rangeRun'),'range targets cleared in sandbox');
// infinite grenades in practice
run("practice.ammo=true;gadget.charges=0;gadget.type=null"); ticks(2);
assert(run('gadget.type')&&run('gadget.charges')>=3,'practice: grenades refill');
// power-up room: no attacks, F opens the chest, lockpick one miss
run("endTraining('training');restartGame();level=3;startEncounter('powerup');hudFx.titleCard=null"); ticks(3);
run("currentSlot=0;attackAnimTimer=0;useWeapon()");
assert(run('attackAnimTimer')===0,'no blade swing in a power-up room');
run("chosenDoor=null;doorEvent='treasure';resetPowerup()"); ticks(2);
assert(run('chest.t')<=400&&run('chest.t')>=394,'lockpick timer is 20 s');
run("PlayerX=chest.x-14;PlayerY=chest.y-14"); press('KeyF');
assert(!!run('lockpick'),'F starts the lockpick');
run("lockpick.pos=(lockpick.zone+0.5)%1;lockpickPress()");
assert(!run('lockpick')&&run('chest.state')==='jammed','one miss snaps the pick');
// mimic fight allows attacks
run("restartGame();level=3;startEncounter('powerup');doorEvent='mimic';altars=[];var m=makeEnemy('mimic',320,250);m.state='chase'");
run("currentSlot=0;attackAnimTimer=0;useWeapon()"); assert(run('attackAnimTimer')>0,'attacks allowed while a mimic is alive');
// manual reload + dry fire
run("restartGame();level=1;startEncounter('trap');wave.pause=99999;currentSlot=1;ammo.pistol.mag=1;ammo.pistol.reserve=20;fireCooldown=0;reloadTimer=0;useWeapon()");
assert(run('ammo.pistol.mag')===0&&run('reloadTimer')===0,'no auto reload when the magazine empties');
run("fireCooldown=0;useWeapon()"); assert(run('reloadTimer')===0&&run('ammo.pistol.mag')===0,'empty trigger only clicks');
press('KeyR'); assert(run('reloadTimer')>0,'R reloads');
// grenade throw sheet
run("gadget.type='frag';gadget.charges=3;syncGadgetSlot();currentSlot=inventory.indexOf('gadget');gadget.cd=0;useGadget()");
assert(run('currentPlayerSheet()')==='throw_throw','throwing uses the throw animation');
ticks(12); assert(/^throw_/.test(run('currentPlayerSheet()')),'holding grenades uses the throw stance ('+run('currentPlayerSheet()')+')');
// F11 fullscreen, F does not
run("globalThis.__fs=0;var _tf=toggleFullscreen;toggleFullscreen=function(){__fs++}"); press('KeyF'); assert(run('__fs')===0,'F no longer toggles fullscreen'); press('F11'); assert(run('__fs')===1,'F11 toggles fullscreen');
// retry tokens + perk loss, hardcore
run("restartGame();startNewCampaign();level=2;perkRanks.strength=1;perkRanks.speed=1"); ticks(2);
run("perkRanks.reload=1"); ticks(2);
assert(run('run26.tokens')===3,'3 retry tokens');
run("startEncounter('trap');playerInvuln=0;playerArmor=0;playerHealth=1;damagePlayer(500)"); ticks(140);
assert(run('gameState')==='ghost'&&/costs 1 of 3/.test(run("droom.doors[0].sub")),'ghost room shows token cost');
run("droom.doors[0].action()"); ticks(3);
assert(run('run26.tokens')===2&&!run('perkRanks.reload'),'retry spends a token and the latest perk');
run("run26.pendingHardcore=true;startNewCampaign()"); ticks(2);
assert(run('run26.hardcore')&&run('run26.tokens')===0,'hardcore run');
run("startEncounter('trap');playerInvuln=0;playerArmor=0;playerHealth=1;damagePlayer(500)"); ticks(140);
assert(/HARDCORE/.test(run("droom.doors[0].label")),'hardcore death: no retry door');
// cursed doors hidden until opened
run("restartGame();level=3;startLevelDoors();doorSlots[1].cursed='brittle';doorSlots[1].revealed=false"); ticks(2);
assert(run("doorSlots[1].cursed")==='brittle','curse still stored (drawn hidden)');
// six ultimates, pick screen at rank 2
run("restartGame();level=1;xp=dailyStartXp(2);startEncounter('trap');levelXp=0;beginTally();tallyContinue();tallyContinue()"); ticks(3);
let g=0; while(run("gameState==='upgrade'")&&g++<5){ run("upgrade.lock=0;choosePerk(0)"); ticks(30); }
run("var _n=0;while(gameState==='cutscene'&&_n++<9){cutscene.i=cutscene.def.panels.length-1;cutscene.t=9999;cutscene.choiceT=99;if(pendingChoice())makeChoice(0);else finishCutscene();}"); ticks(3);
assert(run('gameState')==='ultPick'&&run('ultPick.choices.length')===3,'ult pick offers 3 of 6');
run("ultPick.lock=0;chooseUlt(0)");
assert(run('ultUnlocked.length')===1,'one ultimate unlocked');
// storm call works
run("restartGame();level=4;startEncounter('trap');wave.pause=99999;enemies=[];for(var i=0;i<4;i++){var e=makeEnemy('grunt',200+i*60,250);e.state='chase'};ultUnlocked=ULT_ALL.slice();ultSelected='storm';ultCharge=100;useUltimate()");
assert(run("enemies.filter(e=>e.stunT>0||e.dead).length")===4,'Storm Call hits and stuns every nearby enemy');
run("ultCharge=100;ultSelected='bulwark';useUltimate();playerInvuln=0;globalThis.h=playerHealth;damagePlayer(30)"); assert(run('playerHealth===globalThis.h'),'Bulwark blocks damage');
run("ult26.bulwark=0;ultCharge=100;ultSelected='timeslip';useUltimate()"); assert(run('ult26.slip')>0,'Time Slip active');
run("ultCharge=100;ultSelected='overdrive';useUltimate();ammo.pistol.mag=0"); ticks(2); assert(run('ammo.pistol.mag')>0,'Overdrive refills the magazine');
run("gameMode='survival';ultUnlocked=ULT_ALL.slice();ultSelected='freeze';swapUltimate()"); assert(run('ultSelected')==='incinerate','Survival: Tab cycles all unlocked ultimates');
run("gameMode='campaign'");
// difficulty
run("restartGame();level=1;gameMode='campaign'"); assert(Math.abs(run('levelHpMult()')-1.3*1.2)<1e-9,'Level 1 enemies tougher (x1.3, x1.2 from step 64)');
assert(run('ENEMY_TYPES.rook.hp')===240,'Rook has more health');
// half heal between levels
run("restartGame();level=1;startEncounter('warroom');maxHealth=100;playerHealth=20;beginTally();tallyContinue();tallyContinue()"); ticks(3);
g=0; while(run("gameState==='upgrade'||gameState==='ultPick'||gameState==='cutscene'")&&g++<8){ T.skipScenes(1); run("if(upgrade){upgrade.lock=0;choosePerk(0)}if(ultPick){ultPick.lock=0;chooseUlt(0)}"); ticks(30); }
ticks(2); assert(run('Math.round(playerHealth)')===Math.round(20+run('maxHealth')*0.5),'next level starts at carried health + half ('+run('playerHealth')+'/'+run('maxHealth')+')');
// pause text + play page
run("gameState='menu';menuPage='play';paused=false"); ticks(2);
assert(/Start Campaign/.test(run("menuButtons.map(b=>b.key).join(';')"))&&/Start Hardcore/.test(run("menuButtons.map(b=>b.key).join(';')")),'PLAY page offers Campaign and Hardcore');
assert(run("TEXT_SWAP['Esc / P resumes']")==='Press Esc or P to resume','pause line reworded');
assert(errs.length===0,'no errors '+errs.slice(0,3).join(' | '));
console.error=ce; done();
