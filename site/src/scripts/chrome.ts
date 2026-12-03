// Barra de baixo, comum a todas as páginas: "menos movimento" e pausar animações.
import { MOTION_KEY, motionChoice, reducedMotion, systemAsksLess } from './motion';

interface Opts {
  /** algo que a página precisa parar/retomar além do CSS (ex.: o buraco negro do fundo) */
  onStill?: (on: boolean) => void;
  /** bloco onde a pessoa está, para voltar a ele depois de recarregar */
  anchor?: () => string | null;
}

export function mountMotionControls({ onStill, anchor }: Opts = {}): void {
  const reduced = reducedMotion();

  // ---------- menos movimento: animações ligadas por padrão, o visitante desliga aqui ----------
  // A página monta tudo diferente nos dois modos (ex.: queda fixada ou não), então trocar
  // recarrega e volta para o bloco onde a pessoa estava.
  const rmBtn = document.querySelector<HTMLButtonElement>('[data-rm]');
  if (rmBtn) {
    rmBtn.setAttribute('aria-pressed', String(reduced));
    const box = rmBtn.querySelector('[data-rm-box]');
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
        onStill?.(true);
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
      if (anchor) {
        const id = anchor();
        url.hash = id && id !== 'home' ? id : '';
      }
      history.replaceState(null, '', url.href);
      window.location.reload();
    });
  }

  // ---------- pausar animações (WCAG 2.2.2: movimento automático precisa poder parar) ----------
  const motionBtn = document.querySelector<HTMLButtonElement>('[data-motion]');
  if (motionBtn && !reduced) {
    const setStill = (on: boolean) => {
      document.documentElement.classList.toggle('is-still', on);
      motionBtn.setAttribute('aria-pressed', String(on));
      motionBtn.textContent = (on ? motionBtn.dataset['play'] : motionBtn.dataset['pause']) ?? '';
      onStill?.(on);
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
}
