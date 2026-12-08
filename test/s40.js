// Step 40: creator placement fixes + enemy picker (types, 30 cap, waves)
const T=require('./lib.js')(require('./files3.js'));
const {run,press,rel,ticks,assert,done,store,click}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(String).join(' ').slice(0,300))};
ticks(3); run("settings.cutscenes=false;introChecked=true;gameState='menu';menuPage='creator'"); ticks(2);
run("openEditor(newMap('outpost'),null)"); ticks(2);
assert(run("ed.map.v")===2&&run("ed.val.ok"),'new maps are v2 and valid');
const P=(x,y,b)=>{run(`edPointer('down',${x},${y},${b||0});edPointer('up',0,0)`);};
// ---- overlap
run("ed.tool='place';ed.sel='crate'"); P(200,300);
assert(run("ed.map.props.length")===1,'place a crate');
P(210,305);
assert(run("ed.map.props.length")===1,'clicking the crate again does not stack a copy');
P(230,300);   // overlapping but outside the first crate's picture? within -> pick up; use a spot overlapping solids but outside visual
run("ed.sel='sandbags'"); const o=run("JSON.stringify(ed.map.props[0])");
run("globalThis.c=ed.map.props[0];edPointer('down',c.x+120,c.y+20,0);edPointer('up',0,0)");
assert(run("ed.map.props.length")===1&&/overlaps the crate/.test(run("ed.msg")),'overlapping solids are refused with a reason ('+run("ed.msg")+')');
run("ed.sel='crate'");
// covering markers
run("globalThis.s=ed.map.spawn;edPointer('down',s[0],s[1],0);edPointer('up',0,0)");
assert(run("ed.map.props.length")===1&&/cover your spawn/.test(run("ed.msg")),'cannot cover your spawn');
run("globalThis.k=ed.map.key;edPointer('down',k[0],k[1],0);edPointer('up',0,0)");
assert(/cover the key/.test(run("ed.msg")),'cannot cover the key');
run("ed.map.enemies[4]=[320,300];edPointer('down',ed.map.exitX,150,0);edPointer('up',0,0)");
assert(/exit door/.test(run("ed.msg"))&&run("ed.map.props.length")===1,'cannot block the exit');
run("globalThis.e=ed.map.enemies[0];edPointer('down',e[0]+6,e[1]+4,0);edPointer('up',0,0)");
assert(/cover an enemy/.test(run("ed.msg")),'cannot cover an enemy');
// walkable decor may sit next to things but not stacked
run("ed.sel='fern';edPointer('down',100,300,0);edPointer('up',0,0)"); assert(run("ed.map.props.length")===2,'walkable decor placed');
run("ed.tool='place';ed.sel='fern';edPointer('down',100,300,0);edPointer('up',0,0)");
assert(run("ed.map.props.length")===2,'same spot again picks it up (no duplicate)');
run("globalThis.r=crPlaceProblem(ed.map,'fern',ed.map.props[1].x+2,ed.map.props[1].y,-1)"); assert(/on top of the fern/.test(run("r")),'decor stacked on decor is refused');
// ---- bounds
run("ed.sel='sandbags';edPointer('down',2,470,0);edPointer('up',0,0)");
const sb=run("JSON.stringify((function(){var o=ed.map.props[ed.map.props.length-1],p=crProp(o.k);return [o.k,o.x+p.ox,o.y+p.oy+p.h]})())");
const [k,left,bottom]=JSON.parse(sb);
assert(k==='sandbags'&&left>=0&&bottom<=480,'objects at the edge stay inside the room ('+sb+')');
run("ed.sel='block';globalThis.q=crPropPos('block',320,119)"); const top=run("q[1]+crProp('block').oy");
assert(top>=112,'objects never go under the toolbar ('+top+')');
// ---- moving: drop on a bad spot snaps back
run("ed.tool='move'"); const n0=run("ed.map.props.length");
run("globalThis.c=ed.map.props[0];globalThis.ox=c.x;globalThis.oy=c.y;edPointer('down',c.x+30,c.y+20,0);edPointer('move',ed.map.spawn[0]+3,ed.map.spawn[1]-12);");
assert(run("!!ed.drag.bad"),'dragging over the spawn is flagged while dragging');
run("edPointer('up',0,0)");
assert(run("ed.map.props[0].x===ox&&ed.map.props[0].y===oy")&&/Can't put it there/.test(run("ed.msg")),'bad drop snaps back');
run("globalThis.c=ed.map.props[0];edPointer('down',c.x+30,c.y+20,0);edPointer('move',c.x+30+100,c.y+20+60);edPointer('up',0,0)");
assert(run("ed.map.props[0].x===ox+100&&ed.map.props[0].y===oy+60"),'good drop moves it');
// place tool never grabs: it tells you to use Move
run("ed.tool='place';globalThis.c=ed.map.props[0];globalThis.cx0=c.x;edPointer('down',c.x+30,c.y+20,0);edPointer('move',c.x+30-50,c.y+20);edPointer('up',0,0)");
assert(run("ed.map.props[0].x===cx0")&&run("ed.map.props.length")===n0&&/use Move/.test(run("ed.msg")),'Place tool does not grab existing objects (says use Move)');
run("ed.tool='move';globalThis.c=ed.map.props[0];edPointer('down',c.x+30,c.y+20,0);edPointer('move',c.x+30-50,c.y+20);edPointer('up',0,0)");
assert(run("ed.map.props[0].x===cx0-50"),'Move tool moves it');
// ---- paint a row
run("ed.tool='place';ed.map.props=[];ed.sel='barrel';edChanged();edPointer('down',100,220,0);for(var x=100;x<=420;x+=10)edPointer('move',x,220);edPointer('up',0,0)");
const nb=run("ed.map.props.length");
assert(nb>=8&&nb<=14,'drag paints a row of barrels without overlaps ('+nb+')');
assert(run("ed.map.props.every(function(o,i){return !crPlaceProblem(ed.map,o.k,o.x,o.y,i)})"),'painted row has no overlapping objects');
// ---- undo button
run("menuButtons=[];drawEditorToolbar()"); assert(/Undo/.test(run("menuButtons.map(b=>b.key).join(';')")),'Undo button');
run("menuButtons.find(b=>/Undo/.test(b.key)).onClick()"); assert(run("ed.map.props.length")===nb-1,'Undo removes the last barrel');
// ---- depth order
run("ed.map.props=[{k:'tree',x:300,y:300},{k:'crate',x:280,y:200}]"); assert(run("JSON.stringify(crDrawOrder(ed.map))")==='[1,0]','objects further back draw first');
// ---- enemies
run("ed.map.props=[];ed.map.enemies=[];edChanged()");
assert(/at least 1 enemy/.test(run("ed.val.msg")),'needs at least one enemy');
run("ed.tool='enemy';menuButtons=[];drawEditorToolbar()");
const ek=run("menuButtons.map(b=>b.key).join(';')");
assert(/Arrive: in waves/.test(ek),'enemy tool: arrive option');
assert(run("CR_ENEMIES.length")>=15&&run("CR_ENEMIES.every(function(t){return !ENEMY_TYPES[t].boss&&!ENEMY_TYPES[t].ship})"),'palette offers every regular ground enemy ('+run("CR_ENEMIES.length")+')');
assert(run("ed.esel")==='random','Random selected by default');
run("ed.esel='brute'"); P(120,300); run("ed.esel='spitter'"); P(500,300);
assert(run("JSON.stringify(ed.map.enemies)")==='[[120,300,"brute"],[500,300,"spitter"]]','placed enemies keep their type');
assert(run("ed.val.ok"),'one or more enemies is valid');
run("ed.esel='random'"); P(320,200); assert(run("ed.map.enemies[2].length")===2,'random enemy has no type');
P(120,302); assert(run("ed.map.enemies.length")===3,'clicking an enemy picks it up, not a duplicate');
run("edPointer('down',120,300,2)"); assert(run("ed.map.enemies.length")===2&&run("ed.map.enemies[0][2]")==='spitter','right-click removes an enemy');
// inside objects
run("ed.map.props=[{k:'block',x:300,y:300}];edChanged();ed.tool='enemy'"); P(330,325);
assert(/inside objects/.test(run("ed.msg"))&&run("ed.map.enemies.length")===2,'enemies cannot be placed inside objects');
// cap 30
run("ed.map.props=[];ed.map.enemies=[];for(var i=0;i<30;i++)ed.map.enemies.push([40+(i%10)*60,170+Math.floor(i/10)*60,'grunt']);edChanged()");
P(320,450); assert(run("ed.map.enemies.length")===30&&/30 enemies is the limit/.test(run("ed.msg")),'30 enemies is the cap');
run("menuButtons=[];drawEditorToolbar()");
// arrive toggle
run("menuButtons.find(b=>/^Arrive/.test(b.key)).onClick()"); assert(run("ed.map.arrive")==='all','arrive: all at once');
assert(run("crPlan(ed.map,3).length")===1&&run("crPlan(ed.map,3)[0].length")===30,'all at once = one wave of 30');
run("ed.map.arrive='waves'"); assert(JSON.stringify(run("crPlan(ed.map,3).map(w=>w.length)"))==='[10,10,10]','30 in waves = 10/10/10');
run("ed.map.enemies=ed.map.enemies.slice(0,7)"); assert(JSON.stringify(run("crPlan(ed.map,3).map(w=>w.length)"))==='[4,3]','7 in waves = 4/3');
run("ed.map.enemies=[[100,200],[200,200]]"); assert(run("crPlan(ed.map,1).every(w=>w.every(e=>ENEMY_TYPES[e.t]&&!ENEMY_TYPES[e.t].boss))"),'random enemies resolve to the difficulty mix');
// ---- legacy map
run("openEditor({v:1,floor:'frost',props:[],spawn:[320,430],key:[320,260],exitX:320,enemies:[[60,170],[580,170]],level:2},null)");
assert(run("ed.map.v")===2&&/single enemies/.test(run("ed.msg")),'old maps convert and explain');
// ---- play: you fight exactly what you placed, where you placed it
run("document.createElement=function(){return {width:0,height:0,getContext:function(){return new Proxy({},{get:(t,k)=>k in t?t[k]:function(){return {addColorStop(){}}},set:(t,k,v)=>{t[k]=v;return true}})},toDataURL:function(){return ''}}}");
run("ed.map=newMap('outpost');ed.map.enemies=[[100,200,'brute'],[540,200,'imp'],[100,400,'imp']];ed.map.arrive='all';edChanged()");
run("playCustomMap(ed.map,{back:'editor'})"); ticks(30);
assert(run("gameMode")==='practice'&&run("encounterType")==='trap','play test starts');
assert(run("levelCfg().waves.length")===1,'HUD sees one wave');
run("playerHealth=9999;"); ticks(40);
assert(run("enemies.some(e=>e.type==='brute'&&Math.abs(e.x-100)<40&&Math.abs(e.y-200)<40)")&&run("enemies.some(e=>e.type==='imp'&&Math.abs(e.x-540)<40)"),'they spawn at the placed spots');
ticks(80);
const es=JSON.parse(run("JSON.stringify(enemies.filter(e=>!e.summoned).map(e=>e.type).sort())"));
assert(JSON.stringify(es)==='["brute","imp","imp"]','exactly the placed enemies spawn ('+es+')');
run("enemies.forEach(function(e){e.hp=0;e.dead=true;e.deathTimer=999});enemies.length=0"); ticks(5);
assert(run("customPlay.cleared")===true&&(run("trapCleared")===true||run("gameState")==='exitReady'),'clearing the single wave ends the fight (key next)');
run("endTraining('creator')"); ticks(3);
// ---- server keeps types and the cap
const {cleanMap}=require('../server/maps.js');
const big={v:2,floor:'outpost',spawn:[320,430],key:[320,260],exitX:320,level:3,arrive:'all',props:[],enemies:Array.from({length:40},(_,i)=>[100+i,200,i%2?'imp':'<x>'])};
const cm=cleanMap(JSON.stringify(big));
assert(cm.v===2&&cm.enemies.length===30&&cm.enemies[1][2]==='imp'&&cm.enemies[0].length===2&&cm.arrive==='all','server: v2 maps keep enemy types, drop junk, cap 30');
const v1=cleanMap(JSON.stringify(Object.assign({},big,{v:1})));
assert(v1.v===1&&v1.enemies.length===9&&v1.enemies.every(e=>e.length===2),'server: old maps unchanged');
// ---- touch: one tap = one object (no emulated double click), drag moves
run("openEditor(newMap('outpost'),null);ed.tool='place';ed.sel='crate'"); ticks(1);
const L=T.canvasL;
const tev=(x,y)=>{const ev={changedTouches:[{identifier:1,clientX:x*1.5,clientY:y*1.5}],prevented:false,preventDefault(){ev.prevented=true}};return ev;};
let ev=tev(200,300); (L.touchstart||[]).forEach(f=>f(ev)); (L.touchend||[]).forEach(f=>f(tev(200,300)));
assert(ev.prevented&&run("ed.map.props.length")===1,'tap places one object and blocks the emulated click');
run("ed.tool='move'");
ev=tev(210,305); (L.touchstart||[]).forEach(f=>f(ev)); (L.touchmove||[]).forEach(f=>f(tev(310,305))); (L.touchend||[]).forEach(f=>f(tev(310,305)));
assert(run("ed.map.props.length")===1&&run("ed.map.props[0].x")>=260,'touch drag with Move moves the object');
run("ed.tool='place'");
ev=tev(20,17); (L.touchstart||[]).forEach(f=>f(ev)); assert(run("ed.tool")==='place','tapping a toolbar button works'); (L.touchend||[]).forEach(f=>f(ev));
ev=tev(6+6*66+20,17); (L.touchstart||[]).forEach(f=>f(ev)); (L.touchend||[]).forEach(f=>f(ev)); assert(run("ed.tool")==='enemy','tap the Enemies tool');
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
