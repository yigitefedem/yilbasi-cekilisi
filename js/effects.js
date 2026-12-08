(function (global) {
  'use strict';

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let snowCanvas = null;
  let snowCtx = null;
  let flakes = [];
  let snowRunning = false;
  let snowRafId = null;

  let confettiCanvas = null;
  let confettiCtx = null;
  let confettiParticles = [];
  let confettiRafId = null;

  function resizeCanvas(canvas) {
    if (!canvas) return { w: 0, h: 0 };
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    return { w, h };
  }

  function createFlakes(w, h) {
    const count = Math.min(Math.max(Math.floor(w / 22), 26), 72);
    const arr = [];
    for (let i = 0; i < count; i++) {
      arr.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1.1 + Math.random() * 2.5,
        vy: 0.32 + Math.random() * 0.72,
        vx: -0.22 + Math.random() * 0.44,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.2 + Math.random() * 0.48,
      });
    }
    return arr;
  }

  function tickSnow() {
    if (!snowRunning || !snowCanvas || !snowCtx) return;
    const w = window.innerWidth;
    const h = window.innerHeight;

    snowCtx.clearRect(0, 0, w, h);
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.phase += 0.012;
      f.x += f.vx + Math.sin(f.phase) * 0.25;
      f.y += f.vy;

      if (f.y > h + 8) {
        f.y = -8;
        f.x = Math.random() * w;
      }
      if (f.x > w + 8) f.x = -8;
      if (f.x < -8) f.x = w + 8;

      snowCtx.beginPath();
      snowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      snowCtx.fillStyle = `rgba(251, 248, 241, ${f.alpha.toFixed(2)})`;
      snowCtx.fill();
    }

    snowRafId = requestAnimationFrame(tickSnow);
  }

  function initSnow(canvasEl) {
    snowCanvas = canvasEl;
    if (!snowCanvas) return false;
    snowCtx = snowCanvas.getContext('2d');
    const { w, h } = resizeCanvas(snowCanvas);
    flakes = createFlakes(w, h);

    window.addEventListener('resize', () => {
      if (snowCanvas) {
        const size = resizeCanvas(snowCanvas);
        if (flakes.length === 0) flakes = createFlakes(size.w, size.h);
      }
      if (confettiCanvas) {
        resizeCanvas(confettiCanvas);
      }
    });

    if (!prefersReducedMotion) {
      startSnow();
      return true;
    }
    return false;
  }

  function startSnow() {
    if (!snowCanvas || !snowCtx) return;
    if (snowRunning) return;
    snowRunning = true;
    if (flakes.length === 0) {
      flakes = createFlakes(window.innerWidth, window.innerHeight);
    }
    tickSnow();
  }

  function stopSnow() {
    snowRunning = false;
    if (snowRafId !== null) {
      cancelAnimationFrame(snowRafId);
      snowRafId = null;
    }
    if (snowCtx) {
      snowCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
  }

  function toggleSnow() {
    if (snowRunning) {
      stopSnow();
      return false;
    }
    startSnow();
    return true;
  }

  function initConfetti(canvasEl) {
    confettiCanvas = canvasEl;
    if (!confettiCanvas) return;
    confettiCtx = confettiCanvas.getContext('2d');
    resizeCanvas(confettiCanvas);
  }

  function launchConfetti() {
    if (prefersReducedMotion || !confettiCanvas || !confettiCtx) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    resizeCanvas(confettiCanvas);

    const colors = ['#c89b3c', '#f0d38c', '#b8293d', '#e0576a', '#246b56', '#fbf8f1'];
    const originX = w / 2;
    const originY = Math.min(h * 0.42, 340);

    for (let i = 0; i < 95; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const speed = 4.5 + Math.random() * 9.5;
      confettiParticles.push({
        x: originX + (Math.random() - 0.5) * 30,
        y: originY + (Math.random() - 0.5) * 20,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.2,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.25,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1,
        decay: 0.008 + Math.random() * 0.008,
      });
    }

    if (confettiRafId === null) {
      tickConfetti();
    }
  }

  function tickConfetti() {
    if (!confettiCanvas || !confettiCtx) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    confettiCtx.clearRect(0, 0, w, h);

    for (let i = confettiParticles.length - 1; i >= 0; i--) {
      const p = confettiParticles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.24; // gravity
      p.vx *= 0.99;
      p.rot += p.vrot;
      p.life -= p.decay;

      if (p.life <= 0 || p.y > h + 30) {
        confettiParticles.splice(i, 1);
        continue;
      }

      confettiCtx.save();
      confettiCtx.translate(p.x, p.y);
      confettiCtx.rotate(p.rot);
      confettiCtx.globalAlpha = Math.max(0, Math.min(1, p.life));
      confettiCtx.fillStyle = p.color;
      confettiCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      confettiCtx.restore();
    }

    if (confettiParticles.length > 0) {
      confettiRafId = requestAnimationFrame(tickConfetti);
    } else {
      confettiRafId = null;
      confettiCtx.clearRect(0, 0, w, h);
    }
  }

  global.KuraEffects = {
    initSnow,
    toggleSnow,
    initConfetti,
    launchConfetti,
  };
})(window);
