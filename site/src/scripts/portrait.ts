// Retrato em pontos: a foto vira uma grade de pontos (tamanho e cor pelo brilho). O cursor (ou o
// dedo) é uma esfera que empurra os pontos para a borda e amplia os do meio, como uma lente;
// soltos, voltam para o lugar com mola. A <img> continua lá por baixo (texto alternativo).

const GAP = 4; // px CSS entre centros
const BUCKETS = ['#4a4a4a', '#8c8c8c', '#e6e6e6', '#fff6e3'];

type Dot = { hx: number; hy: number; x: number; y: number; vx: number; vy: number; r: number; b: number };

export function mountPortrait(box: HTMLElement, reduced: boolean): void {
  const img = box.querySelector('img');
  if (!img) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'portrait__dots';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let dots: Dot[] = [];
  let W = 0;
  let H = 0;
  let dpr = 1;
  let raf = 0;
  let px = 0;
  let py = 0;
  let pull = 0; // 0 = sem cursor, 1 = cursor em cima (suavizado)
  let pullT = 0;

  function build() {
    W = box.clientWidth;
    H = box.clientHeight;
    if (!W || !H) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const cols = Math.floor(W / GAP);
    const rows = Math.floor(H / GAP);
    // amostra a foto já reduzida: cada pixel da miniatura é a média de uma célula
    const probe = document.createElement('canvas');
    probe.width = cols;
    probe.height = rows;
    const pctx = probe.getContext('2d', { willReadFrequently: true });
    if (!pctx) return;
    pctx.drawImage(img!, 0, 0, cols, rows);
    let data: Uint8ClampedArray;
    try {
      data = pctx.getImageData(0, 0, cols, rows).data;
    } catch {
      return; // imagem de outra origem (não deveria acontecer: é do próprio site)
    }
    const old = dots;
    dots = [];
    const ox = (W - (cols - 1) * GAP) / 2;
    const oy = (H - (rows - 1) * GAP) / 2;
    // a foto tem fundo claro (rua): uma elipse em volta da cabeça apaga o fundo e o contraste
    // é esticado só com o rosto
    const lum: number[] = [];
    const mask: number[] = [];
    const inside: number[] = [];
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const k = (j * cols + i) * 4;
        const l = (0.2126 * data[k]! + 0.7152 * data[k + 1]! + 0.0722 * data[k + 2]!) / 255;
        // elipse da cabeça (some o fundo) e elipse do rosto (base do contraste)
        const ex = (i / cols - 0.5) / 0.31;
        const ey = (j / rows - 0.44) / 0.42;
        const e = ex * ex + ey * ey;
        const m = 1 - Math.min(1, Math.max(0, (e - 0.75) / 0.45));
        const fx = (i / cols - 0.5) / 0.19;
        const fy = (j / rows - 0.5) / 0.24;
        lum.push(l);
        mask.push(0.06 + 0.94 * m);
        if (fx * fx + fy * fy < 1) inside.push(l);
      }
    }
    inside.sort((a, b) => a - b);
    const lo = inside[Math.floor(inside.length * 0.05)] ?? 0;
    const hi = inside[Math.floor(inside.length * 0.97)] ?? 1;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const n = j * cols + i;
        const v = Math.min(1, Math.max(0, (lum[n]! - lo) / Math.max(0.05, hi - lo))) ** 1.45 * mask[n]!;
        if (v < 0.06) continue;
        const hx = ox + i * GAP;
        const hy = oy + j * GAP;
        dots.push({ hx, hy, x: hx, y: hy, vx: 0, vy: 0, r: 0.35 + v * GAP * 0.52, b: v < 0.3 ? 0 : v < 0.55 ? 1 : v < 0.9 ? 2 : 3 });
      }
    }
    // primeira vez: os pontos chegam espalhados e se juntam
    if (!old.length && !reduced) {
      for (const d of dots) {
        const a = Math.random() * Math.PI * 2;
        const m = 10 + Math.random() * 30;
        d.x += Math.cos(a) * m;
        d.y += Math.sin(a) * m;
      }
    }
  }

  function draw() {
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.clearRect(0, 0, W, H);
    const R = Math.max(W, H) * 0.26;
    for (let b = 0; b < BUCKETS.length; b++) {
      ctx!.fillStyle = BUCKETS[b]!;
      ctx!.beginPath();
      for (const d of dots) {
        if (d.b !== b) continue;
        let r = d.r;
        if (pull > 0.01) {
          const dist = Math.hypot(d.hx - px, d.hy - py);
          if (dist < R) r *= 1 + 0.9 * pull * (1 - dist / R) ** 1.5; // lente: o meio cresce
        }
        ctx!.moveTo(d.x + r, d.y);
        ctx!.arc(d.x, d.y, r, 0, Math.PI * 2);
      }
      ctx!.fill();
    }
  }

  function step(): boolean {
    pull += (pullT - pull) * 0.15;
    if (Math.abs(pullT - pull) < 0.002) pull = pullT;
    const R = Math.max(W, H) * 0.26;
    let energy = Math.abs(pullT - pull);
    for (const d of dots) {
      let tx = d.hx;
      let ty = d.hy;
      if (pull > 0.01) {
        const dx = d.hx - px;
        const dy = d.hy - py;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < R) {
          // esfera: empurra para fora, mais forte perto do centro
          const push = R * 0.36 * pull * (1 - dist / R);
          tx += (dx / dist) * push;
          ty += (dy / dist) * push;
        }
      }
      d.vx = (d.vx + (tx - d.x) * 0.14) * 0.78;
      d.vy = (d.vy + (ty - d.y) * 0.14) * 0.78;
      d.x += d.vx;
      d.y += d.vy;
      energy += Math.abs(d.vx) + Math.abs(d.vy) + Math.abs(tx - d.x) * 0.1;
    }
    return energy > 0.05 * Math.max(1, dots.length / 50);
  }

  let visible = false;
  function tick() {
    raf = 0;
    const moving = step();
    draw();
    if ((moving || pullT > 0) && visible && !document.hidden) raf = requestAnimationFrame(tick);
  }
  const wake = () => {
    if (!raf && visible && !reduced) raf = requestAnimationFrame(tick);
  };

  const move = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    // a caixa pode estar em escala (chegada da queda): converte para px da caixa
    px = ((e.clientX - r.left) / r.width) * W;
    py = ((e.clientY - r.top) / r.height) * H;
    pullT = 1;
    wake();
  };
  const leave = () => {
    pullT = 0;
    wake();
  };

  const start = () => {
    build();
    if (!dots.length) return;
    box.append(canvas);
    box.classList.add('has-dots');
    draw();
    if (reduced) {
      // sem movimento: pontos já no lugar, sem lente
      for (const d of dots) {
        d.x = d.hx;
        d.y = d.hy;
      }
      draw();
      return;
    }
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerdown', move);
    canvas.addEventListener('pointerleave', leave);
    canvas.addEventListener('pointerup', (e) => e.pointerType !== 'mouse' && leave());
    canvas.addEventListener('pointercancel', leave);
    new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      wake();
    }).observe(box);
    let t = 0;
    new ResizeObserver(() => {
      clearTimeout(t);
      t = window.setTimeout(() => {
        if (box.clientWidth === W && box.clientHeight === H) return;
        build();
        draw();
      }, 120);
    }).observe(box);
  };

  if (img.complete && img.naturalWidth) start();
  else img.addEventListener('load', start, { once: true });
}
