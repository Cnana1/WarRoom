// A brand-new visitor: intro -> tutorial prompt -> choose controls (keyboard only)
// -> tutorial text follows the scheme; a fake controller is detected and named;
// a remapped key works in game.
const {chromium,SHOTS,sleep,assert,open,finish}=require('./common');
const PAD=`(function(){var pressed=false;window.__padPress=function(v){pressed=v};
 navigator.getGamepads=function(){return window.__padOn?[{id:'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e)',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],
   buttons:Array.from({length:17},function(_,i){return {pressed:pressed&&i===0,value:pressed&&i===0?1:0}})}]:[]};})();`;
(async()=>{
  const b=await chromium.launch(); const errs=[];
  const p=await open(b,errs,{init:PAD});
  await p.click('#authGuest').catch(()=>{}); await sleep(1500);
  // skip the intro by clicking through it
  for(let i=0;i<15&&await p.evaluate(()=>gameState)==='cutscene';i++){await p.keyboard.press('Enter');await sleep(250);}
  await sleep(800);
  assert(await p.evaluate(()=>menuPage)==='welcome','a first-time guest is offered the tutorial');
  await p.screenshot({path:SHOTS+'onb_welcome.png'});
  await p.evaluate(()=>menuButtons.find(b=>/^Start the tutorial/.test(b.key)).onClick()); await sleep(300);
  assert(await p.evaluate(()=>menuPage)==='controlpick','choose your controls');
  assert(/No controller found/.test(await p.evaluate(()=>{var o=[];var f=ctx.fillText;ctx.fillText=function(t){o.push(t);return f.apply(ctx,arguments)};MENU_PAGES.controlpick();ctx.fillText=f;return o.join('|')})),'says no controller is plugged in');
  await p.evaluate(()=>{window.__padOn=true}); await sleep(400);
  await p.evaluate(()=>window.__padPress(true)); await sleep(200); await p.evaluate(()=>window.__padPress(false)); await sleep(200);
  assert(await p.evaluate(()=>controlPick.sel)==='pad'&&await p.evaluate(()=>padName())==='Xbox controller','a controller is detected, named and selected on a button press');
  await p.screenshot({path:SHOTS+'onb_pad.png'});
  await p.evaluate(()=>{window.__padOn=false;pad.idx=-1;controlPick.sel='keyboard'}); await sleep(300);
  await p.evaluate(()=>menuButtons.find(b=>/^Use these and start the tutorial/.test(b.key)).onClick()); await sleep(2500);
  assert(await p.evaluate(()=>gameMode)==='tutorial'&&await p.evaluate(()=>TUT_STEPS[tut.i].title)==='YOUR CONTROLS','tutorial starts with your controls');
  await p.screenshot({path:SHOTS+'onb_tut.png'});
  await p.keyboard.press('Enter'); await sleep(600);
  assert(await p.evaluate(()=>TUT_STEPS[tut.i].title)==='MOVE','Enter continues');
  // remap: move right to L, then walk
  await p.evaluate(()=>{keyBinds={right:'KeyL'};saveKeys()});
  const x0=await p.evaluate(()=>PlayerX); await p.keyboard.down('KeyL'); await sleep(600); await p.keyboard.up('KeyL');
  assert(await p.evaluate(()=>PlayerX)-x0>20,'remapped key moves the player');
  assert(/L/.test(await p.evaluate(()=>TUT_STEPS[tut.i].textFn())),'tutorial text shows the remapped key');
  await p.evaluate(()=>{keyBinds={};saveKeys()});
  await finish(errs,b);
})();
