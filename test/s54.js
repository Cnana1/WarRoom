// Steps 53-54: password eye (DOM, browser-tested in e2e) + minigames wait for Start
const T=require('./lib.js')(require('./files3.js'));
const {run,press,rel,ticks,assert,done}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(x=>x&&x.stack?x.stack:String(x)).join(' ').slice(0,500))};
ticks(3); run("settings.cutscenes=false;introChecked=true;welcomeChecked=true");
assert(run("typeof pwEnhance")==='function','password toggle installed');
for (const g of ['shells','runes','quickdraw','orbrush','lockpick']) {
  run("startArcade('"+g+"')"); ticks(30);
  assert(run("mg&&mg.game")===g&&run("mg.waiting"),g+': opens on the start card');
  assert(run("!!hudFx.titleCard")&&!run("mgBegin()"),g+': cannot start under the title card');
  const snap=run("JSON.stringify(Object.assign({},mg,{t:0,waitT:0,msgT:0}))"); press('Space'); rel('Space'); ticks(20);
  assert(run("mg.waiting")&&run("JSON.stringify(Object.assign({},mg,{t:0,waitT:0,msgT:0}))")===snap,g+': nothing runs while waiting');
  run("menuButtons=[];drawPlayerHUD()"); assert(run("menuButtons.some(b=>/^Get ready/.test(b.key))"),g+': card shows Get ready');
  run("hudFx.titleCard=null;menuButtons=[];drawPlayerHUD()"); assert(run("menuButtons.some(b=>/^Start/.test(b.key))"),g+': then a Start button');
  if (g==='orbrush'){ const x0=run("PlayerX"); press('KeyD'); ticks(10); rel('KeyD'); assert(run("PlayerX")===x0,'orb rush: you cannot move before Start'); }
  press('Space'); rel('Space'); ticks(2);
  assert(!run("mg.waiting"),g+': Space starts it');
  ticks(5);
  if (g==='shells') assert(run("mg.pt")>0,'the game runs after Start');
  run("mg=null;endTraining&&endTraining('training')"); ticks(20);
}
// click on the Start button
run("startArcade('runes')"); ticks(30); run("hudFx.titleCard=null;menuButtons=[];drawPlayerHUD();menuButtons.find(b=>/^Start/.test(b.key)).onClick()");
assert(!run("mg.waiting"),'clicking Start begins'); run("mg=null;endTraining('training')"); ticks(20);
// challenge room via the pedestal + F
run("gameMode='campaign';level=2;roomStage=1;startLevelDoors();doorSlots.forEach(d=>{if(d.type==='powerup'){d.treasure=false;d.mimic=false;d.challenge='quickdraw'}});chosenDoor=doorSlots.find(d=>d.type==='powerup');startEncounter('powerup')"); ticks(3);
run("PlayerX=challenge.x-PlayerWidth/2;PlayerY=challenge.y-PlayerHeight/2+20;hudFx.titleCard=null"); ticks(2);
run("interact()"); ticks(2);
assert(run("mg&&mg.waiting"),'challenge room game waits too');
press('KeyF'); rel('KeyF'); ticks(2); assert(!run("mg.waiting"),'F starts it');
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
