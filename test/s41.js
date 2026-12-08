// Step 41: the treasure chest is solid
const T=require('./lib.js')(require('./files3.js'));
const {run,press,rel,ticks,assert,done}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(String).join(' ').slice(0,300))};
ticks(3); run("settings.cutscenes=false;introChecked=true;startNewCampaign&&startNewCampaign();level=1;startEncounter('powerup')"); ticks(5);
run("enemies.length=0;altars=[];chest={x:320,y:300,state:'locked',t:9999,misses:0,end:0};PlayerX=200;PlayerY=300-14;gameState='encounter';paused=false"); ticks(1);
assert(run("gameState")==='encounter'&&run("!!chest"),'treasure chest in the room');
// walk right into it
press('KeyD'); ticks(90); rel('KeyD'); ticks(2);
const fx=run("PlayerX+PLAYER_FEET.ox+PLAYER_FEET.w");
assert(fx<=320-19+0.5,'walking into the chest stops at its side (feet edge '+fx.toFixed(1)+')');
assert(run("chestNear()"),'stopped close enough to pick the lock');
// from above
run("PlayerX=320-14;PlayerY=200"); press('KeyS'); ticks(90); rel('KeyS'); ticks(2);
assert(run("PlayerY+PLAYER_FEET.oy+PLAYER_FEET.h")<=300-6+0.5&&run("chestNear()"),'blocked from above too');
// from below
run("PlayerX=320-14;PlayerY=380"); press('KeyW'); ticks(90); rel('KeyW'); ticks(2);
assert(run("PlayerY+PLAYER_FEET.oy")>=300+16-0.5,'blocked from below');
// still solid once opened
run("chest.state='open';chest.end=-9999;PlayerX=200;PlayerY=286"); press('KeyD'); ticks(90); rel('KeyD'); ticks(2);
assert(run("PlayerX+PLAYER_FEET.ox+PLAYER_FEET.w")<=301.5,'the open chest is still solid');
// spawned on top: never stuck
run("chest.state='locked';PlayerX=320-14;PlayerY=300-20"); ticks(1);
press('KeyA'); ticks(60); rel('KeyA'); ticks(2);
assert(run("PlayerX")<280,'standing on it when it appears: you can walk off');
press('KeyD'); ticks(90); rel('KeyD'); ticks(2);
assert(run("PlayerX+PLAYER_FEET.ox+PLAYER_FEET.w")<=301.5,'and then it is solid');
// enemies cannot stand in it either
assert(run("rectBlocked(315,295,10,10)"),'obstacle list includes the chest');
run("chest=null"); assert(!run("rectBlocked(315,295,10,10)"),'gone with the chest');
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
