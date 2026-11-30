// Projetos em órbita do buraco negro: os cards giram num anel inclinado em volta do disco (o mouse
// inclina a câmera do buraco e o anel junto), quem passa por trás some atrás da sombra.
// Clique (ou Enter) num card: a órbita para, a câmera se aproxima, o card vem para a frente
// ampliado e o painel com as informações aparece. Voltar, Esc ou clique fora fecha.
// O HTML já vem pronto do Astro (textos escapados lá); aqui só posição, classes e hidden.
import type { Hole } from './hole';

export interface OrbitOpts {
  reduced: boolean;
  /** velocidade do scroll suave (px por quadro, com sinal); 0 sem Lenis */
  velocity: () => number;
  /** visitante pausou as animações */
  still: () => boolean;
}

const TAU = Math.PI * 2;
const FRONT = Math.PI / 2; // embaixo no anel = mais perto da câmera
const BASE_EL = 0.22; // elevação da câmera (rad): disco quase de lado, arco de cima à mostra
const OMEGA = -0.12; // rad/s, mesmo sentido do disco (o lado da frente anda para a direita)
const D = 30; // distância da câmera no shader
const DISK = 9.5; // raio externo do disco no shader
const ROLL = -0.12; // anel girado de leve na tela

export function mountOrbit(root: HTMLElement, opts: OrbitOpts): void {
  const stage = root.querySelector<HTMLElement>('[data-orbit-stage]');
  const canvas = root.querySelector<HTMLCanvasElement>('[data-orbit-hole]');
  const panel = root.querySelector<HTMLElement>('[data-orbit-panel]');
  if (!stage || !canvas || !panel) return;
  const cards = [...root.querySelectorAll<HTMLButtonElement>('[data-orbit-card]')];
  const infos = [...root.querySelectorAll<HTMLElement>('[data-orbit-info]')];
  const N = cards.length;
  if (!N) return;
  const STEP = TAU / N;
  const auto = () => !opts.reduced && !opts.still() && opened < 0;

  // ---------- estado ----------
  let angle = FRONT; // card 0 na frente
  let angVel = 0;
  let target: number | null = null;
  let holdUntil = 0;
  let spin = 0;
  let az = 0;
  let el = BASE_EL;
  let azT = 0;
  let elT = BASE_EL;
  let W = 0;
  let H = 0;
  let pxPerUnit = 1;
  let incl = 0.3; // inclinação extra do anel: maior em palco alto (celular) para usar a altura
  let narrow = false;
  let opened = -1; // card ampliado
  let zoomK = 0; // 0 = órbita, 1 = card ampliado
  let zoomT = 0;
  const size: [number, number][] = cards.map(() => [0, 0]);

  const measure = () => {
    W = stage.clientWidth;
    H = stage.clientHeight;
    narrow = W < 640;
    pxPerUnit = Math.min((W * (narrow ? 0.5 : 0.34)) / DISK, (H * 0.46) / DISK);
    incl = Math.min(narrow ? 0.95 : 0.62, Math.max(0.3, 0.3 + (H / Math.max(1, W) - 0.75) * 0.6));
    cards.forEach((c, i) => (size[i] = [c.offsetWidth, c.offsetHeight]));
    hole?.resize();
    needs = true;
  };
  // a câmera do buraco se aproxima no zoom
  const holeZoom = () => (pxPerUnit * (1 + 0.45 * zoomK) * D) / Math.max(1, H);

  // ---------- cards ----------
  let frontIdx = -1;
  function place() {
    const cx = W / 2;
    const cy = H / 2;
    const cw = size[0]?.[0] ?? 0;
    // celular: o anel pode passar um pouco da borda (os cards entram e saem da tela girando)
    const rx = narrow ? W * 0.42 : Math.min(Math.max(13 * pxPerUnit, W * 0.36), W / 2 - cw * 0.45);
    const ry = rx * Math.sin(el + incl);
    const cr = Math.cos(ROLL);
    const sr = Math.sin(ROLL);
    const z = zoomK * zoomK * (3 - 2 * zoomK); // suaviza
    let best = -2;
    let bestI = 0;
    cards.forEach((card, i) => {
      const th = angle + i * STEP + az;
      const depth = Math.sin(th); // 1 = frente
      const k = (depth + 1) / 2;
      let s = 0.6 + 0.4 * k;
      const [w, h] = size[i]!;
      const ex = rx * Math.cos(th);
      const ey = ry * depth;
      let x = cx + ex * cr - ey * sr;
      let y = cy + ex * sr + ey * cr;
      let op = 0.3 + 0.7 * k;
      let zi = depth > 0 ? 10 + Math.round(depth * 10) : 1 + Math.round(k * 3);
      if (i === opened) {
        // vem para a frente, ampliado: à esquerda do painel (no celular, em cima)
        const fx = narrow ? cx : W * 0.3;
        const fy = narrow ? Math.max(h * 0.9, H * 0.2) : cy;
        const fs = narrow ? Math.min(1.5, (W * 0.62) / w) : Math.min(2, (W * 0.34) / w);
        x += (fx - x) * z;
        y += (fy - y) * z;
        s += (fs - s) * z;
        op += (1 - op) * z;
        zi = 40;
      } else if (opened >= 0 || zoomK > 0) {
        op *= 1 - 0.85 * z;
      }
      card.style.transform = `translate3d(${(x - w / 2).toFixed(1)}px, ${(y - h / 2).toFixed(1)}px, 0) scale(${s.toFixed(3)})`;
      card.style.opacity = op.toFixed(3);
      card.style.zIndex = String(zi);
      if (depth > best) {
        best = depth;
        bestI = i;
      }
    });
    if (bestI !== frontIdx) {
      cards[frontIdx]?.classList.remove('is-front');
      cards[bestI]!.classList.add('is-front');
      frontIdx = bestI;
    }
  }

  const nearest = (a: number) => a + Math.round((angle - a) / TAU) * TAU;
  /** gira o anel até o card i ficar na frente */
  function bring(i: number) {
    const goal = nearest(FRONT - az - i * STEP);
    if (opts.reduced) {
      angle = goal;
      needs = true;
    } else {
      target = goal;
      angVel = 0;
    }
    holdUntil = performance.now() + 5000;
    wake();
  }

  // ---------- zoom ----------
  let hideTimer = 0;
  function open(i: number) {
    if (opened === i) return;
    clearTimeout(hideTimer);
    cards.forEach((c, k) => {
      c.setAttribute('aria-expanded', String(k === i));
      c.classList.toggle('is-open', k === i);
    });
    infos.forEach((el, k) => (el.hidden = k !== i));
    opened = i;
    zoomT = 1;
    stage!.classList.add('is-zoomed');
    panel!.classList.add('is-open');
    bring(i);
    if (opts.reduced) zoomK = 1;
    // leva o foco para o título do projeto (leitor de tela anuncia o painel)
    setTimeout(() => infos[i]?.querySelector<HTMLElement>('.orbit__title')?.focus({ preventScroll: true }), opts.reduced ? 0 : 350);
    wake();
  }
  function close(refocus = true) {
    if (opened < 0) return;
    const i = opened;
    opened = -1;
    zoomT = 0;
    if (opts.reduced) zoomK = 0;
    cards[i]!.setAttribute('aria-expanded', 'false');
    cards[i]!.classList.remove('is-open');
    stage!.classList.remove('is-zoomed');
    panel!.classList.remove('is-open');
    hideTimer = window.setTimeout(() => infos[i] && (infos[i]!.hidden = true), opts.reduced ? 0 : 300);
    holdUntil = performance.now() + 2500;
    if (refocus) cards[i]!.focus({ preventScroll: true });
    needs = true;
    wake();
  }
  root.querySelectorAll<HTMLButtonElement>('[data-orbit-close]').forEach((b) => b.addEventListener('click', () => close()));
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && opened >= 0) {
      e.preventDefault();
      close();
    }
  });
  cards.forEach((c, i) => {
    // teclado: Tab traz o card para a frente; Enter/espaço abre (o clique do botão)
    c.addEventListener('focus', () => opened < 0 && bring(i));
    c.addEventListener('click', (e) => {
      // clique do mouse/dedo já é tratado no pointerup (para não abrir depois de arrastar)
      if (e.detail === 0) {
        if (opened === i) close();
        else open(i);
      }
    });
  });

  // ---------- arrastar o anel / clicar ----------
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let drag: { x: number; t: number; moved: boolean; id: number; last: number; v: number } | null = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('[data-orbit-panel]')) return;
    drag = { x: e.clientX, t: performance.now(), moved: false, id: e.pointerId, last: e.clientX, v: 0 };
  });
  stage.addEventListener('pointermove', (e) => {
    if (fine && e.pointerType === 'mouse') {
      const r = stage.getBoundingClientRect();
      azT = ((e.clientX - r.left) / r.width - 0.5) * 0.3;
      elT = BASE_EL - ((e.clientY - r.top) / r.height - 0.5) * 0.12;
      // mouse em cima de um card: a órbita espera (fica fácil de clicar)
      if ((e.target as HTMLElement).closest('[data-orbit-card]')) holdUntil = performance.now() + 900;
      wake();
    }
    if (!drag || e.pointerId !== drag.id || opened >= 0) return;
    const dx = e.clientX - drag.last;
    if (!drag.moved && Math.abs(e.clientX - drag.x) > 6) {
      drag.moved = true;
      target = null;
      stage.setPointerCapture(e.pointerId);
      stage.classList.add('is-dragging');
    }
    if (!drag.moved) return;
    const now = performance.now();
    const da = -dx / Math.max(80, W * 0.36);
    angle += da;
    drag.v = (da / Math.max(1, now - drag.t)) * 1000;
    drag.t = now;
    drag.last = e.clientX;
    holdUntil = now + 2500;
    needs = true;
    wake();
  });
  const endDrag = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.moved) {
      angVel = opts.reduced ? 0 : Math.max(-4, Math.min(4, drag.v));
      stage.classList.remove('is-dragging');
    } else if (e.type === 'pointerup') {
      const card = (e.target as HTMLElement).closest<HTMLElement>('[data-orbit-card]');
      if (card) {
        const i = Number(card.dataset['orbitCard']);
        if (opened === i) close();
        else open(i);
      } else if (opened >= 0) close(false); // clique fora do card e do painel
    }
    drag = null;
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('pointerleave', () => {
    azT = 0;
    elT = BASE_EL;
  });

  // ---------- buraco negro (WebGL, carregado só perto da tela) ----------
  let hole: Hole | null = null;
  let frame = 0;
  let slow = 0;
  let fast = 0;
  let lastCheck = 0;

  // ---------- laço ----------
  let visible = false;
  let raf = 0;
  let last = 0;
  let needs = true;
  function wake() {
    if (!raf && visible && !document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }
  function tick(now: number) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    let moving = false;

    // câmera segue o mouse com atraso
    az += (azT - az) * (1 - Math.exp(-dt * 4));
    el += (elT - el) * (1 - Math.exp(-dt * 4));
    if (Math.abs(azT - az) > 1e-4 || Math.abs(elT - el) > 1e-4) moving = true;

    // zoom
    if (zoomK !== zoomT) {
      zoomK += (zoomT - zoomK) * (1 - Math.exp(-dt * 6));
      if (Math.abs(zoomT - zoomK) < 0.002) zoomK = zoomT;
      moving = true;
    }

    const v = opts.velocity();
    if (drag?.moved) {
      moving = true;
    } else if (target !== null) {
      angle += (target - angle) * (1 - Math.exp(-dt * 5));
      if (Math.abs(target - angle) < 0.002) {
        angle = target;
        target = null;
      }
      moving = true;
    } else {
      const holding = now < holdUntil;
      const goal = auto() && !holding ? OMEGA * (1 + Math.min(6, Math.abs(v) * 0.12)) : 0;
      angVel += (goal - angVel) * (1 - Math.exp(-dt * 2.5));
      if (Math.abs(angVel) > 1e-4) {
        angle += angVel * dt;
        moving = true;
      } else angVel = 0;
      if (auto() && holding) moving = true; // espera o fim da pausa
    }
    if (!opts.reduced && !opts.still()) {
      spin += dt * (opened >= 0 ? 0.25 : 0.5 + Math.min(4, Math.abs(v) * 0.06));
      moving = true;
    }
    if (moving || needs) place();

    if (hole && (moving || needs)) {
      // buraco a 30 quadros/s basta; os cards seguem a 60
      if (needs || (frame++ & 1) === 0) hole.render({ spin, az, el });
      // resolução adaptativa: máquina lenta renderiza menos pixels
      if (dt > 0.03) slow++;
      else if (dt < 0.018) fast++;
      if (now - lastCheck > 2000) {
        const s = hole.scale();
        if (slow > 30 && s > 0.36) hole.setScale(s * 0.8);
        else if (fast > 100 && slow < 3 && s < 0.72) hole.setScale(Math.min(0.72, s * 1.1));
        slow = fast = 0;
        lastCheck = now;
      }
    }
    needs = false;
    if (moving && visible && !document.hidden) raf = requestAnimationFrame(tick);
  }

  new ResizeObserver(() => {
    measure();
    wake();
  }).observe(stage);
  document.addEventListener('visibilitychange', wake);
  document.addEventListener('kel:motion', () => {
    needs = true;
    wake();
  });
  window.addEventListener('scroll', wake, { passive: true });

  let loading = false;
  new IntersectionObserver(
    ([e]) => {
      visible = !!e?.isIntersecting;
      if (visible && !hole && !loading) {
        loading = true;
        void import('./hole')
          .then(({ createHole }) => {
            hole = createHole(canvas, holeZoom);
            if (hole) {
              stage.classList.add('has-gl');
              needs = true;
            }
            wake();
          })
          .catch(() => {
            /* fica o buraco desenhado em CSS */
          });
      }
      wake();
    },
    { rootMargin: '300px 0px' },
  ).observe(root);

  measure();
  place();
}
