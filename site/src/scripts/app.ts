// Orquestra a página: scroll suave, buraco negro, queda + chegada dos painéis,
// hover, demo de pesquisa ao vivo, terminal, barra de status e contato.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import Lenis from 'lenis';
import { mountBlackHole, type BlackHole } from './blackhole/host';
import { mountTerminal } from './terminal';
import { mountDetective } from './detective';
import { revealEmail } from './email';
import { initInteractions } from './interact';
import { mountOrbit } from './orbit/orbit';
import { mountPortrait } from './portrait';
import { mountRedact } from './redact';
import { mountTv } from './tv';
import { mountBend, splitLetters } from './bend';
import type { Lang } from './games/kit';
import { MOTION_KEY, motionChoice, reducedMotion, systemAsksLess } from './motion';

gsap.registerPlugin(ScrollTrigger, ScrambleTextPlugin);

/** Liga tudo. Chamada depois da tela de idioma (ou na hora, se ela não aparecer). */
export function start(): void {
  const reduced = reducedMotion();
  const code = document.documentElement.lang.slice(0, 2);
  const lang: Lang = code === 'pt' || code === 'ja' ? code : 'en';
  const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
  const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => [
    ...root.querySelectorAll<T>(sel),
  ];
  const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
  // o ScrambleText do GSAP escreve via innerHTML: nada de < > & no conjunto (e texto com eles não embaralha)
  const SCRAMBLE = '01/\\|#@%*+=-_:~';
  const htmlSafe = (s: string) => !/[<>&]/.test(s);

  document.documentElement.classList.add('js');

  // ---------- scroll suave ----------
  let lenis: Lenis | null = null;
  if (!reduced) {
    lenis = new Lenis({
      lerp: 0.1,
      autoRaf: false,
    });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis?.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // ---------- foto em pixels (com botão para a foto original) ----------
  const portrait = $('[data-portrait]');
  if (portrait) mountPortrait(portrait, $<HTMLButtonElement>('[data-portrait-toggle]'), reduced);

  // ---------- projetos em órbita do buraco negro 3D ----------
  const orbitEl = $('[data-orbit]');
  if (orbitEl)
    mountOrbit(orbitEl, {
      reduced,
      velocity: () => lenis?.velocity ?? 0,
      still: () => document.documentElement.classList.contains('is-still'),
    });

  const stage = $('[data-stage]');
  const arrive = $('[data-arrive]');
  let stagePin: ScrollTrigger | null = null;

  function scrollToY(y: number) {
    if (lenis) lenis.scrollTo(y, { duration: 1.4 });
    else window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
  }

  // avisada a cada navegação explícita (aba, tecla, link); a barra de status preenche depois
  let onNavigate: (id: string) => void = () => {};

  function goTo(id: string) {
    const target = document.getElementById(id);
    if (!target) return;
    onNavigate(id);
    if (id === 'home') scrollToY(0);
    else if (stagePin && arrive?.contains(target)) {
      // painéis da chegada: vai até o fim da queda (tudo já em escala 1) e depois até o painel
      scrollToY(stagePin.end + Math.max(0, target.offsetTop - 72));
    } else {
      // posição absoluta medida agora (o Lenis pode estar com a posição antiga, ex.: depois do salto
      // nativo de um link /#bloco)
      scrollToY(Math.max(0, window.scrollY + target.getBoundingClientRect().top - 48));
    }
    if (target.tabIndex < 0) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    if (id === 'contact') {
      const show = $('[data-email-show]');
      if (show && !show.hidden) setTimeout(() => show.classList.add('is-pulsing'), 1200);
    }
  }

  $$<HTMLAnchorElement>('a[href^="#"]:not([data-mailto])').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href')!.slice(1);
      if (!id || !document.getElementById(id)) return;
      e.preventDefault();
      goTo(id);
    });
  });

  // ---------- hover: caracteres embaralham e assentam ----------
  $$('[data-scramble]').forEach((el) => {
    const text = el.textContent ?? '';
    if (reduced || !htmlSafe(text)) return;
    const run = () =>
      gsap.to(el, { duration: 0.45, overwrite: true, scrambleText: { text, chars: SCRAMBLE, speed: 1.2 } });
    el.addEventListener('pointerenter', run);
    el.addEventListener('focus', run);
  });

  // ---------- títulos que entortam com a velocidade do scroll ----------
  const bender = mountBend(() => lenis?.velocity ?? 0, reduced);
  const detHead = $('.det-feature__headline');
  if (detHead) bender.add($$('.rd__c', detHead));

  // ---------- hero: entrada ----------
  const heroName = $('[data-hero-name]');
  if (heroName && !reduced) {
    const text = heroName.textContent ?? '';
    gsap.fromTo(
      heroName,
      { scrambleText: { text: text.replace(/\S/g, '#'), chars: SCRAMBLE } },
      {
        duration: 1.8,
        delay: 0.4,
        scrambleText: { text, chars: SCRAMBLE, revealDelay: 0.4, speed: 0.5 },
        // nome assentado: vira letras soltas para entortar no scroll
        onComplete: () => bender.add(splitLetters(heroName)),
      },
    );
    gsap.from('[data-hero-fade]', { opacity: 0, y: 12, duration: 0.8, delay: 1.6, stagger: 0.15, ease: 'power2.out' });
  }

  // ---------- buraco negro + queda + chegada ----------
  let bhApi: BlackHole | null = null;
  const canvas = $<HTMLCanvasElement>('#bh');
  const bhWrap = $('.bh');

  interface Layout {
    base: number;
    cx0: number;
    cy0: number;
    bgZoom: number;
    bgCx: number;
    bgCy: number;
  }

  // progresso da queda (0 a 1) controla tudo:
  // 0.00-0.62 cai no buraco | 0.62-0.78 escurece por dentro | 0.48-1.00 painéis crescem do centro
  // 1.00 chegou: buraco pequeno aparece no canto (só depois da animação inicial) e começa a emitir ondas
  let L: Layout | null = null;
  let orbit = false;
  // buraco 3D dos projetos na tela: o do fundo (ASCII) sai de cena para não ter dois
  let bgAway = false;
  const projectsPane = $('#projects');
  if (projectsPane)
    ScrollTrigger.create({
      trigger: projectsPane,
      start: 'top 65%',
      end: 'bottom 35%',
      // criado antes da queda fixada (que empurra tudo para baixo): calcula depois dela
      refreshPriority: -1,
      onToggle: (st) => {
        bgAway = st.isActive;
        if (!bhWrap) return;
        if (reduced) {
          // sem queda: o fundo fica em 0.25 depois da primeira tela; troca sem animar
          bhWrap.style.transition = 'none';
          bhWrap.style.opacity = bgAway ? '0' : '0.25';
          return;
        }
        if (!orbit) return;
        bhWrap.style.transition = 'opacity 0.9s ease';
        bhWrap.style.opacity = bgAway ? '0' : '0.72';
      },
    });
  // chegada: os painéis saem do centro (onde fica a singularidade), em sequência, girando de leve
  // como o disco e assentando devagar; o conteúdo entra depois, quando a moldura já parou
  const arrivePanes = arrive ? $$<HTMLElement>('.pane', arrive) : [];
  let paneOff: { dx: number; dy: number }[] = [];
  const measureArrive = () => {
    if (!arrive) return;
    const cx = arrive.offsetWidth / 2;
    const cy = window.innerHeight / 2;
    paneOff = arrivePanes.map((pane) => {
      let x = 0;
      let y = 0;
      let el: HTMLElement | null = pane;
      while (el && el !== arrive) {
        x += el.offsetLeft;
        y += el.offsetTop;
        el = el.offsetParent as HTMLElement | null;
      }
      if (!el) return { dx: 0, dy: 0 };
      return { dx: cx - (x + pane.offsetWidth / 2), dy: cy - (y + Math.min(pane.offsetHeight, window.innerHeight) / 2) };
    });
  };
  const easeOut = (k: number) => 1 - Math.pow(1 - k, 3);
  const shown = arrivePanes.map(() => false);
  let revealed = 0;
  function applyFall(p: number) {
    if (arrive) {
      const k = clamp01((p - 0.48) / 0.52);
      // escala em escala de log (aproximação, não "inflar"), desacelerando no fim: assenta
      const e = easeOut(k);
      const swirl = -14 * (1 - e) * (1 - e);
      arrive.style.transform = k >= 1 ? 'none' : `rotate(${swirl.toFixed(2)}deg) scale(${Math.pow(0.04, 1 - e).toFixed(4)})`;
      // chegou: libera o corte da primeira tela (CSS) para o resto da coluna aparecer ao rolar
      arrive.style.clipPath = k >= 1 ? 'none' : '';
      arrive.style.opacity = String(smooth(k * 1.6));
      const n = arrivePanes.length;
      const lag = 0.09;
      revealed = 0;
      arrivePanes.forEach((pane, i) => {
        const o = paneOff[i];
        const ki = clamp01((k - lag * i) / (1 - lag * (n - 1)));
        // conteúdo acende quando a moldura assenta; voltar para dentro do buraco apaga de novo
        if (ki >= 1 && !shown[i]) {
          shown[i] = true;
          revealPane(pane, revealed++ * 0.09);
        } else if (ki < 0.6 && shown[i]) {
          shown[i] = false;
          const parts = pane.querySelectorAll(PANE_PARTS);
          gsap.killTweensOf(parts);
          gsap.set(parts, { opacity: 0 });
        }
        if (ki >= 1 || !o) {
          pane.style.transform = '';
          pane.style.opacity = '';
          return;
        }
        const m = 1 - easeOut(ki);
        pane.style.transform =
          `translate(${(o.dx * m * 0.6).toFixed(1)}px, ${(o.dy * m * 0.6).toFixed(1)}px) ` +
          `perspective(900px) rotateX(${(24 * m).toFixed(2)}deg) scale(${(1 - 0.2 * m).toFixed(3)})`;
        pane.style.opacity = String(Math.min(1, ki * 2.4));
      });
    }
    if (!bhApi || !L || !bhWrap) return;
    if (p < 0.995) {
      const q = clamp01(p / 0.62);
      const k = smooth(q);
      bhApi.setParams({
        zoom: L.base * (1 + 3.6 * q * q),
        cx: L.cx0 * (1 - k),
        cy: L.cy0 * (1 - k),
        fps: 30,
        mode: 0,
      });
      bhWrap.style.transition = 'none';
      bhWrap.style.opacity = String(p < 0.62 ? 1 : Math.max(0, 1 - (p - 0.62) / 0.16));
      orbit = false;
    } else if (!orbit) {
      orbit = true;
      bhApi.setParams({ zoom: L.bgZoom, cx: L.bgCx, cy: L.bgCy, fps: 24, mode: 1 });
      bhWrap.style.transition = 'opacity 0.9s ease';
      bhWrap.style.opacity = bgAway ? '0' : '0.72';
    }
  }

  // revela um painel: título decodifica e o conteúdo entra em sequência.
  // Roda toda vez que o painel volta à tela, descendo ou subindo (fromTo: nunca trava no meio).
  const PANE_PARTS = '.about__line, .facts div, .now li, .tags--big li, .email, .links li, .card__line, .tags li';
  function revealPane(pane: Element, soft: number | false = false) {
    if (reduced) return;
    const title = pane.querySelector<HTMLElement>('.pane__name');
    const text = title ? (title.dataset['text'] ?? title.textContent ?? '') : '';
    if (title && htmlSafe(text)) {
      title.dataset['text'] = text;
      gsap.fromTo(
        title,
        { scrambleText: { text: ' ', chars: SCRAMBLE } },
        { duration: 0.6, overwrite: true, scrambleText: { text, chars: SCRAMBLE } },
      );
    }
    const parts = pane.querySelectorAll(PANE_PARTS);
    if (!parts.length) return;
    if (soft !== false)
      // chegada: sobe e acende devagar, em cascata (sem piscar: já estavam escondidas)
      gsap.fromTo(
        parts,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.7, delay: soft, stagger: 0.035, ease: 'power3.out', overwrite: true, clearProps: 'transform' },
      );
    else
      gsap.fromTo(
        parts,
        { opacity: 0, x: -10 },
        { opacity: 1, x: 0, duration: 0.4, stagger: 0.04, ease: 'power2.out', overwrite: true, clearProps: 'transform' },
      );
  }


  if (arrive && !reduced) {
    gsap.set(arrive.querySelectorAll(PANE_PARTS), { opacity: 0 });
    measureArrive();
    ScrollTrigger.addEventListener('refresh', measureArrive);
  }

  if (stage && !reduced) {
    // um único ScrollTrigger: fixa o palco, anima o texto e conduz a queda (dois triggers no
    // mesmo elemento fixado calculam o início em lugares diferentes)
    const introTl = gsap
      .timeline({ paused: true })
      .to('[data-hero-name]', { '--wdth': 75, letterSpacing: '-0.04em', ease: 'none', duration: 0.5 }, 0)
      .to('.hero__intro', { opacity: 0, yPercent: -8, ease: 'power1.in', duration: 0.4 }, 0.06)
      // invisível não pode bloquear cliques; o h1 segue acessível (visibility: hidden o tiraria do leitor de tela)
      .set('.hero__intro', { pointerEvents: 'none' }, 0.3)
      .set({}, {}, 1);
    stagePin = ScrollTrigger.create({
      trigger: stage,
      start: 'top top',
      end: () => `+=${Math.round(window.innerHeight * 1.7)}`,
      pin: true,
      scrub: true,
      animation: introTl,
      invalidateOnRefresh: true,
      onUpdate: (s) => applyFall(s.progress),
    });
  }

  if (canvas && bhWrap) {
    mountBlackHole(canvas, reduced)
      .then((bh) => {
        bhApi = bh;
        if (document.documentElement.classList.contains('is-still')) bh.pause(true); // pausa salva
        const layout = (): Layout => {
          // tela larga ou celular deitado: buraco à direita do texto (não escondido atrás do nome)
          const wide = window.innerWidth >= 900 || window.innerWidth > window.innerHeight * 1.25;
          const half = bh.halfWidth();
          return {
            base: wide ? 1 : 0.62,
            cx0: wide ? half * 0.4 : 0,
            cy0: wide ? -0.04 : -0.34,
            // canto de baixo à direita: fica no vão abaixo dos painéis, sem ser coberto
            bgZoom: wide ? 0.4 : 0.32,
            bgCx: wide ? half * 0.8 : half * 0.5,
            bgCy: wide ? 0.66 : 0.74,
          };
        };
        L = layout();
        window.addEventListener('resize', () => {
          L = layout();
          if (orbit) bh.setParams({ zoom: L.bgZoom, cx: L.bgCx, cy: L.bgCy });
        });
        if (reduced) {
          bh.setParams({ zoom: L.base, cx: L.cx0, cy: L.cy0, mode: 0 });
          ScrollTrigger.create({
            start: 0,
            end: () => window.innerHeight,
            onUpdate: (s) => (bhWrap.style.opacity = String(1 - 0.75 * s.progress)),
          });
          return;
        }
        applyFall(stagePin?.progress ?? 0);
      })
      .catch(() => {
        bhWrap.hidden = true; // sem canvas: a página segue funcionando
      });
  }

  // ---------- detetive: manchete e introdução se revelam com o scroll ----------
  const detPane = $('#detective');
  if (detPane && !reduced) mountRedact($$('[data-redact]', detPane), detPane);

  // ---------- projetos: hover revela a arte ----------
  $$('[data-card]').forEach((card) => {
    const art = $('.card__art', card);
    if (!art || reduced) return;
    card.addEventListener('pointerenter', () =>
      gsap.fromTo(
        art,
        { clipPath: 'inset(0 100% 0 0)' },
        { clipPath: 'inset(0 0% 0 0)', duration: 0.5, ease: 'steps(24)', overwrite: true },
      ),
    );
  });

  // ---------- animações de scroll ----------
  if (!reduced) {
    // cards "impressos" linha a linha sempre que entram na tela (descendo ou subindo)
    const printIn = (batch: Element[]) =>
      gsap.fromTo(
        batch,
        { clipPath: 'inset(0 0 100% 0)' },
        { clipPath: 'inset(0 0 0% 0)', duration: 0.7, ease: 'steps(14)', stagger: 0.09, overwrite: true },
      );
    const hide = (batch: Element[]) => gsap.set(batch, { clipPath: 'inset(0 0 100% 0)' });
    hide($$('[data-card]'));
    ScrollTrigger.batch('[data-card]', {
      start: 'top 92%',
      end: 'bottom 8%',
      onEnter: printIn,
      onEnterBack: printIn,
      onLeave: hide,
      onLeaveBack: hide,
    });

    // arte dos cards com paralaxe leve
    $$('.card__art').forEach((art) =>
      gsap.fromTo(
        art,
        { backgroundPositionY: 0, y: 10 },
        { y: -10, ease: 'none', scrollTrigger: { trigger: art, start: 'top bottom', end: 'bottom top', scrub: true } },
      ),
    );

    // painéis: decodificam toda vez que entram na tela, descendo ou subindo
    $$('.pane').forEach((pane) => {
      const inArrive = !!arrive?.contains(pane);
      ScrollTrigger.create({
        trigger: pane,
        start: 'top 88%',
        end: 'bottom 12%',
        ...(inArrive && stage ? { pinnedContainer: stage } : {}),
        onEnter: () => (!inArrive || orbit) && revealPane(pane),
        onEnterBack: () => (!inArrive || orbit) && revealPane(pane),
      });
    });

    // "KEL" do rodapé se monta a partir de caracteres soltos conforme você chega no fim
    const mark = $('.footer__mark');
    if (mark) {
      const final = mark.textContent ?? '';
      const seeds = [...final].map(() => Math.random());
      const noise = '.:-=+*#%@';
      const render = (p: number) => {
        mark.textContent = [...final]
          .map((ch, i) => (ch === ' ' || ch === '\n' || p >= seeds[i]! ? ch : noise[Math.floor(Math.random() * noise.length)]!))
          .join('');
      };
      render(0);
      ScrollTrigger.create({
        trigger: mark,
        start: 'top bottom',
        end: 'bottom bottom-=40',
        scrub: true,
        onUpdate: (s) => render(s.progress * 1.05),
        onLeave: () => (mark.textContent = final),
      });
    }

    initInteractions(() => bhApi);
  }

  // ---------- TV de tubo: detetive (canal 1) e terminal com jogos (canal 2) ----------
  const tv = $('[data-tv]');
  if (tv) mountTv(tv, reduced);
  const term = $('[data-term]');
  if (term) {
    const names = $$('.card__title').map((n) => n.textContent ?? '');
    mountTerminal(term, lang, names);
  }

  // ---------- detetive (caso do dia) ----------
  const det = $('[data-det]');
  if (det) mountDetective(det, lang);

  // ---------- contato ----------
  const showBtn = $<HTMLButtonElement>('[data-email-show]');
  const emailText = $('[data-email-text]');
  const copyBtn = $<HTMLButtonElement>('[data-email-copy]');
  if (showBtn && emailText && copyBtn) {
    showBtn.addEventListener('click', () => {
      const email = revealEmail();
      if (reduced) emailText.textContent = email;
      else gsap.to(emailText, { duration: 0.8, scrambleText: { text: email, chars: SCRAMBLE } });
      showBtn.hidden = true;
      copyBtn.hidden = false;
    });
    copyBtn.addEventListener('click', async () => {
      const label = copyBtn.textContent;
      try {
        await navigator.clipboard.writeText(revealEmail());
        copyBtn.textContent = copyBtn.dataset['copied'] ?? 'copied';
      } catch {
        copyBtn.textContent = copyBtn.dataset['failed'] ?? 'copy blocked';
      }
      setTimeout(() => (copyBtn.textContent = label), 2000);
    });
  }

  // "fale comigo": abre o app de email já endereçado. Sem app de email configurado o navegador
  // não faz nada; se a página não perder o foco, cai no bloco de contato com o endereço à mostra.
  $$<HTMLAnchorElement>('[data-mailto]').forEach((a) => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      let left = false;
      const away = () => (left = true);
      window.addEventListener('blur', away, { once: true });
      document.addEventListener('visibilitychange', away, { once: true });
      const subject = a.dataset['subject'];
      window.location.href =
        `mailto:${revealEmail()}` + (subject ? `?subject=${encodeURIComponent(subject)}` : '');
      setTimeout(() => {
        window.removeEventListener('blur', away);
        document.removeEventListener('visibilitychange', away);
        if (left) return;
        if (showBtn && !showBtn.hidden) showBtn.click();
        goTo('contact');
      }, 1500);
    });
  });

  // ---------- barra de status ----------
  // abas = blocos, com o mesmo número do título de cada um (0 = topo)
  const tabs = $$<HTMLAnchorElement>('[data-tab]');
  const tabIds = tabs.map((t) => t.dataset['tab']!);
  const sectionName = $('[data-status-section]');
  let currentTab = '';
  let lastTabPulse = 0;
  const setTab = (id: string, fromScroll: boolean) => {
    if (id === currentTab) return;
    // bloco novo pela rolagem = onda saindo do buraco (no máx. uma a cada 2,5 s; passar o mouse não gera onda)
    const now = performance.now();
    if (id !== 'home' && fromScroll && now - lastTabPulse > 2500) {
      bhApi?.pulse(1.0);
      lastTabPulse = now;
    }
    currentTab = id;
    tabs.forEach((t) => {
      const on = t.dataset['tab'] === id;
      t.classList.toggle('is-active', on);
      if (on) {
        // barra com abas roláveis (texto ampliado): mantém a ativa à vista, sem mexer na página
        const bar = t.closest('ul');
        if (bar && bar.scrollWidth > bar.clientWidth) {
          const li = t.parentElement!;
          bar.scrollLeft = li.offsetLeft - (bar.clientWidth - li.offsetWidth) / 2;
        }
        t.setAttribute('aria-current', 'true');
        if (sectionName) sectionName.textContent = t.textContent ?? id;
      } else t.removeAttribute('aria-current');
    });
  };
  setTab('home', false);

  const zones = tabIds
    .filter((id) => id !== 'home')
    .map((id) => ({ id, el: document.getElementById(id) }))
    .filter((z): z is { id: string; el: HTMLElement } => !!z.el);
  const hoverable = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let px = -1;
  let py = -1;

  // bloco escolhido por aba/tecla: fica ativo até sair da linha de leitura ou o mouse entrar em outro
  let forcedTab: string | null = null;
  let forcedReached = false;
  onNavigate = (id) => {
    forcedTab = id === 'home' ? null : id;
    forcedReached = false;
    setTab(id, false);
  };
  const crossesLine = (el: HTMLElement | null, line: number) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.top <= line && r.bottom > line;
  };

  // bloco ativo, como o painel ativo do tmux. Mexendo o mouse: o bloco sob ele.
  // Rolando: o escolhido na aba/tecla; senão o que cruza a linha de leitura (30% da tela),
  // o mais perto do mouse quando há dois lado a lado.
  function pickTab(fromPointer: boolean): string | null {
    if (stagePin && window.scrollY < stagePin.end - 2) return 'home';
    if (fromPointer) {
      for (const z of zones) {
        const r = z.el.getBoundingClientRect();
        if (px >= r.left && px <= r.right && py >= r.top && py <= r.bottom) {
          if (z.id !== forcedTab) forcedTab = null;
          return z.id;
        }
      }
      return null;
    }
    const line = window.innerHeight * 0.3;
    if (forcedTab) {
      if (crossesLine(document.getElementById(forcedTab), line)) {
        forcedReached = true;
        return forcedTab;
      }
      if (!forcedReached) return forcedTab; // ainda rolando até ele
      forcedTab = null;
    }
    let best: string | null = null;
    let bestDx = Infinity;
    for (const z of zones) {
      if (!crossesLine(z.el, line)) continue;
      const r = z.el.getBoundingClientRect();
      const dx = px < 0 ? 0 : Math.max(0, r.left - px, px - r.right);
      if (dx < bestDx) {
        best = z.id;
        bestDx = dx;
      }
    }
    if (!best && currentTab === 'home') return zones[0]?.id ?? null; // já chegou, mas está num vão
    return best; // null = vão entre fileiras: mantém a aba atual
  }
  // rolagem do usuário interrompe a viagem até o bloco escolhido
  const dropTravel = () => {
    if (forcedTab && !forcedReached) forcedTab = null;
  };
  window.addEventListener('wheel', dropTravel, { passive: true });
  window.addEventListener('touchstart', dropTravel, { passive: true });
  const updateTab = (fromScroll: boolean) => {
    const id = pickTab(!fromScroll);
    if (id) setTab(id, fromScroll);
  };
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: () => updateTab(true) });

  if (hoverable) {
    let queued = false;
    document.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType !== 'mouse') return;
        px = e.clientX;
        py = e.clientY;
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => {
          queued = false;
          updateTab(false);
        });
      },
      { passive: true },
    );
    document.documentElement.addEventListener('pointerleave', () => {
      px = -1;
      py = -1;
    });
  }

  const pctEl = $('[data-status-pct]');
  if (pctEl) {
    ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: (s) => (pctEl.textContent = `${String(Math.round(s.progress * 100)).padStart(3, ' ')}%`),
    });
  }

  // teclas 0-7 levam ao bloco de mesmo número (fora de campos de texto e dos jogos)
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const el = e.target as HTMLElement;
    if (el.closest('input, textarea, select, .mc, .term, .tv')) return;
    if (!/^[0-9]$/.test(e.key)) return;
    const id = tabIds[Number(e.key)];
    if (id) goTo(id);
  });

  // ---------- menos movimento: animações ligadas por padrão, o visitante desliga aqui ----------
  // A página monta tudo diferente nos dois modos (queda fixada ou não), então trocar recarrega
  // e volta para o bloco onde a pessoa estava.
  const rmBtn = $<HTMLButtonElement>('[data-rm]');
  if (rmBtn) {
    rmBtn.setAttribute('aria-pressed', String(reduced));
    const box = $('[data-rm-box]', rmBtn);
    if (box) box.textContent = reduced ? '[x]' : '[ ]';
    // o sistema pede menos movimento e a pessoa ainda não escolheu: o botão aparece destacado
    if (!reduced && motionChoice() === null && systemAsksLess()) rmBtn.classList.add('is-hint');
    rmBtn.addEventListener('click', () => {
      const next = !reduced;
      // resposta na hora: o botão muda e o que se move para enquanto a página recarrega
      rmBtn.setAttribute('aria-pressed', String(next));
      rmBtn.classList.remove('is-hint');
      if (box) box.textContent = next ? '[x]' : '[ ]';
      if (next) {
        document.documentElement.classList.add('is-still');
        bhApi?.pause(true);
        document.dispatchEvent(new Event('kel:motion'));
      }
      const value = next ? 'reduce' : 'full';
      let saved = false;
      try {
        localStorage.setItem(MOTION_KEY, value);
        saved = localStorage.getItem(MOTION_KEY) === value;
      } catch {
        /* armazenamento bloqueado (ex.: cookies bloqueados no Firefox): vai pelo endereço */
      }
      const url = new URL(window.location.href);
      url.searchParams.delete('motion');
      if (!saved) url.searchParams.set('motion', value);
      const id = pickTab(false) ?? currentTab;
      url.hash = id && id !== 'home' ? id : '';
      history.replaceState(null, '', url.href);
      window.location.reload();
    });
  }

  // ---------- pausar animações (WCAG 2.2.2: movimento automático precisa poder parar) ----------
  const motionBtn = $<HTMLButtonElement>('[data-motion]');
  if (motionBtn && !reduced) {
    const setStill = (on: boolean) => {
      document.documentElement.classList.toggle('is-still', on);
      motionBtn.setAttribute('aria-pressed', String(on));
      motionBtn.textContent = (on ? motionBtn.dataset['play'] : motionBtn.dataset['pause']) ?? '';
      bhApi?.pause(on);
      document.dispatchEvent(new Event('kel:motion'));
      try {
        if (on) localStorage.setItem('kel.still', '1');
        else localStorage.removeItem('kel.still');
      } catch {
        /* sem armazenamento: vale só nesta visita */
      }
    };
    motionBtn.addEventListener('click', () => setStill(motionBtn.getAttribute('aria-pressed') !== 'true'));
    let saved = false;
    try {
      saved = localStorage.getItem('kel.still') === '1';
    } catch {
      /* nada */
    }
    if (saved) setStill(true);
  }

  // link direto para um bloco (ex.: /#contact): o salto nativo do navegador não sabe da queda
  // fixada, então quem cuida é o goTo, depois que o layout assentou. Só ids das abas.
  const deep = window.location.hash.slice(1);
  if (deep && deep !== 'home' && tabIds.includes(deep)) {
    const jump = () =>
      requestAnimationFrame(() => {
        // o salto nativo pode ter acontecido antes do Lenis existir: atualiza o tamanho da página
        // (a queda fixada acrescenta altura) e alinha a posição dele com a real
        lenis?.resize();
        lenis?.scrollTo(window.scrollY, { immediate: true, force: true });
        goTo(deep);
      });
    // espera o load e as fontes (a fonte que chega depois muda a altura dos blocos)
    const loaded = new Promise<void>((ok) =>
      document.readyState === 'complete' ? ok() : window.addEventListener('load', () => ok(), { once: true }),
    );
    void Promise.all([loaded, document.fonts.ready]).then(jump);
  }

  // a tela de idioma pode segurar o início até depois do load
  if (document.readyState === 'complete') ScrollTrigger.refresh();
  else window.addEventListener('load', () => ScrollTrigger.refresh());
}
