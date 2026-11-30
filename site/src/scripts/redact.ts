// Texto "censurado" que se revela com o scroll: cada letra começa como ponto ou traço (código
// Morse) e vira letra conforme a seção sobe na tela. A letra continua no lugar, só transparente,
// então a linha nunca muda de largura. Leitor de tela lê a cópia inteira escondida (.sr).
import { ScrollTrigger } from 'gsap/ScrollTrigger';

export function mountRedact(els: HTMLElement[], trigger: HTMLElement): void {
  const chars = els.flatMap((el) => [...el.querySelectorAll<HTMLElement>('.rd__c')]);
  if (!chars.length) return;
  chars.forEach((c, i) => {
    // ponto ou traço, sempre o mesmo para a mesma letra
    if ((i * 7 + (c.textContent ?? 'a').charCodeAt(0)) % 3 === 0) c.classList.add('is-dot');
    c.classList.add('is-m');
  });
  let shown = 0;
  let front: HTMLElement[] = [];
  const set = (n: number) => {
    if (n === shown) return;
    const a = Math.min(n, shown);
    const b = Math.max(n, shown);
    for (let i = a; i < b; i++) chars[i]!.classList.toggle('is-m', i >= n);
    shown = n;
    // as últimas letras reveladas acendem na cor do disco
    front.forEach((c) => c.classList.remove('is-f'));
    front = n > 0 && n < chars.length ? chars.slice(Math.max(0, n - 3), n) : [];
    front.forEach((c) => c.classList.add('is-f'));
  };
  ScrollTrigger.create({
    trigger,
    start: 'top 82%',
    end: 'top 22%',
    refreshPriority: -1,
    onUpdate: (s) => set(Math.round(s.progress * chars.length)),
    onLeave: () => set(chars.length),
  });
}
