const T=require('./lib.js')(require('./files3.js'));
const {run,press,ticks,assert,done}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(String).join(' ').slice(0,300))};
ticks(3); run("gameState='menu';menuPage='main';settings.cutscenes=false;settings.character='crimson'"); ticks(2);
// seed is deterministic
const a=run("JSON.stringify(dailySetup('2026-10-26'))"), b=run("JSON.stringify(dailySetup('2026-10-26'))"), c=run("JSON.stringify(dailySetup('2026-10-27'))");
assert(a===b && a!==c,'daily setup is seeded by date '+a);
let okAll=true; for(let d=1;d<=60;d++){ const s=JSON.parse(run(`JSON.stringify(dailySetup('2026-11-${String((d%28)+1).padStart(2,'0')}'))`)); if(!(s.levels[0]<s.levels[1]&&s.levels[1]<s.levels[2]&&s.levels[2]>=6&&s.mutators[0]!==s.mutators[1])) okAll=false; }
assert(okAll,'levels ascend (early, middle, Act II) and mutators differ');
// main menu has the button and everything fits
ticks(2); const keys=run("menuButtons.map(b=>b.key+'@'+b.y+'+'+b.h).join(';')");
assert(/Daily Challenge/.test(keys),'main menu shows Daily Challenge');
assert(run("menuButtons.every(b=>b.y+b.h<=CANVAS_H&&b.x+b.w<=CANVAS_W)"),'menu buttons on screen');
run("menuPage='daily'"); ticks(3);
assert(errs.length===0,'daily page draws '+errs.slice(0,2).join('|')); errs=[];
assert(/Start Daily/.test(run("menuButtons.map(b=>b.key).join(';')")),'daily page has Start');
// start run
run("startDaily()"); ticks(40);
const cfg=JSON.parse(run("JSON.stringify(daily.cfg)"));
const lv0=cfg.levels[0];
assert(run('gameMode')==='daily','gameMode daily');
assert(run('settings.character')===cfg.fighter,'fighter fixed to '+cfg.fighter);
assert(run("ultUnlocked.length")===2,'ultimates unlocked');
if (lv0>1) { assert(run('gameState')==='upgrade' && run('upgrade.picks')===lv0-1,'catch-up perk picks: '+(lv0-1)); while(run("gameState==='upgrade'")){ run("upgrade.lock=0;choosePerk(0)"); ticks(30);} }
assert(run('gameState')==='doors'&&run('level')===lv0,'in door hall of level '+lv0+' ('+run('gameState')+')');
assert(/DAILY CHALLENGE/.test(run("hudFx.titleCard&&hudFx.titleCard.small")),'title card daily');
// seeded doors: same types order for same seed
const t1=run("doorSlots.map(d=>d.type+(d.cursed||'')+(d.treasure?'T':'')+(d.clue&&d.clue.text||'')).join(',')");
run("setupDoors(['powerup','trap','warroom'],true)");
const t2=run("doorSlots.map(d=>d.type+(d.cursed||'')+(d.treasure?'T':'')+(d.clue&&d.clue.text||'')).join(',')");
assert(t1===t2,'door hall is seeded ('+t1.slice(0,80)+')');
// kills + tally
run("startEncounter('trap');wave.pause=99999"); ticks(5);
run("var e=makeEnemy('grunt',300,300);enemies.push(e);e.state='chase';killEnemy(e,false);killEnemy(e,false)");
assert(run('daily.kills')===1,'kill counted once');
run("levelDamageTaken=false;levelXp=120;beginTally()");
assert(run('daily.tallies')===run('tally.total')&&run('daily.flawless')===1,'tally adds to daily score');
assert(!run(`trophies[${lv0-1}]`),'daily does not award level star');
// advance through all levels
for(let i=0;i<3;i++){
  run("tallyContinue();tallyContinue()"); ticks(5);
  let guard=0; while(run("gameState==='upgrade'||gameState==='ultPick'")&&guard++<20){ run("if(upgrade){upgrade.lock=0;choosePerk(0)}"); ticks(30); }
  if(i<2){ assert(run('level')===cfg.levels[i+1]&&run('gameState')==='doors','advanced to level '+cfg.levels[i+1]+' ('+run('gameState')+','+run('level')+')');
    run("startEncounter('warroom');levelXp=50;levelDamageTaken=true;beginTally()"); }
}
assert(run('gameState')==='gameComplete'&&run('daily.result.complete'),'daily complete -> results room ('+run('gameState')+')');
assert(run("hasTrophy('daily')"),'daily trophy');
assert(run("dailyLocalBest(daily.cfg.date).score")===run('daily.result.score'),'score stored locally: '+run('daily.result.score'));
assert(run("droom.doors.length")===3,'3 doors in results room');
// back to menu restores fighter
run("goMainMenuFromRun()"); ticks(2);
assert(run('settings.character')==='crimson','own fighter restored');
// death in daily
run("startDaily()"); ticks(40); let g=0; while(run("gameState==='upgrade'")&&g++<10){ run("upgrade.lock=0;choosePerk(0)"); ticks(30); }
run("startEncounter('trap');wave.pause=99999;playerInvuln=0;playerArmor=0;playerHealth=1;damagePlayer(50)"); ticks(140);
assert(run('gameState')==='ghost'&&run('daily.result')&&!run('daily.result.complete'),'death ends daily -> ghost room ('+run('gameState')+')');
assert(/TRY AGAIN/.test(run("droom.doors.map(d=>d.label).join(',')")),'ghost doors offer try again');
// mutators
run("goMainMenuFromRun()"); ticks(2);
run("daily={cfg:{mutators:['glass','scarce'],levels:[1,3,6],date:'x',seed:1},active:true,idx:0,kills:0,tallies:0,flawless:0,ticks:0};gameMode='daily';restartGame();gameMode='daily';startEncounter('trap');wave.pause=99999;playerInvuln=0;playerArmor=0;maxHealth=100;playerHealth=100;damagePlayer(10)");
assert(run('playerHealth')===85,'glass: 50% more damage taken ('+run('playerHealth')+')');
run("ammo.pistol.reserve=0;addAmmo('pistol',10)");
assert(run('ammo.pistol.reserve')===5,'scarce: half ammo');
run("daily.cfg.mutators=['vampire'];playerHealth=50;var e=makeEnemy('grunt',300,300);enemies.push(e);killEnemy(e,false)");
assert(run('playerHealth')===52,'vampire: kill heals 2');
run("gameMode='campaign';daily.active=false");
assert(!run("dailyMut('vampire')"),'mutators off outside daily');
assert(errs.length===0,'no errors '+errs.slice(0,3).join(' | '));
console.error=ce; done();
