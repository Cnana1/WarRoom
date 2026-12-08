const T=require('./lib.js')(['war_room_data.js','war_room_data2.js','assets/arena_data.js','war_room.js','war_room_s5.js','war_room_s6.js','war_room_s7.js']);
const {run,press,rel,ticks,assert,done,click}=T;
ticks(2); run("startNewCampaign()"); ticks(130);
assert(run('ultUnlocked.length')===0,'no ult at start');
// charge does nothing before unlock
run("startEncounter('trap');enemies=[];makeEnemy('grunt',300,300);ticks=0");
ticks(20);
run("damageEnemy(enemies[0],5,0,0,0)");
assert(run('ultCharge')===0,'no charge before unlock');
// unlock via rank: bank lots of xp then afterLevel
run("xp=100;level=1;afterLevel()");
assert(run('gameState')==='ultPick','rank 2 opens ult pick screen');
ticks(15); press('Digit2');
assert(run('ultSelected')==='incinerate'&&run('ultUnlocked.length')===1,'picked Inferno');
assert(run('gameState')==='doors','continues to next level doors');
// charge from damage
run("startEncounter('trap');enemies=[];makeEnemy('grunt',300,300);");ticks(20);
run("damageEnemy(enemies[0],10,0,0,0)");
assert(Math.abs(run('ultCharge')-2.8)<0.01,'damage charges ult 0.28/pt ('+run('ultCharge')+')');
// charge from xp orb
run("ultCharge=0;orbs.push({x:playerCenterX(),y:playerCenterY(),vx:0,vy:0,val:10,ttl:200,age:20,vac:false});updateOrbs()");
assert(Math.abs(run('ultCharge')-3.5)<0.2,'xp charges ult ('+run('ultCharge')+')');
// not ready -> Q does nothing
run("ultCharge=50");press('KeyQ');assert(run('ultCharge')===50,'Q ignored when not full');
// perk surge
run("perkRanks.ultCharge=2;recomputeStats();ultCharge=0;addUltCharge(10)");
assert(Math.abs(run('ultCharge')-13)<0.01,'Surge perk +30% at rank 2 ('+run('ultCharge')+')');
run("perkRanks.ultCharge=0;recomputeStats()");
// fire incinerate
run("startEncounter('trap');wave.pause=99999;enemies=[];makeEnemy('grunt',300,300);makeEnemy('grunt',400,300);makeEnemy('crawler',200,300);");ticks(20);
run("enemies.forEach(e=>e.hp=e.maxHp=100);ultCharge=100");
press('KeyQ');
assert(run('ultCharge')===0,'ult consumed');
assert(run('enemies.every(e=>e.hp<100)'),'incinerate damaged everyone');
assert(run('enemies.every(e=>e.burn>0)'),'incinerate sets burn');
const h0=run('enemies[0].hp');ticks(10);assert(run('enemies[0].hp')<h0,'burn ticks damage');
assert(run('ultCharge')<5,'burn damage does not recharge ult');
// freeze
run("ultUnlocked=['freeze','incinerate'];ultSelected='freeze';wave.pause=99999;enemies=[];makeEnemy('grunt',300,300);makeEnemy('spitter',350,200);");ticks(20);
run("enemies.forEach(e=>{e.hp=e.maxHp=100});ultCharge=100");press('KeyQ');
assert(run('enemies.every(e=>e.frozen>0)'),'freeze freezes all');
const x0=run('enemies[0].x'),y0=run('enemies[0].y');ticks(30);
assert(run('enemies[0].x')===x0&&run('enemies[0].y')===y0,'frozen enemy does not move');
run("damageEnemy(enemies[0],10,0,0,0)");assert(run('enemies[0].hp')<=100-13+0.01||run('enemies[0].hp')<=87.1,'frozen takes +30% damage ('+run('enemies[0].hp')+')');
ticks(120);assert(run('enemies[0].frozen')===0,'freeze wears off');
// boss freezes less
run("enemies=[];makeEnemy('rook',300,200);");ticks(120);run("ultCharge=100;");press('KeyQ');
assert(run('enemies[0].frozen')===40,'boss frozen 40% duration');
// swap
press('Tab');assert(run('ultSelected')==='incinerate','Tab swaps ultimate');
// second unlock at rank 6
run("xp=400;level=2;afterLevel()");ticks(1);
assert(run('gameState')==='ultPick'||run('ultUnlocked.length')===2,'rank 4 unlocks second');
if(run('gameState')==='ultPick'){ticks(15);press('Enter');}
assert(run('ultUnlocked.length')===2,'both ults unlocked');
// signature moves
function sig(id,fn){run("settings.character='"+id+"';recomputeStats();startEncounter('trap');sigCd=0;enemies=[];ticks=0");ticks(1);fn();}
sig('soldier',()=>{run("playerHealth=50");press('KeyE');assert(run('playerHealth')===70&&run('rallyTimer')>0&&run('sigCd')>0,'soldier Rally heals + speed buff');
 const sp=run("(function(){var b=stats.speed;var m=0;rallyTimer=10;PlayerX=100;PlayerY=300;playerKeys.right=true;movePlayer();playerKeys.right=false;return PlayerX-100})()");assert(sp>6.5,'rally speeds movement ('+sp+')');
 press('KeyE');assert(run('sigCd')>0,'cooldown blocks re-use');});
sig('ranger',()=>{press('KeyE');assert(run('bullets.length')===5,'ranger Volley 5 bullets');});
sig('ranger',()=>{run("perkRanks.fireRate=4;recomputeStats()");press('KeyE');assert(run('bullets.length')===7,'Hair Trigger adds bullets to Volley');run("perkRanks.fireRate=0;recomputeStats()");});
sig('phantom',()=>{run("PlayerX=100;PlayerY=300;aimAngle=0;makeEnemy('grunt',200,314);enemies[0].state='chase';enemies[0].hp=enemies[0].maxHp=50");press('KeyE');assert(run('PlayerX')>200,'phantom dashes ('+run('PlayerX')+')');assert(run('enemies[0].hp')<50,'dash cuts enemies');assert(run('playerInvuln')>0,'dash grants i-frames');});
sig('crimson',()=>{run("PlayerX=300;PlayerY=300;makeEnemy('grunt',360,314);enemies[0].state='chase';enemies[0].hp=enemies[0].maxHp=80;");press('KeyE');assert(run('enemies[0].hp')<80,'crimson slam hurts nearby');});
sig('arctic',()=>{run("playerArmor=0;PlayerX=300;PlayerY=300;makeEnemy('grunt',360,314);enemies[0].state='chase'");press('KeyE');assert(run('playerArmor')>=35,"arctic Bulwark armor +35");assert(run('enemies[0].slowT')>0,'frost nova slows');});
sig('engineer',()=>{run("pickups=[];ammo.pistol.mag=1");press('KeyE');assert(run('pickups.length')===2&&run('ammo.pistol.mag')===run('stats.magSize'),'engineer drops supplies + refills mag');});
// HUD draws without error in all states
run("settings.character='soldier'");
for(const st of ['doors','encounter']){run("gameState='"+st+"'");ticks(2);}
assert(true,'HUD draws');
done();
