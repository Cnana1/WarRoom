// Step 49: reload works in fights, power-up rooms, cleared rooms and between rooms
const T=require('./lib.js')(require('./files3.js'));
const {run,press,rel,ticks,assert,done}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(x=>x&&x.stack?x.stack:String(x)).join(' ').slice(0,500))};
ticks(3); run("settings.cutscenes=false;introChecked=true;startNewCampaign();level=1;startEncounter('powerup')"); ticks(5);
const empty=()=>run("switchWeapon(1);ammo.pistol.mag=0;ammo.pistol.reserve=40;reloadTimer=0");
// power-up room
run("enemies.length=0;gameState='encounter';paused=false"); empty(); press('KeyR'); rel('KeyR');
assert(run("reloadTimer")>0,'power-up room: R starts a reload');
ticks(run("stats.reloadTicks")+2); assert(run("ammo.pistol.mag")>0,'power-up room: reload finishes');
// cleared room (exit open)
run("startEncounter('trap');enemies.length=0;wave.pause=1e9"); ticks(2); run("gameState='exitReady'"); empty(); press('KeyR'); rel('KeyR');
assert(run("reloadTimer")>0,'cleared room: R starts a reload');
ticks(run("stats.reloadTicks")+2); assert(run("ammo.pistol.mag")>0,'cleared room: reload finishes');
// a reload started in the fight finishes after the last kill
run("gameState='encounter'"); empty(); run("startReload();gameState='exitReady'"); ticks(run("stats.reloadTicks")+2);
assert(run("ammo.pistol.mag")>0,'a reload started mid-fight completes after the room is cleared');
// door screen
run("gameState='doors'"); empty(); press('KeyR'); rel('KeyR'); ticks(run("stats.reloadTicks")+2);
assert(run("ammo.pistol.mag")>0,'door screen: R reloads');
// remapped reload key
run("keyBinds={reload:'KeyU'};gameState='exitReady'"); empty(); press('KeyU'); rel('KeyU'); assert(run("reloadTimer")>0,'remapped reload key works between fights'); run("keyBinds={}");
// controller X
run("gameState='exitReady'"); empty();
global.__pads=[{id:'pad',index:0,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===2,value:i===2?1:0}))}]; run("pad.idx=0"); ticks(1);
assert(run("reloadTimer")>0,'controller X reloads between fights'); global.__pads=[]; run("pad.idx=-1");
// paused: nothing happens
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
