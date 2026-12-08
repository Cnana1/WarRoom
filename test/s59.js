// Step 59: pet per run, toasts expire, decline waits a level, holster reload, Level 8 trap dragon
const T=require('./lib.js')(require('./files3.js'));
const {run,press,rel,ticks,assert,done,skipScenes}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(x=>x&&x.stack?x.stack:String(x)).join(' ').slice(0,500))};
ticks(3); run("eliteSpawnSuppressed=true;settings.cutscenes=false;introChecked=true;welcomeChecked=true");
// ---- pets
run("profile.pets={owned:{wisp:{xp:500}},active:'wisp',at:1};startNewCampaign();level=1;startEncounter('trap')"); ticks(3);
assert(run("pet")===null&&run("petActiveId()")===null,'a new campaign starts without the pet');
run("adoptPet('wisp');startEncounter('trap')"); ticks(3);
assert(run("pet&&pet.id")==='wisp'&&run("petLevel('wisp')")>=2,'after Kestrel (adopt) it follows, levels kept');
run("startNewCampaign();level=1;startEncounter('trap')"); ticks(3);
assert(run("pet")===null,'and is gone again on the next new campaign');
run("startSurvival(true)"); ticks(5); assert(run("petActiveId()")==='wisp','Survival brings your pet');
// ---- toasts
run("netToast('hello');net.toasts[0].born=Date.now()-4000"); ticks(1); assert(run("net.toasts.length")===0,'toasts expire by real time');
run("netToast('Scrap Wisp reached level 3 - pick an upgrade between rooms.')"); assert(run("net.toasts.length")===0,'no pet level-up toast');
// ---- decline waits
run("startNewCampaign();adoptPet('wisp');profile.pets.owned.wisp={xp:400};level=2;startLevelDoors()"); ticks(200);
assert(run("gameState")==='petPick','pet upgrade offered at the doors');
run("menuButtons=[];STATE_HANDLERS.petPick();menuButtons.find(b=>/^Decide later/.test(b.key)).onClick()"); ticks(3);
run("startLevelDoors()"); ticks(200); assert(run("gameState")==='doors','"Decide later": not asked again this level');
run("gameState='encounter';level=3"); ticks(1); run("startLevelDoors()"); ticks(200); assert(run("gameState")==='petPick','asked again next level');
run("petPick=null;gameState='doors'");
// ---- holster reload
run("startEncounter('trap');wave.pause=1e9;enemies.length=0;switchWeapon(0);ammo.pistol.mag=0;ammo.pistol.reserve=30;reloadTimer=0"); ticks(1);
press('KeyR'); rel('KeyR'); assert(run("reloadTimer")>0,'R reloads the pistol while holding the blade');
run("switchWeapon(1)"); assert(run("reloadTimer")>0,'switching weapons keeps the reload going');
ticks(run("stats.reloadTicks")+2); assert(run("ammo.pistol.mag")>0,'reload finishes');
run("gameState='exitReady';switchWeapon(0);ammo.pistol.mag=0;reloadTimer=0"); press('KeyR'); rel('KeyR'); ticks(run("stats.reloadTicks")+2);
assert(run("ammo.pistol.mag")>0,'holster reload after the room is won, before the exit');
// ---- Level 8 trap: the dragon
run("startNewCampaign();level=8;startEncounter('trap');playerHealth=99999;maxHealth=99999"); ticks(3);
const killAll=()=>run("enemies.forEach(function(e){if(!e.dead&&!e.boss){e.hp=0;killEnemy(e,true)}});wave.queue=wave.queue.filter(function(t){return t==='dragon'})");
for(let i=0;i<20&&run("wave.index")<2;i++){ killAll(); ticks(60); }
ticks(60);
assert(run("enemies.some(e=>e.type==='dragon'&&!e.dead)"),'the Ashen Dragon comes down as the final wave');
run("menuButtons=[];drawPlayerHUD()"); assert(errs.length===0,'boss bar draws in the trap room');
run("var d=enemies.find(e=>e.type==='dragon');d.hp=0;killEnemy(d,false);d.deathTimer=99"); ticks(5);
assert(run("run30.flags.throneDone")===1&&run("hasTrophy('throne')"),'beating it in the trap room counts as the finale');
assert(!run("needThrone()"),'no second dragon on the throne afterwards');
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
