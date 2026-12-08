// Step 48: one ultimate per campaign run, upgraded at ranks 4/7/10
const T=require('./lib.js')(require('./files3.js'));
const {run,press,ticks,assert,done}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(x=>x&&x.stack?x.stack:String(x)).join(' ').slice(0,500))};
ticks(3); run("eliteSpawnSuppressed=true;settings.cutscenes=false;introChecked=true;settings.character='arctic';startNewCampaign();level=1;startEncounter('trap')"); ticks(3);
assert(run("Object.keys(ULT_TREE).length")===6&&run("Object.keys(ULT_TREE).every(function(b){return ULT_TREE[b].length===3&&ULT_TREE[b].every(function(p){return p.t3.length===2&&p.t4.length===2})})"),'6 ultimates x 3 paths x (2 + 2) upgrades');
// first pick at rank 2: affinity always offered
let affOk=true; for(let i=0;i<20;i++){ run("ultUnlocked=[]"); if(!run("ultTreeChoices()").includes('freeze')) affOk=false; }
assert(affOk,'Arctic is always offered Absolute Zero (affinity)');
run("settings.character='soldier'"); assert(run("ultTreeChoices()").includes('overdrive'),'Soldier: Overdrive');
run("settings.character='arctic'");
// the level-end flow shows the tree picker
run("var need=0;while(rankInfo(xp).rank<2)xp+=10;ultUnlocked=[];gameState='encounter'");
assert(run("ultUnlockDue()"),'pick due'); run("ultPick={mode:'choose',choices:['x'],onDone:function(){gameState='encounter'},lock:0};gameState='ultPick'"); ticks(1);
assert(run("gameState")==='ultPick'&&run("ultPick.mode")==='tree'&&run("ultPick.choices.length")===3,'rank 2: choose your ultimate');
run("ultPick.lock=0;chooseUlt(ultPick.choices.indexOf('freeze'))"); ticks(2);
assert(JSON.stringify(run("ultUnlocked"))==='["freeze"]'&&run("ultSelected")==='freeze','one ultimate');
assert(run("ULT.needed")===90,'affinity charges 10% faster ('+run("ULT.needed")+')');
// rank 4: paths
run("while(rankInfo(xp).rank<4)xp+=10;gameState='encounter'"); assert(run("ultUnlockDue()"),'pick due'); run("ultPick={mode:'choose',choices:['x'],onDone:function(){gameState='encounter'},lock:0};gameState='ultPick'"); ticks(1);
assert(run("ultPick.mode")==='tree'&&JSON.stringify(run("ultPick.choices"))==='["freeze:0","freeze:1","freeze:2"]','rank 4: three paths of YOUR ultimate');
run("menuButtons=[];drawUltPickScreen()"); assert(run("menuButtons.length")===3,'path cards drawn');
const d0=run("ULT.types.freeze.dur");
run("ultPick.lock=0;chooseUlt(0)"); ticks(1);
assert(run("ULT.types.freeze.dur")===Math.round(d0*1.4),'Permafrost: freeze lasts 40% longer');
// rank 7 / 10 build on the path
run("while(rankInfo(xp).rank<7)xp+=10;gameState='encounter'"); assert(run("ultUnlockDue()"),'pick due'); run("ultPick={mode:'choose',choices:['x'],onDone:function(){gameState='encounter'},lock:0};gameState='ultPick'"); ticks(1);
assert(JSON.stringify(run("ultPick.choices"))==='["freeze:0:3:0","freeze:0:3:1"]','rank 7: two upgrades on the Permafrost path');
run("ultPick.lock=0;chooseUlt(0)"); ticks(1);
run("while(rankInfo(xp).rank<10)xp+=10;gameState='encounter'"); assert(run("ultUnlockDue()"),'pick due'); run("ultPick={mode:'choose',choices:['x'],onDone:function(){gameState='encounter'},lock:0};gameState='ultPick'"); ticks(1);
assert(JSON.stringify(run("ultPick.choices"))==='["freeze:0:4:0","freeze:0:4:1"]','rank 10: capstones of that path');
run("ultPick.lock=0;chooseUlt(1)"); ticks(1);
assert(run("ultUnlocked.length")===4&&run("hasTrophy('ults4')"),'fully built');
assert(run("ULT.types.freeze.dur")===Math.round(Math.round(d0*1.4*1.2*1.3)),'all three duration upgrades stack ('+run("ULT.types.freeze.dur")+')');
assert(run("ULT.types.freeze.bossFrac")>0.69,'Glacial Prison: bosses freeze longer');
assert(run("ULT.needed")===Math.round(100*0.9*0.85),'Ice Age + affinity: cheaper ('+run("ULT.needed")+')');
run("gameState='encounter';afterLevel&&0"); 
// Tab does nothing (one ultimate)
run("swapUltimate()"); assert(run("ultSelected")==='freeze','Tab never swaps in the campaign');
// cast: extras work
run("gameState='encounter';enemies.length=0;wave.pause=1e9;for(var i=0;i<3;i++){var e=makeEnemy('grunt',200+i*60,250);e.state='chase';e.timer=0}ultCharge=ULT.needed;useUltimate()");
assert(run("enemies.every(e=>e.frozen>0)")&&run("enemies.every(e=>e.slowT>=90)"),'Permafrost chill applied after freeze');
// save + reload keeps the build
run("globalThis.__s=JSON.stringify({u:ultUnlocked,s:ultSelected});ultUnlocked=[];ultSelected=null"); ticks(1);
run("var o=JSON.parse(__s);ultUnlocked=o.u;ultSelected=o.s"); ticks(1);
assert(run("ULT.types.freeze.dur")>d0*2,'a restored run rebuilds the ultimate');
// other ultimates' extras
const cast=(build,setup)=>{ run(`startNewCampaign();level=3;startEncounter('trap');wave.pause=1e9;enemies.length=0;ultUnlocked=${JSON.stringify(build)};ultSelected=ultUnlocked[0]`); ticks(2); run(setup||""); run("ultCharge=ULT.needed;useUltimate()"); };
cast(["incinerate","incinerate:0","incinerate:0:3:0","incinerate:0:4:0"],"for(var i=0;i<4;i++){var e=makeEnemy('brute',150+i*50,250);e.state='chase'};playerHealth=10");
assert(run("playerHealth")>=40,'Phoenix heals 30');
assert(run("!!ultEcho"),'second blast scheduled'); const hp1=run("enemies.reduce((a,e)=>a+e.hp,0)"); ticks(95);
assert(run("enemies.reduce((a,e)=>a+Math.max(0,e.hp),0)")<hp1,'the echo blast lands');
cast(["storm","storm:2","storm:2:3:0","storm:2:4:0"],"for(var i=0;i<3;i++){var e=makeEnemy('grunt',150+i*50,250);e.state='chase'}");
assert(run("ultCharge")>=Math.round(run("ULT.needed")*0.25)-1,'Capacitor keeps 25% of the meter');
cast(["bulwark","bulwark:1","bulwark:1:3:0","bulwark:1:4:1"],"var e=makeEnemy('spitter',PlayerX+40,PlayerY+14);e.state='move';e.hp=e.maxHp=500");
run("enemyShots.push({x:playerCenterX()+20,y:playerCenterY(),vx:0,vy:0,dmg:5,life:50})"); ticks(2);
assert(run("enemies[0].hp<500"),'Mirror Shield reflects + spikes hurt enemies inside the dome');
run("enemies[0].hp=500;ult26.bulwark=1"); ticks(3); assert(run("enemies[0].hp<500"),'Shatterburst when the dome ends');
cast(["overdrive","overdrive:0","overdrive:0:3:0","overdrive:0:4:0"],"var e=makeEnemy('brute',300,250);e.state='chase';playerHealth=20");
const od=run("ULT.types.overdrive.dmg"); assert(Math.abs(od-(1.25+0.25+0.35))<1e-9,'Berserk + Rampage raise the damage bonus ('+od+')');
run("damageEnemy(enemies[0],30,0,0,0)"); assert(run("playerHealth")>20,'Bloodlust heals from damage');
cast(["timeslip","timeslip:1","timeslip:1:3:0"],""); const sp=run("stats.speed"); run("PlayerX=100;PlayerY=300;playerKeys.right=true"); ticks(10); run("playerKeys.right=false");
assert(run("PlayerX")-100>sp*10*1.4,'Hasted + Blur: you move faster');
// old save with several ultimates keeps one and re-offers the rest as upgrades
run("startNewCampaign();level=5;ultUnlocked=['storm','freeze','bulwark'];ultSelected='freeze'"); ticks(2);
assert(JSON.stringify(run("ultUnlocked"))==='["freeze"]','old multi-ultimate save keeps the selected one');
run("while(rankInfo(xp).rank<7)xp+=10"); assert(run("ultTreeDue()"),'and offers the missed upgrades');
// survival / practice unchanged
run("gameMode='survival';ultUnlocked=ULT_ALL.slice();ultSelected='freeze'"); ticks(2);
assert(run("ultUnlocked.length")===6&&run("ULT.needed")===100&&run("ULT.types.freeze.dur")===run("ULT_DEFAULTS.freeze.dur"),'survival keeps all six, default stats');
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
