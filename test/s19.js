const T=require('./lib.js')(require('./files3.js'));
const {run,press,ticks,assert,done}=T;
ticks(3); run("gameState='menu';menuPage='main';settings.cutscenes=false"); ticks(2);
run("restartGame();maxHealth=99999;playerHealth=99999;level=1;startEncounter('trap');wave.pause=999999;enemies=[]");
assert(run('ATTACK_RANGE')===94,'bigger melee radius');
assert(run('inventory.length')===3 && run('gadget.type')==='frag' && run('gadget.charges')===2,'start with 2 frags in slot 3');
// blade + frost edge slows
run("perkRanks.frostEdge=1;globalThis.E=makeEnemy('grunt',PlayerX+40,PlayerY);E.state='chase';switchWeapon(0);aimAngle=0;playerAtkCooldown=0;swingBlade()");
assert(run('E.slowT')>0,'frost edge slows ('+run('E.slowT')+')');
// ember + frost -> thermal shock
run("perkRanks.emberEdge=1;perkRanks.socket=1;E.hp=E.maxHp=999;E.thermalAt=-999;playerAtkCooldown=0;swingBlade()");
assert(run('E.burn')>0,'ember edge burns');
assert(run('combosSeen.thermal')===1,'thermal shock combo triggers');
// venom poison stacks & ticks
run("perkRanks={};recomputeStats();perkRanks.venomEdge=3;globalThis.P=makeEnemy('grunt',PlayerX+40,PlayerY);P.state='chase';P.hp=P.maxHp=999;enemies=[P];for(let i=0;i<4;i++){playerAtkCooldown=0;swingBlade();}");
assert(run('P.poisonStacks')>=3,'poison stacks ('+run('P.poisonStacks')+')');
let hp=run('P.hp'); ticks(40); assert(run('P.hp')<hp,'poison deals damage over time');
// twin strike second swing
run("perkRanks={twinStrike:3};globalThis.Q=makeEnemy('grunt',PlayerX+40,PlayerY);Q.state='chase';Q.hp=Q.maxHp=999;enemies=[Q];playerAtkCooldown=0;swingBlade()");
let h1=run('Q.hp'); ticks(8); assert(run('Q.hp')<h1,'twin strike hits again');
// split shot + pierce
run("perkRanks={splitShot:2,piercing:2};bullets=[];enemies=[];switchWeapon(1);fireCooldown=0;reloadTimer=0;ammo.pistol.mag=10;fireBullet()");
assert(run('bullets.length')===3,'split shot fires 3 bullets');
// gadget throw explodes and damages
run("enemies=[];globalThis.G=makeEnemy('grunt',PlayerX+100,PlayerY);G.state='chase';G.hp=G.maxHp=999;mouseActive=true;mouseX=G.x;mouseY=G.y;switchWeapon(2);useWeapon()");
assert(run('gadget.charges')===1,'throw uses a charge');
let gh=run('G.hp'); ticks(60); assert(run('G.hp')<gh,'frag damages ('+gh+'->'+run('G.hp')+')');
// rocket launcher
run("giveGadget('rocket');gadget.cd=0;enemies=[];globalThis.R=makeEnemy('grunt',PlayerX+200,PlayerY+10);R.state='chase';R.hp=R.maxHp=999;aimAngle=Math.atan2(R.y-playerCenterY(),R.x-playerCenterX());quickThrow()");
let rh=run('R.hp'); ticks(60); assert(run('R.hp')<rh,'rocket hits');
// stun holds enemy
run("giveGadget('stun');gadget.cd=0;enemies=[];globalThis.S=makeEnemy('grunt',PlayerX+80,PlayerY);S.state='chase';mouseX=S.x;mouseY=S.y;quickThrow()"); ticks(40);
assert(run('S.stunT')>0,'stun grenade stuns');
// perk roll respects slots + max
run("perkRanks={frostEdge:1};globalThis.ch=[];for(let i=0;i<200;i++){rollPerkChoices().forEach(p=>ch.push(p.id))}");
assert(!run("ch.includes('emberEdge')||ch.includes('venomEdge')"),'second blade element blocked until socket/rank 6');
assert(run("ch.includes('cryoRounds')||ch.includes('fireRounds')||ch.includes('toxicRounds')"),'gun element still offered');
// corsair scatter + broadside, dragoon dive
run("settings.character='corsair';recomputeStats();perkRanks={};bullets=[];switchWeapon(1);ammo.pistol.mag=10;fireBullet()");
assert(run('bullets.length')===3,'corsair fires 3 pellets');
run("sigCd=0;useSignature()"); assert(run('sigCd')>0,'broadside fires');
run("settings.character='dragoon';recomputeStats();sigCd=0;globalThis.px0=PlayerX;mouseActive=true;mouseX=PlayerX+150;mouseY=PlayerY;useSignature()");
assert(run('Math.abs(PlayerX-px0)')>50,'dragon dive leaps');
run("settings.character='soldier';recomputeStats()");
done();
