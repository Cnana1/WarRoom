// Step 47: pets attack from level 1 + pet upgrades; level-7 waves don't push enemies
const T=require('./lib.js')(require('./files3.js'));
const {run,press,ticks,assert,done}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(x=>x&&x.stack?x.stack:String(x)).join(' ').slice(0,500))};
ticks(3); run("eliteSpawnSuppressed=true;settings.cutscenes=false;introChecked=true;startNewCampaign();level=7;(run30.flags.petJoined=1,startEncounter('trap'))"); ticks(5);
// ---- waves
run("enemies.length=0;wave.pause=1e9;wave.queue=[];globalThis.__e=makeEnemy('sailor',320,300);__e.state='chase';__e.timer=0;__e.stunT=999;PlayerX=100;PlayerY=420;playerHealth=9999");
run("seaWaves.length=0;seaWaves.push({dir:1,x:300,gapY:440,gapH:30,speed:7,dmg:0,warn:0,hit:false})"); 
const x0=run("__e.x"); ticks(12);
assert(Math.abs(run("__e.x")-x0)<1.5,'a rogue wave no longer shoves enemies ('+(run("__e.x")-x0).toFixed(1)+' px)');
run("seaWaves.length=0;seaWaves.push({dir:1,x:PlayerX+14-10,gapY:150,gapH:20,speed:7,dmg:1,warn:0,hit:false});playerInvuln=0"); const px0=run("PlayerX"); ticks(8);
assert(run("PlayerX")-px0>3,'it still knocks you around');
// ---- a brand-new pet attacks right away
run("seaWaves.length=0;enemies.length=0;level=1;run30.flags.petJoined=1;profile.pets={owned:{wisp:{xp:0}},active:'wisp',at:1};(run30.flags.petJoined=1,startEncounter('trap'))"); ticks(3);
run("enemies.length=0;wave.pause=1e9;wave.queue=[];roomKey=null;PlayerX=300;PlayerY=380;playerHealth=9999;globalThis.__t=makeEnemy('brute',pet.x+80,pet.y);__t.state='chase';__t.stunT=9999;__t.timer=0");
assert(run("petLevel('wisp')")===1,'level 1 pet');
ticks(120);
assert(run("__t.hp<__t.maxHp"),'a level-1 Scrap Wisp zaps enemies ('+run("__t.maxHp-__t.hp")+' dmg)');
assert(run("(profile.stats.petHits||0)")>=2,'it keeps attacking');
// fox bites (runs in), moss slows
for (const [id,check] of [['fox','hp'],['moss','slow']]) {
  run(`enemies.length=0;run30.flags.petJoined=1;profile.pets={owned:{${id}:{xp:0}},active:'${id}',at:1};spawnPet();globalThis.__t=makeEnemy('brute',pet.x+90,pet.y);__t.state='chase';__t.stunT=9999;__t.timer=0`);
  ticks(150);
  assert(run("__t.hp<__t.maxHp"),id+' attacks too');
  if(check==='slow') assert(run("(__t.slowT||0)>0"),'Mossling thorns slow');
}
// ---- levels + upgrade choices
run("enemies.length=0;run30.flags.petJoined=1;profile.pets={owned:{wisp:{xp:0}},active:'wisp',at:1};spawnPet()");
assert(run("PET_LEVELS.length")===8,'pets go to level 8');
run("levelXp+=600"); ticks(2);   // 150 pet XP -> level 2
assert(run("petLevel('wisp')")===2&&run("petPicksReady('wisp')")===1,'level 2 = one upgrade ready');
assert(run("net.toasts.some(t=>/pick an upgrade/.test(t.text))")||run("floatTexts.some(f=>/UPGRADE READY/.test(f.text))"),'you are told an upgrade is ready');
assert(run("gameState")==='encounter','no pop-up mid-fight');
// door screen offers it
run("startLevelDoors&&startLevelDoors()"); ticks(200);
assert(run("gameState")==='petPick','the choice appears at the doors ('+run("gameState")+')');
ticks(14);
const ch=run("petPick.choices"); assert(ch.length===3&&ch.every(k=>run('Object.keys(PET_UPS)').includes(k)),'three upgrade options '+ch);
assert(ch.some(k=>['power','speed','chain'].includes(k)),'at least one fighting option');
assert(!ch.includes('revive'),'Guardian needs pet level 3');
run("menuButtons=[];STATE_HANDLERS.petPick()");
assert(run("menuButtons.filter(b=>/^petup/.test(b.key)).length")===3,'three cards drawn');
press('Digit1'); ticks(2);
assert(run("petSpent('wisp')")===1&&run("gameState")==='doors','pick applied, back to the doors');
ticks(30); assert(run("gameState")==='doors','not offered again on the same door screen');
// upgrades change the fight
run("profile.pets.owned.wisp.xp=PET_LEVELS[7];profile.pets.owned.wisp.ups={power:3,speed:3,chain:2,stun:1,guard:1}");
assert(run("petPicksReady('wisp')")===0,'7 upgrades at level 8');
run("(run30.flags.petJoined=1,startEncounter('trap'))"); ticks(3);
run("enemies.length=0;wave.pause=1e9;wave.queue=[];roomKey=null;for(var i=0;i<3;i++){var e=makeEnemy('brute',pet.x+60+i*30,pet.y+i*10);e.state='chase';e.stunT=0;e.timer=0;e.spd=0}"); ticks(60);
assert(run("enemies.filter(e=>e.hp<e.maxHp).length")>=3,'Chain Strike hits several enemies');
run("enemyShots.push({x:pet.x+5,y:pet.y,vx:0,vy:0,dmg:5,life:50})"); ticks(1);
assert(run("enemyShots.length")===0,'Bodyguard swats shots');
// revive only with Guardian
run("enemies.length=0;pet.reviveUsed=false;playerInvuln=0;playerArmor=0;playerHealth=1;damagePlayer(500)"); ticks(2);
assert(run("gameState")!=='encounter'||run("playerDead"),'no Guardian: no revive');
run("startNewCampaign();level=1;profile.pets.owned.wisp.ups.revive=2;(run30.flags.petJoined=1,startEncounter('trap'))"); ticks(3);
run("enemies.length=0;wave.pause=1e9;pet.reviveUsed=false;playerInvuln=0;playerArmor=0;playerHealth=1;damagePlayer(500)"); ticks(2);
assert(run("gameState")==='encounter'&&run("playerHealth")>=Math.round(run("maxHealth")*0.6)-1,'Guardian 2 revives at 60%');
// old pets get their picks
run("profile.pets.owned.fox={xp:700}"); assert(run("petLevel('fox')")===4&&run("petPicksReady('fox')")===3,'an old level-3 pet (700 XP) gets its upgrades to spend');
// Locker
run("profile.pets.active='fox';gameState='menu';paused=false;menuPage='locker';locker.tab='pets';lockerPet='fox'"); ticks(2);
assert(run("menuButtons.some(b=>/^Choose # upgrades/.test(b.key))"),'Locker offers the picks');
run("menuButtons.find(b=>/^Choose # upgrades/.test(b.key)).onClick()"); ticks(14);
assert(run("gameState")==='petPick','from the Locker');
for(let i=0;i<3;i++){ press('Digit2'); ticks(14); }
assert(run("petSpent('fox')")===3&&run("gameState")==='menu'&&run("menuPage")==='locker','three picks in a row, then back to the Locker');
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
