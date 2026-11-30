// Projetos em órbita do buraco negro: os cards giram num anel inclinado no mesmo plano do disco
// (o mouse inclina a câmera do buraco e o anel junto), quem passa por trás some atrás da sombra.
// Lista de nomes ao lado: escolher um traz o card para a frente e mostra os detalhes; os nomes
// entortam em arco com a velocidade do scroll e voltam com mola.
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
const RING = 13; // raio do anel dos cards, nas mesmas unidades
// a órbita dos cards é inclinada em relação ao disco (passa por baixo e por cima do buraco, sem
// cobrir a sombra) e girada de leve na tela
const ROLL = -0.14;

export function mountOrbit(root: HTMLElement, opts: OrbitOpts): void {
  const stage = root.querySelector<HTMLElement>('[data-orbit-stage]');
  const canvas = root.querySelector<HTMLCanvasElement>('[data-orbit-hole]');
  if (!stage || !canvas) return;
  const cards = [...root.querySelectorAll<HTMLElement>('[data-orbit-card]')];
  const names = [...root.querySelectorAll<HTMLButtonElement>('[data-orbit-pick]')];
  const infos = [...root.querySelectorAll<HTMLElement>('[data-orbit-info]')];
  const N = cards.length;
  if (!N) return;
  const STEP = TAU / N;
  const auto = () => !opts.reduced && !opts.still();

  // ---------- estado ----------
  let angle = FRONT; // card 0 na frente
  let angVel = 0;
  let target: number | null = null;
  let holdUntil = 0;
  let selected = 0;
  let spin = 0;
  let az = 0;
  let el = BASE_EL;
  let azT = 0;
  let elT = BASE_EL;
  let W = 0;
  let H = 0;
  let pxPerUnit = 1;
  let zoom = 1.6;
  let incl = 0.3; // inclinação extra do anel: maior em palco alto (celular) para usar a altura
  const size: [number, number][] = cards.map(() => [0, 0]);

  const measure = () => {
    W = stage.clientWidth;
    H = stage.clientHeight;
    // disco cabe com folga; anel dos cards por fora dele
    const narrow = W < 560;
    pxPerUnit = Math.min((W * (narrow ? 0.44 : 0.35)) / DISK, (H * 0.42) / DISK);
    incl = Math.min(0.62, Math.max(0.3, 0.3 + (H / Math.max(1, W) - 0.75) * 0.6));
    zoom = (pxPerUnit * D) / Math.max(1, H);
    cards.forEach((c, i) => (size[i] = [c.offsetWidth, c.offsetHeight]));
    measureChars();
    hole?.resize();
    needs = true;
  };

  // ---------- cards ----------
  let frontIdx = -1;
  function place() {
    const cx = W / 2;
    const cy = H / 2;
    const rx = Math.min(RING * pxPerUnit, W / 2 - (size[0]?.[0] ?? 0) * 0.32);
    const ry = rx * Math.sin(el + incl);
    const cr = Math.cos(ROLL);
    const sr = Math.sin(ROLL);
    let best = -2;
    let bestI = 0;
    cards.forEach((card, i) => {
      const th = angle + i * STEP + az;
      const depth = Math.sin(th); // 1 = frente
      const k = (depth + 1) / 2;
      const s = 0.6 + 0.4 * k;
      const [w, h] = size[i]!;
      const ex = rx * Math.cos(th);
      const ey = ry * depth;
      const x = cx + ex * cr - ey * sr - w / 2;
      const y = cy + ex * sr + ey * cr - h / 2;
      card.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${s.toFixed(3)})`;
      card.style.opacity = (0.3 + 0.7 * k).toFixed(3);
      // atrás do buraco (canvas no z-index 5) ou na frente dele
      card.style.zIndex = String(depth > 0 ? 10 + Math.round(depth * 10) : 1 + Math.round(k * 3));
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
  function select(i: number, fromUser = true) {
    selected = i;
    names.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    infos.forEach((el, k) => (el.hidden = k !== i));
    cards.forEach((c, k) => c.classList.toggle('is-selected', k === i));
    const goal = nearest(FRONT - az - i * STEP);
    if (opts.reduced) {
      angle = goal;
      needs = true;
    } else {
      target = goal;
      angVel = 0;
    }
    if (fromUser) holdUntil = performance.now() + 6000;
    wake();
  }

  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  names.forEach((b, i) => {
    b.addEventListener('click', () => select(i));
    b.addEventListener('focus', () => select(i));
    if (fine) b.addEventListener('pointerenter', () => i !== selected && select(i));
  });

  // ---------- arrastar o anel / clicar num card ----------
  let drag: { x: number; t: number; moved: boolean; id: number; last: number; v: number } | null = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    drag = { x: e.clientX, t: performance.now(), moved: false, id: e.pointerId, last: e.clientX, v: 0 };
    target = null;
  });
  stage.addEventListener('pointermove', (e) => {
    if (fine && e.pointerType === 'mouse') {
      const r = stage.getBoundingClientRect();
      azT = ((e.clientX - r.left) / r.width - 0.5) * 0.3;
      elT = BASE_EL - ((e.clientY - r.top) / r.height - 0.5) * 0.12;
      wake();
    }
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.last;
    if (!drag.moved && Math.abs(e.clientX - drag.x) > 6) {
      drag.moved = true;
      stage.setPointerCapture(e.pointerId);
      stage.classList.add('is-dragging');
    }
    if (!drag.moved) return;
    const now = performance.now();
    const rx = Math.max(60, RING * pxPerUnit);
    // arrasto para a direita leva o card da frente para a direita
    const da = -dx / rx;
    angle += da;
    drag.v = da / Math.max(1, now - drag.t) * 1000;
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
    } else {
      const card = (e.target as HTMLElement).closest<HTMLElement>('[data-orbit-card]');
      if (card) select(Number(card.dataset['orbitCard']));
    }
    drag = null;
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('pointerleave', () => {
    azT = 0;
    elT = BASE_EL;
  });

  // ---------- nomes que entortam com o scroll ----------
  type Ch = { el: HTMLElement; u: number; half: number };
  const chars: Ch[] = [];
  names.forEach((b) => b.querySelectorAll<HTMLElement>('.orbit__c').forEach((el) => chars.push({ el, u: 0, half: 1 })));
  function measureChars() {
    chars.forEach((c) => {
      const btn = c.el.closest<HTMLElement>('.orbit__name')!;
      const w = btn.clientWidth || 1;
      const x = c.el.offsetLeft + c.el.offsetWidth / 2;
      c.u = Math.max(-1, Math.min(1, (x / w) * 2 - 1));
      c.half = w / 2;
    });
  }
  let bend = 0;
  let bendV = 0;
  let bent = false;
  function bendNames() {
    const v = opts.reduced ? 0 : opts.velocity();
    const goal = Math.max(-28, Math.min(28, -v * 1.1));
    bendV += (goal - bend) * 0.12;
    bendV *= 0.78;
    bend += bendV;
    if (Math.abs(goal) < 0.05 && Math.abs(bend) < 0.06 && Math.abs(bendV) < 0.06) {
      bend = 0;
      bendV = 0;
      if (bent) {
        chars.forEach((c) => (c.el.style.transform = ''));
        bent = false;
      }
      return false;
    }
    bent = true;
    for (const c of chars) {
      const y = bend * (1 - c.u * c.u);
      const rot = (Math.atan((-2 * bend * c.u) / c.half) * 180) / Math.PI;
      c.el.style.transform = `translateY(${y.toFixed(2)}px) rotate(${rot.toFixed(2)}deg)`;
    }
    return true;
  }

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
    if (auto()) {
      spin += dt * (0.5 + Math.min(4, Math.abs(v) * 0.06));
      moving = true;
    }
    if (moving || needs) place();

    if (bendNames()) moving = true;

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
  // nomes também entortam com o scroll quando o palco está fora (celular: lista abaixo do palco)
  window.addEventListener('scroll', wake, { passive: true });

  let loading = false;
  new IntersectionObserver(
    ([e]) => {
      visible = !!e?.isIntersecting;
      if (visible && !hole && !loading) {
        loading = true;
        void import('./hole')
          .then(({ createHole }) => {
            hole = createHole(canvas, () => zoom);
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
  select(0, false);
  angle = target ?? angle;
  target = null;
  place();
}
