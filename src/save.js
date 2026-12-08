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
  let state=fresh(),issue='',previous=null;
  try{const raw=localStorage.getItem(KEY);if(raw){try{state=checked(JSON.parse(raw));}catch(e){previous=raw;issue='原存档无法读取，已保留原文，可在设置中导出。';}}}catch{issue='此浏览器限制本地存储，本局仍可游玩，请手动导出存档。';}
  function write(){
    try{if(previous!==null){localStorage.setItem(KEY+'.recovery',previous);previous=null;}localStorage.setItem(KEY,JSON.stringify(checked(state)));return true;}
    catch{issue='本地保存失败，请在设置中导出存档备份。';return false;}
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
  window.RainSave={KEY,get data(){return state;},get issue(){return issue;},get recovery(){try{return previous||localStorage.getItem(KEY+'.recovery')}catch{return previous}},
    write,finish,begin(){state.run={room:0,results:[]};return write();},
    import(raw){const next=checked(JSON.parse(raw));state=next;issue='';return write();},
    sync(raw){if(!raw)return false;try{state=checked(JSON.parse(raw));return true;}catch{return false;}}};
})();
