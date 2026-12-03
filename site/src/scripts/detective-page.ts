// Entrada da página do jogo do detetive: tela de idioma (1ª visita), barra, jogo e lanterna.
import { languageGate } from './gate';
import { mountDetective } from './detective';
import { mountMotionControls } from './chrome';
import { reducedMotion } from './motion';
import type { Lang } from './games/kit';

function start(): void {
  const root = document.documentElement;
  root.classList.add('js');
  const code = root.lang.slice(0, 2);
  const lang: Lang = code === 'pt' || code === 'ja' ? code : 'en';
  const reduced = reducedMotion();

  mountMotionControls();

  const game = document.querySelector<HTMLElement>('[data-det]');
  if (game) {
    mountDetective(game, lang);
    // o monitor acompanha a conversa: desce a cada resposta; no fim, para no começo da história
    const pic = game.querySelector<HTMLElement>('[data-dp-picture]');
    const reveal = game.querySelector<HTMLElement>('[data-det-reveal]');
    if (pic) {
      let revealShown = false;
      const follow = () => {
        const behavior: ScrollBehavior = reduced ? 'auto' : 'smooth';
        if (reveal && !reveal.hidden && reveal.childElementCount) {
          if (!revealShown) pic.scrollTo({ top: reveal.offsetTop - 12, behavior });
          revealShown = true;
          return;
        }
        revealShown = false;
        pic.scrollTo({ top: pic.scrollHeight, behavior });
      };
      new MutationObserver(follow).observe(pic, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
      // o console de baixo cresce (status, teoria) e encolhe a tela: realinha sem animação
      new ResizeObserver(() => {
        if (reveal && revealShown) pic.scrollTop = reveal.offsetTop - 12;
        else pic.scrollTop = pic.scrollHeight;
      }).observe(pic);
    }
  }

  mountWall(reduced);
}

/** lanterna: a luz segue o ponteiro e revela as palavras da parede (só com mouse, sem "menos movimento") */
function mountWall(reduced: boolean): void {
  const wall = document.querySelector<HTMLElement>('[data-wall]');
  if (!wall || reduced || !window.matchMedia('(pointer: fine)').matches) return;
  let raf = 0;
  let x = 0;
  let y = 0;
  window.addEventListener(
    'pointermove',
    (e) => {
      x = e.clientX;
      y = e.clientY;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        wall.style.setProperty('--lx', `${x}px`);
        wall.style.setProperty('--ly', `${y}px`);
      });
    },
    { passive: true },
  );
}

void languageGate().then(start);
