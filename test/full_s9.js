const FILES=require('./files_all.js');
const T=require('./lib.js')(FILES); T.run('gameState="menu"');
const {run,press,rel,ticks,assert,done,click}=T;
ticks(2);
run("settings.character='ranger'");
run("startNewCampaign()");
assert(run('gameState')==='cutscene','origin cutscene starts');
ticks(5);press('Enter');
assert(run('cutsceneTextDone()'),'Enter shows full text');
press('Enter');assert(run('cutscene.i')===1,'advance panel');
press('Escape');
assert(run('gameState')==='doors','Esc skips to doors');
assert(run('hasSeenScene("origin_ranger")'),'marked seen');
run("startNewCampaign()");assert(run('gameState')==='doors','no replay once seen');
// boss intro
run("level=1;startEncounter('warroom')");
assert(run('gameState')==='cutscene'&&run('cutscene.id')==='boss_rook','boss intro plays');
ticks(3);click(300,300);click(300,300);click(300,300);click(300,300);click(300,300);click(300,300);
for(let i=0;i<8&&run('gameState')==='cutscene';i++){ticks(80);press('Enter');}
assert(run('gameState')==='encounter','boss scene -> encounter');
// toggle off
run("settings.cutscenes=false;seenCutscenes={}");
run("level=2;startEncounter('warroom')");assert(run('gameState')==='encounter','cutscenes off skips');
// ending
run("settings.cutscenes=true;level=5;afterLevel()");
assert(run('gameState')==='cutscene'&&run('cutscene.id')==='ending','ending plays');
run("finishCutscene()");assert(run('gameState')==='gameComplete','ending -> complete');
// all defs valid
run("Object.keys(CUTSCENES).forEach(function(k){CUTSCENES[k].panels.forEach(function(p){if(!p.text||!p.bg)throw new Error(k)})})");
assert(true,'defs valid');
done();
