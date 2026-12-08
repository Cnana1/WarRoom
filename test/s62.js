// Step 62: polish - minigame clock frozen before Start, clean TEST OVER, creator icons preload
const T=require('./lib.js')(require('./files3.js'));
const {run,ticks,assert,done}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(x=>x&&x.stack?x.stack:String(x)).join(' ').slice(0,500))};
ticks(3); run("introChecked=true;welcomeChecked=true;startArcade('orbrush')"); ticks(80);
assert(run("!!mg&&mg.waiting"),'minigame waits');
assert(run("mg.t")===0,'its clock stays at zero before Start ('+run("mg.t")+')');
run("hudFx.titleCard=null;mgBegin()"); ticks(10); assert(run("mg.t")>=9,'and runs after Start');
run("mgClose();gameState='menu';openEditor(newMap('outpost'));ed.msg='30 enemies is the limit.';ed.msgT=200;ed.map.enemies=[[100,200,'grunt']];edChanged()"); ticks(2);
run("playCustomMap(ed.map,{back:'editor'})"); ticks(160);
if(run("gameState")==='encounter'){ run("playerInvuln=0;damagePlayer(99999)"); ticks(200); }
assert(run("gameState")==='ptOver','test over screen');
assert(run("ed.msgT")===0,'no stale editor message on TEST OVER');
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
