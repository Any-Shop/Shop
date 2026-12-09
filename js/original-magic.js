/* =====================================================
   ORIGINAL RGB MAGIC TRAIL - Exact from your index.html
===================================================== */

const canvas = document.getElementById("magicCanvas");
const ctx = canvas.getContext("2d", { alpha: true, desynchronized: true });

let W = 0, H = 0, DPR = 1;

function resizeCanvas() {
  DPR = Math.min(window.devicePixelRatio || 1, 1.25);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.floor(W * DPR);
  canvas.height = Math.floor(H * DPR);
  canvas.style.width = W + "px";
  canvas.style.height = H + "px";
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
resizeCanvas();
window.addEventListener("resize", resizeCanvas, { passive: true });

const MAX_TRAIL = window.innerWidth < 600 ? 18 : 28;
const MAX_STARS = window.innerWidth < 600 ? 12 : 22;

const trail = [];
const stars = [];
let hue = 0;
let lastX = -999, lastY = -999, lastMove = 0;

function addPoint(x, y) {
  const now = performance.now();
  if (now - lastMove < 16) return;
  lastMove = now;
  const dx = x - lastX, dy = y - lastY;
  const distance = Math.hypot(dx, dy);
  if (distance < 4) return;

  trail.push({ x, y, life: 1 });
  if (trail.length > MAX_TRAIL) trail.shift();

  if (Math.random() < 0.35 && stars.length < MAX_STARS) {
    stars.push({
      x: x + (Math.random() - 0.5) * 12,
      y: y + (Math.random() - 0.5) * 12,
      size: Math.random() * 3 + 2,
      life: 1,
      vx: (Math.random() - 0.5) * 0.8,
      vy: (Math.random() - 0.5) * 0.8 - 0.3
    });
  }

  lastX = x; lastY = y;
}

document.addEventListener("mousemove", e => addPoint(e.clientX, e.clientY), { passive: true });
document.addEventListener("touchmove", e => { if (e.touches[0]) addPoint(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });

function drawMagic() {
  ctx.clearRect(0, 0, W, H);

  // Stars
  for (let i = stars.length - 1; i >= 0; i--) {
    const s = stars[i];
    s.x += s.vx; s.y += s.vy; s.life -= 0.015;
    if (s.life <= 0) { stars.splice(i, 1); continue; }
    const alpha = Math.max(0, Math.min(1, s.life));
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size * alpha, 0, Math.PI * 2);
    ctx.fillStyle = `hsla(${hue + 60}, 100%, 70%, ${alpha * 0.9})`;
    ctx.shadowColor = `hsla(${hue + 60}, 100%, 70%, ${alpha})`;
    ctx.shadowBlur = 8;
    ctx.fill();
  }
  ctx.shadowBlur = 0;

  // Trail
  if (trail.length > 1) {
    const gradient = ctx.createLinearGradient(trail[0].x, trail[0].y, trail[trail.length - 1].x, trail[trail.length - 1].y);
    gradient.addColorStop(0, `hsla(${hue}, 100%, 65%, 0)`);
    gradient.addColorStop(0.5, `hsla(${hue + 120}, 100%, 60%, 1)`);
    gradient.addColorStop(1, `hsla(${hue + 240}, 100%, 55%, 0)`);

    ctx.beginPath();
    ctx.moveTo(trail[0].x, trail[0].y);
    for (let i = 1; i < trail.length; i++) {
      const t = trail[i], p = trail[i - 1];
      const cpx = (p.x + t.x) / 2, cpy = (p.y + t.y) / 2;
      ctx.quadraticCurveTo(p.x, p.y, cpx, cpy);
    }
    ctx.lineCap = "round"; ctx.lineJoin = "round";

    ctx.lineWidth = 14;
    ctx.strokeStyle = `hsla(${hue + 60}, 100%, 60%, 0.13)`;
    ctx.stroke();

    ctx.lineWidth = 7;
    ctx.strokeStyle = gradient;
    ctx.stroke();

    ctx.lineWidth = 1.8;
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.stroke();
  }

  // Fade trail
  for (let i = trail.length - 1; i >= 0; i--) {
    trail[i].life -= 0.03;
    if (trail[i].life <= 0) trail.splice(i, 1);
  }

  hue = (hue + 0.5) % 360;
  requestAnimationFrame(drawMagic);
}
drawMagic();

// ESC key to close filter drawer
document.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    const overlay = document.getElementById("filterOverlay");
    const drawer = document.getElementById("filterDrawer");
    if (overlay && drawer) { overlay.classList.remove("active"); drawer.classList.remove("active"); }
  }
});
