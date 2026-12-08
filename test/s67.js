// Step 67: war room ammo, a shorter tutorial, a tougher Obsidian Champion
const T=require('./lib.js')(require('./files3.js'));
const {run,ticks,assert,done,press,rel}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(x=>x&&x.stack?x.stack:String(x)).join(' ').slice(0,500))};
ticks(3); run("eliteSpawnSuppressed=true;settings.cutscenes=false;introChecked=true;welcomeChecked=true;startNewCampaign()"); ticks(5);

// ---- war room ammo: a pack every fifth of the boss's health
run("level=2;gameState='menu';startEncounter('warroom');playerHealth=maxHealth=99999;playerInvuln=1e9"); ticks(5);
run("var b=bossOf();b.state='chase';pickups.length=0"); ticks(2);
assert(run("bossOf()&&bossOf().boss"),'a boss in the war room');
run("var b=bossOf();b.hp=Math.round(b.maxHp*0.79)"); ticks(2);
assert(run("pickups.filter(p=>p.type==='ammo'&&p.warAmmo==='boss').length")===1,'losing a fifth of its health drops an ammo pack');
const ap=run("var p=pickups.find(p=>p.type==='ammo');[p.x,p.y,rectBlocked(p.x-12,p.y-12,24,24)]");
assert(!ap[2]&&ap[0]>=20&&ap[0]<=620&&ap[1]>=70&&ap[1]<=420,'the pack lands on open floor ('+ap+')');
ticks(3); assert(run("pickups.filter(p=>p.type==='ammo').length")===1,'only once per fifth');
run("var b=bossOf();b.hp=Math.round(b.maxHp*0.35)"); ticks(2);
assert(run("pickups.filter(p=>p.type==='ammo').length")===2,'a big hit past two marks still drops (at most two packs on the floor)');
// picking one up refills the reserve
run("ammo.pistol.reserve=0;var p=pickups.find(p=>p.type==='ammo');PlayerX=p.x-PlayerWidth/2;PlayerY=p.y-PlayerHeight/2"); ticks(2);
assert(run("ammo.pistol.reserve")>=run("Math.min(stats.reserveCap,stats.magSize*2)"),'walking over it gives two magazines ('+run("ammo.pistol.reserve")+')');
// ---- fallback supply when the gun is nearly empty and no ammo is on the floor
run("pickups.length=0;ammo.pistol.mag=1;ammo.pistol.reserve=0;warAmmo.t=0;PlayerX=40;PlayerY=400"); ticks(1);
run("pickups.length=0"); ticks(190);
assert(run("pickups.filter(p=>p.type==='ammo').length")===0,'no supply before 10 s');
ticks(15);
assert(run("pickups.filter(p=>p.type==='ammo'&&p.warAmmo==='supply').length")===1,'a supply pack after 10 s with an empty gun');
assert(run("pickups.find(p=>p.warAmmo==='supply').value")>=run("Math.round(stats.magSize*1.5)"),'it holds a magazine and a half');
run("pickups.length=0;ammo.pistol.mag=12;ammo.pistol.reserve=40;warAmmo.t=0"); ticks(400);
assert(run("pickups.filter(p=>p.type==='ammo'&&p.warAmmo==='supply').length")===0,'no supply while the gun has plenty');
// not outside war rooms
run("pickups.length=0;gameState='menu';startEncounter('trap');ammo.pistol.mag=0;ammo.pistol.reserve=0"); ticks(400);
assert(run("pickups.filter(p=>p.warAmmo).length")===0,'trap rooms keep their own drops');

// ---- the Obsidian Champion is tougher than the Leviathan and calls more often
run("startNewCampaign();level=7;gameState='menu';startEncounter('warroom')"); ticks(5);
const lev=run("bossOf().maxHp"), levType=run("bossOf().type");
run("level=8;gameState='menu';startEncounter('warroom')"); ticks(5);
const ch=run("bossOf().maxHp");
assert(run("bossOf().champion"),'Level 8 boss is the Champion');
assert(ch>lev*1.2,'the Champion has much more health than the Level 7 boss ('+ch+' vs '+levType+' '+lev+')');
assert(Math.abs(ch-Math.round(Math.round(430*run("levelHpMult()")*0.8)*1.6))<=2,'1.6x his old health ('+ch+')');
assert(run("CHAMPION.summonEvery")===300&&run("bossOf().summonT")<=150,'he calls for help every 15 s');
run("playerHealth=maxHealth=99999;playerInvuln=1e9;var c=bossOf();c.state='chase';c.summonT=1;enemies=enemies.filter(e=>e.boss)"); ticks(3);
assert(run("enemies.filter(e=>!e.boss&&!e.dead).length")>=2&&run("bossOf().summonT")>290,'the call brings two and resets to 15 s');
run("var c=bossOf();c.hp=Math.round(c.maxHp*0.75);pickups.length=0"); ticks(2);
assert(run("pickups.some(p=>p.warAmmo==='boss')"),'the Champion drops ammo too');
// retrying the level does not stack the health boost
run("gameState='menu';startEncounter('warroom')"); ticks(5);
assert(Math.abs(run("bossOf().maxHp")-ch)<=2,'health does not stack on a second visit');

// ---- the shorter tutorial
run("enemies.length=0;pickups.length=0;startTutorial()"); ticks(30);
const titles=run("TUT_STEPS.map(s=>s.title)");
assert(titles.length===15,'15 steps, down from 23 ('+titles.join(', ')+')');
assert(run("TUT_STEPS.filter(s=>s.info).length")===3,'three info pages (controls, how a run works, good to know)');
['SPRINT','RELOAD','XP ORBS','THE GAME: DOORS','LIVES AND SAVES','ULTIMATES','MORE TO PLAY'].forEach(t=>assert(titles.indexOf(t)<0,t+' folded into another step'));
assert(titles[0]==='YOUR CONTROLS'&&titles[1]==='MOVE'&&titles[titles.length-1]==='KEYS AND DOORS','starts with your controls, ends with keys and doors');
assert(/sprint/i.test(run("TUT_STEPS[1].textFn()")),'MOVE explains sprinting');
assert(/reload/.test(run("TUT_STEPS.find(s=>s.title==='GUN').textFn()")),'GUN explains reloading');
assert(/XP orbs/.test(run("TUT_STEPS.find(s=>s.title==='ENEMY: GRUNT').textFn()")),'the Grunt explains XP orbs');
assert(/rank 2/.test(run("TUT_STEPS.find(s=>s.title==='ULTIMATE').textFn()")),'ULTIMATE explains the ranks');
assert(/CURSED/.test(run("TUT_STEPS.find(s=>s.title==='HOW A RUN WORKS').textFn()"))&&/retry token/.test(run("TUT_STEPS.find(s=>s.title==='GOOD TO KNOW').textFn()")),'the two info pages cover the old seven');
assert(/10 s/.test(run("TUT_STEPS.find(s=>s.title==='KEYS AND DOORS').textFn()")),'key step mentions the 10 s timer');
// every step's text fits in the coach box
for(let i=0;i<titles.length;i++){ run("tut.i="+i+";hudFx.titleCard=null;drawTutorialPanel()");
  const r=run("(function(){var st=TUT_STEPS[tut.i],t=st.textFn?st.textFn():st.text;ctx.font=ufont(12,600);var w=252,words=t.split(' '),line='',n=1;for(var j=0;j<words.length;j++){var s=line?line+' '+words[j]:words[j];if(ctx.measureText(s).width>w-24&&line){n++;line=words[j]}else line=s}return 32+n*15+(st.info?36:22)<=CANVAS_H-70-104})()");
  assert(r,titles[i]+' text fits in the coach box'); }
// play it through: MOVE needs walking and sprinting
run("tut.i=0;nextTutStep()"); ticks(12);
assert(run("TUT_STEPS[tut.i].title")==='MOVE','on MOVE');
press('KeyD'); ticks(40); rel('KeyD'); press('KeyA'); ticks(40); rel('KeyA');
assert(run("TUT_STEPS[tut.i].title")==='MOVE','walking alone does not finish MOVE');
press('ShiftLeft'); press('KeyD'); ticks(30); rel('KeyD'); press('KeyA'); ticks(30); rel('KeyA'); rel('ShiftLeft'); ticks(15);
assert(run("TUT_STEPS[tut.i].title")!=='MOVE','walking and sprinting finishes MOVE ('+run("TUT_STEPS[tut.i].title")+')');
// GUN: three shots, then a reload
run("tut.i=TUT_STEPS.findIndex(s=>s.title==='GUN')-1;nextTutStep()"); ticks(12);
assert(run("TUT_STEPS[tut.i].title")==='GUN','on GUN');
run("var st=TUT_STEPS[tut.i];switchWeapon(1);ammo.pistol.mag=12;tut.s.d.hp-=5"); ticks(1); run("tut.s.d.hp-=5"); ticks(1); run("tut.s.d.hp-=5"); ticks(15);
assert(run("TUT_STEPS[tut.i].title")==='GUN'&&run("tut.s.shot"),'three hits, waiting for the reload');
run("reloadTimer=10"); ticks(3);
assert(run("TUT_STEPS[tut.i].title")==='GRENADES','reloading finishes GUN');
// TERRAIN clears the dummies
run("tut.i=TUT_STEPS.findIndex(s=>s.title==='TERRAIN')-1;nextTutStep()"); ticks(3);
assert(!run("enemies.some(e=>e.dummy)"),'the dummy leaves before TERRAIN');
// skipping through still reaches the end
for(let s=0;s<30&&run("gameMode==='tutorial'&&tut&&TUT_STEPS[tut.i].title")!=='KEYS AND DOORS';s++){ press('KeyN'); ticks(12); }
assert(run("TUT_STEPS[tut.i].title")==='KEYS AND DOORS','reaches KEYS AND DOORS');
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
