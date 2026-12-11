(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const embedded = parent !== window;
 if (embedded) document.documentElement.classList.add('embedded');
 const home=$('home'),play=$('play'),dlg=$('modal'),panel=$('modal-content'),save=RainSave,audio=RainSound;
 const names=['Goldie','Bailey','Boss'],badges=['collar','glasses','phones'],roles=['金项圈 · 横扫','墨镜 · 滑铲','红耳机 · 声浪'];
 const displayTime=n=>{const t=Math.max(0,Math.floor(n||0));return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');};
 const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
 const TUT_KEY='rainline.station.tutorial.v1';
 let sim=null,render,mode='home',dialogName='',practice=false,selectedRoom=0,commandCat=0,tabFromKey=false,last=0,debt=0,lastHud=0,toastUntil=0,flashTimer=0,summary=null,lastCampaign=[],celebrateTime=0,transitionTimer=0;
 let held={},pendingImport=null,focusBefore=null;const sources=new Map();
 const isTouch=()=>matchMedia('(pointer:coarse)').matches||save.data.prefs.touch;
 const isReduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||save.data.prefs.reduced;
 const tutorialDone=()=>{try{return localStorage.getItem(TUT_KEY)==='1';}catch{return false;}};
 const markTutorialDone=()=>{try{localStorage.setItem(TUT_KEY,'1');}catch{}};
 const text=(id,str)=>{if($(id).textContent!==str)$(id).textContent=str;};
 function notify(s){
  if(dlg.open){let note=panel.querySelector('.dialog-notice');if(!note){note=document.createElement('p');note.className='dialog-notice';note.setAttribute('role','status');panel.append(note);}note.textContent=s;return;}
  clearTimeout(flashTimer);text('alert',s);$('alert').classList.add('on');flashTimer=setTimeout(()=>$('alert').classList.remove('on'),3700);
 }
 function toast(s){if(typeof s!=='string'||!s)return;text('toast',s);$('toast').classList.add('on');toastUntil=performance.now()+3000;}
 let soloJoy=null;
 function clearInput(){held={};sources.clear();debt=0;if(soloJoy)soloJoy.reset();$('touch').querySelectorAll('.act-pad .is-on').forEach(b=>b.classList.remove('is-on'));}
 function input(k,id,on){if(on)sources.set(id,k);else sources.delete(id);held[k]=[...sources.values()].includes(k);}
 function dismiss(){dialogName='';tabFromKey=false;if(dlg.open)dlg.close();clearInput();if(mode==='home'&&focusBefore?.isConnected)focusBefore.focus({preventScroll:true});
  if(mode==='play')$('game').focus({preventScroll:true});}
 function open(name,title,inner,{locked=false,kicker=''}={}){
   if(!dlg.open)focusBefore=document.activeElement;
   clearInput();dialogName=name;
   panel.innerHTML=(kicker?'<small class="eyebrow">'+kicker+'</small>':'')+'<h2 id="modal-title">'+title+'</h2>'+inner;
   $('dismiss').hidden=locked;if(!dlg.open)dlg.showModal();dlg.scrollTop=0;
   const f=panel.querySelector('[data-focus],button,input');(f||$('dismiss')).focus({preventScroll:true});
 }
 function button(action,title,style='secondary'){return '<button type="button" data-act="'+action+'" class="'+style+'">'+title+'</button>';}
 function menu(){clearTimeout(transitionTimer);$('stage-transition').hidden=true;$('tutorial-bar').hidden=true;$('skip-tutorial').hidden=true;dismiss();sim=null;mode='home';practice=false;home.hidden=false;play.hidden=true;document.body.classList.remove('in-game');applyPrefs();refreshHome();$('start').focus({preventScroll:true});window.dispatchEvent(new Event('rainline:home-refresh'));}
 function refreshHome(){const d=save.data;
   $('start').innerHTML=(d.run?'继续行动':d.journeys?'再次出发':'开始行动')+' '+icon('arrow');
   const note=d.run?'检查点 · '+RainLevels[d.run.room].title:d.journeys?'已送达 '+d.journeys+' 次完整广播':'';
   text('resume-note',save.inCopy?'联机副本 · '+(note||'新行程'):note);
   $('slot-switch').hidden=!save.hasCopy;
   text('slot-switch',save.inCopy?'切回单人原档':'切到联机副本');
 }
 function applyPrefs(){document.body.classList.toggle('touch-on',isTouch());audio.settings();if(mode==='home')window.dispatchEvent(new Event('rainline:home-refresh'));}
 function loadRoom(i,replay=false){clearTimeout(transitionTimer);$('stage-transition').hidden=true;dismiss();selectedRoom=i;practice=replay;summary=null;celebrateTime=0;mode='play';home.hidden=true;play.hidden=false;document.body.classList.add('in-game');
   if(!render)render=new RainRenderer($('game'));
   sim=new RainGame(i,onGameEvent);if(i===2&&!practice&&save.data.run?.results?.[1]?.reservation)sim.setTrainBonus(9);last=performance.now();debt=0;toastUntil=0;$('toast').classList.remove('on');
   const isTut=i===-1;$('skip-tutorial').hidden=!isTut;
   text('room-count',isTut?'启程教学 · 00/03':(replay?'重游 · ':'维修车站 · ')+(i+1)+'/3');text('room-name',sim.level.title);hud();render.draw(sim,0,{reducedMotion:isReduced(),touch:isTouch()});
   const stepsHtml=(sim.level.walkthrough||[]).map((w,idx)=>'<div class="brief-step"><b>'+(idx+1)+'</b><span>'+w.text+'</span></div>').join('');
   const acts=isTut
     ?button('go','进入教学站　→','primary')+button('skip-tutorial','跳过教学，直接第一站')+button('home','主菜单')
     :button('go','进入站台　→','primary')+button('home','主菜单');
   open('briefing',sim.level.title,'<p>'+sim.level.objective+'</p><div class="controls-box">'+(isTut?stepsHtml:roomTips[i][0])+'</div><div class="actions">'+acts+'</div>',{locked:true,kicker:(isTut?'热身教学 / 00':(replay?'重游':'行动')+' / 0'+(i+1))});
 }
 function transitionToRoom(nextIndex){
   clearTimeout(transitionTimer);dismiss();
   const target=RainLevels[nextIndex];if(!target){menu();return;}
   mode='transition';home.hidden=true;play.hidden=false;document.body.classList.add('in-game');
   $('skip-tutorial').hidden=true;$('tutorial-bar').hidden=true;
   audio.play('depart');
   const tr=$('stage-transition');
   tr.querySelectorAll('.tr-step').forEach(node=>{const st=Number(node.dataset.st);node.classList.toggle('done',st<nextIndex);node.classList.toggle('cur',st===nextIndex);});
   text('tr-kicker',nextIndex===0?'教学完成 · 即将进站 STATION 01':'下一站 · STATION 0'+(nextIndex+1));
   text('tr-title',target.title);text('tr-sub',target.objective);
   tr.hidden=false;
   transitionTimer=setTimeout(()=>{if(mode==='transition')loadRoom(nextIndex,false);},isReduced()?140:1050);
 }
 function start(){audio.wake();if(window.RainMobile)RainMobile.autoFullscreen();const fresh=!save.data.run&&save.data.journeys===0;if(!save.data.run&&!save.begin())notify(save.issue);if(fresh&&!tutorialDone()&&window.RainTutorial)loadRoom(-1);else loadRoom(save.data.run.room);}
 function finishCelebration(){
   if(mode!=='celebrate')return;
   if(selectedRoom===-1){transitionToRoom(0);return;}
   mode='result';result();
 }
 function onGameEvent(name,payload){
   if(name==='sound'){audio.play(typeof payload==='string'?payload:'hit');return;}
   if(name==='notice'){toast(payload);return;}
   if(name==='wipe'){clearInput();toast('队伍重新集结，房间已复位。');return;}
   if(name!=='clear'||mode!=='play'||summary)return;
   if(selectedRoom===-1){
     markTutorialDone();
     summary={time:Number(payload.time),damage:payload.damage|0,rescues:payload.rescues|0,firstTrain:false,reservation:false};
     mode='celebrate';celebrateTime=0;clearInput();
     return;
   }
   const r={time:Number(payload.time),damage:payload.damage|0,rescues:payload.rescues|0,firstTrain:selectedRoom===2&&!!payload.firstTrain,reservation:payload.reservation===true};
   summary=r;if(!practice)lastCampaign=[...save.data.run.results,r];
   if(!save.finish(selectedRoom,r,practice))notify(save.issue);
   mode='celebrate';celebrateTime=0;clearInput();
 }
 function result(){
  const isEnd=selectedRoom===2&&!practice,rs=isEnd?lastCampaign:[summary];
  const sum=(k)=>rs.reduce((a,r)=>a+r[k],0);
  const r=summary;
  let badgesHtml='';if(sum('damage')===0)badgesHtml+='<span class="medal">全员无伤</span>';if(r.firstTrain)badgesHtml+='<span class="medal">赶上首班</span>';if(sum('rescues')>0)badgesHtml+='<span class="medal">一个也没落下</span>';
  const narrative=isEnd?'三枚爪印落在同一张票上。Boss 接通缆车的电台上行线路，被截断的后半句终于响遍雨街：「末班维修车仍在接应。请从西侧雨棚上车。」':'芯片与三只猫均已抵达，本次成绩已记入车票夹。';
  open('result',isEnd?'全线广播已送达':'站台通行票','<p>'+narrative+'</p><div class="result-grid"><div><small>用时</small><strong>'+displayTime(sum('time'))+'</strong></div><div><small>受伤</small><strong>'+sum('damage')+'</strong></div><div><small>救援</small><strong>'+sum('rescues')+'</strong></div></div>'+badgesHtml+'<div class="actions">'+(isEnd||practice?button('home','返回主菜单','primary'):button('next','下一站　→','primary'))+button('tickets','查看车票')+'</div>',{locked:true,kicker:isEnd?'维修车站 / 全程车票':RainLevels[selectedRoom].title});
 }
 function hud(){if(!sim)return;
  const modes={follow:'跟随',wait:'留守',brace:'接招'};sim.cats.forEach((c,i)=>{
   const el=$('cat'+i);el.setAttribute('aria-pressed',String(i===sim.active));const carry=sim.chip.carrier===i;
   const hp=Math.max(0,Math.min(3,c.hp|0));const meta=(c.hp<=0?'待救':modes[c.mode]||'行动')+(carry?' · 芯片':'');
   const state='♥'.repeat(hp)+'♡'.repeat(3-hp);
   if(el.dataset.state!==state+meta){el.dataset.state=state+meta;el.querySelector('small').innerHTML='<span class="lives">'+state+'</span> '+meta;}
   el.setAttribute('aria-label',names[i]+'，'+hp+'颗心，'+meta+'，切换角色');
  });
  text('context',sim.prompt||'');$('context').hidden=!sim.prompt;
  $('trainbar').hidden=selectedRoom!==2;
  if(selectedRoom===2)text('trainbar',sim.firstTrain?'首班发车　'+displayTime(Math.ceil(sim.trainLeft)):'下一班 · 等候登车');
  const touch=isTouch();
  const tutBar=$('tutorial-bar');
  if(sim.isTutorial){
    tutBar.hidden=false;
    const labels=touch?['摇杆+跳','点 Boss','点「接」','点击过桥','点互动']:['移动跳跃','3 选 Boss','K 接招','1 → J 送过桥','E 领猫条'];
    const sig=sim.tutorialStep+':'+sim.cleared+':'+(touch?1:0);
    if(tutBar.dataset.sig!==sig){
      tutBar.dataset.sig=sig;
      tutBar.innerHTML=labels.map((lbl,idx)=>{
        const done=sim.tutorialStep>idx||sim.cleared;
        const cur=!done&&sim.tutorialStep===idx;
        return '<span class="'+(done?'done':cur?'cur':'')+'">'+(done?'✓ ':(idx+1)+'. ')+lbl+'</span>';
      }).join('');
    }
  }else tutBar.hidden=true;
  const touchTutObj=['步骤 1/5：拖动左摇杆移动，点「跳」热身','步骤 2/5：点下方「3 Boss」头像切换到 Boss','步骤 3/5：确认 Boss 面向左后，点「接」站稳接招','步骤 4/5：点「1 Goldie」头像，点「击」送 Boss 落上踏板','步骤 5/5：桥已放下！带三只猫和芯片到右侧出口点「互动」领猫条'];
  const goalStr=sim.isTutorial&&touch?touchTutObj[Math.min(4,sim.tutorialStep|0)]:(sim.goalText||sim.level.objective);
  showBeat();text('objective',goalStr);text('clock',displayTime(sim.time));
 }
 function showBeat(){const el=document.getElementById('rhythm');el.hidden=sim.active!==2;if(!el.hidden)el.dataset.beat=String(Math.floor(sim.time/.56)%3);}
 function act(a,k){if(mode==='play'&&!dlg.open&&sim){sim.action(a,k);hud();}}
 function renderFrame(now){
  const dt=Math.max(0,Math.min(.1,(now-(last||now))/1000));last=now;
  const active=mode==='play'&&!dlg.open&&!document.hidden&&(!embedded||document.hasFocus());
  if(mode==='celebrate'&&sim){
    if(!dlg.open&&!document.hidden){
      celebrateTime+=dt;
      render.draw(sim,sim.time+celebrateTime,{reducedMotion:isReduced(),touch:isTouch(),celebrating:true,celebrateTime});
      if(celebrateTime>=(isReduced()?.22:1.75))finishCelebration();
    }
    debt=0;
  }else if(active&&sim){debt+=dt;while(debt>=1/60&&mode==='play'&&!dlg.open){sim.step(1/60,held);debt-=1/60;}if(now-lastHud>80){hud();lastHud=now;}
   render.draw(sim,sim.time,{reducedMotion:isReduced(),touch:isTouch()});}
  else debt=0;
  audio.tick(dt,active);
  if(toastUntil&&now>toastUntil){$('toast').classList.remove('on');toastUntil=0;}
  requestAnimationFrame(renderFrame);
 }
 const roomTips=[
 ['第一棒：按 3 选起点右侧的 Boss，按 K 面对 Goldie 接招。按 1 切回 Goldie，再按 J 横扫。触屏可用头像以及「接」「击」键。','用 1/2/3 选接收者，移动调整朝向，K 压低身体。切换后接招仍保持。','等桥板固定，再把队友和芯片带到出口，按 E。'],
 ['检票通道有两条路线。Bailey 擅长贴地滑过低处，也能借同伴一击跃向高台。','先检查低槽的手闸和高处抓点，再决定走维修通道还是检修梯。','白漆檐口可以抓取，已开启的通路可供另外两只猫通过。'],
 ['月台要同时压住两块板。让 Boss 站中间，两侧同伴分别面向它接招。','按 Tab 暂停布置。Boss 的声浪会向两侧推动范围内目标。也可以用配重代替猫。','错过首班仍可过关。桥锁定后让三只猫和芯片一起登车。']
 ];
 function help(){const inGame=mode==='play';
  open('help','操作手册','<p>一爪可以误伤，也可以把伙伴送上另一侧。先让接收者站稳，面对来击方向按 K，再换猫出招。</p><div class="rows">'+[
   ['移动 / 跳跃','← → 或 A D 移动，空格跳跃。Shift 短扑；触屏支持左悬浮摇杆、右弧形按键及右上全屏切换。'],['换猫 / 布置','1、2、3 换猫；按住 Tab 布置指令，松开继续。触屏轻点头像换猫，长按布置。'],['J · 重击','Goldie 蓄力横扫，Bailey 滑铲，Boss 发出声浪。站错方向仍会受伤。'],['K · 接招','面朝队友按一次进入，站定等待下一击；再按一次取消。'],['E · 互动','使用机关、拾取或交接芯片，到出口登车。Bailey 可在檐边接应低处的同伴。靠近倒地同伴长按 E 救援。'],['Esc · 暂停','暂停菜单可查看详细提示、重新开始本房或回主菜单。']
  ].map(row=>'<div class="row"><b>'+row[0]+'</b><span>'+row[1]+'</span></div>').join('')+'</div><div class="actions">'+button(inGame?'pause':'close','返回','primary')+'</div>');
 }
 function pause(){if(mode!=='play')return;const lvl=sim?.level||RainLevels[selectedRoom];open('pause','行动暂停','<p>'+lvl.title+(selectedRoom===-1?' · 热身教学关卡':' · 检查点存于房间入口。回主菜单后可从入口再进。')+'</p><div class="actions">'+button('go','继续行动','primary')+button('tips','通关提示')+button('help','操作手册')+button('prefs','设置与存档')+button('reset?','重试本房')+(selectedRoom===-1?button('skip-tutorial','跳过教学'):'')+button('home','返回主菜单')+'</div>');}
 function stepDone(id){
  if(!sim)return false;
  if(sim.isTutorial)return ({move:sim.tutorialStep>=1,switch:sim.tutorialStep>=2,brace:sim.tutorialStep>=3,relay:sim.tutorialStep>=4,treat:sim.cleared})[id]||false;
  if(['brace','launch','route','lever','duet','wave'].includes(id))return !!sim.gates.bridge;
  return id==='exit'?!!sim.cleared:false;
 }
 function hints(){
  const lvl=sim?.level||RainLevels[selectedRoom]||RainLevels[0];
  let firstPending=true;
  const steps=(lvl.walkthrough||[]).map((w,i)=>{
    const done=stepDone(w.id),cur=!done&&firstPending;if(cur)firstPending=false;
    return '<div class="brief-step hint-step"><b class="'+(done?'done':cur?'cur':'')+'">'+(done?'✓':(i+1))+'</b><span>'+w.text+'</span></div>';
  }).join('');
  const extra=selectedRoom>=0&&roomTips[selectedRoom]?'<div class="rows">'+roomTips[selectedRoom].map((s,i)=>'<div class="row"><b>提示 '+(i+1)+'</b><span>'+s+'</span></div>').join('')+'</div>':'';
  open('hint',lvl.title+' · 通关提示','<div class="controls-box">'+steps+'</div>'+extra+'<p>'+lvl.hint+'</p>'+button('go','回到游戏','primary'));
 }
 function tactical(i=sim.active,fromKey=false){if(mode!=='play')return;commandCat=i;
  open('command','战术指令','<div class="inline-crew">'+names.map((x,n)=>'<button class="'+(n===i?'active':'')+'" data-act="cmdcat'+n+'">'+x+'</button>').join('')+'</div><p>'+roles[i]+'。先选同伴，再布置站位；当前操控角色保持不变。</p><div class="chips">'+button('cmd-wait','原地留守')+button('cmd-follow','跟随')+button('cmd-braceLeft','面朝左接招')+button('cmd-braceRight','面朝右接招')+button('regroup','全员跟随')+'</div><div class="actions">'+button('go','继续行动','primary')+'</div>');tabFromKey=fromKey;
 }
 function tickets(){
  const d=save.data;
  open('tickets','车票夹','<p>已完成全线广播 '+d.journeys+' 次。通关后可重游已解锁的站台，刷新个人纪录。</p>'+
   RainLevels.map((l,i)=>{const r=d.records[i];return '<div class="record"><strong>0'+(i+1)+'　'+l.title+'</strong><small>'+(r?'最快 '+displayTime(r.time)+' · 完成 '+r.wins+' 次'+(r.clean?' · 全员无伤':'')+(r.firstTrain?' · 赶上首班':'')+(r.saved?' · 成功救援':''):i<=d.unlocked?'站台已开放':'完成上一站后开放')+'</small>'+(i<=d.unlocked&&mode!=='play'?button('replay'+i,'重游此站'): '')+'</div>';}).join('')+'<div class="actions">'+button(mode==='result'?'result':'close','返回','primary')+'</div>');
 }
 function prefs(){const p=save.data.prefs;
  open('prefs','设置与存档','<label class="setting">音量 <input type="range" id="volume" min="0" max="100" value="'+Math.round(p.volume*100)+'"></label>'+
   [['mute','静音'],['reduced','减少动态效果'],['touch','始终显示触屏按键']].map(([k,s])=>'<label class="setting">'+s+'<input id="setting-'+k+'" type="checkbox" '+(p[k]?'checked':'')+'></label>').join('')+
   '<p>进度在本机浏览器中保存。换设备、移动离线文件或清理浏览器前，可导出 JSON 备份。</p>'+(save.issue?'<p id="storage-warning">'+save.issue+'</p>':'')+
   '<div class="actions">'+button('export','导出存档')+button('import','导入存档')+(save.recovery?button('recovery','导出原始备份'):'')+(save.data.run?button('new?','从第一站重开'):'')+button(mode==='play'?'pause':'close','返回','primary')+'</div>');
 }
 function downfile(data,name){const url=URL.createObjectURL(new Blob([data],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
 function handle(a){
  audio.wake();audio.play('click');
  if(a==='go'||a==='close'){if(mode==='result'){result();return;}if(a==='go'&&mode==='play'&&window.RainMobile)RainMobile.autoFullscreen();dismiss();return;}
  if(a==='home'){menu();return;}
  if(a==='pause'){pause();return;}if(a==='help'){help();return;}if(a==='prefs'){prefs();return;}if(a==='tickets'){tickets();return;}if(a==='result'){result();return;}if(a==='tips'){hints();return;}
  if(a==='next'){if(save.data.run)transitionToRoom(save.data.run.room);else menu();return;}
  if(a==='skip-tutorial'){if(window.RainMobile)RainMobile.autoFullscreen();markTutorialDone();if(!save.data.run&&!save.begin())notify(save.issue);transitionToRoom(0);return;}
  if(a==='new?'){open('new-confirm','从第一站重新出发？','<p>当前行程的入口检查点会被替换。车票、最快纪录和已解锁的站台保留。</p><div class="actions">'+button('prefs','取消','primary')+button('new','重新出发','danger')+'</div>');return;}
  if(a==='new'){if(window.RainMobile)RainMobile.autoFullscreen();if(!save.begin())notify(save.issue);loadRoom(0);return;}
  if(a==='reset?'){open('confirm','重新开始本房？','<p>三只猫、芯片和机关将回到入房状态，已完成的站台和车票保留。</p><div class="actions">'+button('pause','返回','primary')+button('reset','重试本房','danger')+'</div>');return;}
  if(a==='reset'){sim.reset();dismiss();hud();toast(selectedRoom===-1?'已回到教学站起点。':'已回到房间入口。');return;}
  if(a.startsWith('replay')){if(window.RainMobile)RainMobile.autoFullscreen();loadRoom(Number(a.slice(-1)),true);return;}
  if(a.startsWith('cmdcat')){const keep=tabFromKey;tactical(Number(a.slice(-1)),keep);return;}
  if(a==='regroup'){sim.action('regroup');dismiss();hud();return;}
  if(a.startsWith('cmd-')){sim.action('command',{cat:commandCat,order:a.slice(4)});dismiss();hud();return;}
  if(a==='export'){downfile(JSON.stringify(save.data,null,2),'雨线三猫-存档.json');return;}
  if(a==='recovery'){downfile(save.recovery||'','雨线三猫-原始存档.json');return;}
  if(a==='import'){$('load-file').value='';$('load-file').click();return;}
  if(a==='accept-import'){try{save.import(pendingImport);menu();notify(save.issue||'已恢复备份中的进度。');}catch(e){prefs();notify(e.message);}pendingImport=null;}
 }
 panel.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b)handle(b.dataset.act);});
 panel.addEventListener('input',e=>{const id=e.target.id,p=save.data.prefs;if(id==='volume')p.volume=Number(e.target.value)/100;else if(id.startsWith('setting-'))p[id.slice(8)]=e.target.checked;else return;applyPrefs();save.write();});
 $('load-file').onchange=async e=>{const f=e.target.files[0];if(!f)return;if(f.size>100000){notify('存档文件过大。');return;}
  try{pendingImport=await f.text();JSON.parse(pendingImport);open('import-confirm','恢复这个存档？','<p>确认后将采用备份中的站台、纪录和设置，并返回主菜单。</p><div class="actions">'+button('prefs','取消','primary')+button('accept-import','恢复备份')+'</div>');}catch{notify('无法读取该 JSON 文件。');}};
 function back(){if(dialogName==='briefing'||dialogName==='result')return;if(mode==='result'){result();return;}if(mode==='play'&&['prefs','help','confirm'].includes(dialogName)){pause();return;}dismiss();}
 $('dismiss').onclick=back;dlg.addEventListener('cancel',e=>{e.preventDefault();back();});
 $('slot-switch').onclick=()=>{
   try {save.switchSolo();menu();} catch {notify('暂时无法读取这个单人档。');}
 };
 window.addEventListener('rainline:copy-open',()=>{
   menu();
   if(save.data.run) start(); else tickets();
 });
 window.addEventListener('rainline:home-refresh',refreshHome);
 $('start').onclick=start;$('tutorial-btn').onclick=()=>{audio.wake();if(window.RainMobile)RainMobile.autoFullscreen();loadRoom(-1);};$('manual').onclick=help;$('tickets').onclick=tickets;$('prefs').onclick=prefs;$('pause').onclick=pause;$('plan').onclick=()=>tactical();$('hint').onclick=hints;$('hint-top').onclick=hints;$('skip-tutorial').onclick=()=>{if(window.RainMobile)RainMobile.autoFullscreen();markTutorialDone();if(!save.data.run&&!save.begin())notify(save.issue);transitionToRoom(0);};
 $('game').addEventListener('pointerdown',()=>{if(mode==='celebrate')finishCelebration();else if(mode==='play'&&!dlg.open)$('game').focus({preventScroll:true});});
 const bindings={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',Space:'jump',KeyJ:'attack',KeyK:'brace',KeyE:'interact',ShiftLeft:'dash',ShiftRight:'dash'};
 window.addEventListener('keydown',e=>{
   if(e.altKey||e.ctrlKey||e.metaKey)return;
   if(mode==='celebrate'&&(e.code==='Space'||e.code==='Enter')){e.preventDefault();finishCelebration();return;}
   if(mode!=='play')return;
   if(dlg.open){if(dialogName==='command'&&e.code==='Tab'&&tabFromKey){e.preventDefault();}return;}
   if(embedded && (e.code==='Tab' || document.activeElement!==$('game')))return;
   if(embedded && e.code==='KeyT'){e.preventDefault();if(!e.repeat)tactical();return;}
   if(e.code==='Escape'){e.preventDefault();pause();return;}
   if(e.code==='Tab'){e.preventDefault();if(!e.repeat)tactical(sim.active,true);return;}
   if(/^(Digit|Numpad)[123]$/.test(e.code)){e.preventDefault();if(!e.repeat)act('switch',Number(e.code.slice(-1))-1);return;}
   const k=bindings[e.code];if(!k)return;e.preventDefault();if(e.repeat)return;
   audio.wake();input(k,e.code,true);if(['jump','brace','interact','attack','dash'].includes(k))act(k);
 });
 window.addEventListener('keyup',e=>{if(e.code==='Tab'&&tabFromKey){e.preventDefault();dismiss();return;}const k=bindings[e.code];if(k)input(k,e.code,false);});
 function stopIfAway(){clearInput();if(!embedded&&mode==='play'&&!dlg.open){pause();}}
 window.addEventListener('blur',stopIfAway);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopIfAway();});
 window.addEventListener('storage',e=>{if(e.key===save.COPY_KEY && e.key!==save.KEY){refreshHome();return;}if(e.key===save.KEY&&save.sync(e.newValue)){if(!$('online').hidden){refreshHome();return;}menu();notify('已载入另一窗口保存的进度。');}});
 for(let i=0;i<3;i++){
  const b=document.createElement('button');b.id='cat'+i;b.className='catcard';b.innerHTML=icon(badges[i])+'<b>'+(i+1)+'　'+names[i]+'</b><small></small>';let timer,opened=false;
  b.onpointerdown=e=>{opened=false;if(e.pointerType!=='mouse')timer=setTimeout(()=>{opened=true;tactical(i);},480);};
  for(const ev of ['pointerup','pointercancel','pointerleave'])b.addEventListener(ev,()=>clearTimeout(timer));
  b.onclick=()=>{if(!opened){act('switch',i);if(mode==='play'&&!dlg.open)$('game').focus({preventScroll:true});}opened=false;};$('crew').append(b);
 }
 if(window.RainMobile)soloJoy=RainMobile.bindJoystick($('solo-joy'),{
  allowDown:false,
  onStart:()=>{if(mode!=='play'||dlg.open)return false;audio.wake();$('game').focus({preventScroll:true});return true;},
  onChange:(k,on)=>input(k,'joy-'+k,on)
 });
 $('touch').querySelectorAll('.act-pad [data-key]').forEach(b=>{
  const k=b.dataset.key;
  const off=e=>{b.classList.remove('is-on');input(k,e.pointerId,false);};
  b.onpointerdown=e=>{e.preventDefault();if(mode!=='play'||dlg.open)return;audio.wake();try{b.setPointerCapture(e.pointerId);}catch(_){}b.classList.add('is-on');input(k,e.pointerId,true);act(k);};
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,off);
 });
 window.addEventListener('error',e=>{console.error('Rainline',e.error||e.message);});
 applyPrefs();refreshHome();if(save.issue)notify(save.issue);requestAnimationFrame(renderFrame);
 if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
