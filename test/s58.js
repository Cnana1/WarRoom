// Step 58: Wren's medicine hunt
const T=require('./lib.js')(require('./files3.js'));
const {run,ticks,assert,done}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(x=>x&&x.stack?x.stack:String(x)).join(' ').slice(0,500))};
ticks(3); run("eliteSpawnSuppressed=true;settings.cutscenes=false;introChecked=true;welcomeChecked=true;startNewCampaign();level=3;run30.flags.wrenQuest=true;startEncounter('trap')"); ticks(3);
run("playerHealth=99999;maxHealth=99999");
assert(run("!!medCrate")&&run("medCrate.hunt")>490&&run("medCrate.hunt")<=500,'medicine hidden in the room, 25 s timer');
run("PlayerX=Math.abs(medCrate.x-60)>150?40:560;PlayerY=440"); ticks(1);
assert(!run("medVisible()"),'not visible from afar');
assert(!/medicine/i.test(String(run("interactTarget()&&interactTarget().label"))),'cannot take it from afar');
run("menuButtons=[];drawEncounterScene();drawPlayerHUD()"); assert(errs.length===0,'meter + scene draw');
const w0=run("medWarmth()"); run("PlayerX=(playerCenterX()+medCrate.x)/2-PlayerWidth/2;PlayerY=(playerCenterY()+medCrate.y)/2-PlayerHeight/2"); ticks(1); assert(run("medWarmth()")>w0,'meter warms as you get closer');
const t0=run("medCrate.hunt"); ticks(30); assert(t0-run("medCrate.hunt")===30,'timer runs during the fight');
run("PlayerX=medCrate.x-PlayerWidth/2;PlayerY=medCrate.y-PlayerHeight/2"); ticks(2);
assert(run("medVisible()")&&/medicine/i.test(run("interactTarget()&&interactTarget().label")),'close: visible and F takes it');
run("interactTarget().act()"); assert(run("run30.flags.medicine")&&!run("medCrate"),'collected');
// running out of time
run("startNewCampaign();level=3;run30.flags.wrenQuest=true;startEncounter('trap')"); ticks(3);
run("PlayerX=Math.abs(medCrate.x-60)>150?40:560;PlayerY=440;medCrate.hunt=2"); ticks(4);
assert(!run("medCrate")&&run("run30.flags.medicineLost"),'time up: the medicine is gone');
run("startEncounter('trap')"); ticks(3); assert(!run("medCrate"),'and never comes back');
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
