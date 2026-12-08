const FILES=require('./files_all.js');
const T=require('./lib.js')(FILES); T.run('settings.cutscenes=false;gameState="menu"');
const {run,press,rel,ticks,assert,done,click,store}=T;
ticks(2);
run("settings.cutscenes=false");
assert(run('TROPHIES.length')===26,'26 trophies');
assert(run('trophyCount()')===0,'none at start');
run("startNewCampaign()");ticks(130);
// level clear awards
run("level=1;encounterType='trap';levelDamageTaken=0;roomTicks=10;levelXp=20;beginTally()");
assert(run('hasTrophy("lvl1")')&&run('trophies[0]')===true,'lvl1 trophy + legacy star');
assert(run('hasTrophy("flawless")'),'flawless');
assert(run('hasTrophy("speedrun")'),'speedrun');
assert(run('toasts.length')>=3,'toasts queued');
ticks(1);
for(let i=0;i<500;i++)ticks(1);
assert(run('toasts.length')===0,'toasts expire');
// stat trophies
run("profileBump('altars',5)");assert(run('hasTrophy("altar5")'),'altar5 by stat');
run("profileBump('kills',99)");assert(!run('hasTrophy("kills100")'),'99 kills no');
run("profileBump('kills',1)");assert(run('hasTrophy("kills100")'),'100 kills yes');
assert(run('awardTrophy("kills100")')===false,'no double award');
// rank
run("xp=2000;checkRankTrophies()");assert(run('hasTrophy("rank5")'),'rank5');
// maxperk
run("perkRanks.speed=5;gameState='upgrade';upgrade={picks:1,total:1,choices:[PERKS[0]],onDone:function(){},lock:0};choosePerk(0)");ticks(25);
assert(run('hasTrophy("maxperk")'),'maxperk');
// survival
run("startSurvival(true);startWave(4)");assert(run('hasTrophy("survive5")')&&!run('hasTrophy("survive10")'),'survive5');
// campaign
run("gameMode='campaign';level=5;afterLevel()");assert(run('hasTrophy("campaign")'),'campaign');
// scenes
run("settings.cutscenes=true;seenCutscenes={};['origin_soldier','origin_ranger','origin_phantom','origin_crimson','origin_arctic'].forEach(markSeenScene)");
assert(run('hasTrophy("chronicler")'),'chronicler via 5 scenes');
// persistence guest
assert(!!store['warroom_profile_guest'],'guest profile saved');
// book
run("gameState='menu';menuPage='main'");press('KeyB');assert(run('menuPage')==='book','B opens book');
ticks(2);run("bookSel=3");press('ArrowRight');assert(run('bookSel')===4,'arrow select');
press('Tab');assert(run('bookTab')==='story','tab switch');ticks(2);
press('KeyB');assert(run('menuPage')==='main','B closes');
// story replay
run("openBook();bookTab='story'");ticks(1);
click(100,110);assert(run('gameState')==='cutscene'&&run('cutscene.replay')===true,'replay from book');
run("finishCutscene()");assert(run('gameState')==='menu'&&run('menuPage')==='book','back to book');
done();
