// Step 46: enemies path around cover; shooters come looking
const T=require('./lib.js')(require('./files3.js'));
const {run,ticks,assert,done}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(x=>x&&x.stack?x.stack:String(x)).join(' ').slice(0,500))};
ticks(3); run("eliteSpawnSuppressed=true;settings.cutscenes=false;introChecked=true;startNewCampaign();level=1;startEncounter('trap')"); ticks(5);
const setup=(obs,px,py)=>run(`enemies.length=0;enemyShots.length=0;wave.pause=1e9;wave.queue=[];roomKey=null;
 currentArena=Object.assign({},currentArena,{id:'pathtest'+Math.random(),obstacles:${JSON.stringify(obs)}});
 PlayerX=${px}-14;PlayerY=${py}-14;playerHealth=99999;maxHealth=99999;playerInvuln=0;gameState='encounter';paused=false`);
const near=(id,lim)=>run(`(function(){var e=enemies.find(function(x){return x.type==='${id}'&&!x.dead});return e?Math.hypot(e.x-playerCenterX(),e.y-playerCenterY()):9999})()`);
// 1. a wall between you and a grunt
setup([[160,220,320,24]],320,320);
run("globalThis.__g=makeEnemy('grunt',320,170);__g.state='chase';__g.timer=0");
let t=0; while(t<600&&near('grunt')>45){ticks(10);t+=10;}
assert(near('grunt')<=45,'grunt walks around a wall to reach you ('+t+' ticks)');
// 2. hiding inside a U-shaped bunker (open at the bottom)
setup([[200,200,240,20],[200,200,20,150],[420,200,20,150]],320,290);
run("globalThis.__g=makeEnemy('grunt',320,160);__g.state='chase';__g.timer=0");
t=0; while(t<900&&near('grunt')>45){ticks(10);t+=10;}
assert(near('grunt')<=45,'grunt finds the way into a bunker from the open side ('+t+' ticks)');
// 3. bigger enemy (brute) around the wall
setup([[160,220,320,24]],320,330);
run("globalThis.__b=makeEnemy('brute',320,160);__b.state='chase';__b.timer=0");
t=0; while(t<900&&near('brute')>55){ticks(10);t+=10;}
assert(near('brute')<=55,'brutes path too ('+t+' ticks)');
// 4. a shooter that lost sight of you comes round to find a firing line
setup([[160,220,320,24]],320,300);
run("globalThis.__s=makeEnemy('spitter',320,175);__s.state='move';__s.timer=0;__s.shotTimer=9999");
assert(!run("s46Sees(__s)"),'shooter starts without line of sight');
t=0; while(t<600&&!run("s46Clear(__s.x,__s.y,playerCenterX(),playerCenterY(),s46Class(__s))")){ticks(10);t+=10;}
assert(run("s46Clear(__s.x,__s.y,playerCenterX(),playerCenterY(),s46Class(__s))"),'shooter repositions to see you ('+t+' ticks)');
// 5. with a clear line nothing changes (no detours in the open)
setup([],320,330);
run("globalThis.__g=makeEnemy('grunt',320,170);__g.state='chase';__g.timer=0"); ticks(30);
assert(run("Math.abs(__g.x-320)")<3&&!run("__g.pathing"),'open ground: straight line, no pathing');
// 6. fliers / bosses ignored
assert(!run("s46Applies(makeEnemy('wyrmling',100,170))"),'fliers are not pathed');
// 7. performance: 20 enemies behind cover
setup([[160,220,320,24],[60,300,120,20],[460,300,120,20]],320,330);
run("for(var i=0;i<20;i++){var e=makeEnemy(i%2?'grunt':'spitter',40+i*28,160);e.state=i%2?'chase':'move';e.timer=0;e.shotTimer=9999}");
const t0=Date.now(); ticks(120); const ms=(Date.now()-t0)/120;
assert(ms<8,'20 pathing enemies cost '+ms.toFixed(2)+' ms per frame (budget 8)');
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
