const T=require('./lib.js')(['war_room_data.js','war_room_data2.js','assets/arena_data.js','war_room.js','war_room_s5.js','war_room_s6.js','war_room_s7.js']);
const {run,press,rel,ticks,assert,done}=T;
// start a campaign
ticks(2); run("startNewCampaign()"); ticks(130);
assert(run('gameState')==='doors','doors shown'); 
// force power-up encounter
run("startEncounter('powerup')");
assert(run('altars.length')===3,'3 altars in power-up room');
assert(run('altars.every(a=>a.c&&a.c.name)'),'altars have choices');
assert(run('new Set(altars.map(a=>a.c.kind+a.c.id)).size')===3,'3 distinct choices');
assert(run('currentArena.id')==='crate_yard','level 1 arena crate_yard');
// stand on altar -> claim
run("playerHealth=50;altars[0].c={kind:'boon',id:'heal',name:'x',desc:'y',color:'#fff'};PlayerX=altars[0].x-14;PlayerY=altars[0].y-14");
ticks(2);
assert(run('gameState')==='exitReady','claiming altar -> exitReady');
assert(run('playerHealth')===90,'heal boon gives 40% (50->90): '+run('playerHealth'));
assert(run('altars.filter(a=>a.taken).length')===1,'only one altar taken');
// perk altar
run("startEncounter('powerup');altars[1].c={kind:'perk',id:'strength',name:'x',desc:'y',color:'#fff'};PlayerX=altars[1].x-14;PlayerY=altars[1].y-14");
ticks(2);
assert(run("perkRank('strength')")===1,'perk altar grants perk rank');
assert(run('stats.strength')>1.07,'stats recomputed after perk altar');
// armor altar
run("startEncounter('powerup');playerArmor=0;altars[2].c={kind:'boon',id:'armor',name:'x',desc:'y',color:'#fff'};PlayerX=altars[2].x-14;PlayerY=altars[2].y-14");ticks(2);
assert(run('playerArmor')===30,'armor boon +30');
// trap room key
run("startEncounter('trap')");
assert(run('roomKey!==null')&&run('roomKey.found')===false,'trap room has hidden key');
assert(run('currentArena.id')==='outpost_yard','L1 trap arena');
// clear the waves without key
run("level=1");
for(let i=0;i<4000 && run('gameState')==='encounter';i++){ run("enemies.forEach(e=>{if(!e.dead&&e.state!=='spawn')damageEnemy(e,999,0,0,0)});playerHealth=maxHealth"); ticks(1); if(run('trapCleared'))break;}
assert(run('trapCleared')===true,'waves cleared sets trapCleared');
assert(run('gameState')==='encounter','exit locked while key missing');
// walk onto key
run("PlayerX=roomKey.x-14;PlayerY=roomKey.y-14");ticks(2);
assert(run('roomKey.found')===true,'key picked up');
assert(run('gameState')==='exitReady','key + cleared => exitReady');
// key then waves order
run("startEncounter('trap')");
run("PlayerX=roomKey.x-14;PlayerY=roomKey.y-14");ticks(2);
assert(run('roomKey.found')&&run('gameState')==='encounter','key first: still must clear waves');
for(let i=0;i<4000 && run('gameState')==='encounter';i++){ run("enemies.forEach(e=>{if(!e.dead&&e.state!=='spawn')damageEnemy(e,999,0,0,0)});playerHealth=maxHealth"); ticks(1);}
assert(run('gameState')==='exitReady','waves cleared after key => exit');
// radar
run("startEncounter('trap');roomKey.x=100;roomKey.y=300;PlayerX=86;PlayerY=286");
assert(run('keyWarmth()')>0.95,'radar hot when on top of key');
run("PlayerX=600;PlayerY=130");assert(run('keyWarmth()')<0.3,'radar cold when far');
// per-level arenas
run("level=2;startEncounter('powerup')");assert(run('currentArena.id')==='sewer_yard','L2 powerup arena');
run("startEncounter('trap')");assert(run('currentArena.id')==='sewer_trap','L2 trap arena');
run("startEncounter('warroom')");assert(run('currentArena.id')==='sewer_boss','L2 boss arena');
assert(run("enemies[0].type")==='warden','L2 boss is the Warden');
run("level=3;startEncounter('warroom')");assert(run("enemies[0].type")==='drake','L3 boss Drake');
run("level=4;startEncounter('warroom')");assert(run("enemies[0].type")==='regent','L4 boss Regent');
// waves per level
run("level=2;startEncounter('trap')");ticks(40);ticks(60);
assert(run('wave.queue.concat(enemies.map(e=>e.type)).every(t=>["crawler","grunt"].indexOf(t)>=0)'),'L2 wave 1 has crawlers/grunts only');
done();
