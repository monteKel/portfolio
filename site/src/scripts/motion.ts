/**
 * Movimento reduzido: escolha do visitante (botão "menos movimento" da barra), não do sistema.
 * O /lang-gate.js marca html.rm antes da primeira pintura quando a escolha está salva
 * (ou veio no endereço, ?motion=reduce, quando o navegador bloqueia o armazenamento).
 */
export const MOTION_KEY = 'kel.motion';

/** escolha atual: endereço > armazenamento; null = sem escolha (padrão: animado) */
export function motionChoice(): 'reduce' | 'full' | null {
  const m = /[?&]motion=(reduce|full)\b/.exec(window.location.search);
  if (m) return m[1] as 'reduce' | 'full';
  try {
    const v = localStorage.getItem(MOTION_KEY);
    return v === 'reduce' || v === 'full' ? v : null;
  } catch {
    return null;
  }
}

export function reducedMotion(): boolean {
  const root = document.documentElement;
  // rede de segurança: se o script do <head> veio de um cache antigo, aplica aqui
  if (!root.classList.contains('rm') && motionChoice() === 'reduce') root.classList.add('rm');
  return root.classList.contains('rm');
}

/** o sistema pede menos movimento (usado só para destacar o botão) */
export const systemAsksLess = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
