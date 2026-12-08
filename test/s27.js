const T=require('./lib.js')(require('./files3.js'));
const {run,press,ticks,assert,done}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(String).join(' ').slice(0,300))};
ticks(3); run("settings.cutscenes=false;gameState='menu';menuPage='main';paused=false"); ticks(2);
// run save (guest, local)
run("startNewCampaign();level=4;perkRanks.strength=2;run26.tokens=2;settings.character='arctic';startLevelDoors()"); ticks(10);
assert(run("runSaveCache&&runSaveCache.level")===4&&run("runSaveCache.tokens")===2,'run saved at level start');
assert(!!run("loadLocalRun()"),'guest run stored in this browser');
run("goMainMenuFromRun();restartGame();menuPage='play'"); ticks(3);
assert(/Continue: Level/.test(run("menuButtons.map(b=>b.key).join(';')")),'PLAY page shows Continue');
run("continueRun()"); ticks(30);
assert(run('gameState')==='doors'&&run('level')===4&&run('perkRanks.strength')===2&&run('run26.tokens')===2,'Continue restores level, perks and tokens');
run("run26.hardcore=true;run26.tokens=0;startEncounter('trap');playerInvuln=0;playerArmor=0;playerHealth=1;damagePlayer(500)"); ticks(140);
assert(!run("runSaveCache")&&!run("loadLocalRun()"),'hardcore death deletes the save');
// account page (guest)
run("gameState='menu';menuPage='account'"); ticks(2);
assert(/Sign in or create/.test(run("menuButtons.map(b=>b.key).join(';')")),'account page offers sign-in to guests');
run("menuPage='options'"); ticks(2);
assert(/Sign in or create/.test(run("menuButtons.map(b=>b.key).join(';')")),'options offers sign-in to guests');
// daily page tabs + server config adoption
run("dailyServerCfg[todayStr()]={levels:[2,5,8],mutators:['glass','swift'],fighter:'phantom',seed:7,note:'Test'};menuPage='daily'"); ticks(2);
assert(run("dailySetup(todayStr()).fighter")==='phantom','server daily settings win over the local seed');
assert(/Past winners/.test(run("menuButtons.map(b=>b.key).join(';')")),'daily page has a past-winners tab');
run("dailyView='history';dailyHistory=[{date:'2026-10-25',winner:{name:'Ace',score:5000,complete:true},cfg:{levels:[1,3,6]}}]"); ticks(2);
assert(errs.length===0,'pages draw '+errs.slice(0,2).join('|')); errs=[];
// tutorial v2
run("dailyView='today';startTutorial()"); ticks(30);
assert(run("TUT_STEPS.some(s=>s.title==='HOW A RUN WORKS')&&TUT_STEPS.some(s=>s.title==='GOOD TO KNOW')&&TUT_STEPS.some(s=>s.title==='GRENADES')"),'tutorial explains the main game');
assert(run("TUT_STEPS[TUT_STEPS.length-1].title")==='KEYS AND DOORS','tutorial still ends with the key and door');
run("tut.i=TUT_STEPS.findIndex(s=>s.info)-1;nextTutStep()"); ticks(12);
assert(run("TUT_STEPS[tut.i].info"),'on an info step');
press('Enter'); ticks(3);
assert(!run("TUT_STEPS[tut.i-1]||false")||run("!TUT_STEPS[tut.i].info||tut.t<20"),'Enter continues');
ticks(2); run("hudFx.titleCard=null;drawTutorialPanel()");
assert(run("tutBox.y>=96&&tutBox.y+tutBox.h<=CANVAS_H-62&&tutBox.x+tutBox.w<=CANVAS_W"),'coach box stays between the top HUD and the dock '+run("JSON.stringify(tutBox)"));
assert(errs.length===0,'no errors '+errs.slice(0,3).join(' | '));
console.error=ce; done();
