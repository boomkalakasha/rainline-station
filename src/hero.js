(() => {
  'use strict';
  const cover = document.querySelector('#home .cover');
  const canvas = document.getElementById('hero-fx');
  const dock = document.getElementById('crew-dock');
  const tagLine = document.getElementById('crew-tagline');
  if (!cover || !canvas) return;

  const ctx = canvas.getContext('2d');
  const home = document.getElementById('home');
  const palette = [
    { color: '#ffd187', glow: 'rgba(255,209,135,.32)', tip: 'Goldie · 蓄力横扫 · 一爪送队友越过断桥' },
    { color: '#8edbd2', glow: 'rgba(142,219,210,.32)', tip: 'Bailey · 贴地滑铲 · 穿低槽、攀白檐、接应同伴' },
    { color: '#ff8476', glow: 'rgba(255,132,118,.32)', tip: 'Boss · 双向声浪 · 第二拍发招推进更远' }
  ];
  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0, height = 0, dpr = 1, raf = 0, last = 0, selected = 0;
  let targetTiltX = 0, targetTiltY = 0, tiltX = 0, tiltY = 0;
  let pointerX = 0.68, pointerY = 0.42, activeHover = false;

  const drops = Array.from({ length: 64 }, (_, i) => ({
    x: ((i * 73) % 1000) / 1000,
    y: ((i * 197) % 1000) / 1000,
    len: 14 + (i % 5) * 7,
    speed: 0.65 + (i % 7) * 0.14,
    alpha: 0.14 + (i % 4) * 0.09,
    hue: i % 5 === 0 ? '#ffd187' : i % 7 === 0 ? '#ff8476' : '#8edbd2'
  }));
  const motes = Array.from({ length: 22 }, (_, i) => ({
    x: ((i * 131 + 41) % 1000) / 1000,
    y: ((i * 257 + 19) % 1000) / 1000,
    r: 1.1 + (i % 3) * 0.85,
    speed: 0.04 + (i % 4) * 0.02,
    phase: i * 0.8,
    hue: i % 3 === 0 ? '#ffd187' : '#8edbd2'
  }));
  const bursts = [];
  const ripples = [];

  function reduced() {
    return reduceQuery.matches || Boolean(window.RainSave?.data?.prefs?.reduced);
  }
  function resize() {
    const rect = cover.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  function spawnRipple(nx, ny, color) {
    ripples.push({ x: nx * width, y: ny * height, r: 4, max: 38 + Math.random() * 24, life: 0.75, maxLife: 0.75, color });
    if (ripples.length > 26) ripples.shift();
  }
  function triggerCatFx(idx, originX = 0.72, originY = 0.56) {
    selected = idx;
    const item = palette[idx] || palette[0];
    cover.style.setProperty('--hero-accent', item.color);
    cover.style.setProperty('--hero-glow', item.glow);
    if (tagLine) tagLine.textContent = item.tip;
    if (dock) {
      dock.querySelectorAll('[data-hero-cat]').forEach(btn => {
        const active = Number(btn.dataset.heroCat) === idx;
        btn.setAttribute('aria-pressed', String(active));
      });
    }
    if (!width || !height || reduced()) return;
    bursts.push({
      type: idx,
      x: originX * width,
      y: originY * height,
      life: 0.85,
      maxLife: 0.85,
      color: item.color
    });
    spawnRipple(originX, 0.88, item.color);
  }

  function renderFrame(now) {
    raf = 0;
    if (!home || home.hidden || document.hidden) return;
    if (!width || !height) resize();
    const dt = Math.min(0.05, Math.max(0.001, (now - (last || now)) / 1000));
    last = now;
    const isReduced = reduced();

    tiltX += (targetTiltX - tiltX) * Math.min(1, dt * 10);
    tiltY += (targetTiltY - tiltY) * Math.min(1, dt * 10);
    if (isReduced) { tiltX = 0; tiltY = 0; }
    cover.style.setProperty('--rx', tiltX.toFixed(3) + 'deg');
    cover.style.setProperty('--ry', tiltY.toFixed(3) + 'deg');
    cover.style.setProperty('--mx', (pointerX * 100).toFixed(1) + '%');
    cover.style.setProperty('--my', (pointerY * 100).toFixed(1) + '%');

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const t = now / 1000;
    // Cyber rain streaks + wet pavement reflections
    ctx.lineCap = 'round';
    for (const d of drops) {
      if (!isReduced) {
        d.y += d.speed * dt;
        d.x -= d.speed * 0.14 * dt;
        if (d.y > 0.93) {
          if (Math.random() < 0.28) {
            ripples.push({
              x: d.x * width,
              y: (0.86 + Math.random() * 0.1) * height,
              r: 2,
              max: 16 + Math.random() * 14,
              life: 0.45,
              maxLife: 0.45,
              color: d.hue
            });
            if (ripples.length > 26) ripples.shift();
          }
          d.y = -0.05;
          d.x = Math.random() * 1.12;
        }
        if (d.x < -0.1) d.x += 1.15;
      }
      const x1 = d.x * width, y1 = d.y * height;
      ctx.globalAlpha = d.alpha * (activeHover ? 1.15 : 0.92);
      ctx.strokeStyle = d.hue;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - d.len * 0.16, y1 + d.len);
      ctx.stroke();
    }

    // Floating ambient neon motes
    for (const m of motes) {
      if (!isReduced) {
        m.y -= m.speed * dt;
        if (m.y < 0.04) { m.y = 0.94; m.x = 0.3 + Math.random() * 0.68; }
      }
      const pulse = isReduced ? 0.5 : 0.45 + 0.55 * Math.sin(t * 2.5 + m.phase);
      ctx.globalAlpha = 0.25 * pulse;
      ctx.fillStyle = m.hue;
      ctx.beginPath();
      ctx.arc((m.x + (isReduced ? 0 : Math.sin(t + m.phase) * 0.008)) * width, m.y * height, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Wet ground neon ripples
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      if (!isReduced) r.life -= dt;
      if (r.life <= 0) { ripples.splice(i, 1); continue; }
      const p = 1 - r.life / r.maxLife;
      const rad = r.r + p * r.max;
      ctx.globalAlpha = (1 - p) * 0.55;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, rad, rad * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Signature cat energy bursts
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      if (!isReduced) b.life -= dt;
      if (b.life <= 0) { bursts.splice(i, 1); continue; }
      const p = 1 - b.life / b.maxLife;
      const alpha = Math.max(0, 1 - p);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = b.color;
      if (b.type === 0) {
        // Goldie crescent claw slashes
        for (let k = -1; k <= 1; k++) {
          ctx.lineWidth = (3.2 - Math.abs(k) * 0.8) * alpha;
          ctx.beginPath();
          ctx.arc(-20, k * 14, 48 + p * 85, -0.75, 0.55);
          ctx.stroke();
        }
      } else if (b.type === 1) {
        // Bailey hyper-speed dash streaks
        for (let k = -2; k <= 2; k++) {
          const sx = -90 + p * 180 + k * 14;
          ctx.lineWidth = 2.2 * alpha;
          ctx.beginPath();
          ctx.moveTo(sx - 55, k * 11);
          ctx.lineTo(sx + 35, k * 11);
          ctx.stroke();
        }
      } else {
        // Boss sonic shockwave rings
        for (let k = 0; k < 3; k++) {
          const rp = Math.max(0, p - k * 0.12);
          if (rp <= 0) continue;
          ctx.lineWidth = 2.4 * (1 - rp);
          ctx.beginPath();
          ctx.ellipse(0, 0, 22 + rp * 155, 14 + rp * 95, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    if (!isReduced) raf = requestAnimationFrame(renderFrame);
  }

  function start() {
    resize();
    if (!raf && home && !home.hidden && !document.hidden) {
      last = 0;
      raf = requestAnimationFrame(renderFrame);
    }
  }

  cover.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    const rect = cover.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerX = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    pointerY = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    activeHover = true;
    targetTiltY = (pointerX - 0.5) * 3.4;
    targetTiltX = (0.5 - pointerY) * 2.6;
    if (!reduced() && Math.random() < 0.16) {
      spawnRipple(pointerX, Math.max(0.72, pointerY), palette[selected].color);
    }
  });
  cover.addEventListener('pointerleave', () => {
    activeHover = false;
    targetTiltX = 0;
    targetTiltY = 0;
  });
  cover.addEventListener('pointerdown', event => {
    if (event.target.closest('button, a')) return;
    const rect = cover.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (event.clientX - rect.left) / rect.width;
    const ny = (event.clientY - rect.top) / rect.height;
    triggerCatFx(selected, nx, ny);
  });

  if (dock) {
    dock.querySelectorAll('[data-hero-cat]').forEach(btn => {
      const idx = Number(btn.dataset.heroCat);
      btn.addEventListener('mouseenter', () => triggerCatFx(idx, [0.35, 0.56, 0.78][idx], 0.52));
      btn.addEventListener('click', () => {
        window.RainSound?.wake?.();
        window.RainSound?.play?.(['swipe', 'slide', 'pulse'][idx]);
        triggerCatFx(idx, [0.35, 0.56, 0.78][idx], 0.52);
      });
    });
  }

  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
  window.addEventListener('rainline:home-refresh', start);
  triggerCatFx(0);
  start();
})();
