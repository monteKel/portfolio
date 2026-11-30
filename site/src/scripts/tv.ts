// TV de tubo com dois canais (abas): 1 = caso do dia, 2 = terminal com os jogos.
// Troca de canal: chiado de estática, número verde na tela e o botão gira. Parada, a TV fica de
// três quartos; mouse em cima inclina pouco; foco dentro (jogando, digitando) vira de frente para
// o texto ficar nítido. A tela liga uma vez, quando aparece.

export function mountTv(tv: HTMLElement, reduced: boolean): void {
  const body = tv.querySelector<HTMLElement>('[data-tv-body]');
  const tabs = [...tv.querySelectorAll<HTMLButtonElement>('[data-tv-tab]')];
  const panels = [...tv.querySelectorAll<HTMLElement>('[data-tv-panel]')];
  const osd = tv.querySelector<HTMLElement>('[data-tv-osd]');
  const knob = tv.querySelector<HTMLElement>('[data-tv-knob]');
  const snowCanvas = tv.querySelector<HTMLCanvasElement>('[data-tv-static]');
  if (!body || !tabs.length) return;
  const still = () => document.documentElement.classList.contains('is-still');

  // ---------- canais ----------
  let current = 0;
  function show(i: number, focus = false) {
    if (focus) tabs[i]?.focus();
    if (i === current) return;
    current = i;
    tabs.forEach((t, k) => {
      t.setAttribute('aria-selected', String(k === i));
      t.tabIndex = k === i ? 0 : -1;
    });
    panels.forEach((p, k) => (p.hidden = k !== i));
    knob?.style.setProperty('--turn', `${i * 70}deg`);
    flashOsd();
    if (!reduced && !still()) snow(340);
  }
  function flashOsd() {
    if (!osd) return;
    osd.textContent = `CH ${current + 1}`;
    osd.classList.remove('is-on');
    void osd.offsetWidth; // reinicia a animação
    osd.classList.add('is-on');
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(i));
    // setas trocam de canal (padrão de abas)
    t.addEventListener('keydown', (e) => {
      const n = tabs.length;
      let to = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to = (i + 1) % n;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to = (i - 1 + n) % n;
      else if (e.key === 'Home') to = 0;
      else if (e.key === 'End') to = n - 1;
      if (to < 0) return;
      e.preventDefault();
      show(to, true);
    });
  });

  // ---------- chiado ----------
  let snowRaf = 0;
  function snow(ms: number) {
    if (!snowCanvas) return;
    const ctx = snowCanvas.getContext('2d');
    if (!ctx) return;
    snowCanvas.width = 160;
    snowCanvas.height = 120;
    const img = ctx.createImageData(160, 120);
    const end = performance.now() + ms;
    snowCanvas.classList.add('is-snow');
    cancelAnimationFrame(snowRaf);
    const draw = (now: number) => {
      const d = img.data;
      for (let k = 0; k < d.length; k += 4) {
        const v = Math.random() * 255;
        d[k] = v;
        d[k + 1] = v;
        d[k + 2] = v;
        d[k + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      if (now < end) snowRaf = requestAnimationFrame(draw);
      else snowCanvas.classList.remove('is-snow');
    };
    snowRaf = requestAnimationFrame(draw);
  }

  if (reduced) return; // de frente, sem inclinar nem ligar a tela

  // ---------- inclinação ----------
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const rest = fine ? { rx: 4, ry: -12 } : { rx: 2, ry: -5 };
  const set = (rx: number, ry: number) => {
    body.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
    body.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
  };
  let focused = false;
  set(rest.rx, rest.ry);
  if (fine) {
    body.addEventListener('pointermove', (e) => {
      if (focused || e.pointerType !== 'mouse') return;
      const r = body.getBoundingClientRect();
      set(-((e.clientY - r.top) / r.height - 0.5) * 4, ((e.clientX - r.left) / r.width - 0.5) * 6);
    });
    body.addEventListener('pointerleave', () => !focused && set(rest.rx, rest.ry));
  }
  tv.addEventListener('focusin', () => {
    focused = true;
    set(0, 0);
  });
  tv.addEventListener('focusout', (e) => {
    if (tv.contains(e.relatedTarget as Node | null)) return;
    focused = false;
    set(rest.rx, rest.ry);
  });

  // ---------- liga a tela ----------
  const io = new IntersectionObserver(
    ([e]) => {
      if (!e?.isIntersecting) return;
      tv.classList.add('is-booting');
      setTimeout(flashOsd, 700);
      io.disconnect();
    },
    { threshold: 0.3 },
  );
  io.observe(tv);
}
