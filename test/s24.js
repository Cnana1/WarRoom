const T=require('./lib.js')(require('./files3.js'));
const {run,press,ticks,assert,done}=T;
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(String).join(' ').slice(0,300))};
ticks(3); run("gameState='menu';menuPage='main';settings.cutscenes=false;settings.character='crimson'"); ticks(2);
// every referenced line exists
const missing=run(`(function(){var m=[];CHARACTERS.forEach(function(c){['ult1','ult2','sig1','sig2','win1','win2','low1','lose1','boss1','throw1','start1'].forEach(function(k){if(!VOICE_DUR[c.id+'_'+k])m.push(c.id+'_'+k)})});
 Object.keys(BOSS_VOICE).forEach(function(b){['taunt','rage','die'].forEach(function(k){if(!VOICE_DUR[BOSS_VOICE[b]+'_'+k])m.push(b+k)})});
 Object.keys(VOICE_LINES).forEach(function(k){if(!VOICE_DUR[k])m.push(k)}); return m.join(',')})()`);
assert(missing==='','all voice lines have audio '+missing);
const csMissing=run(`(function(){var m=[],n=0;for(var id in CUTSCENES){CUTSCENES[id].panels.forEach(function(p,i){if(VOICE_DUR['cs_'+id+'_'+i])n++;else m.push(id+i)})}return n+' voiced; unvoiced: '+m.join(',')})()`);
console.log('    cutscenes:',csMissing);
// sayLine basics
run("restartGame();startEncounter('trap');wave.pause=99999"); ticks(3);
assert(run("sayLine('crimson_ult1')")===true&&run('VOX.cur.id')==='crimson_ult1','hero line plays');
assert(run("sayLine('bark_grunt1',enemies[0]||null)")===false,'bark cannot interrupt hero line');
run("VOX.cur.end=0"); ticks(1);
assert(run("sayLine('bark_grunt1',null)")===true,'bark plays when free');
run("VOX.cur.end=0"); ticks(1);
assert(run("sayLine('bark_grunt2',null)")===false,'barks rate-limited');
assert(run("sayLine('crimson_ult2')")===true,'important line interrupts bark');
// ult trigger
run("stopVoice();VOX.queue=[];ultUnlocked=['freeze'];ultSelected='freeze';ultCharge=100;useUltimate()");
assert(/crimson_ult/.test(run("VOX.cur&&VOX.cur.id")),'ultimate says a line ('+run("VOX.cur&&VOX.cur.id")+')');
// signature
run("stopVoice();sigCd=0;for(var i=0;i<20;i++){sigCd=0;stopVoice();useSignature();if(VOX.cur)break;}");
assert(/crimson_sig/.test(run("VOX.cur&&VOX.cur.id")),'signature says a line');
// boss: taunt after intro, rage at half hp, die + hero follow-up
run("stopVoice();enemies=[];var b=makeEnemy('rook',320,240);b.state='chase';globalThis.__b=b"); ticks(1);
assert(run("VOX.cur&&VOX.cur.id")==='rook_taunt','boss taunts when active');
run("VOX.cur.end=0;__b.hp=__b.maxHp*0.4"); ticks(1);
assert(run("VOX.cur&&VOX.cur.id")==='rook_rage','boss rages under half health');
run("killEnemy(__b,true)");
assert(run("VOX.cur&&VOX.cur.id")==='rook_die','boss death line');
run("VOX.cur.end=0"); ticks(1);
assert(run("VOX.cur&&VOX.cur.id")==='crimson_boss1','hero answers after boss death');
// bubble draws and avoids float texts
run("stopVoice();sayLine('crimson_win1');VOX.cur.start-=500;hudFx.titleCard=null;floatTexts=[];"); 
run("drawPlayerHUD()");
const b1=run("JSON.stringify(VOX.bubble)");
assert(!!run("VOX.bubble"),'bubble drawn '+b1);
run("floatTexts=[{x:VOX.bubble.x+VOX.bubble.w/2,y:VOX.bubble.y+VOX.bubble.h,text:'99',col:'#fff',t:0,max:44,size:12,w:VOX.bubble.w,h:VOX.bubble.h+4}];drawPlayerHUD()");
const ok=run("(function(){var b=VOX.bubble,f=floatTexts[0],fr={x:f.x-f.w/2-3,y:f.y-f.h,w:f.w+6,h:f.h+6};return !rectHit(b,fr)})()");
assert(ok,'bubble moves away from damage numbers '+run("JSON.stringify(VOX.bubble)"));
run("settings.subtitles=false;VOX.bubble=null;drawPlayerHUD()");
assert(!run("VOX.bubble"),'bubbles can be turned off');
run("settings.subtitles=true");
// death line
run("stopVoice();playerInvuln=0;playerArmor=0;playerHealth=1;damagePlayer(50)");
assert(run("VOX.cur&&VOX.cur.id")==='crimson_lose1','defeat line');
// cutscene voice
run("stopVoice();settings.cutscenes=true;startCutscene('boss_rook',function(){},{replay:true})"); ticks(2);
assert(run("VOX.cur&&VOX.cur.id")==='cs_boss_rook_0','cutscene panel 0 voiced');
run("cutsceneAdvance();cutsceneAdvance()"); ticks(2);
assert(/cs_boss_rook_/.test(run("VOX.cur&&VOX.cur.id")||'')||run("gameState")!=='cutscene','next panel voiced or scene over ('+run("VOX.cur&&VOX.cur.id")+')');
// tutorial is silent (it has its own coach text)
run("stopVoice();gameMode='tutorial'");
assert(run("sayLine('crimson_win1')")===false,'tutorial lines muted');
run("gameMode='campaign'");
// options page draws, voice settings persist
run("gameState='menu';menuPage='options';paused=false"); ticks(2);
const k=run("menuButtons.map(b=>b.key).join(';')");
assert(/Voices/.test(k)&&/Speech bubbles/.test(k),'options has voice toggles');
assert(errs.length===0,'no errors '+errs.slice(0,3).join(' | '));
console.error=ce; done();
