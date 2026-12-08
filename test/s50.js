// Steps 50+56: the trap key appears once ALL waves are cleared, 10 s timer, hunters give nothing
const T=require('./lib.js')(require('./files3.js'));
const {run,ticks,assert,done}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(x=>x&&x.stack?x.stack:String(x)).join(' ').slice(0,500))};
ticks(3); run("eliteSpawnSuppressed=true;settings.cutscenes=false;introChecked=true;startNewCampaign();level=2;startEncounter('trap')"); ticks(3);
run("playerHealth=99999;maxHealth=99999");
assert(run("!!roomKey")&&run("keyHidden()"),'the key is hidden at the start');
assert(run("exitDoor&&exitDoor.locked"),'the exit is locked');
assert(/KEY APPEARS WHEN THE WAVES ARE CLEARED/.test(run("objectiveText()")),'objective explains when the key comes');
run("PlayerX=roomKey.x-14;PlayerY=roomKey.y-14"); ticks(3);
assert(!run("roomKey.found"),'cannot pick up a hidden key');
run("PlayerX=Math.abs(roomKey.x-60)>100?40:560;PlayerY=440");
const killAll=()=>run("enemies.forEach(function(e){if(!e.dead){e.hp=0;killEnemy(e,true)}});wave.queue=[]");
for(let i=0;i<20&&run("wave.index")<2;i++){ killAll(); ticks(60); }
ticks(2);
assert(run("wave.index")===2&&run("keyHidden()")&&run("keyHunt")===null,'final wave: still hidden, no timer');
run("var k=roomKey;PlayerX=k.x-14;PlayerY=k.y-14"); ticks(3); assert(!run("roomKey.found"),'still cannot grab it during the final wave');
run("PlayerX=Math.abs(roomKey.x-60)>100?40:560;PlayerY=440");
killAll(); ticks(5);
assert(!run("keyHidden()")&&run("!!keyHunt"),'all waves cleared: the key appears');
assert(run("keyHunt.t")<=200&&run("keyHunt.t")>190,'10-second timer: 200 steps at 20 a second ('+run("keyHunt.t")+')');
// run out of time -> hunters that give nothing
run("keyHunt.t=1"); ticks(3);
const hunters=run("enemies.filter(e=>!e.dead&&e.noXp).length");
assert(hunters>=2,'too slow: hunters arrive');
const s0=run("JSON.stringify({o:orbs.length,p:pickups.length,u:ultCharge,x:levelXp,k:profile.stats.kills||0})");
run("enemies.forEach(function(e){if(!e.dead&&e.noXp){damageEnemy(e,9999,0,0,0)}})"); ticks(3);
assert(run("JSON.stringify({o:orbs.length,p:pickups.length,u:ultCharge,x:levelXp,k:profile.stats.kills||0})")===s0,'hunters: no XP, drops, ultimate charge or kill rewards');
assert(run("keyHunt.t")>180&&run("keyHunt.t")<=200,'next hunters in about 10 s');
// grab the key -> exit opens
run("PlayerX=roomKey.x-14;PlayerY=roomKey.y-14"); ticks(5);
assert(run("roomKey.found")&&(run("gameState")==='exitReady'||run("exitDoor&&!exitDoor.locked")),'finding the key opens the exit');
run("gameMode='tutorial';encounterType='trap'"); assert(!run("keyHideApplies()"),'tutorial unchanged');
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
