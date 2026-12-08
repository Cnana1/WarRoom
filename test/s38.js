// Step 38: first-launch tutorial prompt, control schemes, scheme-adapted tutorial
const T=require('./lib.js')(require('./files3.js'),{fresh:true});
const {run,press,rel,ticks,assert,done,skipScenes,store}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(String).join(' ').slice(0,300))};
const btn=l=>run("menuButtons.some(b=>b.key&&b.key.indexOf("+JSON.stringify(l)+")===0)");
const tap=l=>{run("(menuButtons.find(b=>b.key&&b.key.indexOf("+JSON.stringify(l)+")===0)||{onClick:function(){throw new Error('no button '+"+JSON.stringify(l)+")}}).onClick()");ticks(2);};
const pad=(id,pressed)=>{global.__pads=[{id,index:0,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===pressed,value:i===pressed?1:0}))}];run("pad.idx=0");};
const nopad=()=>{global.__pads=[];run("pad.idx=-1");};
ticks(3);
// ---- a new guest: intro, then the tutorial prompt
run("gameState='menu';menuPage='main';paused=false;settings.cutscenes=true;introChecked=false;seenCutscenes={}"); ticks(3);
assert(run("gameState")==='cutscene','intro plays first');
skipScenes(); ticks(4);
assert(run("menuPage")==='welcome','after the intro a new guest is asked about the tutorial');
assert(btn("Start the tutorial")&&btn("Skip for now")&&btn("Don't ask again"),'welcome has start / skip / never');
tap("Skip for now");
assert(run("menuPage")==='main','skip returns to the main menu');
ticks(5); assert(run("menuPage")==='main','not asked twice in one session');
// a new session for the same guest asks again
run("welcomeChecked=false"); ticks(3);
assert(run("menuPage")==='welcome','asked again next launch until done or dismissed');
tap("Don't ask again");
assert(run("profile.stats.tutorialDismissed")===1,'dont ask again is stored on the profile');
run("welcomeChecked=false;menuPage='main'"); ticks(3);
assert(run("menuPage")==='main','dismissed: not asked at launch');
// tutorial finished: never asked
run("profile.stats.tutorialDismissed=0;profile.stats.tutorialDone=1;welcomeChecked=false;menuPage='main'"); ticks(3);
assert(run("menuPage")==='main','finished tutorial: not asked');
// a fresh account after sign-in is asked
run("profile.stats.tutorialDone=0;menuPage='main'");
run("finishLogin('rookie','tok','local',{stats:{}},false)"); ticks(3);
assert(run("menuPage")==='welcome','a new account is asked after signing in');
// ---- welcome -> choose your controls
nopad(); ticks(2);
assert(run("!padConnected()"),'no controller');
tap("Start the tutorial");
assert(run("menuPage")==='controlpick'&&run("controlPick.after")==='tutorial','start leads to CHOOSE YOUR CONTROLS');
ticks(2);
for(const s of ['Keyboard + mouse','Click to move','Keyboard only','Controller']) assert(btn(s),'scheme tab: '+s);
assert(!btn('Touch'),'no touch tab on a non-touch device');
assert(run("controlPick.sel")==='kbm','keyboard + mouse is preselected without a controller');
assert(btn('Waiting')===false&&btn('Use these and start the tutorial'),'confirm button for kbm');
// every control is listed for every scheme
for(const s of ['kbm','click','keyboard','pad','touch']) {
  const rows=run("CONTROL_ROWS.map(r=>ctl(r[0],'"+s+"'))");
  assert(rows.length===14&&rows.every(x=>typeof x==='string'&&x.length>0&&x.indexOf('undefined')<0),'all 14 controls labelled for '+s);
}
assert(run("ctl('attack','kbm')").indexOf('left click')===0,'kbm attacks with left click');
assert(run("ctl('attack','click')").indexOf('right click')===0&&run("ctl('move','click')").indexOf('left click')===0,'click-to-move: left walks, right attacks');
assert(run("ctl('aim','keyboard')")==='the way you move','keyboard-only aims the way you move');
assert(run("ctl('attack','pad')")==='RT'&&run("ctl('move','pad')")==='the left stick','controller labels');
assert(run("ctl('pause','touch')")==='the II button','touch labels');
// the controller choice before one is connected
tap('Controller'); ticks(1);
assert(run("controlPick.sel")==='pad'&&btn('Waiting for a controller'),'controller tab waits for a controller');
tap('Waiting for a controller');
assert(run("menuPage")==='controlpick'&&run("settings.scheme")===null,'cannot confirm without a controller');
// plug one in: detected and named
tap('Keyboard + mouse');
pad('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e)'); ticks(2);
assert(run("padConnected()")&&run("padName()")==='Xbox controller','xbox controller detected and named');
pad('DualSense Wireless Controller (Vendor: 054c)'); assert(run("padName()")==='PlayStation controller','playstation controller named');
pad('Pro Controller (Vendor: 057e)'); assert(run("padName()")==='Switch Pro controller','switch controller named');
pad('Generic USB Joystick'); assert(run("padName()")==='Controller','unknown controller');
run("controlPick.sel='kbm'"); pad('Xbox controller 045e',0); ticks(1);
assert(run("controlPick.sel")==='pad','pressing any controller button picks Controller');
pad('Xbox controller 045e'); ticks(1);
// pick keyboard only and start: the tutorial follows the scheme
tap('Keyboard only'); nopad(); ticks(1);
tap('Use these and start the tutorial'); ticks(20);
assert(run("settings.scheme")==='keyboard','scheme saved');
assert(JSON.parse(store.warroom_access).scheme==='keyboard','scheme persisted');
assert(run("gameMode")==='tutorial','tutorial started');
assert(run("TUT_STEPS[tut.i].title")==='YOUR CONTROLS','first step recaps the controls');
const recap=run("TUT_STEPS[tut.i].textFn()");
assert(/Keyboard only/.test(recap)&&/Options > Controls/.test(recap)&&/remapped/.test(recap),'recap names the scheme and where to change it');
assert(run("TUT_STEPS.find(s=>s.title==='AIM AND STRIKE').textFn()").indexOf('You always face the way you move')===0,'keyboard-only aim text');
run("mouseActive=true"); ticks(1); assert(run("mouseActive")===false,'keyboard only: the mouse never takes over aiming');
press('Enter'); ticks(12);
assert(run("TUT_STEPS[tut.i].title")==='MOVE','Enter begins');
// remapped keys show in the instructions
run("keyBinds={up:'KeyI',left:'KeyJ',down:'KeyK',right:'KeyL',reload:'KeyU'}");
assert(/I J K L/.test(run("TUT_STEPS[tut.i].textFn()")),'move text uses remapped keys');
assert(/press U to reload/.test(run("TUT_STEPS.find(s=>s.title==='GUN').textFn()")),'reload text uses remapped key');
run("keyBinds={}");
// other schemes
run("settings.scheme='click'"); assert(/left click where you want to go/.test(run("TUT_STEPS.find(s=>s.title==='MOVE').textFn()")),'click-to-move tutorial text');
run("settings.scheme='pad'"); assert(/RT/.test(run("TUT_STEPS.find(s=>s.title==='AIM AND STRIKE').textFn()"))&&/B to throw/.test(run("TUT_STEPS.find(s=>s.title==='GRENADES').textFn()")),'controller tutorial text');
run("settings.scheme='touch'"); assert(/G button/.test(run("TUT_STEPS.find(s=>s.title==='GRENADES').textFn()")),'touch tutorial text');
run("settings.scheme='kbm'"); assert(/right mouse button/.test(run("TUT_STEPS.find(s=>s.title==='MOVE').textFn()")),'kbm tutorial text');
// finishing marks it done
run("tutorialComplete()"); ticks(2);
assert(run("profile.stats.tutorialDone")===1,'finishing the tutorial is remembered');
// ---- schemes apply real settings
run("setScheme('click')"); assert(run("settings.leftClickAttacks")===false,'click to move turns off left-click attacks');
run("setScheme('kbm')"); assert(run("settings.leftClickAttacks")===true,'kbm turns them back on');
run("setScheme('touch')"); assert(run("settings.touch")==='on','touch turns on touch controls');
run("setScheme('kbm')"); assert(run("settings.touch")==='auto','other schemes put touch back to auto');
// ---- Options > Controls has the scheme switch
run("gameState='menu';menuPage='controls'"); ticks(2);
assert(btn('Scheme: Keyboard + mouse'),'controls page shows the scheme');
tap('Scheme: Keyboard + mouse');
assert(run("menuPage")==='controlpick'&&run("controlPick.after")===null,'opens the picker');
tap('Use these controls'); assert(run("menuPage")==='controls','confirm returns to controls');
// ---- Training with no scheme goes to the picker
run("settings.scheme=null;gameState='menu';menuPage='training'"); ticks(2);
run("startTutorial()"); ticks(2);
assert(run("menuPage")==='controlpick'&&run("controlPick.after")==='tutorial','training asks for controls first when none chosen');
// a touch device offers Touch
run("window.ontouchstart=null"); ticks(2);
assert(btn('Touch'),'touch tab on a touch device');
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
