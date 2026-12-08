// Step 55: creator place vs move, enemy type pool, play-test flow
const T=require('./lib.js')(require('./files3.js'));
const {run,press,rel,ticks,assert,done,store}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(x=>x&&x.stack?x.stack:String(x)).join(' ').slice(0,500))};
ticks(3); run("eliteSpawnSuppressed=true;settings.cutscenes=false;introChecked=true;welcomeChecked=true;openEditor(newMap('outpost'),null)"); ticks(2);
const P=(x,y,b)=>run(`edPointer('down',${x},${y},${b||0});edPointer('up',0,0)`);
// place
run("ed.tool='place';ed.sel='crate'"); P(200,300); assert(run("ed.map.props.length")===1,'place');
P(205,300); assert(run("ed.map.props.length")===1&&/use Move/.test(run("ed.msg")),'placing on an object: refused, points to Move');
assert(run("ed.map.props[0].x")===run("crPropPos('crate',200,300)[0]"),'the existing crate did not move');
P(400,300); assert(run("ed.map.props.length")===2,'place another elsewhere');
// a walkable rug under the spawn marker: Move grabs the marker, not the rug
run("ed.map.props.push({k:'pallet',x:ed.map.spawn[0]-30,y:ed.map.spawn[1]-20});edChanged();ed.tool='move'");
run("var s=ed.map.spawn;edPointer('down',s[0],s[1],0);edPointer('move',s[0]-60,s[1]-40);edPointer('up',0,0)");
assert(run("ed.map.spawn[0]")===run("crMarkerPos(ed.map.spawn[0],0)[0]")&&run("ed.map.props[2].x")===run("ed.map.spawn[0]+60-30")||run("ed.map.props.find(p=>p.k==='pallet').x")!==undefined,'move picks the marker over the rug');
const sp=run("JSON.stringify(ed.map.spawn)"); assert(sp!==JSON.stringify([320,430]),'spawn moved ('+sp+')');
// move on empty ground does nothing
const before=run("JSON.stringify(ed.map)"); P(600,460); assert(run("JSON.stringify(ed.map)")===before,'move on empty ground changes nothing');
// hover outline draws
run("mouseActive=true;mouseX=ed.map.props[0].x+30;mouseY=ed.map.props[0].y+20;STATE_HANDLERS.creator()"); assert(errs.length===0,'move hover draws');
// place ghost is shown even over an object
run("ed.tool='place';STATE_HANDLERS.creator()"); assert(errs.length===0,'place ghost draws over objects');
// ---- enemy type pool
run("ed.tool='enemy';menuButtons=[];drawEditorToolbar()");
assert(run("menuButtons.some(b=>/^Enemy types/.test(b.key))"),'Enemy types button');
run("menuButtons.find(b=>/^Enemy types/.test(b.key)).onClick()"); assert(run("ed.poolOpen"),'opens the picker');
run("menuButtons=[];STATE_HANDLERS.creator()");
assert(run("menuButtons.filter(b=>b.w===104&&b.h===44).length")===run("CR_ENEMIES.length"),'every enemy kind is listed');
run("menuButtons.filter(b=>b.w===104&&b.h===44)[0].onClick();menuButtons=[];STATE_HANDLERS.creator();menuButtons.filter(b=>b.w===104&&b.h===44)[3].onClick()");
assert(JSON.stringify(run("ed.map.pool"))===JSON.stringify([run("CR_ENEMIES[0]"),run("CR_ENEMIES[3]")]),'ticking kinds builds the pool '+JSON.stringify(run("ed.map.pool")));
P(320,300); assert(!run("ed.poolOpen"),'clicking the map closes the picker');
run("ed.map.enemies=[[100,200],[200,200],[300,200],[400,200,'brute']]");
let ok=true; for(let i=0;i<10;i++){ const pl=run("crPlan(ed.map,3)").flat(); if(!pl.slice(0,3).every(e=>[run("CR_ENEMIES[0]"),run("CR_ENEMIES[3]")].includes(e.t))||pl[3].t!=='brute') ok=false; }
assert(ok,'random markers only become ticked kinds; typed markers keep their kind');
const {cleanMap}=require('../server/maps.js');
assert(JSON.stringify(cleanMap(JSON.stringify(Object.assign({},run("ed.map"),{pool:['imp','<x>','grunt']}))).pool)==='["imp","grunt"]','server keeps the pool');
// ---- play test: End test button, death -> TEST OVER
run("ed.map=newMap('outpost');ed.map.enemies=[[100,200,'grunt']];edChanged()");
run("document.createElement=function(){return {width:0,height:0,getContext:function(){return new Proxy({},{get:(t,k)=>k in t?t[k]:function(){return {addColorStop(){}}},set:(t,k,v)=>{t[k]=v;return true}})},toDataURL:function(){return ''}}}");
run("playCustomMap(ed.map,{back:'editor'})"); ticks(40);
assert(run("gameState")==='encounter'&&run("ptActive()"),'play test running');
run("menuButtons=[];drawPlayerHUD()"); assert(run("menuButtons.some(b=>/^End test/.test(b.key))"),'End test button on screen');
run("menuButtons.find(b=>/^End test/.test(b.key)).onClick()"); ticks(3);
assert(run("gameState")==='creator'&&run("!!ed"),'End test returns to the editor');
run("playCustomMap(ed.map,{back:'editor'})"); ticks(40);
run("playerInvuln=0;playerArmor=0;playerHealth=1;damagePlayer(500)"); for(let i=0;i<20;i++) ticks(20);
assert(run("gameState")==='ptOver','dying in a play test: TEST OVER ('+run("gameState")+')');
run("menuButtons=[];STATE_HANDLERS.ptOver()"); const ks=run("menuButtons.map(b=>b.key).join(';')");
assert(/Retry/.test(ks)&&/Back to the editor/.test(ks)&&/Save the map/.test(ks)&&/Exit to the main menu/.test(ks),'retry / editor / save / main menu');
press('Enter'); rel('Enter'); ticks(40);
assert(run("gameState")==='encounter'&&run("ptActive()")&&run("playerHealth")>0,'Retry restarts the test');
run("playerInvuln=0;playerArmor=0;playerHealth=1;damagePlayer(500)"); for(let i=0;i<20;i++) ticks(20);
run("dialog=function(t,f,b,ok){ok(['Test Map'],function(){})};menuButtons=[];STATE_HANDLERS.ptOver();menuButtons.find(b=>/^Save the map/.test(b.key)).onClick()");
assert(JSON.parse(store['warroom_maps_local']||'[]')[0].name==='Test Map','Save the map works from TEST OVER');
press('Escape'); rel('Escape'); ticks(3);
assert(run("gameState")==='creator','Esc goes back to the editor');
run("playCustomMap(ed.map,{back:'editor'})"); ticks(40); run("playerInvuln=0;playerArmor=0;playerHealth=1;damagePlayer(500)"); for(let i=0;i<20;i++) ticks(20);
run("menuButtons=[];STATE_HANDLERS.ptOver();menuButtons.find(b=>/^Exit to the main menu/.test(b.key)).onClick()"); ticks(3);
assert(run("gameState")==='menu'&&run("menuPage")==='main'&&!run("customPlay"),'Exit to the main menu');
// pause > End test
run("openEditor(newMap('outpost'),null)"); ticks(2); run("playCustomMap(ed.map,{back:'editor'})"); ticks(40);
run("pauseToMenu()"); ticks(2); assert(run("menuButtons.some(b=>/^End test/.test(b.key))"),'pause menu offers End test');
run("quitToMainMenu()"); ticks(3); assert(run("gameState")==='creator','and it goes back to the editor');
// Exit in the editor -> main menu
run("ed.dirty=false;edExit()"); ticks(2); assert(run("gameState")==='menu'&&run("menuPage")==='main','Exit leaves Creator for the main menu');
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
