// Step 66: fixes found by playing the game through
const T=require('./lib.js')(require('./files3.js'));
const {run,ticks,assert,done}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(x=>x&&x.stack?x.stack:String(x)).join(' ').slice(0,500))};
ticks(3); run("eliteSpawnSuppressed=true;settings.cutscenes=false;introChecked=true;welcomeChecked=true;startNewCampaign();level=3;gameState='menu';startEncounter('trap');playerHealth=maxHealth=99999");
ticks(5);
// burst-fire shooters never get a broken position from speed dashes
run("enemies.length=0;wave.queue=[];var h=makeEnemy('imp',300,300);h.state='chase';h.burstT=5;h.burstLeft=2;h.dashT=0;globalThis.__h=h");
run("Math._r=Math.random;Math.random=()=>0"); ticks(3); run("Math.random=Math._r");
assert(run("isFinite(__h.x)&&isFinite(__h.y)"),'a burst-fire shooter keeps a real position while dashing ('+run("[__h.x,__h.y]")+')');
assert(run("__h.dashT>0&&__h.dashK>1"),'it can still dash');
run("var e=makeEnemy('grunt',320,330);e.state='chase';e.dashT=30;e.dashK=2;e.burstT=7;globalThis.__e=e;var x0=e.x;moveEnemy(e,2,0);globalThis.__dx=e.x-x0");
assert(run("__dx")>3&&run("__e.burstT")===7,'the dash speeds movement and leaves burst-fire timers alone');
assert(!run("PRE_FRAME.some(f=>String(f).indexOf('e.burstT = BURST.minT')>=0)"),"step 64's colliding dash is switched off");
run("__e.x=NaN"); ticks(2); assert(run("isFinite(__e.x)&&isFinite(__e.y)"),'an enemy with a broken position is put back on a spawn point');
// many frames of real play on Level 3 with shooters: nobody vanishes
run("enemies.length=0;for(var i=0;i<6;i++){var k=makeEnemy(i%2?'imp':'hunter',150+i*60,280);k.state='chase'}playerInvuln=99999");
ticks(900);
assert(run("enemies.every(e=>e.dead||(isFinite(e.x)&&isFinite(e.y)))"),'15 s with shooters: every enemy has a real position');
// holding attack with a blade keeps swinging
run("enemies.length=0;var g=makeEnemy('grunt',PlayerX+40,PlayerY+20);g.state='chase';g.hp=g.maxHp=400;globalThis.__g=g;switchWeapon(0);mouseAttackHeld=true;mouseX=g.x;mouseY=g.y;mouseActive=true");
const hp0=run("__g.hp"); ticks(120); run("mouseAttackHeld=false");
assert(run("activeWeapon().melee"),'blade in hand');
assert(hp0-run("__g.hp")>run("activeWeapon().damage||10")*1.5,'holding the button swings more than once ('+hp0+' -> '+run("__g.hp")+')');
// nameplate: right-hand speaker with nobody on the left stays on screen
run("buildVeyScene();startCutscene('room_vey',function(){gameState='menu'});cutscene.t=9999");
run("var xs=[];var o=ctx.fillText;ctx.fillText=function(t,x,y){if(t==='Captain Vey')xs.push(x);return o.apply(this,arguments)};drawCutscene();ctx.fillText=o;globalThis.__xs=xs");
const xs=run("__xs"); assert(!xs.length||xs.every(x=>x>=0),'"Captain Vey" nameplate is on screen ('+xs+')');
run("cutscene=null;gameState='menu'");
// Mimic rooms: the Mimic wakes up and the room can be finished
run("startNewCampaign();level=3;chosenDoor={type:'powerup',mimic:true};gameState='menu';startEncounter('powerup');playerHealth=maxHealth=99999;playerInvuln=1e9");
ticks(80); assert(run("enemies.some(e=>e.type==='mimic'&&!e.dead&&e.state!=='spawn')"),'the Mimic wakes up and moves');
run("var m=enemies.find(e=>e.type==='mimic');damageEnemy(m,m.hp+5,m.x,m.y,0)"); ticks(80);
assert(run("mimicDone")&&run("gameState")==='upgrade','beating it finishes the room');
run("upgrade=null;gameState='menu'");
// timers in real seconds (20 steps a second)
assert(run("TICKS_PER_SEC")===20,'the game runs 20 steps a second');
assert(run("keyHuntTime2()")===200&&run("KEYHUNT.again")===200,'key hunt and Hunters: 10 s');
assert(run("MED.time")===500,'medicine hunt: 25 s');
assert(run("SEFA_ASKS[2].need")===1800,"Sefa's quick-win request: 1:30");
assert(run("LEV.slamWind")===14&&run("GOLEM_CALL.every")===180,'Leviathan slam wind-up 0.7 s, Golem calls every 9 s');
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
