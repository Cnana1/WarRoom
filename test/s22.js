const T=require('./lib.js')(require('./files3.js'));
const {run,press,ticks,assert,done}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(String).join(' ').slice(0,300))};
ticks(3); run("gameState='menu';menuPage='main';settings.cutscenes=false"); ticks(2);
// book from menu, every tab draws without errors
press('KeyB'); ticks(1);
assert(run('menuPage')==='book','B opens the Book from menu');
for (const tab of ['trophies','story','fighters','bestiary','terrain']) {
  run(`book.tab='${tab}'`); ticks(3);
  for (let i=0;i<40;i++){ run(`book.esel=${i}%BESTIARY_ORDER.length;book.fsel=${i}%CHARACTERS.length;book.tsel=${i}%TERRAIN_CODEX.length;book.sel=${i}%TROPHIES.length`); ticks(1); }
  assert(errs.length===0, `tab ${tab} draws cleanly ${errs.slice(0,2).join(' | ')}`); errs=[];
}
// every demo kind draws for 130 frames
run("book.tab='bestiary'");
for (let i=0;i<31;i++){ run(`book.esel=${i};book.t=0`); ticks(25); }
assert(errs.length===0,'all bestiary demos animate '+errs.slice(0,2).join(' | ')); errs=[];
press('Tab'); assert(run('book.tab')==='terrain','Tab cycles book tabs');
press('Escape'); ticks(1); assert(run('menuPage')==='main','Escape returns to main');
// training page labels
run("menuPage='training'"); ticks(2);
const keys=run("menuButtons.map(b=>b.key||'').join(';')");
assert(/Sandbox\|/.test(keys)&&/Trap Rooms\|/.test(keys)&&/War Rooms\|/.test(keys)&&/Start Range\|/.test(keys),'training buttons in title case + range ('+keys+')');
assert(!/Trap room of a level|War Room boss/.test(keys),'old labels gone');
// level pickers fit (8 levels)
for (const p of ['practice_trap','practice_boss','practice_sandbox']) {
  run(`menuPage='${p}'`); ticks(2);
  assert(run("menuButtons.filter(b=>/^Level/.test(b.key||'')).length")===8 && run("menuButtons.every(b=>b.y+b.h<=CANVAS_H&&b.x+b.w<=CANVAS_W)"),p+' shows 8 levels on screen');
}
// practice trap: only practice title, no intel, objective labelled
run("startPractice({kind:'trap',level:6})"); ticks(30);
assert(run('gameMode')==='practice'&&run('gameState')==='encounter','practice trap running ('+run('gameState')+')');
assert(/^PRACTICE/.test(run('hudFx.titleCard&&hudFx.titleCard.small||""')),'practice title card ('+run('hudFx.titleCard&&hudFx.titleCard.small')+')');
assert(/^PRACTICE/.test(run('objectiveText()')),'objective says practice: '+run('objectiveText()'));
run("globalThis.__intel=0;var o=_s22_drawIntel;_s22_drawIntel=function(){__intel++};"); ticks(3);
assert(run('__intel')===0,'no live intel text in practice');
// panel fits
run("practice.panel=true;hudFx.titleCard=null"); ticks(2);
assert(run("practice.panelRect.y+practice.panelRect.h<=CANVAS_H-50"),'trap panel fits ('+run('JSON.stringify(practice.panelRect)')+')');
assert(errs.length===0,'practice draws cleanly '+errs.slice(0,2).join(' | ')); errs=[];
// B opens book from practice, Esc returns to the room
press('KeyB'); ticks(1);
assert(run('menuPage')==='book'&&run('paused')&&run('book.tab')==='bestiary','B in practice opens the Bestiary (paused)');
ticks(3); press('Escape'); ticks(1);
assert(run('gameState')==='encounter'&&!run('paused'),'closing the Book resumes practice');
// sandbox panel at every level fits
for (let lv=1;lv<=8;lv++){
  run(`startPractice({kind:'sandbox',level:${lv}})`); ticks(5); run("practice.panel=true;hudFx.titleCard=null"); ticks(2);
  const r=run('JSON.stringify(practice.panelRect)');
  assert(run("practice.panelRect.y+practice.panelRect.h<=CANVAS_H-50&&practice.panelRect.x>=0"),'sandbox L'+lv+' panel fits '+r);
  const spawnBtns=run("menuButtons.filter(b=>b.y>=practice.panelRect.y&&b.y+b.h<=practice.panelRect.y+practice.panelRect.h&&b.x>=practice.panelRect.x).length");
  assert(spawnBtns>=12,'L'+lv+' panel buttons visible ('+spawnBtns+')');
}
assert(errs.length===0,'sandbox panels draw cleanly '+errs.slice(0,2).join(' | ')); errs=[];
// boss practice: no boss intro banner title stacking
run("startPractice({kind:'boss',level:8})"); ticks(30);
assert(run('hudFx.titleCard&&hudFx.titleCard.big')===run("ENEMY_TYPES.dragon.name.toUpperCase()")&&/WAR ROOM/.test(run('hudFx.titleCard.small')),'boss practice title '+run('hudFx.titleCard&&hudFx.titleCard.big'));
assert(/^PRACTICE/.test(run('objectiveText()')),'boss objective '+run('objectiveText()'));
// enemies seen in campaign only
run("endTraining('training');seenCutscenes={};gameMode='practice';makeEnemy('zombie',300,300)");
assert(!run("enemySeen('zombie')"),'practice spawns do not count as met');
run("gameMode='campaign';makeEnemy('zombie',300,300)");
assert(run("enemySeen('zombie')"),'campaign spawn marks enemy as met');
run("Object.keys(CODEX).forEach(function(k){markEnemySeen(k)})");
assert(run("hasTrophy('bestiary')"),'meeting every enemy awards bestiary trophy');
// controller in book
run("gameState='menu';menuPage='main';paused=false;openBook('trophies')"); ticks(1);
global.__pads=[{connected:true,index:0,buttons:Array.from({length:17},(_,i)=>({pressed:i===5,value:i===5?1:0})),axes:[0,0,0,0]}]; ticks(1);
assert(run('book.tab')==='story','RB switches book tab');
global.__pads[0].buttons[5]={pressed:false,value:0};global.__pads[0].buttons[1]={pressed:true,value:1}; ticks(1);
assert(run('menuPage')==='main','B button closes book');
global.__pads=[];
assert(errs.length===0,'no errors '+errs.slice(0,3).join(' | '));
console.error=ce;
done();
