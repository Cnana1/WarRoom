const T=require('./all_full.js');
const {run,press,rel,ticks,assert,done,click,store,sandbox}=T;
ticks(3); press('KeyA'); ticks(30);
run("gameState='menu';menuPage='main';settings.cutscenes=false"); ticks(2);
// ---- tutorial
run("menuPage='training'"); ticks(2);
assert(run('menuButtons.some(b=>b.key&&b.key.indexOf("Start Tutorial")===0)'),'training page has Start Tutorial');
run("startTutorial()"); ticks(30);
assert(run('gameMode')==='tutorial'&&run('gameState')==='encounter','tutorial started ('+run('gameMode')+','+run('gameState')+')');
assert(run('TUT_STEPS[tut.i].title')==='YOUR CONTROLS','first step recaps your controls');
press('Enter'); ticks(12);
assert(run('TUT_STEPS[tut.i].title')==='MOVE','Enter continues to MOVE');
// move
for(let i=0;i<30;i++){ run("PlayerX+= (i%2?12:-12)".replace('i',i)); ticks(1); }
run("tut.s.dist=999;tut.s.sp=99"); ticks(15);
assert(run('TUT_STEPS[tut.i].title')!=='MOVE','move step completes');
assert(run('TUT_STEPS[tut.i].title')==='AIM AND STRIKE','dummy step');
assert(run('enemies.some(e=>e.dummy)'),'dummy spawned');
for(let k=0;k<3;k++){ run("var d=enemies.find(e=>e.dummy); damageEnemy(d,5,PlayerX,PlayerY,0)"); ticks(3); }
ticks(12);
assert(run('TUT_STEPS[tut.i].title')==='GUN','dummy hits complete step');
run("globalThis.x0=enemies.find(e=>e.dummy).x"); ticks(30);
assert(run('enemies.find(e=>e.dummy).x===x0'),'dummy does not move (AI frozen)');
// damage is softened + never lethal in tutorial
run("playerInvuln=0;playerHealth=20;damagePlayer(100)");
assert(run('playerHealth')>=15,'tutorial damage never lethal ('+run('playerHealth')+')');
// skip to keys & doors
for(let s=0;s<20&&run('tut&&TUT_STEPS[tut.i].title')!=='KEYS AND DOORS';s++){ press('KeyN'); ticks(12); }
assert(run('TUT_STEPS[tut.i].title')==='KEYS AND DOORS','reached keys and doors');
assert(run('roomKey&&!roomKey.found&&exitDoor&&exitDoor.locked'),'key + locked door placed');
run("PlayerX=roomKey.x-14;PlayerY=roomKey.y-14"); ticks(4);
assert(run('gameState')==='exitReady','key picked -> exit open');
run("var th=exitThreshold(); PlayerX=th.x+4; PlayerY=th.y"); ticks(60);
assert(run('gameState')==='menu'&&run('menuPage')==='training','tutorial complete -> training menu ('+run('gameState')+'/'+run('menuPage')+')');
assert(run('gameMode')==='campaign','mode restored');
// ---- practice sandbox
run("startPractice({kind:'sandbox',level:3})"); ticks(30);
assert(run('gameMode')==='practice'&&run('encounterType')==='sandbox','sandbox started');
ticks(2);
assert(run('practice.panelRect!==undefined'),'practice panel drawn');
run("sandboxSpawn('brute')"); ticks(5);
assert(run('enemies.some(e=>e.type==="brute")'),'spawn brute from panel');
run("practice.god=true;playerInvuln=0;globalThis.hp=playerHealth;damagePlayer(50)");
assert(run('playerHealth===hp'),'god mode blocks damage');
run("var t=inspectTarget(); mouseActive=true; var b=enemies.find(e=>e.type==='brute'); mouseX=b.x; mouseY=b.y");
assert(run('inspectTarget().kind')==='enemy'&&run('inspectTarget().e.type')==='brute','intel inspects enemy under cursor');
run("var p=aimPoint(90); addHazard('fire',p[0],p[1],40,600,0); mouseX=p[0];mouseY=p[1]");
assert(run('inspectTarget().kind')==='hazard','intel inspects hazard');
assert(run('trophyCount()')===0,'no trophies in practice');
run("transition(function(){endTraining('practice_menu')})"); ticks(30);
assert(run('gameState')==='menu','leave practice');
// ---- practice boss + death -> practice ghost doors
run("practice.god=false;startPractice({kind:'boss',level:1})"); ticks(30);
assert(run('encounterType')==='warroom'&&run('gameMode')==='practice','practice boss started');
run("playerInvuln=0;playerHealth=1;damagePlayer(80)");
for(let i=0;i<120&&run('gameState')!=='ghost';i++) ticks(1);
assert(run('droom&&droom.doors[1].label')==='PRACTICE MENU','practice death -> practice doors');
run("droom.ax=droom.doors[0].x;droom.ay=330"); ticks(40);
assert(run('gameState')==='encounter'&&run('encounterType')==='warroom','practice retry restarts the boss');
run("quitToMainMenu()"); ticks(30);
// ---- gamepad menu navigation
run("gameState='menu';menuPage='main';paused=false"); ticks(2);
global.__pads=[{connected:true,index:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}];
ticks(2);
assert(run('padConnected()'),'pad detected');
global.__pads[0].buttons[13].pressed=true; ticks(2); global.__pads[0].buttons[13].pressed=false; ticks(12);
assert(run('focusActive'),'dpad activates focus');
global.__pads[0].buttons[13].pressed=true; ticks(2); global.__pads[0].buttons[13].pressed=false; ticks(12);
var fi=run('focusIndex');
assert(fi>0,'dpad moves focus ('+fi+')');
// pad gameplay: move + attack
run("startEncounter('trap');wave.pause=999999"); ticks(3);
var x0=run('PlayerX');
global.__pads[0].axes=[0.9,0,0,0]; ticks(6); global.__pads[0].axes=[0,0,0,0]; ticks(2);
assert(run('PlayerX')>x0,'left stick moves player');
global.__pads[0].axes=[0,0,-0.9,0]; ticks(3);
assert(Math.abs(run('aimAngle')-Math.PI)<0.2,'right stick aims');
global.__pads[0].buttons[7].pressed=true; ticks(2);
assert(run('attackAnimTimer')>0||run('bullets.length')>0,'RT attacks');
global.__pads[0].buttons[7].pressed=false; ticks(2);
global.__pads=[];
// ---- accounts (local mode, no server)
run("acct.serverChecked=true; acct.mode='local'; globalThis.R=null; accountRegister('Tester1','secret12',true,function(e){globalThis.R=e})");
ticks(1);
assert(run('R')===null&&run('currentAccount')==='Tester1','local register works ('+run('R')+')');
assert(!!store['warroom_users_v3']&&store['warroom_users_v3'].indexOf('secret12')<0,'password not stored in clear');
run("awardTrophy('lvl1')");
assert(JSON.parse(store['warroom_users_v3']).users.tester1.profile.trophies.lvl1,'trophy saved to local account');
run("playAsGuest(); globalThis.R2='x'; accountLogin('tester1','wrongpass',false,function(e){globalThis.R2=e})");
assert(run('R2')==='Wrong username or password.','wrong password rejected');
run("accountLogin('tester1','secret12',false,function(e){globalThis.R2=e})");
assert(run('R2')===null&&run('hasTrophy("lvl1")'),'login restores profile');
done();
