// Step 52: Throne of Ash finale
const T=require('./lib.js')(require('./files3.js'));
const {run,ticks,assert,done,skipScenes}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(x=>x&&x.stack?x.stack:String(x)).join(' ').slice(0,500))};
ticks(3); run("eliteSpawnSuppressed=true;settings.cutscenes=false;introChecked=true;startNewCampaign()"); ticks(5);
// Level 8 war room: the Obsidian Champion
run("level=8;startEncounter('warroom')"); ticks(5);
assert(run("encounterType")==='warroom','level 8 war room');
assert(run("bossOf()&&bossOf().champion")&&run("!enemies.some(e=>e.type==='dragon')"),'the war room boss is the Obsidian Champion, not the dragon');
assert(run("bossOf().def.name")==='The Obsidian Champion'&&run("bossOf().maxHp")>500,'a proper boss ('+run("bossOf().maxHp")+' HP)');
assert(/OBSIDIAN CHAMPION/.test(run("objectiveText()")),'objective names him');
ticks(20); run("playerHealth=99999;bossOf().summonT=1"); ticks(3); assert(run("enemies.filter(e=>!e.boss&&!e.dead).length")>=2,'he calls for help');
// finishing Level 8 (any room) leads to the throne, not the ending
run("enemies.length=0;afterLevel()"); ticks(60); skipScenes(); ticks(60);
assert(run("gameState")==='encounter'&&run("throneActive()"),'after Level 8 the Throne of Ash begins ('+run("gameState")+')');
assert(run("level")===8&&run("encounterType")==='warroom','still Level 8, a boss room');
assert(run("bossOf()&&bossOf().type")==='dragon','the Ashen Dragon is on the throne');
assert(/THRONE OF ASH/.test(run("objectiveText()")),'objective: defeat the Ashen Crown');
assert(!run("hasTrophy('campaign')"),'"War Over" not awarded before the throne');
// phases call adds
run("playerHealth=99999;maxHealth=99999;var d=bossOf();d.hp=d.maxHp*0.6"); ticks(3);
assert(run("bossOf().phase52")===2&&run("enemies.filter(e=>!e.boss&&!e.dead).length")>=3,'phase 2 calls the court');
const dm=run("bossOf().dmgMult"); run("var d=bossOf();d.hp=d.maxHp*0.3"); ticks(3);
assert(run("bossOf().phase52")===3&&run("bossOf().dmgMult")>dm*1.15,'final phase hits harder');
// dying retries the throne, not the level
run("run26.tokens=3;retryLevel()"); ticks(40);
assert(run("gameState")==='encounter'&&run("throneActive()")&&run("bossOf()&&bossOf().type")==='dragon','retry puts you back on the throne');
// the dragon falls -> ending -> game complete
run("enemies.forEach(function(e){if(!e.boss){e.hp=0;killEnemy(e,true)}});var d=bossOf();d.hp=0;killEnemy(d,true);d.deathTimer=99"); ticks(5);
assert(run("run30.flags.throneDone")===1&&run("hasTrophy('throne')"),'throne won + trophy');
assert(run("gameState")==='exitReady','exit opens');
run("advanceRoom()"); ticks(3);
for(let i=0;i<6&&run("gameState")==='tally';i++){ run("tallyContinue()"); ticks(10); }
for(let i=0;i<10&&run("gameState")==='upgrade';i++){ run("upgrade.lock=0;choosePerk(0)"); ticks(30); }
if(run("gameState")==='ultPick'){ run("ultPick.lock=0;chooseUlt(0)"); ticks(3); }
skipScenes(); ticks(5);
assert(run("gameState")==='gameComplete','then the game is complete ('+run("gameState")+')');
assert(run("hasTrophy('campaign')"),'"War Over" after the throne');
// cutscenes on: the throne scene plays and replaces the dragon intro
run("settings.cutscenes=true;seenCutscenes={};startNewCampaign()"); ticks(3); skipScenes(); ticks(3);
run("level=8;gameState='encounter';afterLevel()"); ticks(5);
assert(run("gameState")==='cutscene'&&run("cutscene.id")==='throne','cutscenes on: "The Throne of Ash" scene');
skipScenes(); ticks(60);
assert(run("gameState")==='encounter'&&run("throneActive()"),'then the fight (no second dragon intro)');
// practice keeps the dragon
run("settings.cutscenes=false;gameMode='practice';level=8;run30.flags={}"); assert(!run("throneActive()")&&!run("needThrone()"),'practice / other modes unaffected');
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
