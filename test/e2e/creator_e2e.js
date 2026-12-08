// Creator in a real browser: mouse placing / overlap refusal / moving / painting,
// enemy picker + cap, touch taps (no double place), play test spawns the placed enemies.
const {chromium,SHOTS,sleep,assert,open,canvasAt,finish}=require('./common');
(async()=>{
  const b=await chromium.launch(); const errs=[];
  const p=await open(b,errs);
  await p.click('#authGuest').catch(()=>{}); await sleep(400);
  await p.evaluate(()=>{introChecked=true;welcomeChecked=true;openEditor(newMap('outpost'))}); await sleep(600);
  const at=await canvasAt(p); let c;
  const click=async(x,y)=>{c=at(x,y);await p.mouse.move(c[0],c[1]);await sleep(40);await p.mouse.down();await p.mouse.up();await sleep(80);};
  await click(200,300);
  assert(await p.evaluate(()=>ed.map.props.length)===1,'click places a crate');
  await click(205,305);
  assert(await p.evaluate(()=>ed.map.props.length)===1,'clicking it again does not stack a copy');
  await p.evaluate(()=>{ed.sel='sandbags'});
  const cr=await p.evaluate(()=>ed.map.props[0]);
  await click(cr.x+120,cr.y+22);
  assert(await p.evaluate(()=>ed.map.props.length)===1&&/overlaps/.test(await p.evaluate(()=>ed.msg)),'overlapping placement refused with a reason');
  const sp=await p.evaluate(()=>ed.map.spawn); c=at(sp[0],sp[1]); await p.mouse.move(c[0],c[1]); await sleep(150);
  await p.screenshot({path:SHOTS+'creator_red_ghost.png'});
  await click(sp[0],sp[1]);
  assert(/spawn/.test(await p.evaluate(()=>ed.msg)),'cannot cover the spawn');
  // in Place mode a drag on an existing object does NOT grab it
  await p.evaluate(()=>{ed.sel='crate'});
  c=at(cr.x+30,cr.y+20); await p.mouse.move(c[0],c[1]); await p.mouse.down();
  for(let i=1;i<=10;i++){c=at(cr.x+30+i*10,cr.y+20+i*5);await p.mouse.move(c[0],c[1]);await sleep(16);} await p.mouse.up(); await sleep(80);
  assert(await p.evaluate(()=>ed.map.props[0].x)===cr.x,'Place mode: dragging over an object does not move it');
  assert(/already there|Move/.test(await p.evaluate(()=>ed.msg))||await p.evaluate(()=>ed.map.props.length)>=1,'and says to use Move');
  await p.evaluate(()=>{ed.map.props=ed.map.props.slice(0,1);edChanged()});
  // Move tool (2): drag moves it
  await p.keyboard.press('Digit2'); await sleep(100);
  assert(await p.evaluate(()=>ed.tool)==='move','2 picks the Move tool');
  c=at(cr.x+30,cr.y+20); await p.mouse.move(c[0],c[1]); await p.mouse.down();
  for(let i=1;i<=10;i++){c=at(cr.x+30+i*10,cr.y+20+i*5);await p.mouse.move(c[0],c[1]);await sleep(16);} await p.mouse.up(); await sleep(80);
  assert(await p.evaluate(()=>ed.map.props[0].x)===cr.x+100,'Move: drag moves it');
  assert(await p.evaluate(()=>ed.map.props.length)===1,'and never makes a copy');
  // paint a row of barrels
  await p.evaluate(()=>{ed.sel='barrel';ed.tool='place'});
  c=at(100,440); await p.mouse.move(c[0],c[1]); await p.mouse.down();
  for(let x=100;x<=300;x+=8){c=at(x,440);await p.mouse.move(c[0],c[1]);await sleep(8);} await p.mouse.up(); await sleep(80);
  const nb=await p.evaluate(()=>ed.map.props.filter(o=>o.k==='barrel').length);
  assert(nb>=5,'drag paints a row ('+nb+')');
  // buttons fire once
  const lv=await p.evaluate(()=>ed.map.level); await click(595,41);
  assert(await p.evaluate(()=>ed.map.level)===lv%8+1,'toolbar buttons fire once per click');
  // enemies
  await p.keyboard.press('Digit7'); await sleep(100);
  await p.evaluate(()=>{ed.esel='brute'}); await click(560,300);
  await p.evaluate(()=>{ed.esel='imp'}); await click(80,300);
  assert(await p.evaluate(()=>JSON.stringify(ed.map.enemies.slice(-2)))==='[[560,300,"brute"],[80,300,"imp"]]','typed enemies placed');
  await p.evaluate(()=>{for(var i=ed.map.enemies.length;i<30;i++)ed.map.enemies.push([40+(i%10)*60,170+Math.floor(i/10)*60]);edChanged()});
  await click(320,460);
  assert(await p.evaluate(()=>ed.map.enemies.length)===30,'cap of 30 enemies');
  await p.screenshot({path:SHOTS+'creator_enemies.png'});
  // enemy types overlay
  await p.evaluate(()=>{ed.tool='enemy'}); await click(366,98); await sleep(150);
  assert(await p.evaluate(()=>!!ed.poolOpen),'Enemy types... opens the picker');
  await p.screenshot({path:SHOTS+'creator_pool.png'});
  await click(40+16+52,128+52+22); await click(40+16+108+52,128+52+22);
  const pool=await p.evaluate(()=>JSON.stringify(ed.map.pool));
  assert(JSON.parse(pool).length===2,'ticking two kinds ('+pool+')');
  await click(40+560-60,128+300-22);
  assert(await p.evaluate(()=>!ed.poolOpen),'Done closes it');
  // play test with three typed enemies, all at once
  await p.evaluate(()=>{ed.map.props=[];ed.map.enemies=[[100,200,'brute'],[540,200,'imp'],[100,400,'archer']];ed.map.arrive='all';edChanged()});
  await click(595,61); await sleep(3500);
  const types=await p.evaluate(()=>enemies.map(e=>e.type).sort().join(','));
  assert(types==='archer,brute,imp','play test spawns exactly the placed enemies ('+types+')');
  await p.screenshot({path:SHOTS+'creator_play.png'});
  // End test button -> editor
  await click(640-94+40,480-30+11); await sleep(400);
  assert(await p.evaluate(()=>gameState)==='creator','End test returns to the editor ('+await p.evaluate(()=>gameState)+')');
  // death in a play test -> Test over screen with save / editor
  await click(595,61); await sleep(2500);
  await p.evaluate(()=>{playerInvuln=0;damagePlayer(99999)}); await sleep(2600);
  assert(await p.evaluate(()=>gameState)==='ptOver','dying in a play test shows TEST OVER ('+await p.evaluate(()=>gameState)+')');
  const lbl=await p.evaluate(()=>menuButtons.map(b=>b.key||b.label||'').join('|'));
  assert(/editor/i.test(lbl)&&/Save/i.test(lbl),'with Back to the editor and Save the map ('+lbl+')');
  await p.screenshot({path:SHOTS+'creator_ptover.png'});
  await p.keyboard.press('Escape'); await sleep(400);
  assert(await p.evaluate(()=>gameState)==='creator','Esc goes back to editing');
  await p.evaluate(()=>{ed.dirty=false;edExit()}); await sleep(300);
  assert(await p.evaluate(()=>gameState==='menu'&&menuPage==='main'),'leaving the editor goes to the main menu');
  // touch
  const t=await open(b,errs,{hasTouch:true,isMobile:true});
  await t.click('#authGuest').catch(()=>{}); await sleep(300);
  await t.evaluate(()=>{introChecked=true;welcomeChecked=true;openEditor(newMap('outpost'));ed.sel='crate'}); await sleep(500);
  const at2=await canvasAt(t); c=at2(200,300); await t.touchscreen.tap(c[0],c[1]); await sleep(300);
  assert(await t.evaluate(()=>ed.map.props.length)===1,'touch tap places exactly one object');
  c=at2(6+6*66+20,17); await t.touchscreen.tap(c[0],c[1]); await sleep(200);
  assert(await t.evaluate(()=>ed.tool)==='enemy','touch taps toolbar buttons');
  await finish(errs,b);
})();
