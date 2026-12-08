// Step 39: voice chat (WebRTC) - two game instances linked by a fake hub, mocked mic + peer connection
const mk=()=>require('./lib.js')(require('./files3.js'));
const A=mk(); delete require.cache[require.resolve('./lib.js')]; const B=mk();
const {assert,done}=A;
const flush=async()=>{for(let i=0;i<8;i++) await new Promise(r=>setImmediate(r));};
let errs=[]; const ce=console.error; console.error=(...a)=>{errs.push(a.map(String).join(' ').slice(0,300))};
const MOCK=`
globalThis.__mic={denied:false,calls:0,constraints:null};
function FakeTrack(){this.enabled=true;this.stopped=false;this.kind='audio';} FakeTrack.prototype.stop=function(){this.stopped=true};
function MediaStream(tracks){this.tracks=tracks||[new FakeTrack()];} MediaStream.prototype.getTracks=function(){return this.tracks}; MediaStream.prototype.getAudioTracks=function(){return this.tracks};
globalThis.MediaStream=MediaStream;
navigator.mediaDevices={getUserMedia:function(c){__mic.calls++;__mic.constraints=c;return __mic.denied?Promise.reject({name:'NotAllowedError'}):Promise.resolve(new MediaStream())},
  enumerateDevices:function(){return Promise.resolve([{kind:'audioinput',deviceId:'mic1',label:'Desk mic'},{kind:'audioinput',deviceId:'mic2',label:'Headset'},{kind:'videoinput',deviceId:'cam'}])}};
globalThis.__level=0;
function FakeAC(){} FakeAC.prototype.createMediaStreamSource=function(){return{connect:function(){}}};
FakeAC.prototype.createGain=function(){return{gain:{value:1},connect:function(){}}};
FakeAC.prototype.createAnalyser=function(){return{fftSize:512,connect:function(){},getByteTimeDomainData:function(a){for(var i=0;i<a.length;i++)a[i]=128+((i%2?1:-1)*Math.round(__level*127))}}};
FakeAC.prototype.createMediaStreamDestination=function(){return{stream:new MediaStream()}};
vc.ac=new FakeAC();
globalThis.__pcs=[];
function RTCPeerConnection(cfg){this.cfg=cfg;this.tracks=[];this.connectionState='new';this.localDescription=null;this.remoteDescription=null;this.added=[];__pcs.push(this);}
RTCPeerConnection.prototype.addTrack=function(t){this.tracks.push(t)};
RTCPeerConnection.prototype.createOffer=function(){return Promise.resolve({type:'offer',sdp:'OFFER-'+net.name})};
RTCPeerConnection.prototype.createAnswer=function(){return Promise.resolve({type:'answer',sdp:'ANSWER-'+net.name})};
RTCPeerConnection.prototype.setLocalDescription=function(d){var me=this;this.localDescription=d;Promise.resolve().then(function(){me.onicecandidate&&me.onicecandidate({candidate:{toJSON:function(){return{candidate:'cand-'+net.name,sdpMid:'0'}}}})});return Promise.resolve()};
RTCPeerConnection.prototype.setRemoteDescription=function(d){this.remoteDescription=d;return Promise.resolve()};
RTCPeerConnection.prototype.addIceCandidate=function(c){this.added.push(c);return Promise.resolve()};
RTCPeerConnection.prototype.close=function(){this.closed=true;this.connectionState='closed'};
RTCPeerConnection.prototype.fakeConnect=function(){this.connectionState='connected';this.onconnectionstatechange&&this.onconnectionstatechange();this.ontrack&&this.ontrack({track:new FakeTrack(),streams:[new MediaStream()]})};
globalThis.RTCPeerConnection=RTCPeerConnection;
var __ce=document.createElement; document.createElement=function(t){if(t==='audio')return{style:{},setAttribute:function(){},play:function(){return Promise.resolve()},volume:1,muted:false,srcObject:null};return __ce(t)};
globalThis.WebSocket=function(){}; netConnect=function(){};
`;
// hub: relays rtc to the other instance, counts everything
const sent={A:[],B:[]};
function link(me,other,name){
  me.run(MOCK);
  me.sandbox.__deliver=(s)=>{const m=JSON.parse(s);sent[name].push(m);if(m.t==='rtc'&&!hubDown) other.sandbox.__inbox.push({t:'rtc',from:name,d:m.d});};
  me.run("globalThis.__inbox=[];net.ws={send:function(s){__deliver(s)},close:function(){}};netAllowed=function(){return true};PRE_FRAME.unshift(function(){while(__inbox.length)netOnMessage(__inbox.shift())})");
}
let hubDown=false;
link(A,B,'A'); link(B,A,'B');
const L=(n)=>({t:'lobby',code:'ABCD',host:'ana',state:'lobby',cfg:{mode:'duel',arena:0,rounds:3},members:[{name:'ana',host:true,char:'soldier'}].concat(n>1?[{name:'ben',char:'ranger'}]:[])});
(async()=>{
A.ticks(3);B.ticks(3);
A.run("netOnMessage({t:'welcome',name:'ana',friendCode:'AAAA',ice:[{urls:['stun:stun.example:3478']},{urls:['turn:turn.example:3478'],username:'u',credential:'p'}]})");
B.run("netOnMessage({t:'welcome',name:'ben',friendCode:'BBBB',ice:[{urls:['stun:stun.example:3478']}]})");
assert(A.run("net.ice.length")===2,'ICE servers come from the server welcome');
// defaults
assert(A.run("settings.vc.enabled")===false&&A.run("settings.vc.mode")==='ptt','voice chat is OFF by default, push-to-talk mode');
assert(A.run("KEY_ACTIONS.some(a=>a[0]==='talk'&&a[2]==='KeyV')"),'push-to-talk is a remappable key (V)');
// a lobby with one person: nothing happens even when enabled
A.run("settings.vc.enabled=true;saveVc()"); A.run("netOnMessage("+JSON.stringify(L(1))+")"); A.ticks(3); await flush();
assert(A.run("gameState")==='versus'&&A.run("vs.phase")==='lobby','A in the lobby');
assert(A.run("__mic.calls")===0&&A.run("vc.state")==='off','no microphone until a partner is in the lobby');
// partner joins (B has voice off)
A.run("netOnMessage("+JSON.stringify(L(2))+")"); B.run("netOnMessage("+JSON.stringify(L(2))+")");
for(let i=0;i<3;i++){A.ticks(2);B.ticks(2);await flush();}
assert(A.run("__mic.calls")===1,'mic requested once the partner joins');
const c=A.run("__mic.constraints.audio");
assert(c.echoCancellation&&c.noiseSuppression&&c.autoGainControl,'echo cancellation, noise suppression, auto gain');
assert(B.run("__mic.calls")===0,'the partner with voice off never opens a mic');
assert(sent.A.some(m=>m.t==='rtc'&&m.d.k==='ready'),'A announces ready');
assert(sent.B.some(m=>m.t==='rtc'&&m.d.k==='bye'),'B (voice off) answers bye');
assert(A.run("vc.state")==='waiting'&&A.run("__pcs.length")===0,'A waits; no connection to a partner who has voice off');
assert(/Waiting for your partner/.test(A.run("vcStateText()")),'status says waiting for partner');
// B turns voice on
B.run("settings.vc.enabled=true;saveVc()");
for(let i=0;i<5;i++){A.ticks(2);B.ticks(2);await flush();}
assert(B.run("__mic.calls")===1,'B mic on');
assert(A.run("__pcs.length")===1&&B.run("__pcs.length")===1,'one peer connection each');
assert(sent.A.filter(m=>m.t==='rtc'&&m.d.k==='offer').length===1&&sent.B.filter(m=>m.t==='rtc'&&m.d.k==='answer').length===1,'host offers, guest answers');
assert(sent.B.filter(m=>m.t==='rtc'&&m.d.k==='offer').length===0,'the guest never offers');
assert(A.run("__pcs[0].remoteDescription.sdp")==='ANSWER-ben'&&B.run("__pcs[0].remoteDescription.sdp")==='OFFER-ana','SDP exchanged');
assert(A.run("__pcs[0].added.some(c=>c.candidate==='cand-ben')")&&B.run("__pcs[0].added.some(c=>c.candidate==='cand-ana')"),'ICE candidates exchanged');
assert(A.run("__pcs[0].cfg.iceServers[1].urls[0]")==='turn:turn.example:3478','TURN relay passed to the connection');
assert(A.run("__pcs[0].tracks.length")===1,'the mic track is sent');
assert(sent.A.concat(sent.B).filter(m=>m.t==='rtc').every(m=>JSON.stringify(m).length<12000),'signals fit the server size cap');
A.run("__pcs[0].fakeConnect()"); B.run("__pcs[0].fakeConnect()"); A.ticks(2);B.ticks(2);
assert(A.run("vc.state")==='connected'&&B.run("vc.state")==='connected','connected');
assert(A.run("net.toasts.some(t=>/Voice chat connected - hold V to talk/.test(t.text))"),'toast tells you how to talk');
// push to talk
assert(A.run("vc.track.enabled")===false,'push-to-talk: silent until the key is held');
A.press('KeyV'); A.ticks(1);
assert(A.run("vc.track.enabled")===true&&A.run("vc.talking"),'holding V transmits');
A.rel('KeyV'); A.ticks(1);
assert(A.run("vc.track.enabled")===false,'releasing V stops');
A.run("keyBinds={talk:'KeyC'}"); A.press('KeyC'); A.ticks(1);
assert(A.run("vc.track.enabled")===true,'remapped talk key works'); A.rel('KeyC'); A.ticks(1); A.run("keyBinds={}");
global.__pads=[{id:'pad',index:0,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===4,value:i===4?1:0}))}];
A.run("pad.idx=0"); A.ticks(1);
assert(A.run("vc.track.enabled")===true,'holding LB on a controller transmits');
global.__pads=[]; A.run("pad.idx=-1"); A.ticks(1);
assert(A.run("vc.track.enabled")===false,'releasing LB stops');
// V does not leak into the game while talking
A.press('KeyV'); assert(!A.run("playerKeys.reload")&&A.run("vc.pttKey"),'talk key is swallowed'); A.rel('KeyV'); A.ticks(1);
// open mic
A.run("settings.vc.mode='open';saveVc()"); A.ticks(1);
assert(A.run("vc.track.enabled")===true,'open mic transmits without a key');
// mute self
A.run("settings.vc.muteSelf=true;saveVc()"); A.ticks(1);
assert(A.run("vc.track.enabled")===false,'mute myself stops sending even on open mic');
A.run("settings.vc.muteSelf=false;saveVc()");
// volumes
A.run("settings.vc.micVol=0.25;saveVc()"); assert(A.run("vc.gain.gain.value")===0.5,'mic volume drives the gain (50% = normal)');
A.run("settings.vc.micVol=1;saveVc()"); assert(A.run("vc.gain.gain.value")===2,'mic boost up to 200%');
A.run("settings.volMaster=1;settings.vc.partnerVol=0.4;saveVc()"); assert(Math.abs(A.run("vc.el.volume")-0.4)<1e-9,'partner volume');
A.run("settings.volMaster=0.5;saveVc()"); assert(Math.abs(A.run("vc.el.volume")-0.2)<1e-9,'partner volume follows master volume');
A.run("settings.vc.mutePartner=true;saveVc()"); assert(A.run("vc.el.muted")===true,'mute partner');
A.run("settings.vc.mutePartner=false;settings.volMaster=1;saveVc()"); assert(A.run("vc.el.muted")===false,'unmute partner');
const saved=JSON.parse(A.store.warroom_vc); assert(saved.micVol===1&&saved.mode==='open','voice settings persist');
// speaking indicator levels
A.run("globalThis.__level=0.3"); A.ticks(1);
assert(A.run("vc.partnerTalking")===true&&A.run("vc.level")>0.2,'speaking detected (you and partner)');
A.run("settings.vc.mutePartner=true"); A.ticks(1); assert(A.run("vc.partnerTalking")===false,'muted partner shows no speaking'); A.run("settings.vc.mutePartner=false;globalThis.__level=0"); A.ticks(1);
// lobby quick bar
A.run("menuButtons=[];drawLobbyUi()");
const keys=A.run("menuButtons.map(b=>b.key).join(';')");
assert(/Voice: ON/.test(keys)&&/Open mic/.test(keys)&&/Mute me/.test(keys)&&/Mute partner/.test(keys),'lobby voice bar: toggle, mode, mutes');
A.run("menuButtons.find(b=>/^Mute partner/.test(b.key)).onClick()"); assert(A.run("settings.vc.mutePartner")===true,'lobby mute partner button'); A.run("settings.vc.mutePartner=false;saveVc()");
// during the match the track stays connected; drawVsPlayer draws without errors
A.run("vs.players.forEach(function(p){drawVsPlayer(p)})");
// partner leaves voice: bye closes the connection, A waits again
B.run("settings.vc.enabled=false;saveVc()");
for(let i=0;i<3;i++){A.ticks(2);B.ticks(2);await flush();}
assert(B.run("vc.state")==='off'&&B.run("vc.raw")===null,'B turned voice off: mic released');
assert(A.run("__pcs[0].closed")===true&&A.run("vc.state")==='waiting','A hears bye, closes, waits');
// B back on: reconnects with a fresh connection
B.run("settings.vc.enabled=true;saveVc()");
for(let i=0;i<5;i++){A.ticks(2);B.ticks(2);await flush();}
assert(A.run("__pcs.length")===2&&A.run("__pcs[1].remoteDescription&&__pcs[1].remoteDescription.sdp")==='ANSWER-ben','reconnects after the partner turns voice back on');
// leaving the lobby ends voice and frees the mic
A.run("leaveVersus('together')"); for(let i=0;i<3;i++){A.ticks(2);B.ticks(2);await flush();}
assert(A.run("vc.state")==='off'&&A.run("vc.raw")===null&&A.run("__pcs[1].closed"),'leaving the lobby closes voice and the mic');
// denied microphone
const C=(delete require.cache[require.resolve('./lib.js')],mk()); C.run(MOCK);
C.run("__mic.denied=true;netOnMessage({t:'welcome',name:'ana',friendCode:'A'});settings.vc.enabled=true;net.ws={send:function(){},close:function(){}};netAllowed=function(){return true}");
C.run("netOnMessage("+JSON.stringify(L(2))+")"); C.ticks(3); await flush(); C.ticks(2);
assert(C.run("vc.state")==='denied'&&/blocked/.test(C.run("vcStateText()")),'blocked microphone is explained');
C.ticks(5); await flush(); assert(C.run("__mic.calls")===1,'does not nag for the mic again');
// unsupported browser
C.run("globalThis.__rt=RTCPeerConnection;RTCPeerConnection=undefined"); assert(C.run("vcSupported()")===false&&/isn't supported/.test(C.run("vcStateText()")),'unsupported browsers are told'); C.run("RTCPeerConnection=__rt");
// options page
A.run("gameState='menu';menuPage='options';menuButtons=[]"); A.ticks(2);
assert(/Voice chat/.test(A.run("menuButtons.map(b=>b.key).join(';')")),'Options has Voice chat');
A.run("menuButtons.find(b=>/^Voice chat/.test(b.key)).onClick()"); A.ticks(2);
assert(A.run("menuPage")==='voicechat','opens the voice chat page');
const vk=A.run("menuButtons.map(b=>b.key).join(';')");
assert(/Voice chat: ON/.test(vk)&&/Push to talk/.test(vk)&&/Open mic/.test(vk)&&/Mute myself/.test(vk)&&/Mute my partner/.test(vk)&&/Test my mic/.test(vk)&&/Device:/.test(vk),'voice page: toggle, modes, mutes, device, test');
assert(A.run("uiSliders.length")>=2||A.run("typeof uiHot!=='undefined'&&uiHot.filter(h=>/^slider\\|vc/.test(h.key)).length")>=2,'mic + partner volume sliders');
A.run("menuButtons.find(b=>/^Test my mic/.test(b.key)).onClick()"); A.ticks(1); await flush(); A.run("globalThis.__level=0.1"); A.ticks(2);
assert(A.run("vc.preview")&&A.run("vc.raw")!==null&&A.run("vc.level")>0.05,'mic test shows a live level outside a lobby');
A.ticks(2); await flush();
A.run("menuButtons.find(b=>/^Device:/.test(b.key)).onClick()"); A.ticks(1); await flush();
assert(A.run("settings.vc.device")==='mic1'&&A.run("__mic.constraints.audio.deviceId.exact")==='mic1','device button cycles microphones and reopens the chosen one');
A.run("menuButtons.find(b=>/^Device:/.test(b.key)).onClick()"); await flush(); A.run("menuButtons.find(b=>/^Device:/.test(b.key)).onClick()"); await flush();
assert(A.run("settings.vc.device")==='','cycles back to system default');
A.ticks(1); A.run("menuButtons.find(b=>/^Stop mic test/.test(b.key)).onClick()"); A.ticks(1);
assert(!A.run("vc.preview")&&A.run("vc.raw")===null,'stopping the test releases the mic');
A.run("keyCapture=null;menuButtons.find(b=>/^V  \\/  LB/.test(b.key)).onClick()"); assert(A.run("keyCapture")==='talk','talk key can be remapped from the voice page'); A.press('KeyX'); assert(A.run("keyFor('talk')")==='KeyX','talk remapped to X');
// controls page still fits with the extra key
A.run("menuPage='controls';menuButtons=[]"); A.ticks(1);
const rows=A.run("menuButtons.filter(b=>b.y>100&&b.y<438&&b.x<380).map(b=>b.y+b.h)"); assert(Math.max(...rows)<=438,'controls page rows fit above Reset ('+Math.max(...rows)+')');
console.error=ce; assert(errs.length===0,'no console errors '+errs.slice(0,3).join(' | '));
done();
})();
