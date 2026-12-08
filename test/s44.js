// Step 44: combat text always clears (round over, tally, doors, hard limit)
const T=require('./lib.js')(require('./files3.js'));
const {run,ticks,assert,done}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(x=>x&&x.stack?x.stack:String(x)).join(' ').slice(0,600))};
ticks(3); run("settings.cutscenes=false;introChecked=true");
// ---- Duel: text from the last hit fades even though the round is over
run("startVersus({mode:'duel',arena:0,rounds:3,players:[{name:'P1',char:'soldier',src:'test'},{name:'P2',char:'crimson',src:'test'}]})"); ticks(60);
run("vs.phase='roundEnd';vs.roundWinner=0;vs.pt=0;vsFloat(300,300,'-24','#fff');vsFloat(320,300,'BURN','#f80')"); ticks(1);
assert(run("vs.floats.length")===2,'hit text on screen as the round ends');
ticks(40);
assert(run("vs.floats.length")===0,'round over: the text fades anyway');
run("vs.phase='count';vs.pt=0;vsFloat(300,300,'x')"); ticks(40); assert(run("vs.floats.length")===0,'count-in: fades');
run("vs.phase='matchEnd';vs.result={mode:'duel',winner:'P1',wi:0,score:[2,0]};vs.pt=0;vsFloat(300,300,'x')"); ticks(40); assert(run("vs.floats.length")===0,'match over: fades');
run("vs.phase='fight';vs.pt=0;vsFloat(300,300,'x')"); ticks(10); assert(run("vs.floats.length&&vs.floats[0].t")===10,'during the fight it still ages once per tick');
run("leaveVersus('together')"); ticks(3);
// ---- campaign: room over / tally / doors
run("startNewCampaign();level=1;startEncounter('trap')"); ticks(5);
for (const st of ['exitReady','menu']) {
  run("floatTexts=[];floatText(300,300,'+25 XP','#fff',11);dmgNums.push({x:300,y:280,v:12,t:0,big:false,col:'#fff'});gameState='"+st+"';paused=false"); ticks(60);
  assert(run("floatTexts.length")===0,st+': effect text fades');
}
// paused: frozen but not lost
run("gameState='encounter';floatTexts=[];floatText(300,300,'hold','#fff',11);paused=true"); ticks(20);
assert(run("floatTexts.length")===1,'paused: the text waits');
run("paused=false");
// hard limit: 2.5 s of real time, whatever happens
run("globalThis.__realNow=performance.now;globalThis.__fake=performance.now();performance.now=function(){return __fake}");
run("floatTexts=[{x:1,y:1,text:'stuck',col:'#fff',t:0,max:1e9,size:11,w:10,h:10}];dmgNums=[{x:1,y:1,v:1,t:-1e9}]"); ticks(1);
run("__fake+=2000"); ticks(1); assert(run("floatTexts.length")===1,'kept under the limit');
run("__fake+=600"); ticks(1); assert(run("floatTexts.length")===0&&run("dmgNums.length")===0,'removed after 2.5 s even if nothing ages it');
run("paused=true;floatTexts=[{x:1,y:1,text:'p',col:'#fff',t:0,max:1e9}]"); ticks(1); run("__fake+=5000"); ticks(1); run("__fake+=16"); ticks(1);
assert(run("floatTexts.length")===1,'paused time does not count');
run("paused=false;performance.now=__realNow");
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
