(() => {
  const canvas = document.getElementById('network');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const points = [];
  let width = 0, height = 0, radius, pointer, frame, previous = 0;
  const random = Math.random;

  function addPoint(x = random() * width, y = random() * height) {
    points.push({
      x, y, r: 0.7 + random() * 4.3,
      vx: (random() - 0.5) * 158, vy: (random() - 0.5) * 158
    });
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    for (const p of points) {
      p.x *= w / width;
      p.y *= h / height;
    }
    width = w;
    height = h;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    radius = w < 600 ? 112 : 150;
    const count = Math.min(260, Math.ceil(w * h / (w < 600 ? 4600 : 9000)));
    if (points.length > count) points.length = count;
    while (points.length < count) addPoint();
    draw();
  }

  function move(p, dt) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (pointer) {
      const dx = p.x - pointer.x, dy = p.y - pointer.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 0 && distance < 200) {
        const push = 640 * (1 - distance / 200) ** 2 * dt / distance;
        p.x += dx * push;
        p.y += dy * push;
      }
    }
    // Wrap just outside the visible area so points keep crossing the edges.
    if (p.x < -p.r) p.x = width + p.r;
    else if (p.x > width + p.r) p.x = -p.r;
    if (p.y < -p.r) p.y = height + p.r;
    else if (p.y > height + p.r) p.y = -p.r;
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = ctx.fillStyle = '#fff';
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      for (let j = i + 1; j < points.length; j++) {
        const q = points[j], dx = p.x - q.x, dy = p.y - q.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= radius * radius) continue;
        ctx.globalAlpha = 0.4 * (1 - Math.sqrt(d2) / radius);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function animate(now) {
    const dt = Math.min((now - previous) / 1000, 0.05);
    if (dt >= 1 / 65) {
      for (const p of points) move(p, dt);
      draw();
      previous = now;
    }
    frame = requestAnimationFrame(animate);
  }

  function syncMotion() {
    cancelAnimationFrame(frame);
    pointer = null;
    if (!motion.matches && !document.hidden) {
      previous = performance.now();
      frame = requestAnimationFrame(animate);
    }
  }

  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' && !motion.matches) pointer = {x:e.offsetX, y:e.offsetY};
  });
  canvas.addEventListener('pointerleave', () => {pointer = null});
  canvas.addEventListener('click', e => {
    if (motion.matches) return;
    for (let i = 0; i < 4; i++) addPoint(e.offsetX, e.offsetY);
    if (points.length > 280) points.splice(0, 4);
  });
  new ResizeObserver(resize).observe(canvas);
  motion.addEventListener('change', syncMotion);
  document.addEventListener('visibilitychange', syncMotion);
  resize();
  syncMotion();
})();
