import { useEffect, useState } from 'react';

/** Avisa al volver del bloqueo, de otra app o de la caché de navegación. */
function onReturn(callback: () => void): () => void {
  const handler = () => {
    if (document.visibilityState === 'visible') callback();
  };
  document.addEventListener('visibilitychange', handler);
  window.addEventListener('focus', handler);
  window.addEventListener('pageshow', handler);
  return () => {
    document.removeEventListener('visibilitychange', handler);
    window.removeEventListener('focus', handler);
    window.removeEventListener('pageshow', handler);
  };
}

/** Hora actual. Se lee del reloj: el intervalo solo provoca el repintado. */
export function useNow(everyMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const update = () => setNow(Date.now());
    const interval = setInterval(update, everyMs);
    const stop = onReturn(update);
    return () => {
      clearInterval(interval);
      stop();
    };
  }, [everyMs]);
  return now;
}

/** Publica en `--kb` cuánto tapa el teclado y lo indica en el documento. */
export function useKeyboardInset(): void {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    const update = () => {
      // Con zoom manual el viewport también encoge; eso no es el teclado.
      const hidden = viewport.scale > 1.01 ? 0 : window.innerHeight - viewport.height - viewport.offsetTop;
      const open = hidden > 120;
      root.style.setProperty('--kb', open ? `${Math.round(hidden)}px` : '0px');
      root.toggleAttribute('data-keyboard', open);
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);
}
