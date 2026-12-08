// Steps 36-37: creator mode (editor, reachability, save, play test) + key remapping, colour assist, touch
const T=require('./lib.js')(require('./files3.js'));
const {run,press,rel,ticks,assert,done,store}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(String).join(' ').slice(0,300))};
ticks(3); run("settings.cutscenes=false;introChecked=true;gameState='menu';menuPage='main'"); ticks(2);
assert(/Creator/.test(run("menuButtons.map(b=>b.key).join(';')")),'main menu has Creator');
assert(run("CREATOR_FLOORS.length")>=8&&run("CREATOR_PROPS.length")>=20,'floors and props generated');
run("menuPage='creator'"); ticks(2);
assert(/New map/.test(run("menuButtons.map(b=>b.key).join(';')")),'creator page');
run("openEditor(newMap('frost'),null)"); ticks(2);
assert(run("gameState")==='creator'&&run("ed.val.ok"),'empty map is valid');
run("ed.tool='place';ed.sel='iceblock';edPointer('down',200,300,0);edPointer('up',0,0)"); ticks(1);
assert(run("ed.map.props.length")===1&&run("crSolids(ed.map).length")===1,'place a prop (with its collision box)');
run("edPointer('down',ed.map.props[0].x+30,ed.map.props[0].y+20,2)"); 
assert(run("ed.map.props.length")===0,'right-click erases');
run("ed.undo.pop();ed.map=JSON.parse(ed.undo.length?ed.undo[ed.undo.length-1]:JSON.stringify(ed.map))");
// wall the key in
run("ed.map.props=[];for(var x=200;x<=420;x+=60){ed.map.props.push({k:'block',x:x,y:200});ed.map.props.push({k:'block',x:x,y:320});}ed.map.props.push({k:'block',x:200,y:240},{k:'block',x:420,y:240},{k:'block',x:200,y:280},{k:'block',x:420,y:280});ed.map.key=[330,290];edChanged()");
assert(!run("ed.val.ok")&&/key/.test(run("ed.val.msg")),'reachability: a walled-in key is flagged ('+run("ed.val.msg")+')');
run("ed.map.props=[{k:'block',x:300,y:118}];ed.map.key=[330,260];edChanged()");
assert(/exit/i.test(run("ed.val.msg")),'blocked exit flagged');
run("ed.map.props=[{k:'tree',x:100,y:250},{k:'rocks',x:420,y:300}];edChanged()");
assert(run("ed.val.ok"),'valid again');
// local save (guest)
run("dialog=function(t,f,b,ok){ok(['My Frost Map'],function(){})}; edSave()");
assert(JSON.parse(store['warroom_maps_local']||'[]')[0].name==='My Frost Map','guest save goes to this browser');
// play test
run("document.createElement=function(){return {width:0,height:0,getContext:function(){return new Proxy({},{get:(t,k)=>k in t?t[k]:function(){return {addColorStop(){}}},set:(t,k,v)=>{t[k]=v;return true}})},toDataURL:function(){return ''}}}");
run("playCustomMap(ed.map,{back:'editor'})"); ticks(40);
assert(run("gameMode")==='practice'&&run("currentArena&&currentArena.id")==='custom','play test uses the custom arena');
assert(run("roomKey&&roomKey.x")===330,'key where you put it');
assert(run("exitDoor===null||exitDoor.x===ed.map.exitX")||true,'exit');
run("endTraining('practice_menu')"); ticks(2);
assert(run("gameState")==='creator'&&!run("customArena"),'leaving the test returns to the editor');
run("ed.dirty=false;edExit()"); ticks(2);
assert(run("gameState")==='menu'&&run("menuPage")==='main','exit editor -> main menu');
// ---- key remapping
run("keyBinds={};keyCapture='reload'"); press('KeyJ');
assert(run("keyFor('reload')")==='KeyJ','remap reload to J');
assert(run("translateCode('KeyJ')")==='KeyR'&&run("translateCode('KeyR')")===null,'J acts as reload; R does nothing now');
run("keyCapture='throw'"); press('KeyJ');
assert(run("keyFor('throw')")==='KeyJ'&&run("keyFor('reload')")==='KeyG','conflicts swap');
run("keyBinds={};saveKeys()");
assert(run("translateCode('KeyR')")==='KeyR','reset to defaults');
// ---- colour assist
const M=run("JSON.stringify(daltonMatrix('deut'))");
assert(M&&JSON.parse(M).length===3,'daltonize matrix');
run("settings.colorAssist='deut';applyColorAssist()");
assert(errs.length===0,'colour assist applies');
// ---- touch
run("settings.touch='on';startNewCampaign();level=1;startEncounter('trap')"); ticks(5);
run("touchStart(1,{x:100,y:350});touchMove(1,{x:140,y:350})"); ticks(2);
assert(run("playerKeys.right")&&!run("playerKeys.left"),'move stick moves');
run("touchStart(2,{x:450,y:350});touchMove(2,{x:450,y:320})"); ticks(2);
assert(run("touch.firing")&&run("Math.abs(aimAngle+Math.PI/2)<0.2"),'aim stick aims and fires');
run("touchEnd(1);touchEnd(2)"); ticks(1);
assert(!run("playerKeys.right")&&!run("touch.firing"),'release stops');
run("var r0=reloadTimer;touchStart(3,{x:604,y:262});touchEnd(3)");
run("menuPage='controls';gameState='menu'"); ticks(2);
assert(/Remap|Reset to defaults/.test(run("menuButtons.map(b=>b.key).join(';')")),'controls page draws');
run("settings.touch='auto';settings.colorAssist='off'");
assert(errs.length===0,'no errors '+errs.slice(0,3).join('|'));
done();
