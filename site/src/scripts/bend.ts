// Títulos que entortam com a velocidade do scroll: cada linha vira um arco (o meio afunda ou sobe,
// as letras giram acompanhando a curva) e volta reta com mola quando o scroll para.
// As letras precisam estar em spans inline-block; a cópia acessível fica com o leitor de tela.

export interface Bender {
  add(chars: HTMLElement[]): void;
}

type Ch = { el: HTMLElement; u: number; half: number };

export function mountBend(velocity: () => number, reduced: boolean): Bender {
  const groups: { chars: Ch[]; box: HTMLElement }[] = [];
  let bend = 0;
  let bendV = 0;
  let bent = false;
  let raf = 0;

  // mede cada letra em relação à sua linha (título em duas linhas: cada linha é um arco)
  const measure = () => {
    for (const g of groups) {
      const lines = new Map<number, Ch[]>();
      for (const c of g.chars) {
        const top = Math.round(c.el.offsetTop / 4);
        let l = lines.get(top);
        if (!l) lines.set(top, (l = []));
        l.push(c);
      }
      for (const l of lines.values()) {
        let min = Infinity;
        let max = -Infinity;
        for (const c of l) {
          min = Math.min(min, c.el.offsetLeft);
          max = Math.max(max, c.el.offsetLeft + c.el.offsetWidth);
        }
        const mid = (min + max) / 2;
        const half = Math.max(1, (max - min) / 2);
        for (const c of l) {
          c.u = Math.max(-1, Math.min(1, (c.el.offsetLeft + c.el.offsetWidth / 2 - mid) / half));
          c.half = half;
        }
      }
    }
  };

  const tick = () => {
    raf = 0;
    const v = velocity();
    const goal = Math.max(-26, Math.min(26, -v * 1.1));
    bendV += (goal - bend) * 0.12;
    bendV *= 0.78;
    bend += bendV;
    if (Math.abs(goal) < 0.05 && Math.abs(bend) < 0.06 && Math.abs(bendV) < 0.06) {
      bend = 0;
      bendV = 0;
      if (bent) {
        for (const g of groups) for (const c of g.chars) c.el.style.transform = '';
        bent = false;
      }
      return;
    }
    bent = true;
    for (const g of groups) {
      for (const c of g.chars) {
        const y = bend * (1 - c.u * c.u);
        const rot = (Math.atan((-2 * bend * c.u) / c.half) * 180) / Math.PI;
        c.el.style.transform = `translateY(${y.toFixed(2)}px) rotate(${rot.toFixed(2)}deg)`;
      }
    }
    raf = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (!raf && groups.length) raf = requestAnimationFrame(tick);
  };

  if (!reduced) {
    window.addEventListener('scroll', wake, { passive: true });
    let t = 0;
    window.addEventListener('resize', () => {
      clearTimeout(t);
      t = window.setTimeout(measure, 150);
    });
    void document.fonts.ready.then(measure);
  }

  return {
    add(chars) {
      if (reduced || !chars.length) return;
      chars.forEach((el) => el.classList.add('bend__c'));
      groups.push({ chars: chars.map((el) => ({ el, u: 0, half: 1 })), box: chars[0]!.parentElement! });
      measure();
    },
  };
}

/** troca o texto do elemento por letras em spans (palavras não quebram no meio); nome acessível fica no aria-label */
export function splitLetters(el: HTMLElement): HTMLElement[] {
  const text = el.textContent ?? '';
  el.setAttribute('aria-label', text.trim());
  const chars: HTMLElement[] = [];
  const parts: Node[] = [];
  text.split(/(\s+)/).forEach((word) => {
    if (!word) return;
    if (/^\s+$/.test(word)) {
      parts.push(document.createTextNode(' '));
      return;
    }
    const w = document.createElement('span');
    w.className = 'bend__w';
    w.setAttribute('aria-hidden', 'true');
    for (const ch of word) {
      const c = document.createElement('span');
      c.textContent = ch;
      w.append(c);
      chars.push(c);
    }
    parts.push(w);
  });
  el.replaceChildren(...parts);
  return chars;
}
