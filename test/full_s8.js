const FILES=require('./files_all.js');
const T=require('./lib.js')(FILES); T.run('settings.cutscenes=false;gameState="menu"');
const {run,press,rel,ticks,assert,done}=T;
ticks(2); run("startNewCampaign()"); ticks(130);
run("level=5;maxHealth=999;playerHealth=999;");
assert(run('isSpace()')===true,'level 5 is space');
assert(run('isSpace()')===true&&run('(function(){gameMode="survival";var r=isSpace();gameMode="campaign";return r})()')===false,'survival is not space');
// altar room in space
run("startEncounter('powerup')");assert(run('currentArena.id')==='space_field'&&run('altars.length')===3,'space power-up room with altars');
// trap: satellite
run("startEncounter('trap');wave.pause=999999");
assert(run('satellite!==null&&satellite.hp')===220,'satellite present with 220 hp');
assert(run('roomKey')===null,'no key hunt in space');
assert(run('currentArena.id')==='space_trap','space trap arena');
// player cannot overlap satellite
run("PlayerX=satellite.x-14;PlayerY=satellite.y-14");ticks(2);
assert(!run("rectsOverlap(PlayerX,PlayerY,PlayerWidth,PlayerHeight,satellite.x-30,satellite.y-26,60,52)"),'satellite is solid');
// drone rams satellite
run("PlayerX=40;PlayerY=300;enemies=[];var d=makeEnemy('drone',satellite.x,satellite.y-80);d.state='chase';d.tgtSat=true");
let hp=run('satellite.hp');ticks(60);assert(run('satellite.hp')<hp,'drone rams satellite ('+hp+'->'+run('satellite.hp')+')');
assert(run('enemies.every(e=>e.dead||e.type!=="drone")'),'drone is consumed by the ram');
// gunship shoots satellite
run("enemies=[];enemyShots=[];var g=makeEnemy('gunship',satellite.x,satellite.y-200);g.state='chase';g.tgtSat=true;g.shotTimer=1");
hp=run('satellite.hp');ticks(100);assert(run('satellite.hp')<hp,'gunship lasers hit satellite');
// bomber missile
run("enemies=[];enemyShots=[];var b=makeEnemy('bomber',satellite.x,satellite.y-120);b.state='move';b.tgtSat=true;b.dropT=1");
hp=run('satellite.hp');let sawMissile=false;for(let i=0;i<120;i++){ticks(1);if(run("enemyShots.some(s=>s.kind==='missile')"))sawMissile=true;}
assert(sawMissile,'bomber launches missiles');assert(run('satellite.hp')<hp,'missile hits satellite');
// shoot down missile
run("enemies=[];enemyShots=[];fireShot(200,300,0,0.1,12,'missile',{homing:false,r:8,explode:true,life:100});bullets.push({x:200,y:300,angle:0,vx:1,vy:0,dist:0,damage:5})");ticks(1);
assert(run("enemyShots.filter(s=>s.kind==='missile').length")===0,'lasers shoot down missiles');
// satellite destruction fails the level
run("enemies=[];satellite.hp=1;damageSatellite(5)");ticks(40);
for(let i=0;i<80&&run('gameState')!=='ghost';i++)ticks(1);
assert(run('gameState')==='ghost'&&run('satelliteLost')&&run('droom.lines[0]').indexOf('satellite')>=0,'satellite destroyed => ghost realm (step 14)');
run('droom=null;gameState="menu"');
// full trap wave clear in space
run("retryLevel()");run("startEncounter('trap')");
for(let i=0;i<5000&&run('gameState')==='encounter';i++){run("enemies.forEach(e=>{if(!e.dead&&e.state!=='spawn')damageEnemy(e,999,0,0,0)});playerHealth=999;satellite.hp=220");ticks(1);}
assert(run('gameState')==='exitReady','clearing the waves with the satellite alive wins the room');
// Dreadnought
run("startEncounter('warroom')");ticks(5);
assert(run("enemies[0].type")==='dreadnought','dreadnought spawns in space war room');
ticks(120);
assert(run("enemies[0].state")==='fight','dreadnought enters fight state');
let kinds={},beam=false,drones=0;
for(let i=0;i<1100;i++){ticks(1);run("globalThis.__k=globalThis.__k||{};enemyShots.forEach(function(s){__k[s.kind]=1})");if(run("enemies[0].tele&&enemies[0].tele.k==='beam'&&enemies[0].tele.active"))beam=true;drones=Math.max(drones,run("enemies.filter(e=>e.type==='drone'&&!e.dead).length"));run("playerHealth=999")}
const K=run("Object.keys(__k)");
assert(K.indexOf('laser')>=0,'turrets fire lasers ('+K+')');assert(K.indexOf('missile')>=0,'missile salvos');assert(beam,'sweeping laser beam');assert(drones>=3,'hangar launches drones ('+drones+')');
// phase 2 ring
console.log('state after loop',run('gameState'),run('enemies[0].state'),run('enemies[0].hp'),run('playerHealth'));
run("enemies[0].state='fight';enemies[0].hp=enemies[0].maxHp*0.4;enemies[0].ringT=1;enemies[0].beamT=999;enemies[0].salvoT=999;enemies[0].turretT=999;enemies[0].hangT=999;enemyShots=[]");ticks(3);
assert(run("enemyShots.filter(s=>s.kind==='laser').length")>=12,'phase 2 core ring');
// player cannot fly through the hull
run("PlayerX=enemies[0].x-14;PlayerY=enemies[0].y-14");ticks(2);
assert(run("PlayerY")>run("enemies[0].y+enemies[0].h/2-6"),'player pushed out of Dreadnought hull');
// player bullets damage it; boss death clears room
run("switchWeapon(1);PlayerX=enemies[0].x-14;PlayerY=400;aimAngle=-Math.PI/2;mouseActive=false;");const bh=run("enemies[0].hp");run("fireCooldown=0;useWeapon()");ticks(40);
assert(run("enemies[0].hp")<bh,'lasers damage the Dreadnought');
run("(function(){var e=enemies[0];damageEnemy(e,99999,0,0,0)})()");ticks(60);
assert(run('gameState')==='exitReady','destroying the Dreadnought clears the room');
// blade can't reach from across the screen
run("startEncounter('warroom')");ticks(130);run("switchWeapon(0);PlayerX=300;PlayerY=440;aimAngle=-Math.PI/2;playerAtkCooldown=0");const h2=run("enemies[0].hp");run("swingBlade()");
assert(run("enemies[0].hp")===h2,'slash does not reach the boss from far away');
run("PlayerX=enemies[0].x-14;PlayerY=250;aimAngle=-Math.PI/2;playerAtkCooldown=0;enemies[0].state='fight'");run("swingBlade()");assert(run("enemies[0].hp")<h2,'slash hits when close');
// draws
for(const st of ['powerup','trap','warroom']){run("startEncounter('"+st+"')");ticks(20);}
assert(true,'space rooms draw');
// ults in space
run("startEncounter('trap');ultUnlocked=['freeze'];ultSelected='freeze';ultCharge=100;wave.pause=0");ticks(60);press('KeyQ');assert(run('ultCharge')===0,'ultimate works in space');
done();
