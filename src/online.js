(() => {
  'use strict';

  const el = id => document.getElementById(id);
  const section = el('online');
  const canvas = el('net-game');
  const dialog = el('net-dialog');
  const panel = el('net-panel');
  const names = ['Goldie', 'Bailey', 'Boss'];
  const hands = {rock:'石头', paper:'布', scissors:'剪刀'};
  const gameNames = {rps:'暗号猜拳', gomoku:'九路五子棋'};
  const storageKey = 'rainline.room.seat.v1';
  const keys = {ArrowLeft:'left', KeyA:'left', ArrowRight:'right', KeyD:'right',
    ArrowUp:'up', KeyW:'up', ArrowDown:'down', KeyS:'down', Space:'jump', KeyJ:'attack', KeyK:'brace',
    KeyE:'interact', ShiftLeft:'dash', ShiftRight:'dash'};
  const embedded = parent !== window;
  const sfx = name => window.RainSound?.play?.(name);
  const wakeAudio = () => window.RainSound?.wake?.();
  const isReduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches || RainSave.data.prefs.reduced;
  const displayTime = n => { const t = Math.max(0, Math.floor(n || 0)); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
  const sources = new Map();
  let netJoy = null, finishTimer = 0;
  let session, socket, state, handshake, sequence = 0, retryCount = 0;
  let retryTimer, connectTimer, generation = 0, lastStateAt = 0, latencyClock = 0, noticeUntil = 0, bannerUntil = 0, completedAt = 0, lastDrawAt = 0;
  let renderer, view, frameHandle, previousSim, currentSim, receiveAt = 0, interval = 70;
  let pane = '', previousSignature = '', autoPhase = '';
  let roomCheckpoint=null, proposedCopy=null;
  let boardSelection = -1, pendingMove = false, pendingRevision = '';
  const web = location.protocol === 'https:' || location.protocol === 'http:';

  function readSession() {
    try {
      const value = JSON.parse(sessionStorage.getItem(storageKey));
      return value && typeof value.code === 'string' && typeof value.token === 'string' ? value : null;
    } catch { return null; }
  }
  function remember(value) {
    session = value;
    try {
      if (value) sessionStorage.setItem(storageKey, JSON.stringify(value));
      else sessionStorage.removeItem(storageKey);
    } catch { /* Reconnect still works while the tab is open. */ }
  }
  session = readSession();

  // The embed host only learns that this document has loaded.
  window.addEventListener('message', event => {
    if (parent !== window && event.source === parent && event.data === 'rainline:ping'
        && /^https?:\/\//.test(event.origin)) parent.postMessage('rainline:ready', event.origin);
  });

  function label(id, value) {
    if (el(id).textContent !== value) el(id).textContent = value;
  }
  function message(value = '') {
    label('net-message', value);
    el('net-message').hidden = !value;
    label('net-dlg-msg', value);
    el('net-dlg-msg').hidden = !value;
  }
  function refreshOrigins() {
    const select=el('net-origin'),old=select.value;
    const add=(value,title)=>{const option=node('option',title);option.value=value;select.append(option);};
    const solo=RainSave.soloEntry(), coop=RainSave.readRoom();
    select.replaceChildren();
    add('new','第一站 · 新行程');
    if (solo) add('solo',(RainSave.inCopy?'当前单人副本':'当前单人原档')+' · '+RainLevels[solo.room].title);
    if (coop) add('coop','最近联机'+(coop.finalTicket?' · 重游末站':'')+' · '+RainLevels[coop.entry.room].title);
    if ([...select.options].some(option=>option.value===old)) select.value=old;
    el('net-origin-label').hidden=select.options.length===1;
    el('net-import').hidden=!coop;
  }
  function copySummary(value) {
    const title=value.finalTicket?'三站通关车票':RainLevels[value.entry.room].title+'入口及此前车票';
    return '复制'+title+'到独立单人副本，保留单人原档。'+(RainSave.hasCopy?'已有联机副本会被替换。':'');
  }
  function beginCopy(value) {
    if (!value) return;
    proposedCopy=value;
    if (state) {showPanel('copy');return;}
    label('net-copy-summary',copySummary(value));
    el('net-copy-confirm').hidden=false;
    el('net-copy-cancel').focus({preventScroll:true});
  }
  function acceptCopy() {
    if (!proposedCopy) return;
    try {RainSave.importRoomCopy(proposedCopy);}
    catch (e) {message(e.message);return;}
    proposedCopy=null;
    if (state) endSession(); else returnHome();
    window.dispatchEvent(new Event('rainline:copy-open'));
  }
  function createRoom() {
    wakeAudio();
    const source=el('net-origin').value;
    const checkpoint=source==='solo'?RainSave.soloEntry():source==='coop'?RainSave.readRoom()?.entry:null;
    if (source!=='new' && !checkpoint) {refreshOrigins();message('这个检查点已改变，请重新选择。');return;}
    if (window.RainMobile) RainMobile.autoFullscreen();
    connect(checkpoint?{type:'create',checkpoint}:{type:'create'});
  }
  function lobbyControls() {
    const busy = Boolean(socket || retryTimer);
    el('net-create').disabled = busy || !web;
    el('net-join').disabled = busy || !web;
    el('net-origin').disabled = busy || !web;
    el('net-import').disabled = busy;
    el('net-code').disabled = busy || !web;
    el('net-resume').hidden = !session || !web;
    el('net-resume').disabled = busy;
  }
  function enter() {
    clearTimeout(finishTimer);
    finishTimer = 0;
    el('home').hidden = true;
    section.hidden = false;
    document.body.classList.add('in-room');
    document.body.classList.remove('in-live-room');
    el('net-lobby').hidden = false;
    proposedCopy=null;el('net-copy-confirm').hidden=true;refreshOrigins();
    el('net-room').hidden = true;
    label('net-title', '联机候车台');
    label('net-station', '好友私房');
    label('net-back', '返回主菜单');
    label('net-status', web ? '未连接' : '离线文件');
    message(web ? '' : '好友房需要房间服务。请从游戏站点打开，或返回主菜单继续离线单人行动。');
    lobbyControls();
    (web ? el('net-create') : el('net-back')).focus({preventScroll:true});
  }
  function clearTransport() {
    generation++;
    clearTimeout(connectTimer);
    clearTimeout(retryTimer);
    retryTimer = 0;
    const old = socket;
    socket = null;
    if (old && old.readyState < WebSocket.CLOSING) old.close();
  }
  function endSession() {
    if (state) send('leave');
    clearTransport();
    remember(null);
    returnHome();
  }
  function returnHome() {
    clearTimeout(finishTimer);
    finishTimer = 0;
    clearTransport();
    sources.clear();
    if (netJoy) netJoy.reset();
    el('net-controls').querySelectorAll('.act-pad .is-on').forEach(b=>b.classList.remove('is-on'));
    cancelAnimationFrame(frameHandle);
    frameHandle = 0;
    handshake = state = previousSim = currentSim = view = null;
    retryCount = 0;
    autoPhase = '';
    el('net-toast').hidden = true;
    el('net-banner').hidden = true;
    el('net-rhythm').hidden = true;
    el('net-trainbar').hidden = true;
    bannerUntil = completedAt = lastDrawAt = 0;
    proposedCopy=roomCheckpoint=null;
    el('net-copy-confirm').hidden=true;
    closePanel(false);
    section.hidden = true;
    document.body.classList.remove('in-room', 'in-live-room');
    el('home').hidden = false;
    el('online-start').focus({preventScroll:true});
    window.dispatchEvent(new Event('rainline:home-refresh'));
  }
  function raw(packet) {
    if (socket?.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify(packet));
    return true;
  }
  function send(type, fields = {}) {
    return Boolean(handshake && raw({type, seq:++sequence, ...fields}));
  }
  function connect(request) {
    if (!web) return;
    clearTransport();
    const epoch = generation;
    handshake = null;
    sources.clear();
    message('');
    label('net-status', request.type === 'resume' ? '正在找回座位…' : '正在连接…');
    let ws;
    try {
      const endpoint = new URL('/rooms', location.origin);
      endpoint.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(endpoint);
      socket = ws;
    } catch {
      message('此浏览器无法连接房间。可返回主菜单离线游玩。');
      lobbyControls();
      return;
    }
    lobbyControls();
    let rejection = '';
    let verifyEntry=request.type==='create'?request.checkpoint:null;
    connectTimer = setTimeout(() => {
      if (generation === epoch && !handshake) ws.close();
    }, 8000);
    ws.onopen = () => { if (generation === epoch) raw(request); };
    ws.onmessage = event => {
      if (generation !== epoch) return;
      let data;
      try { data = JSON.parse(event.data); } catch { return; }
      if (data.type === 'welcome') {
        clearTimeout(connectTimer);
        sequence = 0;
        handshake = data;
        lastStateAt = performance.now();
        remember({code:data.code, token:data.token});
        retryCount = 0;
        message('');
        el('net-lobby').hidden = true;
        el('net-room').hidden = false;
        document.body.classList.add('in-live-room');
        label('net-back','离开房间');
        label('net-status','已连接');
        if (!dialog.open) canvas.focus({preventScroll:true});
        if (!frameHandle) frameHandle = requestAnimationFrame(draw);
      } else if (data.type === 'state' && handshake) {
        if (verifyEntry) {
          let matches=false;
          try {
            const actual=RainSave.fromWorld(data.world).entry;
            matches=actual.room===verifyEntry.room && JSON.stringify(actual.results)===JSON.stringify(verifyEntry.results);
          } catch { /* Older or incompatible service. */ }
          verifyEntry=null;
          if (!matches) {
            send('leave');remember(null);clearTransport();state=handshake=null;
            enter();message('房间服务未恢复所选检查点。请更新房间服务，或从第一站建房。');return;
          }
        }
        receive(data);
      } else if (data.type === 'error') {
        message(data.message || '本次操作未完成。');
        pendingMove = false;
        previousSignature = '';
        if (!handshake) {
          rejection = data.message || '无法进入该房间。';
          if (request.type==='resume' && ['bad-resume','room-gone'].includes(data.code)) remember(null);
          ws.close();
        } else updatePanel();
      }
    };
    ws.onclose = () => {
      if (generation !== epoch) return;
      clearTimeout(connectTimer);
      socket = handshake = null;
      sources.clear();
      label('net-status', '已断线');
      if (rejection || retryCount >= 7 || !session || (!state && request.type !== 'resume')) {
        if (state) {
          clearTimeout(finishTimer);
          finishTimer = 0;
          closePanel(false);
          state = previousSim = currentSim = view = null;
          el('net-lobby').hidden = false;
          el('net-room').hidden = true;
          document.body.classList.remove('in-live-room');
          roomCheckpoint=null;refreshOrigins();
          label('net-title','联机候车台');
          label('net-back','返回主菜单');
        }
        message(rejection || '房间服务暂时无法连接。可重新连接，或返回主菜单离线游玩。');
      } else {
        const wait = Math.min(4000, 500 * 2 ** retryCount++);
        message('连接中断，正在恢复自己的座位…');
        retryTimer = setTimeout(() => connect({type:'resume', ...session}), wait);
      }
      lobbyControls();
    };
  }

  function now() { return state ? state.now + Math.max(0, performance.now() - lastStateAt) : Date.now(); }
  function participants(d) { return d && d.players.includes(state.seat); }
  function activeDuel(d) { return d && (d.phase === 'choose' || d.phase === 'play'); }
  function canMove() {
    return Boolean(handshake && state && !state.world.completed && !dialog.open &&
      !state.world.pendingSeatIds?.includes(state.seat) && !state.world.frozenSeatIds?.includes(state.seat) &&
      !(activeDuel(state.duel) && participants(state.duel)));
  }
  function heldPacket(actions = []) {
    const held = new Set(sources.values());
    send('input', {left:held.has('left'), right:held.has('right'), up:held.has('up'), down:held.has('down'),
      attack:held.has('attack'), interact:held.has('interact'), actions});
  }
  function resetInput() {
    const had = sources.size > 0;
    if (had) {
      sources.clear();
      heldPacket();
    }
    el('net-controls').querySelectorAll('.act-pad .is-on').forEach(b=>b.classList.remove('is-on'));
    if (netJoy) netJoy.reset();
  }
  function press(key, source) {
    if (!canMove() || sources.has(source)) return;
    const first = !Array.from(sources.values()).includes(key);
    sources.set(source,key);
    const action = ['attack','brace','jump','dash','interact'].includes(key);
    heldPacket(first && action ? [key] : []);
  }
  function release(source) {
    if (sources.delete(source)) heldPacket();
  }
  window.addEventListener('keydown', event => {
    if (section.hidden || el('net-room').hidden || dialog.open || event.altKey || event.ctrlKey || event.metaKey) return;
    if (embedded && document.activeElement !== canvas) return;
    if (!embedded && /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(document.activeElement?.tagName || '')) return;
    if (event.key === 'Escape') { event.preventDefault(); showPanel('team'); return; }
    const action = keys[event.code];
    if (!action || !canMove()) return;
    event.preventDefault();
    wakeAudio();
    if (!event.repeat) press(action, event.code);
  });
  window.addEventListener('keyup', event => release(event.code));
  window.addEventListener('blur', resetInput);
  canvas.addEventListener('blur', resetInput);
  document.addEventListener('visibilitychange', () => { if (document.hidden) resetInput(); });
  canvas.addEventListener('pointerdown', () => { wakeAudio(); canvas.focus({preventScroll:true}); });
  if (window.RainMobile) {
    netJoy = RainMobile.bindJoystick(el('net-joy'), {
      allowDown: true,
      onStart: () => { wakeAudio(); canvas.focus({preventScroll:true}); return canMove(); },
      onChange: (k, on) => (on ? press(k, 'joy-' + k) : release('joy-' + k))
    });
  }
  el('net-controls').querySelectorAll('.act-pad [data-control]').forEach(button => {
    const off = event => {
      button.classList.remove('is-on');
      release(event.pointerId);
    };
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      wakeAudio();
      canvas.focus({preventScroll:true});
      try { button.setPointerCapture(event.pointerId); } catch (_) {}
      button.classList.add('is-on');
      press(button.dataset.control, event.pointerId);
    });
    ['pointerup','pointercancel','lostpointercapture'].forEach(name =>
      button.addEventListener(name, off));
  });
  setInterval(() => {
    if (sources.size && canMove()) heldPacket();
    if (handshake && lastStateAt && performance.now() - lastStateAt > 6500 && document.visibilityState === 'visible') socket.close();
  }, 350);

  function receive(data) {
    const changedStation = !state || state.world.roomIndex !== data.world.roomIndex;
    const oldState = state;
    state = data;
    if (changedStation || data.world.completed!==oldState?.world.completed) {
      try {
        roomCheckpoint=RainSave.fromWorld(data.world);
        if (!RainSave.saveRoom(roomCheckpoint)) message('联机检查点暂存在本页，关闭页面后会丢失。');
      } catch {roomCheckpoint=null;message('当前房间未提供可保存的站台检查点。');}
    }
    const t = performance.now();
    const prevSim = currentSim;
    interval = Math.max(35, Math.min(140, t - receiveAt));
    receiveAt = lastStateAt = t;
    previousSim = changedStation ? null : currentSim;
    currentSim = data.world.sim;
    if (changedStation) view = {};
    if (oldState && data.world.completed && !oldState.world.completed) {
      completedAt = t;
      sfx('celebrate');
      label('net-banner', '★ 全线通关 · 终极猫条大餐！★');
      el('net-banner').hidden = false;
      bannerUntil = t + 3200;
    } else if (oldState && changedStation && data.world.roomIndex > oldState.world.roomIndex) {
      sfx('celebrate');
      label('net-banner', '★ 猫条到手 · 进入第' + nums[data.world.roomIndex] + '站 · ' + RainLevels[data.world.roomIndex].title + ' ★');
      el('net-banner').hidden = false;
      bannerUntil = t + 2800;
    } else if (!changedStation && prevSim && currentSim) {
      if (!prevSim.gates?.bridge && currentSim.gates?.bridge) sfx('gate');
      else if ((currentSim.damage || 0) > (prevSim.damage || 0)) sfx('hit');
      else if ((currentSim.rescues || 0) > (prevSim.rescues || 0)) sfx('rescue');
      else if (prevSim.chip?.carrier !== currentSim.chip?.carrier && currentSim.chip?.carrier >= 0) sfx('chip');
      else if (currentSim.cats?.some((c, i) => prevSim.cats[i] && c.flight > 0.9 && prevSim.cats[i].flight <= 0)) sfx('relay');
      else if (currentSim.cats?.some((c, i) => prevSim.cats[i] && c.attackTime > 0.15 && prevSim.cats[i].attackTime <= 0)) sfx('swipe');
    }
    if (data.duel?.phase === 'finished' && oldState?.duel?.phase !== 'finished') sfx('celebrate');
    else if (data.duel?.phase === 'invite' && oldState?.duel?.id !== data.duel.id) sfx('step');
    if (data.world.notice && data.world.notice !== oldState?.world.notice) {
      label('net-toast',data.world.notice);
      el('net-toast').hidden = false;
      noticeUntil = t + 2700;
    }
    if (!canMove()) resetInput();
    const d = state.duel;
    const key = d ? [d.id,d.phase,d.round].join('/') : '';
    if (key !== autoPhase) {
      autoPhase = key;
      pendingMove = false;
      boardSelection = -1;
      if (d && participants(d) && pane !== 'leave') {
        showPanel('duel');
      } else if (!d && pane === 'duel') closePanel();
    }
    if (key && !participants(d) && d.phase === 'invite' && pane === 'duel') closePanel();
    if (data.world.completed && !oldState?.world.completed && pane !== 'leave') {
      clearTimeout(finishTimer);
      if (isReduced()) showPanel('finish');
      else finishTimer = setTimeout(() => {
        finishTimer = 0;
        if (state?.world.completed && pane !== 'leave' && !dialog.open) showPanel('finish');
      }, 1400);
    }
    if (dialog.open) updatePanel();
    updateHud();
  }

  function draw(t) {
    frameHandle = 0;
    if (section.hidden) return;
    const drawDt = Math.max(0, Math.min(0.1, (t - (lastDrawAt || t)) / 1000));
    lastDrawAt = t;
    const audioActive = Boolean(currentSim && state && !document.hidden && !state.world.completed);
    window.RainSound?.tick?.(drawDt, audioActive);
    if (currentSim && state && !document.hidden) {
      const world = state.world;
      const id = state.seat;
      if (!renderer) renderer = new RainRenderer(canvas);
      Object.assign(view,currentSim,currentSim.hints?.[id] || {},{
        level:RainLevels[world.roomIndex], roomIndex:world.roomIndex, active:id
      });
      const alpha = Math.min(1,(t - receiveAt)/interval);
      if (previousSim && alpha < 1) {
        view.cats = currentSim.cats.map((cat,i) => {
          const prev = previousSim.cats[i];
          if (!prev || Math.hypot(cat.x-prev.x,cat.y-prev.y)>96) return cat;
          return {...cat,x:prev.x+(cat.x-prev.x)*alpha,y:prev.y+(cat.y-prev.y)*alpha};
        });
      }
      const celebrating = Boolean(world.completed && completedAt);
      renderer.draw(view, currentSim.time + Math.min(.075,Math.max(0,(t-receiveAt)/1000)),
        {reducedMotion:isReduced(), celebrating, celebrateTime: celebrating ? Math.max(0, (t - completedAt) / 1000) : 0});
      if (t - latencyClock > 200) {
        updateClocks(); latencyClock = t;
        if (t >= noticeUntil) el('net-toast').hidden = true;
        if (t >= bannerUntil) el('net-banner').hidden = true;
      }
    }
    frameHandle = requestAnimationFrame(draw);
  }
  const nums = ['一','二','三'];
  function updateHud() {
    const {world,seat,code} = state;
    label('net-station','好友房 ' + code);
    label('net-title','第' + nums[world.roomIndex] + '站 · ' + RainLevels[world.roomIndex].title);
    const waiting = world.pendingSeatIds?.includes(seat);
    const hint = currentSim.hints?.[seat];
    const mission = waiting ? '等待猫咪到达安全点接管' : hint?.prompt || hint?.goalText || currentSim.goalText || RainLevels[world.roomIndex].objective;
    label('net-objective', world.completed ? '三猫与芯片已登车' : mission);
    const role = state.seats.map(s => {
      const cat = currentSim.cats[s.id];
      return (s.id===seat?'你 · ':'')+names[s.id]+' '+(cat?.hp ?? 0)+'♥' +
        (cat?.parked?' · 对决':cat?.mode==='brace'?' · 接招':'')+(currentSim.chip?.carrier===s.id?' ◆':'')+(!s.connected?' · AI':'');
    });
    label('net-crew',role.join('　'));
    el('net-trainbar').hidden = world.roomIndex !== 2 || world.completed;
    if (!el('net-trainbar').hidden) {
      label('net-trainbar', currentSim.firstTrain ? '首班发车 ' + displayTime(Math.ceil(currentSim.trainLeft)) : '下一班 · 等候登车');
    }
    label('net-clock', displayTime(currentSim.time));
    const rEl = el('net-rhythm');
    rEl.hidden = seat !== 2 || world.completed;
    if (!rEl.hidden) rEl.dataset.beat = String(Math.floor((currentSim.time || 0) / 0.56) % 3);
    const d = state.duel;
    label('net-tools-btn',d ? (participants(d)?'我的对决':'旁观对决')+' / 队伍' : '队伍 / 挑战');
    updateClocks();
  }
  function updateClocks() {
    if (!state) return;
    const time = now(), me = state.seat;
    const related = (state.world.rewards || []).filter(r => r.expiresAt > time && (r.winner === me || r.loser === me));
    el('net-perk').hidden = !related.length;
    label('net-perk',related.map(r => (r.winner===me?'免伤 · '+names[r.loser]+' 的攻击':'反扣 · 攻击 '+names[r.winner]+' 自损一心')+
      ' '+Math.ceil((r.expiresAt-time)/1000)+' 秒').join(' / '));
    const timer = panel.querySelector('[data-clock]');
    if (timer && state.duel) timer.textContent = Math.max(0,Math.ceil((state.duel.deadline-time)/1000))+' 秒';
  }

  function node(tag,text,cls) {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  }
  function btn(text,run,primary=false) {
    const b=node('button',text,'online-btn'+(primary?' net-primary':''));
    b.type='button';
    b.addEventListener('click',run);
    return b;
  }
  function row(...children) {
    const n=node('div',undefined,'net-actions');n.append(...children);return n;
  }
  function showPanel(which) {
    if (!state && which !== 'leave') return;
    resetInput();
    pane = which;
    previousSignature = '';
    if (!dialog.open) dialog.showModal();
    el('net-tools-btn').setAttribute('aria-expanded','true');
    updatePanel();
  }
  function closePanel(focus = true) {
    pane = '';
    previousSignature = '';
    if (dialog.open) dialog.close();
    el('net-tools-btn').setAttribute('aria-expanded','false');
    if (focus && !el('net-room').hidden) canvas.focus({preventScroll:true});
  }
  function teamPanel() {
    label('net-dlg-title','车站小队');
    const invite = node('strong','邀请码　'+state.code);
    const copy = btn('复制邀请码', async () => {
      try { await navigator.clipboard.writeText(state.code); message('邀请码已复制。'); }
      catch { message('把邀请码 '+state.code+' 发给朋友即可。'); }
    });
    panel.append(row(invite,copy));
    const list=node('ul',undefined,'net-seats');
    for (const s of state.seats) {
      const line=node('li'), info=node('div');
      info.append(node('b',names[s.id]+'　'),node('small',
        [s.id===state.seat?'你':'',s.id===state.host?'房主':'',s.connected?(s.ready===false?'等待安全点':'已连接'):(s.occupied?'断线 · AI 接管':'AI 同伴')].filter(Boolean).join(' · ')));
      line.append(info);
      if (s.connected && s.id!==state.seat && !state.duel && !state.world.completed && s.ready!==false
          && (currentSim.cats[s.id]?.hp ?? 0) > 0 && (currentSim.cats[state.seat]?.hp ?? 0) > 0) {
        line.append(btn('挑战 '+names[s.id],()=>send('challenge',{target:s.id})));
      }
      if (state.host===state.seat && !s.occupied && !state.world.completed && !activeDuel(state.duel)) {
        const orders=node('div',undefined,'net-orders');
        for (const [order,action] of [['跟随','follow'],['留守','wait'],['向左接','braceLeft'],['向右接','braceRight'],['出招','attack'],['互动','interact']]) {
          orders.append(btn(order,()=>{heldPacket(['ai:'+s.id+':'+action]);closePanel();}));
        }
        line.append(orders);
      }
      list.append(line);
    }
    panel.append(list);
    if (state.duel) {
      if (state.duel.phase === 'finished' || state.duel.phase === 'cancelled') {
        panel.append(node('p', '上场对决已结束，数秒后可发起新挑战。'));
      }
      panel.append(btn('查看对决',()=>showPanel('duel'),true));
    }
    panel.append(node('p','◆ 表示芯片。压板或出招之前先确认同伴朝向。'),btn('继续协作',()=>closePanel(),true));
  }
  function hintPanel() {
    const lvl = RainLevels[state.world.roomIndex];
    label('net-dlg-title', lvl.title + ' · 通关提示');
    const gateOpen = Boolean(currentSim?.gates?.bridge);
    const steps = lvl.walkthrough || [];
    let firstPending = true;
    steps.forEach((w, idx) => {
      const done = w.id === 'exit' ? Boolean(state.world.completed) : gateOpen;
      const cur = !done && firstPending;
      if (cur) firstPending = false;
      const rowEl = node('div', undefined, 'brief-step hint-step');
      const badge = node('b', done ? '✓' : String(idx + 1), done ? 'done' : cur ? 'cur' : '');
      rowEl.append(badge, node('span', w.text));
      panel.append(rowEl);
    });
    panel.append(node('p', lvl.hint), btn('返回协作', () => closePanel(), true));
  }
  function finishPanel() {
    label('net-dlg-title','全线广播已送达');
    panel.append(node('p','三只猫和录音芯片搭上了缆车。好友房已完成全部三站。'));
    if (state.world.results?.length) {
      const list=node('ol');
      state.world.results.forEach((r,i)=>list.append(node('li',RainLevels[i].title+' · '+Math.floor(r.time || 0)+' 秒')));
      panel.append(list);
    }
    if (roomCheckpoint) panel.append(btn('复制通关车票到单人',()=>beginCopy(roomCheckpoint)));
    panel.append(btn('返回主菜单',endSession,true));
  }
  function duelPanel(d) {
    if (!d) { teamPanel(); return; }
    label('net-dlg-title', d.phase==='invite'?'车站挑战':d.phase==='finished'?'对决结束':d.phase==='cancelled'?'对决取消':'站台对决');
    panel.append(node('p',names[d.players[0]]+'　'+d.score[0]+' : '+d.score[1]+'　'+names[d.players[1]],'net-score'));
    const playing = participants(d), myId=state.seat;
    const command = (type,other={}) => send(type,{id:d.id,round:d.round,...other});
    const actions=node('div',undefined,'net-actions');
    if (d.paused) {
      panel.append(node('p','等待掉线选手重连，双方席位暂时保留。'));
    } else if (d.phase==='invite') {
      panel.append(node('p', names[d.players[0]]+' 邀请 '+names[d.players[1]]+' 进行三局两胜的对决。被挑战者先选项目，之后由上一局败者选择。'));
      if (myId===d.players[1]) actions.append(btn('接受挑战',()=>command('answer',{accept:true}),true),btn('拒绝挑战',()=>command('answer',{accept:false})));
      if (myId===d.players[0]) actions.append(btn('撤回挑战',()=>command('cancel')));
    } else if (d.phase==='choose') {
      appendLast(d);
      panel.append(node('p','第 '+d.round+' 局 · '+names[d.chooser]+' 选择项目。'));
      if (myId===d.chooser) for(const [game,title] of Object.entries(gameNames))
        actions.append(btn(title,()=>command('choose',{game}),true));
    } else if (d.phase==='play') {
      appendLast(d);
      panel.append(node('p','第 '+d.round+' 局 · '+gameNames[d.game]));
      if (d.game==='rps') {
        const submitted=d.submitted.includes(myId);
        panel.append(node('p',submitted?'你已锁定手势，等待对手亮拳。':'双方暗中选择手势，同时揭晓。平局继续本项目。'));
        if (playing) for(const [move,title] of Object.entries(hands)) {
          const b=btn(title,()=>{pendingMove=command('move',{move});previousSignature='';updatePanel();},true);
          b.disabled=submitted || pendingMove;
          b.classList.add('net-hand'); actions.append(b);
        }
      } else if (d.game==='gomoku') {
        panel.append(boardPanel(d,command));
      }
    } else if (d.phase==='finished') {
      appendLast(d);
      panel.append(node('p',names[d.winner]+' 赢得对决。接下来 120 秒内，败方攻击胜方时会自己失去一颗心。'));
      actions.append(btn('返回协作',()=>closePanel(),true));
    } else {
      panel.append(node('p',d.reason || '本次对决已取消，队伍继续原行程。'));
      actions.append(btn('返回协作',()=>closePanel(),true));
    }
    if (activeDuel(d) && playing) {
      const other = d.players.find(id => id !== myId);
      const iVoted = d.cancelVotes?.includes(myId);
      const theyVoted = d.cancelVotes?.includes(other);
      if (theyVoted) {
        panel.append(node('p', names[other] + ' 提议取消本场对决（取消后双方无赛后权益）。'));
        actions.append(btn('同意取消本场', () => send('cancel', {id: d.id})));
      } else if (iVoted) {
        const waitBtn = btn('已提议取消（等待对方同意）', () => {});
        waitBtn.disabled = true;
        actions.append(waitBtn);
      } else {
        actions.append(btn('取消本场', () => showPanel('cancel')));
      }
    }
    if (d.phase==='invite'||activeDuel(d)) {
      const deadline=node('p',d.paused?'重连保留时间　':'剩余时间　');
      const value=node('strong');value.dataset.clock='';deadline.append(value);panel.append(deadline);
    }
    panel.append(actions);
    panel.append(btn('查看队伍',()=>showPanel('team')));
    if (!playing || d.phase==='invite') panel.append(btn('返回协作画面',()=>closePanel()));
  }
  function appendLast(d) {
    if (!d.last) return;
    const {winner,moves,game}=d.last;
    const result=winner==null?'平局，胜场不变':names[winner]+' 获胜';
    const reveal=game==='rps' && Array.isArray(moves)?' · '+moves.map(m=>hands[m]).join(' / '):'';
    panel.append(node('p','上局：'+result+reveal));
  }
  function boardPanel(d,command) {
    const area=node('div',undefined,'net-board-area'), board=node('div',undefined,'net-board');
    board.setAttribute('role','group');
    board.setAttribute('aria-label','九路五子棋棋盘');
    const info=node('div');
    const turn=d.turn===state.seat && !pendingMove && !d.paused;
    const status=node('p',names[d.turn]+' 执'+(d.turn===d.chooser?'黑':'白')+'。横、竖或斜向连成五子获胜。');
    const choice=node('p',undefined,'net-board-key');
    const put=btn('确认落子',()=>{
      if (!turn || boardSelection<0 || d.board[boardSelection]!==-1) return;
      pendingMove=command('move',{move:{x:boardSelection%9,y:Math.floor(boardSelection/9)}});
      previousSignature='';updatePanel();
    },true);
    const updateSelection=() => {
      for(let i=0;i<board.children.length;i++) board.children[i].setAttribute('aria-pressed',String(i===boardSelection));
      choice.textContent=boardSelection<0?'先选择交点，再确认落子。':'已选 '+(boardSelection%9+1)+' 列 '+(Math.floor(boardSelection/9)+1)+' 行';
      put.disabled=!turn || boardSelection<0 || d.board[boardSelection]!==-1;
    };
    d.board.forEach((owner,i) => {
      const b=node('button',undefined,'net-stone');b.type='button';
      b.tabIndex=i===(boardSelection>=0?boardSelection:0)?0:-1;
      b.dataset.cell=String(i);
      if (owner!==-1) b.dataset.color=owner===d.chooser?'black':'white';
      b.setAttribute('aria-label',(i%9+1)+' 列 '+(Math.floor(i/9)+1)+' 行，'+(owner===-1?'空位':names[owner]));
      b.addEventListener('click',()=>{
        if (!turn || owner!==-1) return;
        boardSelection=i;
        Array.from(board.children).forEach((cell,idx)=>cell.tabIndex=idx===i?0:-1);
        updateSelection();
      });
      b.addEventListener('keydown',event=>{
        const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-9,ArrowDown:9}[event.key];
        if (!delta) return;
        event.preventDefault();
        const other=board.children[Math.max(0,Math.min(80,i+delta))];
        b.tabIndex=-1;other.tabIndex=0;other.focus({preventScroll:true});
      });
      board.append(b);
    });
    updateSelection();
    info.append(status,choice,put);area.append(board,info);return area;
  }
  function updatePanel() {
    if (!dialog.open || !pane || !state) return;
    const d=state.duel;
    const revision=d ? [d.id,d.phase,d.round,d.turn,d.board?.join(','),d.submitted?.join(',')].join('/') : '';
    if (pendingRevision!==revision) {
      pendingRevision=revision;pendingMove=false;boardSelection=-1;
    }
    const signature=JSON.stringify([pane,state.seats,state.host,state.world.completed,d,pendingMove]);
    if (signature===previousSignature) return;
    previousSignature=signature;
    panel.replaceChildren();
    dialog.dataset.board=String(pane==='duel' && d?.phase==='play' && d.game==='gomoku');
    if (pane==='leave') {
      label('net-dlg-title','离开这个房间？');
      panel.append(node('p','离开将释放你的座位，其他队员可以继续行程。'),row(btn('继续留在房间',()=>closePanel(),true),btn('确认离开',endSession)));
      if (roomCheckpoint) panel.append(btn('从联机检查点转入单人',()=>beginCopy(roomCheckpoint)));
    } else if (pane==='copy' && proposedCopy) {
      label('net-dlg-title','复制到单人副本？');
      panel.append(node('p',copySummary(proposedCopy)+' 确认后离开当前房间。'),
        row(btn('取消',()=>showPanel('leave')),btn('确认复制并进入单人',acceptCopy,true)));
    } else if (pane==='cancel') {
      if (!activeDuel(d)) {showPanel(d?'duel':'team');return;}
      label('net-dlg-title','取消本场对决？');
      const other = d.players.find(id => id !== state.seat);
      const theyVoted = d.cancelVotes?.includes(other);
      const desc = theyVoted ? names[other] + ' 已提议取消，确认后立即回到协作，未分胜负的对决没有赛后权益。' : '确认后将向对方发出取消提议；双方同意后回到协作，未分胜负的对决没有赛后权益。';
      panel.append(node('p',desc),row(btn('继续比赛',()=>showPanel('duel'),true),btn('确认取消',()=>{send('cancel',{id:d.id});showPanel('duel');})));
    } else if (pane==='hint') hintPanel();
    else if (pane==='team') teamPanel();
    else if (pane==='finish') finishPanel();
    else duelPanel(d);
    updateClocks();
  }

  el('online-start').addEventListener('click',enter);
  el('net-create').addEventListener('click',createRoom);
  el('net-import').addEventListener('click',()=>beginCopy(RainSave.readRoom()));
  el('net-copy-cancel').addEventListener('click',()=>{proposedCopy=null;el('net-copy-confirm').hidden=true;el('net-import').focus();});
  el('net-copy-accept').addEventListener('click',acceptCopy);
  el('net-resume').addEventListener('click',()=>{if (session) { wakeAudio(); if (window.RainMobile) RainMobile.autoFullscreen(); connect({type:'resume',...session}); }});
  function joinByCode() {
    wakeAudio();
    const field = el('net-code');
    const code = field.value.trim().toUpperCase();
    if (el('net-join').disabled || !field.reportValidity()) return;
    if (code) {
      field.blur();
      if (window.RainMobile) RainMobile.autoFullscreen();
      connect({type:'join',code});
    }
  }
  el('net-join').addEventListener('click',joinByCode);
  el('net-code').addEventListener('keydown',event=>{
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      joinByCode();
    }
  });
  el('net-back').addEventListener('click',()=>state?showPanel('leave'):returnHome());
  el('net-hint-btn').addEventListener('click',()=>showPanel('hint'));
  el('net-tools-btn').addEventListener('click',()=>showPanel(state?.duel?'duel':state?.world.completed?'finish':'team'));
  el('net-close').addEventListener('click',()=>closePanel());
  dialog.addEventListener('cancel',event=>{event.preventDefault();closePanel();});
})();
