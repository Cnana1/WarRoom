const FILES=['war_room_data.js','war_room_data2.js','assets/arena_data.js','assets/audio/audio_manifest.js','war_room.js','war_room_s5.js','war_room_s6.js','war_room_s7.js','war_room_s8.js','war_room_s9.js','war_room_s10.js','war_room_s11_audio.js','war_room_s12_ui.js','war_room_s13_hud.js','war_room_s14_flow.js','war_room_s15_accounts.js','war_room_s16_training.js','war_room_s17_gamepad.js'];
const T=require('./lib.js')(FILES);
const {run,press,rel,ticks,assert,done,click,store}=T;
module.exports=T;
if (require.main===module){
ticks(3);
assert(run('gameState')==='loading','boots into loading screen');
press('KeyA'); ticks(30);
assert(run('gameState')==='menu'||run('gameState')==='auth','loading -> auth/menu ('+run('gameState')+')');
run("gameState='menu';menuPage='main';settings.cutscenes=false"); ticks(3);
assert(run('menuButtons.length')>=6,'main menu buttons drawn ('+run('menuButtons.length')+')');
// play intro animation
run("startMenuIntro()"); ticks(70);
assert(run('gameState')==='doors','menu intro -> doors ('+run('gameState')+')');
ticks(120);
assert(run('doorsInteractive')===true,'doors interactive after shuffle');
// choose the trap door by walking
run("var ti=doorSlots.findIndex(d=>d.type==='trap'); hallChoose(ti)");
for(let i=0;i<200&&run('gameState')!=='encounter';i++) ticks(1);
assert(run('gameState')==='encounter'&&run('encounterType')==='trap','walk to door -> trap encounter');
assert(run('exitDoor!==null&&exitDoor.locked'),'trap room shows a locked exit door');
// clear waves + key
run("maxHealth=9999;playerHealth=9999;wave.index=99;wave.queue=[];enemies=[];trapCleared=true");
ticks(3);
run("PlayerX=roomKey.x-14;PlayerY=roomKey.y-14"); ticks(3);
assert(run('gameState')==='exitReady','key found -> exitReady ('+run('gameState')+')');
assert(run('exitDoor && !exitDoor.locked'),'door unlocked');
// walk to door
run("var th=exitThreshold(); PlayerX=th.x+4; PlayerY=th.y");
ticks(40);
assert(run('gameState')==='tally','walking through the door -> tally ('+run('gameState')+')');
ticks(200); run("tallyContinue()"); ticks(2);
assert(run('gameState')==='upgrade'||run('gameState')==='ultPick','tally -> upgrade');
if(run('gameState')==='upgrade'){
  ticks(10); run("choosePerk(0)"); ticks(2);
  assert(run('perkFx.shot!==null'),'perk click starts the shot animation');
  ticks(30);
  assert(run('gameState')!=='upgrade'||run('upgrade.picks')>=1,'perk chosen after animation ('+run('gameState')+')');
}
for(let i=0;i<10&&run('gameState')==='upgrade';i++){ run("choosePerk(0)"); ticks(30); }
if(run('gameState')==='ultPick'){ run("chooseUlt(0)"); ticks(2); }
ticks(10);
assert(run('level')===2,'advanced to level 2 ('+run('level')+')');
// death -> ghost
run("startEncounter('warroom')"); ticks(5);
run("playerInvuln=0;maxHealth=100;playerHealth=1;damagePlayer(50)");
for(let i=0;i<120&&run('gameState')!=='ghost';i++) ticks(1);
assert(run('gameState')==='ghost','death -> black -> ghost realm ('+run('gameState')+')');
assert(run('droom.doors.length')===2,'two ghost doors');
run("droom.ax=droom.doors[0].x; droom.ay=330"); ticks(40);
assert(run('gameState')==='doors'&&run('level')===2,'retry door -> level 2 doors ('+run('gameState')+')');
// pause menu
run("pauseToMenu()"); ticks(3);
assert(run('menuButtons.length')>=4,'pause menu drawn');
run("quitToMainMenu()"); ticks(30);
assert(run('gameState')==='menu'&&!run('paused'),'quit to main menu');
// survival death -> ghost survival doors
run("startSurvival(true)"); ticks(30);
run("playerInvuln=0;playerHealth=1;damagePlayer(50)");
for(let i=0;i<120&&run('gameState')!=='ghost';i++) ticks(1);
assert(run('gameState')==='ghost'&&run('droom.doors[0].label')==='TRY AGAIN','survival death -> ghost (try again)');
run("droom.ax=droom.doors[1].x; droom.ay=330"); ticks(40);
assert(run('gameState')==='menu','ghost main menu door -> menu');
// options page sliders
run("menuPage='options'"); ticks(2);
assert(run('uiSliders.length')===3,'three audio sliders');
run("var s=uiSliders[1]; uiDrag={id:s.id,x:s.x,w:s.w,onChange:s.onChange,last:-1}; applySliderDrag(s.x+s.w*0.25); uiDrag=null");
assert(Math.abs(run('settings.volMusic')-0.25)<0.01,'music slider sets volume');
run("menuPage='main'");
done();
}
