// Steps 34-35: versus engine (duel + co-op), local join rules, online lobby/match netcode (two game instances)
const T=require('./lib.js')(require('./files3.js'));
const {run,press,ticks,assert,done}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(String).join(' ').slice(0,300))};
ticks(3); run("settings.cutscenes=false;introChecked=true;gameState='menu';menuPage='main'"); ticks(2);
const IN=(i,o)=>run("vs.players["+i+"].testInput=Object.assign(vsNoInput(),"+JSON.stringify(o)+")");
// ---- duel
run("startVersus({mode:'duel',arena:0,rounds:3,players:[{name:'P1',char:'soldier',src:'test'},{name:'P2',char:'crimson',src:'test'}]})"); ticks(2);
assert(run("gameState")==='versus'&&run("vs.phase")==='count','duel starts with a countdown');
ticks(60);
assert(run("vs.phase")==='fight','then FIGHT');
run("vs.players[0].x=300;vs.players[0].y=330;vs.players[1].x=350;vs.players[1].y=330");
IN(0,{aim:0,atk:true}); ticks(2); IN(0,{aim:0});
assert(run("vs.players[1].hp")<100,'blade hits the other fighter');
run("vs.players[1].inv=0;vs.players[0].cd=0"); IN(0,{aim:0,swap:1}); ticks(1);
assert(run("vs.players[0].weapon")==='gun','swap to the gun');
run("vs.players[0].x=200;vs.players[0].y=440;vs.players[1].x=420;vs.players[1].y=440;vs.players[1].inv=0;[200,240,280,320,360,400].forEach(x=>{if(pointBlocked(x,436))throw new Error('blocked '+x)})"); const hp=run("vs.players[1].hp");
IN(0,{aim:0,atk:true,swap:1}); ticks(20); IN(0,{aim:0,swap:1}); ticks(1);
assert(run("vs.players[1].hp")<hp&&run("vs.players[0].ammo")<12,'bullets travel and hit');
run("vs.players[0].ammo=0;vs.players[0].cd=0"); IN(0,{aim:0,atk:true,swap:1}); ticks(2);
assert(run("vs.players[0].ammo")===0&&run("vs.floats.some(f=>/RELOAD/.test(f.text))"),'empty gun: dry fire, no auto reload');
IN(0,{aim:0,swap:1,reload:1}); ticks(30);
assert(run("vs.players[0].ammo")===12,'R reloads');
IN(0,{aim:0,swap:1,reload:1,nade:1}); ticks(40);
assert(run("vs.players[0].nades")===1,'grenade thrown');
// round end
run("vs.players[1].hp=1;vs.players[1].inv=0;vs.players[0].x=vs.players[1].x-30;vs.players[0].y=vs.players[1].y;vs.players[0].weapon='blade';vs.players[0].cd=0");
IN(0,{aim:0,atk:true,swap:1,reload:1,nade:1}); ticks(2);
assert(run("vs.phase")==='roundEnd'&&run("vs.score[0]")===1,'round goes to P1');
ticks(70);
assert(run("vs.phase")==='count'&&run("vs.round")===2&&run("vs.players[1].hp")===100,'next round resets health');
// win the match 2-0 -> trophies
ticks(60); run("vs.players[1].hp=0;vs.players[1].dead=true"); ticks(2); ticks(70);
assert(run("vs.phase")==='matchEnd'&&run("vs.result.winner")==='P1','first to 2 wins the best of 3');
assert(run("hasTrophy('duel_win')")&&run("hasTrophy('duel_sweep')"),'First Blood + Clean Sweep');
assert(run("hasTrophy('duel_flawless')"),'flawless round trophy');
// medkit spawns
run("vsRematch()"); ticks(62); run("vs.medT=1"); ticks(2);
assert(run("vs.meds.length")===1,'medkit drops in a duel');
// ---- co-op
run("startVersus({mode:'coop',arena:1,players:[{name:'A',char:'ranger',src:'test'},{name:'B',char:'arctic',src:'test'}]})"); ticks(60);
assert(run("vs.wave")===1&&run("vs.waveQueue.length+vs.foes.length")>0,'co-op wave 1');
ticks(200);
assert(run("vs.foes.length")>0,'foes spawn and close in');
assert(run("vs.foes.some(f=>f.state!=='spawn')"),'foes act');
// downed + revive
run("var a=vs.players[0],b=vs.players[1];a.hp=1;a.inv=0;vsHit(a,50,{foeType:'grunt'});b.x=a.x+10;b.y=a.y;b.down=false;b.dead=false;b.hp=100");
assert(run("vs.players[0].down"),'a fighter at 0 health is downed, not dead');
for(let i=0;i<60;i++){ run("vs.foes=[];vs.waveQueue=[];vs.players[1].x=vs.players[0].x+10;vs.players[1].y=vs.players[0].y"); ticks(1); }
assert(!run("vs.players[0].down")&&run("hasTrophy('coop_revive')"),'standing next to them revives (Got Your Back)');
// wave clear -> next wave; boss on 5
run("vs.foes=[];vs.waveQueue=[];vs.wave=4"); ticks(60);
assert(run("vs.wave")===5&&run("vs.waveQueue.indexOf('rook')>=0"),'boss on wave 5');
run("vs.waveQueue=['rook'];vs.spawnT=0"); ticks(30);
run("vs.foes.filter(f=>f.boss).forEach(f=>vsFoeHit(f,9999,vs.players[0]))"); run("vs.waveQueue=[];vs.foes.forEach(f=>{if(!f.boss){f.dead=true}})"); ticks(40);
assert(run("hasTrophy('coop_boss')"),'Stronger Together');
// game over
run("vs.players.forEach(p=>{p.down=true;p.dead=true;p.hp=0})"); ticks(3);
assert(run("vs.phase")==='matchEnd'&&run("vs.result.mode")==='coop','both out -> match over');
assert(run("profile.stats.coopBest")>=5,'best wave saved');
run("leaveVersus()"); ticks(2);
assert(run("gameState")==='menu'&&run("menuPage")==='together','leave -> Together page');
// ---- local join needs two devices
run("openLocalTogether('duel')"); ticks(2);
assert(/Need two input devices/.test(run("menuButtons.map(b=>b.key).join(';')")),'local play needs a second device');
run("__pads=[{connected:true,buttons:Array.from({length:17},(_,i)=>({pressed:i===0,value:i===0?1:0})),axes:[0,0,0,0]}];navigator.getGamepads=()=>__pads"); ticks(3);
assert(run("localJoin.slots[1]")==='pad:0','pressing A on a controller joins as player 2');
assert(/START/.test(run("menuButtons.map(b=>b.key).join(';')")),'two devices -> START');
run("__pads=[];localJoin=null");
// ---- pages draw
run("gameState='menu';menuPage='play'"); ticks(2);
assert(/Play Together/.test(run("menuButtons.map(b=>b.key).join(';')")),'PLAY page has a Together card');
run("menuPage='together'"); ticks(2);
assert(/Local Duel/.test(run("menuButtons.map(b=>b.key).join(';')"))&&/Sign in/.test(run("menuButtons.map(b=>b.key).join(';')")),'Together page: local modes + sign in for online');
assert(errs.length===0,'no errors '+errs.slice(0,3).join('|'));
done();
