// Steps 63-65: room people fixes, gameplay fixes + difficulty, the celebration
const T=require('./lib.js')(require('./files3.js'));
const {run,ticks,assert,done,skipScenes}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(x=>x&&x.stack?x.stack:String(x)).join(' ').slice(0,500))};
ticks(3); run("globalThis.enter=function(t){gameState='revealing';startEncounter(t)}");
run("eliteSpawnSuppressed=true;settings.cutscenes=false;introChecked=true;welcomeChecked=true;startNewCampaign();level=2");
const pick=(i)=>{run("cutscene.i=cutscene.def.panels.length-1;cutscene.t=9999;cutscene.choiceT=99;"+(i===null?"finishCutscene()":"makeChoice("+i+")"));ticks(2);if(run("gameState")==='cutscene')skipScenes();};
// ---- Pell after the key is found
run("enter('trap');playerHealth=maxHealth=99999"); ticks(3);
assert(run("!!pellCage"),'Pell is in the trap room');
run("enemies.length=0;wave.index=TRAP_WAVES.length-1;wave.queue=[];trapCleared=true"); ticks(3);
run("PlayerX=roomKey.x-PlayerWidth/2;PlayerY=roomKey.y-PlayerHeight/2"); ticks(4);
assert(run("gameState")==='exitReady','key found: exit ready');
run("PlayerX=pellCage.x-PlayerWidth/2;PlayerY=pellCage.y+40-PlayerHeight/2"); ticks(1);
assert(/Talk to Pell/.test(String(run("interactTarget()&&interactTarget().label"))),'you can still talk to Pell after taking the key');
run("interact()"); ticks(1); assert(run("gameState")==='cutscene'&&run("cutscene.id")==='room_pell','F starts his scene');
assert(run("cutscene.def.panels.every(p=>p.vo)"),'his panels carry voice ids');
pick(0); assert(run("gameState")==='exitReady','back to the won room');
// ---- Sefa + treasure in either order
run("level=3;chosenDoor={type:'powerup',treasure:true};enter('powerup')"); ticks(3);
assert(run("!!chest&&!!sefaSpot"),'treasure room with Mother Sefa');
run("chest.state='open';chest.end=39"); ticks(3); assert(run("gameState")==='exitReady','chest opened first: room won');
run("PlayerX=sefaSpot.x-PlayerWidth/2;PlayerY=sefaSpot.y+34-PlayerHeight/2"); ticks(1);
assert(/Mother Sefa/.test(String(run("interactTarget()&&interactTarget().label"))),'then talk to Sefa');
run("interact()"); ticks(1); assert(run("cutscene.id")==='room_sefa','her scene plays'); pick(1);
// first visit = an offering
assert(run("rs().sefaKinds[0]")==='offer','her first visit introduces the altars');
// rotation: never the same kind twice in a row, requests + memories appear
run("var R=rs();R.sefaKinds=['offer'];var ks=[];for(var i=0;i<6;i++){buildSefaScene();ks.push(R.sefaKinds[R.sefaKinds.length-1]);R.sefaQuest=null;if(ks[i]==='lore')R.sefaLore++;}globalThis.__ks=ks");
const ks=run("__ks.join(',')"); const arr=ks.split(',');
assert(arr.every((k,i)=>i===0||k!==arr[i-1]),'no kind twice in a row ('+ks+')');
assert(/ask|lore/.test(ks),'she also asks for help or just talks ('+ks+')');
// a request: thin the hounds
run("var R=rs();R.sefaKinds=['offer','lore'];R.sefaAsk=0;R.sefaQuest=null;CHOICE_FX.room_sefa.help()");
assert(run("rs().sefaQuest&&rs().sefaQuest.id")==='hounds','request accepted');
run("level=3;enter('trap');playerHealth=maxHealth=99999"); ticks(2);
assert(run("rs().sefaQuest.active"),'tracked in the next fight room');
run("menuButtons=[];drawPlayerHUD()");
run("var __p0=0;for(var k in perkRanks)__p0+=perkRanks[k];globalThis.__p0=__p0;for(var i=0;i<10;i++){var e=makeEnemy('grunt',300,300);killEnemy(e)}");
assert(run("rs().sefaQuest.kills")>=10,'kills counted');
run("enemies.length=0;wave.index=TRAP_WAVES.length-1;wave.queue=[];trapCleared=true"); ticks(3);
run("PlayerX=roomKey.x-PlayerWidth/2;PlayerY=roomKey.y-PlayerHeight/2"); ticks(4);
assert(!run("rs().sefaQuest")&&run("var p=0;for(var k in perkRanks)p+=perkRanks[k];p")===run("__p0")+1,'room won: Sefa rewards you (+1 perk rank)');
// a memory gives XP
run("var R=rs();R.sefaKinds=['ask','offer'];R.sefaLore=0;R.sefaAsk=9;buildSefaScene()");
assert(run("CUTSCENES.room_sefa.loreIndex")===0,'a memory scene (no choices)');
run("globalThis.__x=levelXp;startCutscene('room_sefa',function(){gameState='encounter'})"); pick(null);
assert(run("levelXp")>run("__x")&&run("rs().sefaLore")===1,'it gives a little XP');
// voice redirect
run("buildVeyScene();startCutscene('room_vey',function(){gameState='encounter'})"); ticks(1);
assert(run("cutscene.def.panels[0].vo")&&/^rv_hi/.test(run("cutscene.def.panels[0].vo")),'Vey scene borrows voiced lines');
run("var said=null;var o=_s63_sayLine;_s63_sayLine=function(id){said=id;return true};sayLine('cs_room_vey_0',null,{force:true});_s63_sayLine=o;globalThis.__said=said");
assert(/^cs_rv_hi/.test(run("__said")),'voice plays from the fixed scene ('+run("__said")+')');
skipScenes();
// a free spot in every arena
run("var ok=0,n=0;for(var lv=1;lv<=8;lv++){level=lv;['trap','powerup','warroom'].forEach(function(t){gameState='menu';startEncounter(t);n++;if(rsAnySpot(CAGE_BOX))ok++;});}globalThis.__ok=[ok,n];enemies.length=0;gameState='encounter'");
assert(run("__ok[0]===__ok[1]"),'Pell / Sefa always find a spot ('+run("__ok.join('/')")+')');
skipScenes();
// ---- step 64: pedestal
run("level=2;chosenDoor=null;enter('powerup')"); ticks(2);
run("challenge={game:'shells',x:320,y:300,state:'ready',t:0};encounterType='powerup'");
assert(run("powerupSolids().some(r=>r[0]===320+PEDESTAL_BOX.ox)"),'pedestal solid while it stands');
run("challenge.state='done'"); assert(!run("powerupSolids().some(r=>r[0]===320+PEDESTAL_BOX.ox)"),'gone: you can walk through its spot');
run("challenge.state='ready';var order=[];var dp=_s64_drawPedestal;_s64_drawPedestal=function(){order.push('ped')};var da=_s64_drawActors;_s64_drawActors=function(){order.push('actors')};drawEncounterScene();_s64_drawPedestal=dp;_s64_drawActors=da;globalThis.__ord=order.join(',')");
assert(/^ped,actors/.test(run("__ord")),'pedestal drawn before (under) the player ('+run("__ord")+')');
run("challenge=null");
// emotes
run("gameState='doors'"); assert(!run("emoteAllowed()"),'no emotes on the door screen');
run("gameState='encounter'"); assert(run("emoteAllowed()"),'emotes still work in rooms');
// pets rest
run("level=5;run30.flags.petJoined=1;enter('powerup');enemies.length=0;if(!pet)spawnPet()"); ticks(2);
if(run("!!pet")){ run("playerHealth=maxHealth-20;var h=playerHealth;globalThis.__h=h;pet.regenT=999;petData().owned[pet.id].ups={mend:2}"); ticks(200);
  assert(run("playerHealth")===run("__h"),'no pet healing in a power-up room'); }
// perks
run("perkRanks={};PERKS.forEach(p=>{perkRanks[p.id]=perkMax(p)});perkRanks[PERKS[0].id]=perkMax(PERKS[0])-1;perkRanks[PERKS[1].id]=0;perkRanks[PERKS[2].id]=0;perkRanks[PERKS[3].id]=0");
const ch=run("rollPerkChoices().map(p=>p.id).join(',')"); assert(ch.split(',').every(id=>run("perkRank('"+id+"')<perkMax(perkDef('"+id+"'))")),'rank-up never offers a maxed perk ('+ch+')');
run("var cs=[];for(var i=0;i<40;i++)cs=cs.concat(rollAltarChoices().filter(c=>c.kind==='perk').map(c=>c.id));globalThis.__ac=cs");
assert(run("__ac.every(id=>perkRank(id)<perkMax(perkDef(id)))"),'altars never offer a maxed perk');
run("perkRanks[PERKS[0].id]=perkMax(PERKS[0])+3;clampPerks()"); assert(run("perkRanks[PERKS[0].id]===perkMax(PERKS[0])"),'never above the maximum');
run("perkRanks={};recomputeStats()");
// shooting lock
run("gameState='exitReady';shootAnimTimer=SHOOT_ANIM_TICKS;mouseAttackHeld=true;_s64_prevGs='encounter'"); ticks(12);
assert(run("shootAnimTimer")===0&&!run("mouseAttackHeld"),'room ends mid-shot: the firing pose and held attack clear');
// difficulty
run("gameMode='campaign';xp=0;levelXp=0;perkRanks={}");
const hp=[];for(let l=1;l<=8;l++){run("level="+l);hp.push(run("levelHpMult()"));}
assert(hp.every((h,i)=>i===0||h>hp[i-1]),'enemy health climbs every level ('+hp.map(h=>h.toFixed(2)).join(' ')+')');
assert(hp[2]/hp[1]>1.1,'Level 3 is a real step up from Level 2');
assert(hp[7]/hp[0]<4,'and Level 1 is not far below Level 8 relative to the old curve');
run("level=3;xp=0;levelXp=0"); const a0=run("levelHpMult()"); run("xp=8000"); const a1=run("levelHpMult()");
assert(a1>a0*1.2,'ahead of the usual rank: tougher enemies ('+a0.toFixed(2)+' -> '+a1.toFixed(2)+')');
run("xp=0;level=3;var d=makeEnemy('drake',320,250);globalThis.__dh=[d.maxHp,d.haste];d.dead=true;enemies.length=0");
assert(run("__dh[0]")>run("Math.round(ENEMY_TYPES.drake.hp*levelHpMult())*1.2"),'the Ember Drake has more health');
assert(run("__dh[1]")>=0.3,'and attacks faster');
// bursts
run("level=8;enter('trap');enemies.length=0;var g=makeEnemy('grunt',200,300);g.state='chase';globalThis.__g=g;Math._r=Math.random;Math.random=()=>0"); ticks(2); run("Math.random=Math._r");
assert(run("__g.dashT>0&&__g.dashK>1.8"),'enemies burst forward without warning');
run("var g=__g;g.x=200;g.y=300;var m=moveEnemy(g,2,0);globalThis.__m=m"); assert(run("__m")>3,'a burst moves faster');
// leviathan fleet
run("level=7;enemies.length=0;var L=makeEnemy('leviathan',320,200);L.state='rise';L.phaseT=0;L.surfaces=1;globalThis.__L=L;var n0=enemies.length;globalThis.__n0=n0"); ticks(2);
assert(run("enemies.filter(e=>e.type==='sailor').length")>=3,'the Leviathan calls more of its fleet');
run("enemies.length=0");
// ---- step 65: the celebration
run("startNewCampaign();var R=rs();R.met={pell3:1,sefa4:1};R.veyMet=2;R.pellFreed=1;run30.flags.medicine=1;run30.flags.wrenQuest=1;run30.flags.petJoined=1;buildFinale()");
const who=run("CUTSCENES.finale_party.panels.map(p=>p.who).join(',')");
assert(['Mags','Sister Wren','Kestrel','Pell','Captain Vey','Mother Sefa'].every(n=>who.indexOf(n)>=0),'everyone you met comes to celebrate ('+who+')');
assert(run("CUTSCENES.finale_party.panels.every(p=>p.vo)"),'every celebration line is voiced');
run("level=9;gameState='gameComplete'"); ticks(2);
assert(run("gameState")==='cutscene'&&run("cutscene.id")==='finale_party','after the last door: the celebration');
assert(run("desiredMusic()")==='victory','with the victory anthem');
run("menuButtons=[];drawCutscene()"); skipScenes(); ticks(3);
assert(run("gameState")==='gameComplete'&&run("droom&&droom.kind")==='victory','then the victory hall');
assert(run("desiredMusic()")==='victory','victory music in the hall');
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
