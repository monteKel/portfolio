/**
 * Movimento reduzido: escolha do visitante (botão "menos movimento" da barra), não do sistema.
 * O /lang-gate.js marca html.rm antes da primeira pintura quando a escolha está salva.
 */
export const MOTION_KEY = 'kel.motion';
export const reducedMotion = (): boolean => document.documentElement.classList.contains('rm');
/** o sistema pede menos movimento (usado só para destacar o botão) */
export const systemAsksLess = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
