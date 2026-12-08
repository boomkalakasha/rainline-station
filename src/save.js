(() => {
  'use strict';
  const KEY='rainline.station.save.v1';
  const fresh=()=>({version:1,unlocked:0,run:null,records:[null,null,null],journeys:0,lastTicket:null,
    prefs:{volume:0.45,mute:false,reduced:window.matchMedia('(prefers-reduced-motion: reduce)').matches,touch:false}});
  const integer=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
  function validResult(r){return r&&Number.isFinite(r.time)&&r.time>=0&&r.time<=31536000&&integer(r.damage,10000000)&&integer(r.rescues,10000000)&&typeof r.firstTrain==='boolean';}
  function checked(a){
    if(!a||a.version!==1||!integer(a.unlocked,2)||!integer(a.journeys,10000000)||!Array.isArray(a.records)||a.records.length!==3)throw Error('存档格式或版本不兼容');
    if(!a.prefs||!Number.isFinite(a.prefs.volume)||a.prefs.volume<0||a.prefs.volume>1||['mute','reduced','touch'].some(k=>typeof a.prefs[k]!=='boolean'))throw Error('设置数据不完整');
    if(a.run!==null&&(!a.run||!integer(a.run.room,a.unlocked)||!Array.isArray(a.run.results)||a.run.results.length!==a.run.room||!a.run.results.every(validResult)))throw Error('检查点数据不完整');
    if(a.records.some(r=>r!==null&&(!validResult(r)||!integer(r.wins,10000000)||typeof r.clean!=='boolean'||typeof r.saved!=='boolean')))throw Error('车票数据无效');
    if(a.lastTicket!==null&&(!Array.isArray(a.lastTicket)||a.lastTicket.length!==3||!a.lastTicket.every(validResult)))throw Error('通关票据无效');
    return a;
  }
  const COPY_KEY='rainline.station.coop-solo.v1';
  const COOP_KEY='rainline.station.coop-checkpoint.v1';
  let key=KEY, state=fresh(), issue='', previous=null, roomMemory=null;

  function read(keyName) {
    try { return localStorage.getItem(keyName); }
    catch { return null; }
  }
  function loadSlot(which) {
    const raw=localStorage.getItem(which);
    let next=fresh(), damaged=null;
    if (raw!==null) {
      try { next=checked(JSON.parse(raw)); }
      catch { damaged=raw; }
    } else if (which===COPY_KEY) {
      throw Error('尚未保存联机副本。');
    }
    key=which;
    state=next;
    previous=damaged;
    issue=damaged===null?'':'原存档无法读取，已保留原文，可在设置中导出。';
  }
  try { loadSlot(KEY); }
  catch { issue='此浏览器限制本地存储，本局仍可游玩，请手动导出存档。'; }

  function write(){
    try {
      if(previous!==null){localStorage.setItem(key+'.recovery',previous);previous=null;}
      localStorage.setItem(key,JSON.stringify(checked(state)));
      issue='';
      return true;
    } catch {issue='本地保存失败，请在设置中导出存档备份。';return false;}
  }

  // A station entry carries previous game results only. It is safe to share in a new room.
  function ticket(result,station) {
    if (!validResult(result)) throw Error('车票数据无效');
    return {time:result.time,damage:result.damage,rescues:result.rescues,
      firstTrain:station===2 && result.firstTrain,reservation:station===1 && result.reservation===true};
  }
  function entry(room,results) {
    if (!integer(room,2) || !Array.isArray(results) || results.length!==room) throw Error('站台入口无效');
    return {version:1,room,results:results.map(ticket)};
  }
  function soloEntry() {
    if (state.run) return entry(state.run.room,state.run.results);
    if (state.lastTicket) return entry(2,state.lastTicket.slice(0,2));
    return null;
  }
  function roomRecord(v) {
    if (!v || v.version!==1 || v.entry?.version!==1) throw Error('联机检查点格式无效');
    const base=entry(v.entry.room,v.entry.results);
    if (v.finalTicket!==null && base.room!==2) throw Error('终点车票数据无效');
    return {version:1,entry:base,finalTicket:v.finalTicket===null?null:ticket(v.finalTicket,2)};
  }
  function readRoom() {
    if (roomMemory?.volatile) return roomMemory.value;
    try {
      const raw=localStorage.getItem(COOP_KEY);
      return raw ? roomRecord(JSON.parse(raw)) : null;
    } catch {return roomMemory?.value || null;}
  }
  function fromWorld(world) {
    if (!Array.isArray(world.results) || world.results.length!==world.roomIndex+(world.completed?1:0)) throw Error('房间检查点不完整');
    const base=entry(world.roomIndex,world.results.slice(0,world.roomIndex));
    return roomRecord({version:1,entry:base,finalTicket:world.completed?world.results[2]:null});
  }
  function saveRoom(value) {
    const prepared=roomRecord(value);
    try {
      localStorage.setItem(COOP_KEY,JSON.stringify(prepared));
      roomMemory={value:prepared,volatile:false};
      return true;
    } catch {roomMemory={value:prepared,volatile:true};return false;}
  }
  function importRoomCopy(value) {
    const checkpoint=roomRecord(value);
    const {room,results}=checkpoint.entry;
    const tickets=checkpoint.finalTicket?[...results,checkpoint.finalTicket]:results;
    const next=fresh();
    next.prefs={...state.prefs};
    next.unlocked=room;
    next.run=checkpoint.finalTicket?null:{room,results};
    next.lastTicket=checkpoint.finalTicket?tickets:null;
    next.journeys=checkpoint.finalTicket?1:0;
    tickets.forEach((r,i)=>{next.records[i]={...r,wins:1,clean:r.damage===0,saved:r.rescues>0};});
    const raw=JSON.stringify(checked(next));
    // Commit the copy before changing the active slot, so a failed import leaves both journeys intact.
    try {localStorage.setItem(COPY_KEY,raw);}
    catch {throw Error('本机无法写入联机副本，请释放浏览器存储空间后重试。');}
    state=next;key=COPY_KEY;previous=null;issue='';
  }
  function finish(i,r,practice){
    if(!validResult(r))throw Error('无效结算');
    const old=state.records[i];
    state.records[i]={time:Math.min(r.time,old?.time??Infinity),damage:r.damage,rescues:r.rescues,
      firstTrain:!!(r.firstTrain||old?.firstTrain),wins:(old?.wins||0)+1,clean:r.damage===0||!!old?.clean,saved:r.rescues>0||!!old?.saved};
    if(!practice){const results=[...state.run.results,r];state.unlocked=Math.max(state.unlocked,Math.min(2,i+1));
      if(i===2){state.lastTicket=results;state.journeys++;state.run=null;}else{state.run={room:i+1,results};}}
    return write();
  }
  window.RainSave={get KEY(){return key;},COPY_KEY,get data(){return state;},get issue(){return issue;},
    get inCopy(){return key===COPY_KEY;},get hasCopy(){return key===COPY_KEY || read(COPY_KEY)!==null;},
    get recovery(){return previous||read(key+'.recovery');},
    switchSolo(){loadSlot(key===COPY_KEY?KEY:COPY_KEY);},
    soloEntry,fromWorld,saveRoom,readRoom,importRoomCopy,
    write,finish,begin(){state.run={room:0,results:[]};return write();},
    import(raw){const next=checked(JSON.parse(raw));state=next;issue='';return write();},
    sync(raw){if(!raw)return false;try{state=checked(JSON.parse(raw));return true;}catch{return false;}}};
})();
