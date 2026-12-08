// Step 60: Level 6 harder, Leviathan attacks + summons, Survival scales to rank
const T=require('./lib.js')(require('./files3.js'));
const {run,ticks,assert,done}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(x=>x&&x.stack?x.stack:String(x)).join(' ').slice(0,500))};
ticks(3); run("eliteSpawnSuppressed=true;settings.cutscenes=false;introChecked=true;welcomeChecked=true;startNewCampaign()"); ticks(2);
run("level=6;perkRanks={}"); const h6=run("levelHpMult()"); run("level=5"); const h5=run("levelHpMult()");
assert(h6>h5*1.15,'Level 6 enemies are tougher than Level 5 (step 64 raised 1-5) ('+h5.toFixed(2)+' -> '+h6.toFixed(2)+')');
assert(run("LEVELS[5].waves[1].indexOf('mossgolem')")>=0,'Moss Golems join earlier waves');
run("level=6;startEncounter('trap')"); ticks(2); assert(run("buildWaveQueue(0).length")>=run("LEVELS[5].waves[0].length")+2,'bigger Level 6 waves');
// golem calls stalkers
run("level=6;startEncounter('warroom');playerHealth=99999;maxHealth=99999"); ticks(200);
const g=run("enemies.find(e=>e.type==='golem')?1:0"); assert(g===1,'Ruin Golem present');
run("var g=enemies.find(e=>e.type==='golem');g.callT=1"); ticks(3);
assert(run("enemies.filter(e=>e.type==='stalker'&&!e.dead).length")>=2,'the golem calls Jungle Stalkers');
// leviathan
run("level=7;startEncounter('warroom');playerHealth=99999;maxHealth=99999;playerInvuln=0"); ticks(5);
const lv=run("enemies.find(e=>e.type==='leviathan')"); assert(!!lv,'Leviathan present');
assert(run("bossOf().maxHp")>run("Math.round(ENEMY_TYPES.leviathan.hp*levelHpMult())"),'Leviathan has more health');
run("var L=bossOf();L.state='slam';L.phaseT=LEV.slamWind"); ticks(2);
assert(run("strikes.filter(s=>s.kind==='tentacle').length")>=4,'tentacle slam: several strikes around you');
run("var L=bossOf();L.state='whirl';L.phaseT=LEV.whirlWind"); ticks(2);
assert(run("whirlpools.length")===1,'whirlpool appears');
run("var w=whirlpools[0];w.t=w.warn;PlayerX=w.x+50-14;PlayerY=w.y-14"); const d0=run("Math.hypot(whirlpools[0].x-playerCenterX(),whirlpools[0].y-playerCenterY())"); ticks(20);
assert(run("Math.hypot(whirlpools[0].x-playerCenterX(),whirlpools[0].y-playerCenterY())")<d0,'the whirlpool drags you in');
run("var L=bossOf();L.state='slam';L.phaseT=5;var h0=L.hp;globalThis.__h0=h0;damageEnemy(L,10,0,0,0)"); assert(run("bossOf().hp")<run("__h0"),'you can hurt it during the new attacks');
run("var L=bossOf();L.hp=L.maxHp*0.55;L.state='up';L.phaseT=30"); ticks(3);
assert(run("enemies.filter(e=>e.type==='diver').length")>=1,'a Deep Diver joins at 60% health');
run("var L=bossOf();L.state='rise';L.phaseT=1;L.surfaces=L.def.summonEvery-1"); ticks(2);
assert(run("enemies.some(e=>e.type==='harpooner')"),'harpooners join the summons');
// survival scales to rank
run("startSurvival(true)"); ticks(5); const s1=run("levelHpMult()"), q1=run("buildSurvivalQueue(3).length");
run("xp=0;var r=0;while(rankInfo(xp).rank<10)xp+=50;perkRanks={a:3,b:3}"); const s10=run("levelHpMult()"), q10=run("buildSurvivalQueue(3).length");
assert(s10>s1*1.8,'Survival enemy health grows with your rank and perks ('+s1.toFixed(2)+' -> '+s10.toFixed(2)+')');
assert(q10>=q1+3,'and waves get bigger ('+q1+' -> '+q10+')');
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
