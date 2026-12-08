// Two browsers: register, befriend, invite, lobby, emote, online duel, back to the lobby.
const {chromium,SHOTS,sleep,assert,api,open,finish}=require('./common');
(async()=>{
  const b=await chromium.launch(); const errs=[];
  const A=await open(b,errs), B=await open(b,errs);
  const n=Date.now()%100000;
  const ra=await api(A,'register',{name:'Ace'+n,pass:'secret12',age13:'1'}), rb=await api(B,'register',{name:'Bee'+n,pass:'secret12',age13:'1'});
  assert(ra.ok&&rb.ok,'register two accounts');
  for(const [p,r] of [[A,ra],[B,rb]]) await p.evaluate(([t,d])=>{finishLogin(d.name,t,'server',d,true);if(typeof closeAuthScreen==='function')closeAuthScreen();introChecked=true;welcomeChecked=true;gameState='menu';menuPage='together';},[r.token,r]);
  await sleep(2500);
  assert(await A.evaluate(()=>net.state)==='on','A online');
  const code=await B.evaluate(()=>net.friendCode);
  await A.evaluate(c=>netSend({t:'friend_add',code:c}),code); await sleep(500);
  await B.evaluate(()=>netSend({t:'friend_accept',name:net.friends[0].name})); await sleep(700);
  assert(await A.evaluate(()=>net.friends.some(f=>f.state==='friend'&&f.status==='online')),'friends + online status');
  await A.evaluate(()=>netSend({t:'lobby_create',char:'crimson'})); await sleep(700);
  await A.evaluate(n=>netSend({t:'invite',name:n}),await B.evaluate(()=>net.name)); await sleep(700);
  assert(await B.evaluate(()=>net.invites.length)===1,'invite arrives');
  await B.evaluate(()=>{var i=net.invites.shift();netSend({t:'lobby_join',code:i.code,char:'ranger'});}); await sleep(1000);
  assert(await A.evaluate(()=>gameState==='versus'&&vs.phase==='lobby'&&net.lobby.members.length===2),'both in the lobby');
  await B.keyboard.down('KeyD'); await sleep(600); await B.keyboard.up('KeyD'); await sleep(300);
  await B.evaluate(()=>{emoteCd=0;useEmote('e:happy')}); await sleep(400);
  assert(await A.evaluate(()=>vs.players[1].emote&&vs.players[1].emote.e==='e:happy'),'emote seen by the other player');
  await B.evaluate(()=>netSend({t:'lobby_me',ready:true})); await sleep(400);
  await A.evaluate(()=>netSend({t:'start'})); await sleep(3500);
  assert(await A.evaluate(()=>vs.phase)!=='lobby'&&await B.evaluate(()=>vs.net)==='guest','online duel started');
  const x0=await A.evaluate(()=>vs.players[1].x);
  await B.keyboard.down('KeyA'); await sleep(800); await B.keyboard.up('KeyA'); await sleep(300);
  assert(x0-await A.evaluate(()=>vs.players[1].x)>20,'guest movement reaches the host');
  for(let i=0;i<6&&await A.evaluate(()=>vs.phase)!=='matchEnd';i++){ await A.evaluate(()=>{if(vs.phase==='fight'){vs.players[1].hp=0;vs.players[1].dead=true;}}); await sleep(2500); }
  await sleep(1500);
  assert(await A.evaluate(()=>vs.phase)==='matchEnd','host wins the match');
  assert(await B.evaluate(()=>vs.phase==='matchEnd'&&!!vs.result&&vs.result.wi===0),'match result reaches the guest');
  await A.screenshot({path:SHOTS+'online_end.png'});
  await A.evaluate(()=>netBackToLobby()); await sleep(1200);
  assert(await B.evaluate(()=>vs&&vs.phase)==='lobby','back to the lobby together');
  await finish(errs,b);
})();
