// Step 51: later levels are harder
const T=require('./lib.js')(require('./files3.js'));
const {run,ticks,assert,done}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(x=>x&&x.stack?x.stack:String(x)).join(' ').slice(0,500))};
ticks(3); run("settings.cutscenes=false;introChecked=true;startNewCampaign()"); ticks(2);
const hp=[],dmg=[];
for(let l=1;l<=8;l++){ run("level="+l+";perkRanks={}"); hp.push(run("levelHpMult()")); dmg.push(run("levelDmgMult()")); }
console.log('hp',hp.map(x=>x.toFixed(2)).join(' '),' dmg',dmg.map(x=>x.toFixed(2)).join(' '));
assert(hp.slice(4).every((v,i,a)=>i===0||v>a[i-1]+0.3),'enemy HP climbs steeply from Level 5 on');
assert(hp[7]>4.3,'Level 8 enemies have over 4.3x base HP ('+hp[7].toFixed(2)+')');
assert(dmg[7]>2.5&&dmg.every((v,i,a)=>i===0||v>=a[i-1]-1e-9||i<4),'damage ramps too ('+dmg[7].toFixed(2)+')');
run("level=3;perkRanks={}"); const h3=run("levelHpMult()"); run("level=3;perkRanks={a:5}"); assert(run("levelHpMult()")===h3,'Levels 1-4 ignore perk power');
run("level=7;perkRanks={}"); const h7=run("levelHpMult()"); run("perkRanks={a:5,b:5,c:5}"); const h7p=run("levelHpMult()");
assert(h7p>h7&&h7p<=h7*1.2501,'a run far ahead on perks faces up to +25% enemy HP ('+(h7p/h7).toFixed(2)+'x)');
run("perkRanks={}");
// bigger waves
run("level=1;startEncounter('trap')"); ticks(2); const q1=run("buildWaveQueue(0).length");
run("level=1;gameMode='campaign'"); const base1=q1;
run("level=7;startEncounter('trap')"); ticks(2);
const n7=run("buildWaveQueue(0).length"); run("globalThis._l=lateTune;lateTune=function(){return null}"); const n7b=run("buildWaveQueue(0).length"); run("lateTune=_l");
assert(n7===n7b+2,'Level 7 waves have 2 extra enemies ('+n7b+' -> '+n7+')');
// elites
run("level=8"); const e8=run("eliteChance()"); run("level=4"); const e4=run("eliteChance()");
assert(e8>e4+0.15,'more elites late ('+e4.toFixed(2)+' -> '+e8.toFixed(2)+')');
// bosses get half
run("level=8;enemies.length=0;globalThis.__b=makeEnemy('dragon',320,250);globalThis.__g=makeEnemy('cultist',100,250)");
const bossK=run("__b.maxHp/(ENEMY_TYPES.dragon.hp*levelHpMult())"); assert(bossK<1&&bossK>0.6,'bosses get half the late HP boost ('+bossK.toFixed(2)+')');
// survival / practice unchanged
run("gameMode='survival';level=8"); assert(run("lateTune()")===null,'survival unchanged');
run("gameMode='practice'"); assert(run("lateTune()")===null,'practice unchanged');
run("gameMode='campaign';enemies.length=0");
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
