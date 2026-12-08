const T=require('./lib.js')(require('./files3.js'));
const {run,press,ticks,assert,done}=T;
ticks(3); run("gameState='menu';menuPage='main';settings.cutscenes=false;loader&&(loader.skip=true)"); ticks(2);
assert(run('LEVELS_TOTAL')===8,'8 levels');
assert(run('THEMES.l6.font')==='Caesar Dressing','themes');
run("restartGame();maxHealth=99999;playerHealth=99999;");
for (const lv of [6,7,8]) {
  for (const t of ['powerup','trap','warroom']) {
    run(`level=${lv};startEncounter('${t}');`);
    let ok=true; try{ ticks(400); }catch(e){ ok=false; console.log(e.message); }
    assert(ok,`L${lv} ${t} runs 400 ticks (arena ${run('currentArena.id')}, enemies ${run('enemies.length')}, state ${run('gameState')})`);
  }
}
// every new enemy type can spawn and act
for (const ty of ['stalker','zombie','hunter','mossgolem','sailor','harpooner','diver','wyrmling','cultist','sentinel','mimic','golem','leviathan','dragon']) {
  run(`level=6;startEncounter('trap');wave.pause=99999;enemies=[];globalThis._e=makeEnemy('${ty}',320,260);`);
  let ok=true; try{ ticks(300); }catch(e){ ok=false; console.log(ty, e.stack); }
  assert(ok && run('_e.state')!=='spawn', `${ty} acts (state ${run('_e.state')})`);
}
// golem plates soak damage
run("level=6;startEncounter('warroom');globalThis.g=bossOf();g.state='chase';globalThis.hp=g.hp;damageEnemy(g,10,320,400,0)");
assert(run('g.hp')>run('hp')-10 && run('g.plateHp')<run('ENEMY_TYPES.golem.plateHp'),'golem plates reduce damage');
// leviathan immune under water
run("level=7;startEncounter('warroom');globalThis.L=bossOf();L.state='under';globalThis.lh=L.hp;damageEnemy(L,50,320,300,0)");
assert(run('L.hp')===run('lh'),'leviathan immune while submerged');
// altar spots far from spawn on level 1
run("level=1;startEncounter('powerup')");
assert(run("altars.every(a=>Math.hypot(a.x-320,a.y-436)>=130)"),'L1 altars away from spawn');
// act2 interlude after level 5
run("settings.cutscenes=true;seenCutscenes={};gameMode='campaign';level=5;afterLevel()");
assert(run('gameState')==='cutscene'&&run('cutscene.id')==='act2','act2 interlude after level 5');
run("finishCutscene()");
assert(run('level')===6,'then level 6 ('+run('level')+')');
done();
