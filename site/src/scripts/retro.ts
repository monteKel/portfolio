// Computador antigo em CSS 3D com o terminal na tela. Parado, fica de três quartos (dá para ver
// a lateral do gabinete); com o mouse em cima, inclina pouco e acompanha; com foco dentro
// (digitando, jogando), vira de frente para o texto ficar nítido. Liga a tela uma vez, ao aparecer.

const REST = { rx: 6, ry: -15 };

export function mountRetro(rc: HTMLElement, reduced: boolean): void {
  const body = rc.querySelector<HTMLElement>('[data-rc-body]');
  if (!body || reduced) return; // movimento reduzido: de frente, sem inclinar

  const set = (rx: number, ry: number) => {
    body.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
    body.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
  };
  let focused = false;
  set(REST.rx, REST.ry);

  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (fine) {
    body.addEventListener('pointermove', (e) => {
      if (focused || e.pointerType !== 'mouse') return;
      const r = body.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      set(-py * 5, px * 7);
    });
    body.addEventListener('pointerleave', () => !focused && set(REST.rx, REST.ry));
  }
  rc.addEventListener('focusin', () => {
    focused = true;
    set(0, 0);
  });
  rc.addEventListener('focusout', (e) => {
    if (rc.contains(e.relatedTarget as Node | null)) return;
    focused = false;
    set(REST.rx, REST.ry);
  });

  // tela liga quando o computador entra na tela pela primeira vez
  const io = new IntersectionObserver(
    ([e]) => {
      if (!e?.isIntersecting) return;
      rc.classList.add('is-booting');
      io.disconnect();
    },
    { threshold: 0.35 },
  );
  io.observe(rc);
}
