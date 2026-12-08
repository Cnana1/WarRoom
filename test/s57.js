// Step 57: power-up rooms: solid altars/pedestal, attack button walks, hint once
const T=require('./lib.js')(require('./files3.js'));
const {run,press,rel,ticks,assert,done,canvasL}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(x=>x&&x.stack?x.stack:String(x)).join(' ').slice(0,500))};
let stopped=false;
const md=(x,y,b)=>{stopped=false;const ev={button:b||0,clientX:x*1.5,clientY:y*1.5,target:T.canvasStub,preventDefault(){},stopPropagation(){stopped=true}};(T.winL.mousedown||[]).forEach(f=>{if(f.cap)f(ev)});if(!stopped)(canvasL.mousedown||[]).forEach(f=>f(ev));};
const mm=(x,y,buttons)=>{(canvasL.mousemove||[]).forEach(f=>f({clientX:x*1.5,clientY:y*1.5,buttons}));};
ticks(3); run("settings.cutscenes=false;introChecked=true;welcomeChecked=true;startNewCampaign();level=1;startEncounter('powerup')"); ticks(3);
run("enemies.length=0;settings.leftClickAttacks=true;playerHealth=9999");
assert(run("altars.length")===3,'three altars');
// solid: walk into the middle altar from the left -> stops beside it, and claims it by touch
run("var a=altars[1];PlayerX=a.x-120;PlayerY=a.y-8");
const claimed0=run("altars.filter(a=>a.taken).length");
press('KeyD'); ticks(80); rel('KeyD'); ticks(2);
const fx=run("PlayerX+PLAYER_FEET.ox+PLAYER_FEET.w"), ax=run("altars[1].x-20");
assert(fx<=ax+0.6,'you can no longer walk through an altar (feet '+fx.toFixed(1)+' vs altar '+ax+')');
assert(run("altars[1].taken")||run("gameState")==='exitReady','touching it claims it');
// pedestal solid
run("startEncounter('powerup');enemies.length=0;altars=[];challenge={game:'shells',x:320,y:300,state:'ready',t:0};PlayerX=320-120;PlayerY=300-14"); ticks(2);
press('KeyD'); ticks(80); rel('KeyD'); ticks(2);
assert(run("PlayerX+PLAYER_FEET.ox+PLAYER_FEET.w")<=320-22+0.6,'the challenge pedestal is solid');
assert(run("pedestalNear()"),'still close enough to press F');
run("challenge=null");
// attack button walks when you can't fight
run("startEncounter('powerup');enemies.length=0;altars=[];PlayerX=100;PlayerY=380;floatTexts=[]"); ticks(2);
assert(run("attacksBlocked()"),'no fighting in an empty power-up room');
const x0p=run("PlayerX"); md(400,390,0); ticks(1); mm(400,390,1); ticks(6);
assert(run("PlayerX")-x0p>12&&run("mouseHeld")&&!run("mouseAttackHeld"),'left click + hold walks you (kbm scheme)');
assert(!run("floatTexts.some(f=>f.text==='No fighting here')"),'no "No fighting here" spam from clicking');
(window=>{})(); run("mouseHeld=false"); 
// Space: hint only once per room
run("floatTexts=[]"); press('Space'); rel('Space'); ticks(2);
assert(run("floatTexts.filter(f=>f.text==='No fighting here').length")===1,'Space shows the hint once');
ticks(80); press('Space'); rel('Space'); ticks(2);
assert(run("floatTexts.filter(f=>f.text==='No fighting here').length")===0,'and not again in the same room');
run("startEncounter('powerup');enemies.length=0;floatTexts=[]"); ticks(2); press('Space'); rel('Space'); ticks(2);
assert(run("floatTexts.filter(f=>f.text==='No fighting here').length")===1,'a new room can show it once');
ticks(120); assert(run("floatTexts.length")===0,'and it fades');
// with enemies (mimic fight) attacks still work
run("makeEnemy('grunt',300,300)"); assert(!run("attacksBlocked()"),'enemies in the room: you fight');
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
