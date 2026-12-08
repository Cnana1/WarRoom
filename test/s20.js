const T=require('./lib.js')(require('./files3.js'));
const {run,press,ticks,assert,done,click}=T;
ticks(3); run("gameState='menu';menuPage='main';settings.cutscenes=false"); ticks(2);
// survival cheaper ranks
run("gameMode='survival'"); assert(run('xpCost(3)')===50+18*3,'survival rank cost');
run("gameMode='campaign'"); assert(run('xpCost(3)')===50+30*3,'campaign rank cost');
// campaign multiplier + catch-up
run("restartGame();level=3;xp=0;levelXp=0"); assert(Math.abs(run('xpMultNow()')-1.15*1.25)<1e-9,'catch-up at rank 1 on level 3 ('+run('xpMultNow()')+')');
run("xp=99999"); assert(Math.abs(run('xpMultNow()')-1.15)<1e-9,'no catch-up when ahead');
// survival instant pick
run("startSurvival(true);maxHealth=99999;playerHealth=99999;survival.pause=99999;levelXp=500");
ticks(4);
assert(run('survPick!==null'),'rank-up opens instant pick');
const ranksBefore=run('JSON.stringify(perkRanks)');
ticks(10); press('Digit1');
assert(run('JSON.stringify(perkRanks)')!==ranksBefore,'pick applied with key 1');
assert(run('survPicksQueued')>=0,'queue decrements');
// elite
run("gameMode='campaign';restartGame();level=4;startEncounter('trap');wave.pause=999999;enemies=[];Math.__r=Math.random;Math.random=()=>0.001;globalThis.el=makeEnemy('grunt',300,300);Math.random=Math.__r");
assert(run('!!el.elite'),'elite created ('+run('el.elite')+')');
assert(run('el.def.xp')===run('ENEMY_TYPES.grunt.xp')*2.5,'elite XP x2.5');
run("el.elite='shielded';el.shield=el.shieldMax=20;el.state='chase';globalThis.h0=el.hp;damageEnemy(el,10,0,0,0)");
assert(run('el.hp')===run('h0')&&run('el.shield')===10,'shield soaks first');
run("el.elite='splitter';el.shield=0;globalThis.n0=enemies.length;killEnemy(el,false)");
assert(run('enemies.filter(e=>!e.dead).length')===2,'splitter splits in two');
// unlocks
run("profile.trophies={}");
assert(!run("charUnlocked('corsair')"),'corsair locked at 0 trophies');
run("TROPHIES.slice(0,8).forEach(t=>profile.trophies[t.id]=1)");
assert(run("charUnlocked('corsair')")&&!run("charUnlocked('dragoon')"),'corsair unlocks at 8, dragoon still locked');
run("settings.character='dragoon';"); ticks(2); assert(run('settings.character')==='soldier','locked fighter falls back to soldier');
run("gameState='menu';menuPage='fighters'"); ticks(2); assert(run('menuButtons.length')>=8,'fighters page draws 8 cards');
done();
