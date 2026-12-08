// Steps 42-43: floating text ages everywhere, click-to-move, enemies never spawn stuck
const T=require('./lib.js')(require('./files3.js'));
const {run,press,rel,ticks,assert,done,canvasL}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(String).join(' ').slice(0,300))};
const md=(x,y,b)=>{(canvasL.mousedown||[]).forEach(f=>f({button:b||0,clientX:x*1.5,clientY:y*1.5,preventDefault(){}}));};
const mm=(x,y,buttons)=>{(canvasL.mousemove||[]).forEach(f=>f({clientX:x*1.5,clientY:y*1.5,buttons}));};
const mu=(b)=>{T.sandbox.__wl=T.sandbox.__wl||null;run("(window.__mu||function(){})()");};
ticks(3); run("eliteSpawnSuppressed=true;settings.cutscenes=false;introChecked=true;startNewCampaign&&startNewCampaign();level=1;startEncounter('powerup')"); ticks(5);
run("enemies.length=0;altars=[];chest=null;gameState='encounter';paused=false;floatTexts=[]");
// ---- No fighting here fades in an empty power-up room
assert(run("attacksBlocked()"),'power-up room blocks attacks');
press('Space'); rel('Space'); ticks(2);
assert(run("floatTexts.some(f=>f.text==='No fighting here')"),'the hint shows');
ticks(60);
assert(!run("floatTexts.some(f=>f.text==='No fighting here')"),'and fades away (no enemies in the room)');
for(let i=0;i<20;i++){ press('Space'); rel('Space'); ticks(65); }
assert(run("floatTexts.length")<=2,'repeated tries never pile up ('+run("floatTexts.length")+')');
press('Space'); rel('Space'); ticks(1);
assert(!run("floatTexts.some(f=>f.text==='No fighting here')"),'step 57: the hint shows only once per room');
run("startEncounter('powerup');enemies.length=0;altars=[];chest=null;gameState='encounter';paused=false;floatTexts=[]"); press('Space'); rel('Space'); ticks(1);
const fy=run("(floatTexts.find(f=>f.text==='No fighting here')||{}).y");
assert(fy>run("PlayerY")-40,'a new room shows it again, right above you');
// with enemies the text ages exactly once per frame
run("floatTexts=[];floatText(300,300,'x','#fff',11);makeEnemy('grunt',100,300)"); ticks(10);
assert(run("floatTexts[0]&&floatTexts[0].t")===10,'ages once per frame when enemies are updated too');
run("enemies.length=0");
// ---- click to move
run("settings.leftClickAttacks=false;PlayerX=100;PlayerY=300;moveDest=null"); ticks(1);
md(400,320,0); ticks(1); run("mouseHeld=false"); // released right away
ticks(120);
assert(Math.abs(run("playerCenterX()")-400)<10&&Math.abs(run("playerCenterY()")-320)<10,'one click walks you all the way there ('+run("playerCenterX()|0")+','+run("playerCenterY()|0")+')');
assert(run("moveDest")===null,'arrived: walk ends');
md(150,300,0); run("mouseHeld=false"); ticks(5); press('KeyD'); ticks(1); rel('KeyD'); ticks(1);
assert(run("moveDest")===null,'pressing a move key cancels the walk');
// works after the room is cleared (exit open)
run("gameState='exitReady';PlayerX=100;PlayerY=300"); md(300,300,0); run("mouseHeld=false"); ticks(90);
assert(run("playerCenterX()")>280,'click-to-move works once the exit is open');
run("gameState='encounter'");
// still holding after a transition: resumes on mouse move
run("clearPointerInput()"); mm(500,300,1); ticks(1);
assert(run("mouseHeld")===true,'holding the button through a room change resumes walking');
mm(500,300,0); assert(run("mouseHeld")===false,'a release outside the window does not leave you stuck walking');
// blocked: gives up instead of pushing forever
run("PlayerX=100;PlayerY=300;currentArena.obstacles.push([200,250,30,120])"); md(400,310,0); run("mouseHeld=false"); ticks(200);
assert(run("moveDest")===null,'walk ends when blocked');
run("currentArena.obstacles.pop()");
// kbm scheme: right click walks to the spot too, left click attacks
run("settings.leftClickAttacks=true;PlayerX=100;PlayerY=300"); md(300,300,2); run("mouseHeld=false"); ticks(80);
assert(run("playerCenterX()")>280,'kbm: a right click walks there');
md(500,300,0); assert(run("moveDest")===null,'kbm: left click does not walk');
// versus kbm with click scheme
run("settings.leftClickAttacks=false;vsBtn.left=true;mouseActive=true;mouseX=500;mouseY=300");
const vi=JSON.parse(run("JSON.stringify(readInput({src:'kbm',x:100,y:300}))"));
assert(vi.mx>0.9&&!vi.atk,'versus: left click walks toward the cursor');
run("vsBtn.left=false;vsBtn.right=true"); assert(run("readInput({src:'kbm',x:100,y:300}).atk")===true,'versus: right click attacks');
run("vsBtn.right=false;settings.leftClickAttacks=true");
// ---- enemies never spawn stuck: every arena, every spawn point, every ground enemy
const bad=run(`(function(){var bad=[],n=0,types=Object.keys(ENEMY_TYPES).filter(function(t){var d=ENEMY_TYPES[t];return !d.boss&&!d.ship&&!d.flier});
 for(var id in ARENA_DATA){var A=ARENA_DATA[id];if(!A.spawns||!A.obstacles)continue;currentArena=A;
  for(var i=0;i<A.spawns.length;i++)for(var k=0;k<types.length;k++){enemies.length=0;var e=makeEnemy(types[k],A.spawns[i][0],A.spawns[i][1]);n++;
   if(!s43Fine(e))bad.push(id+'#'+i+' '+types[k]);}}
 enemies.length=0;return [n,bad];})()`);
assert(bad[0]>500&&bad[1].length===0,'all '+bad[0]+' arena spawns give a free, reachable spot ('+bad[1].slice(0,5).join(', ')+')');
// a fresh spawn that was inside a crate can walk
run("encounterType='trap';wave.index=0;wave.pause=1e9;wave.queue=[];roomKey=null;setArena('sewer_trap');currentArena=ARENA_DATA.sewer_trap;enemies.length=0;PlayerX=300;PlayerY=400;globalThis.__e=makeEnemy('grunt',440,150);globalThis.__x0=__e.x;globalThis.__y0=__e.y;__e.state='chase';__e.timer=0");
assert(run("rectBlocked(__e.x-__e.w/2+2,__e.y-__e.h/2+2,__e.w-4,__e.h-4)")===false,'the sewer spawn inside an object is moved out');
ticks(60);
assert(run("Math.hypot(__e.x-__x0,__e.y-__y0)")>15,'and the enemy walks ('+run("Math.hypot(__e.x-__x0,__e.y-__y0)|0")+'px)');
// stuck during a fight (e.g. pushed into a prop) is fixed within half a second
run("__e.x=0;__e.y=0;var o=currentArena.obstacles[0];__e.x=o[0]+o[2]/2;__e.y=o[1]+o[3]/2"); ticks(35);
assert(run("s43Fine(__e)"),'an enemy found inside an obstacle is moved out');
// fliers and bosses are left alone
run("enemies.length=0;globalThis.__w=makeEnemy('wyrmling',440,150)"); assert(!run("__w.unstuck"),'fliers keep their spot');
run("enemies.length=0");
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
