// Foto em pixels: a foto vira um mosaico de quadradinhos coloridos (cor média de cada célula).
// O cursor (ou o dedo) é uma esfera que empurra os pixels para a borda e amplia os do meio, como
// uma lente; soltos, voltam para o lugar com mola. O botão embaixo alterna para a foto original.
// A <img> continua lá por baixo (texto alternativo e tamanho da caixa).

const GAP = 4; // px CSS entre centros
const SIZE = 3.3; // lado do quadradinho (sobra uma linha fina entre eles)

type Px = { hx: number; hy: number; x: number; y: number; vx: number; vy: number; c: string };

export function mountPortrait(box: HTMLElement, toggle: HTMLButtonElement | null, reduced: boolean): void {
  const img = box.querySelector('img');
  if (!img) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'portrait__dots';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let pxs: Px[] = [];
  let W = 0;
  let H = 0;
  let dpr = 1;
  let raf = 0;
  let px = 0;
  let py = 0;
  let pull = 0; // 0 = sem cursor, 1 = cursor em cima (suavizado)
  let pullT = 0;
  let photo = false;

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
    const first = !pxs.length;
    pxs = [];
    const ox = (W - (cols - 1) * GAP) / 2;
    const oy = (H - (rows - 1) * GAP) / 2;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const k = (j * cols + i) * 4;
        const hx = ox + i * GAP;
        const hy = oy + j * GAP;
        pxs.push({ hx, hy, x: hx, y: hy, vx: 0, vy: 0, c: `rgb(${data[k]},${data[k + 1]},${data[k + 2]})` });
      }
    }
    // primeira vez: os pixels chegam espalhados e se juntam
    if (first && !reduced) {
      for (const p of pxs) {
        const a = Math.random() * Math.PI * 2;
        const m = 8 + Math.random() * 26;
        p.x += Math.cos(a) * m;
        p.y += Math.sin(a) * m;
      }
    }
  }

  const radius = () => Math.max(W, H) * 0.26;
  function draw() {
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.clearRect(0, 0, W, H);
    const R = radius();
    for (const p of pxs) {
      let s = SIZE;
      if (pull > 0.01) {
        const dist = Math.hypot(p.hx - px, p.hy - py);
        if (dist < R) s *= 1 + 0.9 * pull * (1 - dist / R) ** 1.5; // lente: o meio cresce
      }
      ctx!.fillStyle = p.c;
      ctx!.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    }
  }

  function step(): boolean {
    pull += (pullT - pull) * 0.15;
    if (Math.abs(pullT - pull) < 0.002) pull = pullT;
    const R = radius();
    let energy = Math.abs(pullT - pull);
    for (const p of pxs) {
      let tx = p.hx;
      let ty = p.hy;
      if (pull > 0.01) {
        const dx = p.hx - px;
        const dy = p.hy - py;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < R) {
          // esfera: empurra para fora, mais forte perto do centro
          const push = R * 0.36 * pull * (1 - dist / R);
          tx += (dx / dist) * push;
          ty += (dy / dist) * push;
        }
      }
      p.vx = (p.vx + (tx - p.x) * 0.14) * 0.78;
      p.vy = (p.vy + (ty - p.y) * 0.14) * 0.78;
      p.x += p.vx;
      p.y += p.vy;
      energy += Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(tx - p.x) * 0.1;
    }
    return energy > 0.05 * Math.max(1, pxs.length / 50);
  }

  let visible = false;
  function tick() {
    raf = 0;
    const moving = step();
    draw();
    if ((moving || pullT > 0) && visible && !document.hidden && !photo) raf = requestAnimationFrame(tick);
  }
  const wake = () => {
    if (!raf && visible && !reduced && !photo) raf = requestAnimationFrame(tick);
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

  // foto original / pixels
  if (toggle) {
    toggle.addEventListener('click', () => {
      photo = !photo;
      box.classList.toggle('is-photo', photo);
      toggle.setAttribute('aria-pressed', String(photo));
      toggle.textContent = (photo ? toggle.dataset['pixels'] : toggle.dataset['photo']) ?? '';
      if (!photo) {
        draw();
        wake();
      }
    });
  }

  const start = () => {
    build();
    if (!pxs.length) return;
    box.append(canvas);
    box.classList.add('has-dots');
    if (toggle) toggle.hidden = false;
    if (reduced) {
      // sem movimento: pixels já no lugar, sem lente
      for (const p of pxs) {
        p.x = p.hx;
        p.y = p.hy;
      }
      draw();
      return;
    }
    draw();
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
