// TV de tubo com dois canais (abas): 1 = caso do dia, 2 = terminal com os jogos.
// Tela de tamanho fixo (cada canal rola por dentro), chiado contínuo de sinal fraco e, na troca de
// canal, estática forte, número verde na tela e o botão gira. Parada, a TV fica de três quartos,
// vista de cima; mouse em cima inclina pouco; foco dentro (jogando, digitando) vira de frente para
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
    requestAnimationFrame(() => updateMore());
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

  // ---------- chiado contínuo (ruído fraco por cima da imagem) ----------
  const noiseCanvas = tv.querySelector<HTMLCanvasElement>('[data-tv-noise]');
  const nctx = noiseCanvas?.getContext('2d') ?? null;
  let noiseImg: ImageData | null = null;
  const paintNoise = () => {
    if (!noiseCanvas || !nctx) return;
    if (!noiseImg) {
      noiseCanvas.width = 140;
      noiseCanvas.height = 105;
      noiseImg = nctx.createImageData(140, 105);
    }
    const d = noiseImg.data;
    for (let k = 0; k < d.length; k += 4) {
      const v = Math.random() * 255;
      d[k] = v;
      d[k + 1] = v;
      d[k + 2] = v;
      d[k + 3] = 255;
    }
    nctx.putImageData(noiseImg, 0, 0);
  };
  paintNoise();
  let onScreen = false;
  let noiseRaf = 0;
  let lastNoise = 0;
  const noiseLoop = (now: number) => {
    noiseRaf = 0;
    if (!onScreen || document.hidden || reduced || still()) return;
    if (now - lastNoise > 70) {
      lastNoise = now;
      paintNoise();
    }
    noiseRaf = requestAnimationFrame(noiseLoop);
  };
  const wakeNoise = () => {
    if (!noiseRaf && onScreen && !reduced && !still()) noiseRaf = requestAnimationFrame(noiseLoop);
  };
  new IntersectionObserver(([e]) => {
    onScreen = !!e?.isIntersecting;
    wakeNoise();
  }).observe(tv);
  document.addEventListener('visibilitychange', wakeNoise);
  document.addEventListener('kel:motion', wakeNoise);

  // ---------- rolagem dentro da tela (tamanho fixo) ----------
  // 1) aviso "▼" piscando embaixo enquanto tem mais conteúdo; clicar desce
  // 2) a tela acompanha sozinha: no jogo do detetive, desce até a pergunta/resposta nova e o campo;
  //    no terminal, até o jogo que abriu e até a última linha
  const screen = tv.querySelector<HTMLElement>('[data-tv-screen]');
  const more = tv.querySelector<HTMLElement>('[data-tv-more]');
  const smooth = () => (reduced || still() ? 'auto' : 'smooth') as ScrollBehavior;
  const updateMore = () => {
    const ch = panels[current];
    if (!ch || !screen) return;
    const left = ch.scrollHeight - ch.scrollTop - ch.clientHeight;
    screen.classList.toggle('has-more', left > 12);
  };
  const toBottom = (ch: HTMLElement) => {
    ch.scrollTo({ top: ch.scrollHeight, behavior: smooth() });
  };
  panels.forEach((ch) => ch.addEventListener('scroll', updateMore, { passive: true }));
  new ResizeObserver(updateMore).observe(screen ?? tv);
  more?.addEventListener('click', () => {
    const ch = panels[current];
    if (ch) ch.scrollBy({ top: ch.clientHeight * 0.75, behavior: smooth() });
  });
  // canal 1: depois que o jogador começa, cada mudança (formulário, pergunta nova, resultado)
  // leva a tela até o fim, como num chat
  const detCh = panels[0];
  if (detCh) {
    let following = false;
    detCh.querySelector('[data-det-start]')?.addEventListener('click', () => (following = true));
    new MutationObserver(() => {
      const playing = detCh.querySelector<HTMLElement>('[data-det-play]');
      if (playing && !playing.hidden) following = true;
      if (following && current === 0) requestAnimationFrame(() => toBottom(detCh));
      requestAnimationFrame(updateMore);
    }).observe(detCh, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'], characterData: true });
  }
  // canal 2: jogo que abriu vem para a tela; linha nova do terminal fica à vista
  const gamesCh = panels[1];
  if (gamesCh) {
    new MutationObserver(() => {
      const game = gamesCh.querySelector<HTMLElement>('.mc');
      if (game && !game.dataset['seen']) {
        game.dataset['seen'] = '1';
        gamesCh.scrollTo({ top: Math.max(0, game.offsetTop - 12), behavior: smooth() });
      } else if (!game && current === 1) requestAnimationFrame(() => toBottom(gamesCh));
      requestAnimationFrame(updateMore);
    }).observe(gamesCh, { childList: true, subtree: true });
  }
  requestAnimationFrame(updateMore);

  if (reduced) return; // de frente, sem inclinar nem ligar a tela

  // ---------- inclinação ----------
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  // vista de cima e de lado: dá para ver o topo e a lateral do gabinete
  const rest = fine ? { rx: -10, ry: -22 } : { rx: -6, ry: -12 };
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
      set(-4 - ((e.clientY - r.top) / r.height - 0.5) * 6, -8 + ((e.clientX - r.left) / r.width - 0.5) * 12);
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
