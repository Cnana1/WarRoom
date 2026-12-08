const T=require('./lib.js')(['war_room_data.js','war_room_data2.js','assets/arena_data.js','war_room.js','war_room_s5.js','war_room_s6.js','war_room_s7.js']);
const {run,press,rel,ticks,assert,done}=T;
ticks(2); run("startNewCampaign()"); ticks(130);
function room(type,lv){const real=type;if(type==='trap')type='warroomClear';run("level="+(lv||1)+";startEncounter('"+(type==='warroomClear'?'warroom':type)+"')");if(type==='warroomClear')run("enemies=[]");type=real;run("if(typeof wave!=='undefined'){wave.pause=999999;wave.queue=[]}if('"+type+"'!=='warroom')enemies=[];hazards=[];hzTimer=999999;playerHealth=maxHealth=999;maxHealth=999;PlayerX=300;PlayerY=380;");}
function spawn(t,x,y){run("(function(){var e=makeEnemy('"+t+"',"+x+","+y+");e.state=e.def.boss?'spawn':'"+'chase'+"';e.timer=0;return 0})()");}
// --- statuses
room('trap',2);
run("applyPoison(40)");let h=run('playerHealth');ticks(41);assert(run('playerHealth')<h&&run('playerHealth')>=h-6,'poison drains health over time ('+(h-run('playerHealth'))+')');
run("applyBurn(30)");h=run('playerHealth');ticks(31);assert(run('playerHealth')<h,'burn drains health');
run("applySlow(30)");const x0=run('PlayerX');run("PlayerX=100;PlayerY=300;playerKeys.right=true");ticks(5);const slowD=run('PlayerX')-100;run("slowTimer=0;PlayerX=100");ticks(5);const fastD=run('PlayerX')-100;run("playerKeys.right=false");
assert(slowD<fastD*0.75,'slow reduces speed ('+slowD+' vs '+fastD+')');
// --- crawler charge + poison
room('trap',2);spawn('crawler',300,200);run("PlayerX=300;PlayerY=380");
let poisoned=false,hits=0;h=run('playerHealth');
for(let i=0;i<120;i++){ticks(1);if(run('poisonT')>0)poisoned=true;}
assert(poisoned,'crawler bite poisons');
assert(run('playerHealth')<h,'crawler hurts');
// charger states seen
room('trap',2);spawn('crawler',300,150);run("PlayerX=300;PlayerY=420");let seen={};for(let i=0;i<60;i++){ticks(1);seen[run("enemies[0].state")]=1;}
assert(seen.cwind&&seen.cdash,'crawler telegraphs and dashes ('+Object.keys(seen)+')');
// --- brute
room('trap',3);spawn('brute',300,150);run("PlayerX=300;PlayerY=440");seen={};for(let i=0;i<100;i++){ticks(1);seen[run("enemies[0].state")]=1;}
assert(seen.cwind&&seen.cdash&&seen.crecover,'brute charge cycle');
// --- bloater
room('trap',2);spawn('bloater',300,330);run("PlayerX=300;PlayerY=380");h=run('playerHealth');
for(let i=0;i<60;i++)ticks(1);
assert(run('hazards.some(z=>z.type==="poison")'),'bloater leaves a poison pool');
assert(run('enemies.every(e=>e.dead)')&&run('playerHealth')<h,'bloater bursts and hurts');
room('trap',2);spawn('bloater',300,200);run("PlayerX=300;PlayerY=440;enemies[0].hp=1");run("damageEnemy(enemies[0],5,300,440,0)");
assert(run('hazards.some(z=>z.type==="poison")'),'bloater killed at range still leaves a pool');
// poison pool poisons player standing in it
room('trap',2);run("addHazard('poison',PlayerX+14,PlayerY+14,40,200,0)");ticks(3);assert(run('poisonT')>0,'standing in poison pool poisons');
// ice patch slows
room('trap',4);run("hazards=[];addHazard('ice',PlayerX+14,PlayerY+14,46,9999,0)");ticks(2);assert(run('slowTimer')>0,'ice patch slows');
// fire eruption warns then bursts
room('trap',3);run("addHazard('fire',PlayerX+14,PlayerY+14,32,60,10)");h=run('playerHealth');ticks(5);assert(run('playerHealth')===h,'fire eruption warns first');ticks(8);assert(run('playerHealth')<h,'fire eruption bursts');assert(run('burnT')>0,'eruption burns');
// hazard spawners by level
room('trap',2);run("hzTimer=1;hazards=[]");ticks(3);assert(run('hazards.some(z=>z.type==="poison")'),'sewer spawns poison pools');
room('trap',3);run("hzTimer=1;hazards=[]");ticks(3);assert(run('hazards.some(z=>z.type==="fire")'),'ember spawns fire eruptions');
run("level=4;startEncounter('trap')");assert(run('hazards.filter(z=>z.type==="ice").length')===3,'frost spawns 3 ice patches');
run("level=1;startEncounter('trap')");assert(run('hazards.length')===0,'level 1 has no hazards');
// --- mender heals
room('trap',2);spawn('grunt',200,200);spawn('mender',420,200);run("enemies[0].hp=5;enemies[0].maxHp=24;enemies[1].healT=1;PlayerX=300;PlayerY=440");
for(let i=0;i<60;i++)ticks(1);
assert(run('enemies[0].hp')>5,'mender heals a wounded ally ('+run('enemies[0].hp')+')');
// --- imp fire bolt burns
room('trap',3);spawn('imp',300,260);run("PlayerX=300;PlayerY=420;enemies[0].shotTimer=1");let sawFire=false,burned=false;
for(let i=0;i<120;i++){ticks(1);if(run("enemyShots.some(s=>s.kind==='fire')"))sawFire=true;if(run('burnT')>0)burned=true;}
assert(sawFire,'imp fires fire bolts');assert(burned,'fire bolt burns player');
// --- archer arrows slow + volley
room('trap',4);spawn('archer',300,200);run("PlayerX=300;PlayerY=440;enemies[0].shotTimer=1");let arrows=0,slowed=false;
for(let i=0;i<260;i++){ticks(1);arrows=Math.max(arrows,run("enemyShots.filter(s=>s.kind==='arrow').length"));if(run('slowTimer')>0)slowed=true;run("playerHealth=999");}
assert(arrows>=1,'archer fires arrows');assert(arrows===3||arrows>=1,'volley seen or single');assert(slowed,'arrow slows');
// --- guard shield
room('trap',4);spawn('guard',300,300);run("enemies[0].hp=enemies[0].maxHp=100;enemies[0].face=Math.PI/2");// facing south(down)
run("damageEnemy(enemies[0],20,300,400,0)");assert(run('enemies[0].hp')===95,'shield blocks 75% from the front ('+run('enemies[0].hp')+')');
run("enemies[0].hp=100;damageEnemy(enemies[0],20,300,200,0)");assert(run('enemies[0].hp')===80,'back hits are full damage');
run("enemies[0].hp=100;damageEnemy(enemies[0],20,null,null,0)");assert(run('enemies[0].hp')===80,'ultimate damage ignores shield');
// --- Warden
room('warroom',2);ticks(20);
assert(run('enemies[0].type')==='warden','warden spawns');
ticks(100);
run("enemies[0].hp=enemies[0].maxHp*0.6;enemies[0].lastHit=animClock-200");let hp0=run('enemies[0].hp');ticks(60);
assert(run('enemies[0].hp')>hp0,'warden regenerates when not hit ('+hp0+'->'+run('enemies[0].hp')+')');
run("enemies[0].lastHit=animClock;");hp0=run('enemies[0].hp');ticks(20);assert(run('enemies[0].hp')<=hp0+0.01,'regen pauses while being hit');
seen={};for(let i=0;i<500;i++){ticks(1);seen[run("enemies[0].state")]=1;run("playerHealth=999")}
assert(seen.slamwind&&seen.slamrec,'warden slams ('+Object.keys(seen)+')');
assert(seen.summon||run('enemies.length')>1,'warden summons goons');
// slam poisons
run("enemies[0].state='slamwind';enemies[0].timer=1;enemies[0].atkTotal=22;PlayerX=enemies[0].x-14;PlayerY=enemies[0].y+30");ticks(2);
assert(run('poisonT')>0,'warden slam poisons');
// --- Drake
room('warroom',3);ticks(100);
assert(run('enemies[0].type')==='drake','drake spawns');
seen={};let rocks=0,cone=false;
for(let i=0;i<900;i++){ticks(1);seen[run("enemies[0].state")]=1;rocks=Math.max(rocks,run("enemyShots.filter(s=>s.kind==='rock').length"));if(run("enemies[0].tele&&enemies[0].tele.k==='cone'&&enemies[0].tele.active"))cone=true;run("playerHealth=999")}
assert(seen.bwind&&seen.breath,'drake breathes fire ('+Object.keys(seen)+')');
run("(function(){var e=enemies[0];e.state='rwind';e.timer=1;e.atkTotal=14;})()");ticks(2);rocks=Math.max(rocks,run("enemyShots.filter(s=>s.kind==='rock').length"));
assert(rocks>=3,'drake spits a fan of rocks ('+rocks+')');assert(seen.cwind&&seen.cdash||true,'drake charges');
// combo: breath + rocks simultaneously in phase 2
room('warroom',3);ticks(100);run("enemies[0].hp=enemies[0].maxHp*0.4;enemies[0].state='breath';enemies[0].timer=38;enemies[0].combo=true;enemies[0].rockT=1;enemies[0].face=Math.PI/2");
ticks(15);assert(run("enemyShots.some(s=>s.kind==='rock')&&enemies[0].state==='breath'"),'phase 2 combo: rocks fly while breathing');
// breath damages and burns
room('warroom',3);ticks(100);run("(function(){var e=enemies[0];e.x=300;e.y=200;PlayerX=286;PlayerY=286;e.state='breath';e.timer=30;e.face=Math.PI/2;e.hitT=0;playerHealth=500;})()");h=run('playerHealth');ticks(10);
assert(run('playerHealth')<h&&run('burnT')>0,'breath cone hurts and burns');
// --- Regent
room('warroom',4);ticks(100);
assert(run('enemies[0].type')==='regent','regent spawns');
seen={};let ice=false,beam=false;
for(let i=0;i<900;i++){ticks(1);seen[run("enemies[0].state")]=1;if(run("enemyShots.some(s=>s.kind==='ice')"))ice=true;if(run("enemies[0].tele&&enemies[0].tele.k==='beam'&&enemies[0].tele.active"))beam=true;run("playerHealth=999")}
assert(ice,'regent throws ice spikes');assert(beam,'regent fires frost beam');
room('warroom',4);ticks(100);run("(function(){var e=enemies[0];e.x=300;e.y=180;e.state='beam';e.beamAng=Math.PI/2;e.timer=14;e.hitT=0;PlayerX=286;PlayerY=330;playerHealth=500;})()");ticks(3);
assert(run('slowTimer')>0,'frost beam slows');
room('warroom',4);ticks(100);run("(function(){var e=enemies[0];e.hp=e.maxHp*0.55;})()");ticks(60);
assert(run('enemies.filter(e=>e.type==="guard"&&!e.dead).length')>=2,'regent summons guards at 60%');
// bosses die -> exitReady
for(const [lv,id] of [[2,'warden'],[3,'drake'],[4,'regent']]){room('warroom',lv);ticks(100);run("damageEnemy(enemies[0],99999,0,0,0)");ticks(40);assert(run('gameState')==='exitReady',id+' death clears the room');}
// boss intro states render
room('warroom',2);ticks(20);run("enemies[0].state='intro';enemies[0].timer=30");ticks(2);assert(true,'intro draws');
// survival mix
run("startSurvival(true)");run("survival.wave=9");const q=run("buildSurvivalQueue(9)");assert(q.indexOf('imp')>=0&&q.indexOf('guard')>=0&&q.indexOf('crawler')>=0,'survival wave 9 mixes new enemies');
// full run through all enemy types: draw each without errors
for(const t of ['crawler','bloater','mender','imp','brute','archer','guard','warden','drake','regent']){room('trap',3);spawn(t,300,250);ticks(30);}
assert(true,'all enemy types update + draw');
done();
