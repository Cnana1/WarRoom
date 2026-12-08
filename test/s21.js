const T=require('./lib.js')(require('./files3.js'));
const {run,press,ticks,assert,done}=T;
ticks(3); run("gameState='menu';menuPage='main';settings.cutscenes=false"); ticks(2);
run("restartGame();level=3;gameMode='campaign';startLevelDoors()");
assert(run('doorSlots.every(d=>d.clue&&d.clue.text)'),'every door has a clue');
// force treasure
run("doorSlots.forEach(d=>{if(d.type==='powerup'){d.treasure=true;d.mimic=false}});globalThis.ti=doorSlots.findIndex(d=>d.type==='powerup');doorsInteractive=true;revealDoor(ti);startEncounter('powerup')");
assert(run('doorEvent')==='treasure'&&run('!!chest')&&run('altars.length')===0,'treasure room has a chest');
run("PlayerX=chest.x-14;PlayerY=chest.y-14;interact()");
assert(run('!!lockpick'),'interact (F) next to chest starts lockpick');
for(let p=0;p<3;p++){ run("lockpick.pos=lockpick.zone;lockpickPress()"); }
assert(run('chest.state')==='open'&&run('profile.stats.chests')>=1,'3 good presses open the chest');
assert(run("hasTrophy('lockpick')"),'perfect lockpick trophy');
ticks(50); assert(run('gameState')==='exitReady','exit door after chest');
// mimic
run("restartGame();level=3;startLevelDoors();doorSlots.forEach(d=>{d.treasure=false;d.mimic=d.type==='powerup'});globalThis.mi=doorSlots.findIndex(d=>d.type==='powerup');revealDoor(mi);startEncounter('powerup');maxHealth=99999;playerHealth=99999");
assert(run("enemies.some(e=>e.type==='mimic')"),'mimic spawns');
run("enemies.forEach(e=>{if(e.type==='mimic'){e.state='chase';killEnemy(e,false)}})"); ticks(50);
assert(run('gameState')==='upgrade','mimic death opens a perk pick ('+run('gameState')+')');
assert(run("hasTrophy('mimic')"),'mimic trophy');
// cursed
run("restartGame();level=2;startLevelDoors();doorSlots.forEach(d=>{d.cursed=d.type==='trap'?'brittle':null});globalThis.ci=doorSlots.findIndex(d=>d.type==='trap');revealDoor(ci);startEncounter('trap');wave.pause=99999;playerInvuln=0;playerArmor=0;maxHealth=100;playerHealth=100;damagePlayer(10)");
assert(run('roomCurse')==='brittle'&&run('playerHealth')===87,'brittle curse adds 25% damage ('+run('playerHealth')+')');
assert(Math.abs(run('xpMultNow()')/run("1.15*(catchUpActive()?1.25:1)")-2)<1e-9,'cursed room doubles XP');
// range
run("startRange()"); ticks(30);
assert(run('gameMode')==='range'&&!!run('rangeRun'),'target range starts');
assert(run('rangeRun.waiting')===true,'the range waits for Start'); const t0r=run('rangeRun.t'); ticks(20); assert(run('rangeRun.t')===t0r,'no timer before Start');
run("hudFx.titleCard=null;mgBegin()"); ticks(2); assert(run('rangeRun.t')<t0r,'Start begins the timer');
run("rangeRun.targets=[{x:400,y:300,kind:'gold',t:10,life:99,r:11,hit:false}];rangeHit(rangeRun.targets[0])");
assert(run('rangeRun.score')===30,'gold target 30 points');
run("rangeRun.score=320;rangeRun.t=1"); ticks(3);
assert(run("hasTrophy('range')")&&run('profile.stats.rangeBest')===320,'range trophy + best saved');
done();
