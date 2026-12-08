const T=require('./lib.js')(require('./files3.js'));
const {run,ticks,assert,done}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(String).join(' ').slice(0,300))};
ticks(3); run("gameState='menu';menuPage='main';settings.cutscenes=false"); ticks(3);
assert(errs.length===0,'main menu draws');
// survival picks never leak into other modes
run("startSurvival(true);survPick={choices:PERKS.slice(0,3),t:0,hover:-1};survPicksQueued=2;startRange()"); ticks(30);
assert(!run('survPick')&&run('survPicksQueued')===0,'survival perk pick cleared outside survival');
// floating text: 40 labels + damage numbers on one spot never overlap
run("endTraining('training');restartGame();level=4;startEncounter('trap');wave.pause=99999;hudFx.titleCard=null;floatTexts=[];dmgNums=[]");
for(let i=0;i<30;i++){ run("floatText(320,300,'+'+("+i+"%5)+' XP','#fff',12);dmgNums.push({x:322,y:300,v:7,t:0,big:false,col:'#ffffff'})"); ticks(2); }
const bad=run(`(function(){var R=[];floatTexts.forEach(function(f){R.push({x:f.x,y:f.y-f.t*FLOAT_RISE,w:f.w,h:f.h})});
 dmgNums.forEach(function(d){if(d.lay)R.push({x:d.x,y:d.y-d.t*FLOAT_RISE,w:dmgNumW(d),h:dmgNumH(d)})});
 var n=0;for(var i=0;i<R.length;i++)for(var j=i+1;j<R.length;j++){var a=R[i],b=R[j];if(Math.abs(a.x-b.x)<(a.w+b.w)/2-2&&Math.abs(a.y-b.y)<(a.h+b.h)/2-1)n++}return n+'/'+R.length})()`);
assert(/^0\//.test(bad),'no overlapping float texts / damage numbers ('+bad+')');
assert(run("dmgNums.length")<30,'repeat hits on one target merge ('+run("dmgNums.length")+' numbers)');
// footsteps for Act II
run("level=7;gameMode='campaign'"); assert(run("terrainKind()")==='wet','deck footsteps');
// every dynamic sfx exists
const miss=run(`(function(){var m=[];CHARACTERS.forEach(function(c){['blade_','gun_','sig_'].forEach(function(p){if(AUDIO_SFX.indexOf(p+c.id)<0)m.push(p+c.id)})});
 ['poison','fire','ice','thorns'].forEach(function(h){if(AUDIO_SFX.indexOf('hz_'+h)<0)m.push('hz_'+h)});
 for(var l=1;l<=8;l++){level=l;var k=terrainKind();if(AUDIO_SFX.indexOf('step_'+k+'1')<0)m.push('step_'+k)}return m.join(',')})()`);
assert(miss==='','all per-fighter / hazard / footstep sounds exist '+miss);
// tally hides the old ENTER text but keeps the button
run("restartGame();level=2;startEncounter('trap');levelXp=50;beginTally()"); ticks(3);
assert(/SKIP|CHOOSE/.test(run("menuButtons.map(b=>b.key).join(';')")),'tally button present');
assert(errs.length===0,'no errors '+errs.slice(0,3).join(' | '));
console.error=ce; done();
