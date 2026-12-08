// Steps 30-33: intro, portraits, intermissions + choices + side quests, reactive lines,
// emotes / dances / locker, pets, minigames (challenge rooms + minigame mode)
const T=require('./lib.js')(require('./files3.js'));
const {run,press,rel,ticks,assert,done,skipScenes}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(String).join(' ').slice(0,300))};
ticks(3);
// ---- intro plays once on the first main menu
run("gameState='menu';menuPage='main';paused=false;settings.cutscenes=true;introChecked=false;seenCutscenes={}"); ticks(3);
assert(run("gameState")==='cutscene'&&run("cutscene.id")==='intro','intro plays on the first main menu');
assert(run("CUTSCENES.intro.panels.length")===5&&/Ashen Crown took the capital/.test(run("CUTSCENES.intro.panels[0].text")),'intro tells the Ashen Crown story');
skipScenes(); ticks(3);
assert(run("gameState")==='menu'&&run("hasSeenScene('intro')"),'intro returns to the menu and is remembered');
run("introChecked=false"); ticks(3);
assert(run("gameState")==='menu','intro does not play twice');
// ---- portraits
assert(run("panelPortrait(CUTSCENES.im_mags1.panels[0])")==='mags'&&run("panelPortrait(CUTSCENES.origin_soldier.panels[0])")==='soldier','portrait id from the speaker');
assert(run("CUTSCENES.origin_soldier.panels[0].e")==='hurt','origin panels carry expressions');
run("startCutscene('origin_soldier',function(){gameState='menu'})"); ticks(15);
assert(errs.length===0,'cutscene with portrait draws '+errs.slice(0,2).join('|')); errs=[];
skipScenes();
// ---- campaign: Mags after Level 1
run("settings.cutscenes=false;startNewCampaign();level=1;startEncounter('trap');levelXp=0;beginTally();tallyContinue();tallyContinue()"); ticks(3);
let g=0; while(run("gameState==='upgrade'")&&g++<5){ run("upgrade.lock=0;choosePerk(0)"); ticks(30); }
assert(run("gameState")==='cutscene'&&run("cutscene.id")==='im_mags1','Mags appears after Level 1');
run("cutscene.i=cutscene.def.panels.length-1;cutscene.t=9999"); ticks(2);
run("finishCutscene()"); ticks(2);
assert(run("gameState")==='cutscene'&&!!run("pendingChoice()"),'skipping cannot skip the choice');
ticks(10); const mh=run("maxHealth");
press('Digit1'); ticks(3);
assert(run("run30.maxBonus")===25&&run("maxHealth")===mh+25,'Field Medkit: +25 max health');
assert(run("profile.stats.choices")>=1,'choices are counted');
for(let i=0;i<5&&run("gameState==='ultPick'");i++){ run("ultPick.lock=0;chooseUlt(0)"); ticks(3); }
ticks(10);
assert(run("level")===2&&run("gameState")==='doors','then Level 2 begins');
// ---- run save keeps the story
ticks(10);
assert(run("runSaveCache&&runSaveCache.story&&runSaveCache.story.maxBonus")===25,'run save stores story choices');
// ---- Wren's side quest
run("level=2;startEncounter('warroom');enemies=[];beginTally();tallyContinue();tallyContinue()"); ticks(3);
g=0; while(run("gameState==='upgrade'||gameState==='ultPick'")&&g++<6){ run("if(upgrade){upgrade.lock=0;choosePerk(0)}if(ultPick){ultPick.lock=0;chooseUlt(0)}"); ticks(30); }
assert(run("cutscene&&cutscene.id")==='im_wren1','Sister Wren after Level 2');
run("cutscene.i=cutscene.def.panels.length-1;cutscene.t=9999;cutscene.choiceT=99;makeChoice(0)"); ticks(3);
assert(run("run30.flags.wrenQuest"),'quest accepted');
g=0; while(run("gameState==='ultPick'")&&g++<3){ run("ultPick.lock=0;chooseUlt(0)"); ticks(3); }
ticks(5);
run("level=3;startEncounter('trap')"); ticks(3);
assert(run("!!medCrate"),'medicine crate hidden in the Level 3 room');
run("PlayerX=medCrate.x-PlayerWidth/2;PlayerY=medCrate.y-PlayerHeight/2"); ticks(2);
assert(/medicine/i.test(run("interactTarget()&&interactTarget().label")),'F picks the crate up');
run("interact()"); ticks(2);
assert(run("run30.flags.medicine")&&!run("medCrate"),'medicine collected');
const tok=run("run26.tokens");
run("enemies=[];beginTally();tallyContinue();tallyContinue()"); ticks(3);
g=0; while(run("gameState==='upgrade'||gameState==='ultPick'")&&g++<6){ run("if(upgrade){upgrade.lock=0;choosePerk(0)}if(ultPick){ultPick.lock=0;chooseUlt(0)}"); ticks(30); }
assert(run("cutscene&&cutscene.id")==='im_wren_done','Wren thanks you');
run("cutscene.i=cutscene.def.panels.length-1;cutscene.t=9999;cutsceneAdvance()"); ticks(3);
assert(run("run26.tokens")===tok+1&&run("hasTrophy('samaritan')"),'reward: a retry token + Good Samaritan');
assert(run("cutscene&&cutscene.id")==='im_tobin1','then Tobin');
run("cutscene.i=cutscene.def.panels.length-1;cutscene.t=9999;cutscene.choiceT=99;makeChoice(0)"); ticks(3);
assert(run("run30.flags.tobinTrust&&run30.keycard"),'Tobin comes along');
g=0; while(run("gameState==='ultPick'")&&g++<3){ run("ultPick.lock=0;chooseUlt(0)"); ticks(3); }
run("level=4;startEncounter('trap')"); ticks(3);
assert(run("roomKey&&roomKey.found")&&!run("run30.keycard"),"Tobin's keycard opens the next trap lock");
// ---- pets: Kestrel after Level 4
run("profile.pets={owned:{},active:null,at:0};enemies=[];beginTally();tallyContinue();tallyContinue()"); ticks(3);
g=0; while(run("gameState==='upgrade'||gameState==='ultPick'")&&g++<6){ run("if(upgrade){upgrade.lock=0;choosePerk(0)}if(ultPick){ultPick.lock=0;chooseUlt(0)}"); ticks(30); }
assert(run("cutscene&&cutscene.id")==='im_kestrel'&&run("pendingChoice()&&pendingChoice().length")===0||run("cutscene&&cutscene.id")==='im_kestrel','Kestrel after Level 4');
run("cutscene.i=cutscene.def.panels.length-1;cutscene.t=9999;cutscene.choiceT=99"); ticks(2);
assert(run("pendingChoice().length")===3,'three pets to choose from');
run("makeChoice(0)"); ticks(3);
assert(run("petActiveId()")==='fox'&&run("hasTrophy('adopt')"),'Frost-Fox Kit adopted');
g=0; while(run("gameState==='ultPick'")&&g++<3){ run("ultPick.lock=0;chooseUlt(0)"); ticks(3); }
run("level=5;gameMode='campaign';startEncounter('powerup')"); ticks(3);
assert(run("!!pet&&pet.id")==='fox','the pet follows you into rooms');
run("px0=profile.pets.owned.fox.xp;levelXp+=100"); ticks(2);
assert(Math.abs(run("profile.pets.owned.fox.xp-px0")-25)<0.01,'pet earns 25% of collected XP');
run("orbs.push({x:pet.x+30,y:pet.y,vx:0,vy:0,val:1,ttl:400,age:0,vac:false})"); ticks(20);
assert(run("orbs.length===0||orbs[orbs.length-1].vac"),'Lv 1 fetches orbs');
run("profile.pets.owned.fox.xp=PET_LEVELS[3];startEncounter('trap')"); ticks(3);
assert(run("petLevel('fox')")===4&&run("hasTrophy('petmax')")||run("petLevel('fox')")===4,'pet at level 4');
run("makeEnemy('grunt',pet.x+40,pet.y)"); ticks(60);
assert(run("enemies.some(e=>e.hp<e.maxHp||e.stunT>0)"),'pet zaps / distracts enemies');
run("profile.pets.owned.fox.ups={revive:1};playerInvuln=0;playerArmor=0;playerHealth=1;damagePlayer(500)"); ticks(2);
assert(run("gameState")==='encounter'&&run("playerHealth")>0&&run("pet.reviveUsed")&&run("hasTrophy('revived')"),'pet with Guardian revives you once per level');
run("menuPage='locker';locker.tab='pets';gameState='menu'"); ticks(2);
assert(errs.length===0,'locker pets tab draws '+errs.slice(0,2).join('|')); errs=[];
// ---- reactive lines
run("VOICE_DUR[settings.character+'_scream1']=1;VOICE_DUR[settings.character+'_revenge1']=1;VOICE_DUR[settings.character+'_revenge2']=1;VOICE_DUR['rook_again']=1;VOICE_DUR[settings.character+'_cheer1']=1");
run("gameMode='campaign';level=2;startEncounter('trap');stopVoice();REACT.screamCd=0;playerInvuln=0;playerArmor=0;maxHealth=100;playerHealth=100;_mr=Math.random;Math.random=()=>0.1;damagePlayer(30);Math.random=_mr"); ticks(1);
assert(/_scream1$/.test(run("VOX.cur&&VOX.cur.id")||''),'big hit -> scream');
assert(run("LINE_EXPR.scream")==='hurt'&&run("LINE_EXPR.cheer")==='happy','bubble portrait expression follows the line');
run("profile.stats.beatenBy_rook=1;level=1;stopVoice();startEncounter('warroom')"); ticks(160);
assert(run("enemies.some(e=>e._revenge)"),'revenge exchange vs a boss that beat you');
run("enemies.filter(e=>e.boss).forEach(e=>killEnemy(e))"); ticks(2);
assert(run("hasTrophy('revenge')"),'Taste of Revenge');
// ---- emotes
run("startEncounter('trap');enemies=[];stopDance();emoteCd=0"); ticks(2);
press('KeyT'); ticks(1);
assert(run("wheel.open"),'T opens the emote wheel');
run("wheel.sel=0"); rel('KeyT'); ticks(1);
assert(!run("wheel.open")&&run("!!emoteFx"),'releasing T uses the slot');
run("emoteCd=0;useEmote('d:groove')"); ticks(5);
assert(run("dance&&dance.id")==='groove','dance starts');
run("aimAngle=1.2"); ticks(3);
assert(run("!!dance"),'aiming does not cancel the dance');
run("playerKeys.right=true"); ticks(3); run("playerKeys.right=false");
assert(!run("dance"),'moving cancels the dance');
run("emoteCd=0;profile.trophies.kills100=0;delete profile.trophies.kills100");
assert(!run("useEmote('d:flex')"),'trophy dances stay locked');
assert(run("Object.keys(DANCES).length")>=6&&run("Object.keys(DANCES).filter(k=>DANCES[k].trophy).length")>=3&&run("Object.keys(EMOJIS).length")>=5,'6+ dances (3+ trophy), 5+ emojis');
assert(run("QUICK_TEXT.indexOf('GG')>=0&&QUICK_TEXT.indexOf('Behind you!')>=0"),'quick chat lines');
run("gameState='menu';menuPage='locker';locker.tab='dances'"); ticks(2);
run("locker.slot=3;lockerData().wheel[3]='e:love'"); ticks(2);
assert(run("profile.locker.wheel[3]")==='e:love','locker sets wheel slots (saved in the profile)');
assert(errs.length===0,'locker draws '+errs.slice(0,2).join('|')); errs=[];
// ---- challenge room
run("gameMode='campaign';level=2;roomStage=1;startLevelDoors();doorSlots.forEach(d=>{if(d.type==='powerup'){d.treasure=false;d.mimic=false;d.challenge='shells'}});chosenDoor=doorSlots.find(d=>d.type==='powerup');startEncounter('powerup')"); ticks(3);
assert(run("challenge&&challenge.game")==='shells'&&run("altars.length")===0,'challenge room: pedestal instead of altars');
run("PlayerX=challenge.x-PlayerWidth/2;PlayerY=challenge.y-PlayerHeight/2+20"); ticks(2);
assert(/Play Shell Game/.test(run("interactTarget()&&interactTarget().label")),'F at the pedestal');
run("interact()"); ticks(2);
assert(run("mg&&mg.game")==='shells'&&run("mg.freeze"),'shell game starts');
run("hudFx.titleCard=null;mgBegin()");
for(let r=0;r<2;r++){ for(let i=0;i<400&&run("mg&&mg.phase!=='pick'");i++) ticks(1); run("MG_GAMES.shells.pick(mg, mg.cupAt.indexOf(mg.gem))"); for(let i=0;i<40&&run("mg&&mg.phase==='reveal'");i++) ticks(1); }
for(let i=0;i<80&&run("!!mg");i++) ticks(1);
assert(run("gameState")==='upgrade','won: a free perk card');
assert(run("profile.stats.mgWins")>=1,'challenge wins counted');
// runes (challenge)
run("upgrade=null;gameState='encounter';startMinigame('runes',false);hudFx.titleCard=null;mgBegin()");
for(let i=0;i<300&&run("mg.phase!=='input'");i++) ticks(1);
run("mg.seq.forEach(d=>MG_GAMES.runes.dir(mg,d))"); ticks(30);
assert(run("mg&&mg.done&&mg.win"),'rune memory: repeating the order wins');
for(let i=0;i<80&&run("!!mg");i++) ticks(1);
run("upgrade=null;gameState='encounter';startMinigame('quickdraw',false);hudFx.titleCard=null;mgBegin()");
press('Space'); ticks(2);
assert(/EARLY/.test(run("mg.msg")),'quick draw: firing early loses the round');
for(let k=0;k<4&&run("mg&&!mg.done");k++){ for(let i=0;i<200&&run("mg&&mg.phase!=='draw'&&!mg.done");i++) ticks(1); if(run("mg&&mg.phase==='draw'")) { run("mg.t0=sndNow()-120;MG_GAMES.quickdraw.attack(mg)"); } ticks(30); }
assert(run("mg&&mg.done&&mg.win")||run("profile.stats.mgWon_quickdraw"),'quick draw: fast shots win');
for(let i=0;i<80&&run("!!mg");i++) ticks(1);
run("upgrade=null;gameState='encounter';startMinigame('orbrush',false);hudFx.titleCard=null;mgBegin()"); ticks(30);
assert(!run("mg.freeze"),'orb rush: you can move');
for(let i=0;i<300&&run("mg&&!mg.done");i++){ run("if(mg.items.length){var it=mg.items[0];PlayerX=it.x-PlayerWidth/2;PlayerY=it.y-PlayerHeight/2}"); ticks(1); }
assert(run("profile.stats.mgWon_orbrush"),'orb rush: collecting enough orbs wins');
// ---- minigame mode
run("gameState='menu';menuPage='training'"); ticks(2);
assert(/Minigames/.test(run("menuButtons.map(b=>b.key).join(';')")),'Training links to Minigames');
run("menuPage='minigames'"); ticks(2);
assert((run("menuButtons.map(b=>b.key).join(';')").match(/Play/g)||[]).length===6,'six minigames to play');
run("startArcade('lockpick')"); ticks(30); run("hudFx.titleCard=null;mgBegin()");
assert(run("gameMode")==='minigame'&&run("mg&&mg.game")==='lockpick','minigame mode runs a game');
run("mg.pos=mg.zone;MG_GAMES.lockpick.confirm(mg);mg.pos=mg.zone;MG_GAMES.lockpick.confirm(mg);mg.pos=(mg.zone+0.5)%1;MG_GAMES.lockpick.confirm(mg)"); ticks(60);
assert(run("profile.stats.mgBest_lockpick")===2,'best score saved');
run("advanceRoom()"); ticks(3);
assert(run("gameState")==='menu'&&run("menuPage")==='minigames','back to the minigame menu');
assert(errs.length===0,'no errors '+errs.slice(0,3).join('|'));
done();
