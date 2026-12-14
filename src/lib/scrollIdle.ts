/**
 * Marca a página com a classe "lb-scrolling" enquanto a pessoa rola, e tira a marca
 * quando a rolagem para. O CSS usa a marca para pausar animações decorativas infinitas:
 * elas repintam a cada quadro e disputam o celular com a rolagem.
 * A classe muda só duas vezes por rolagem (início e fim), nunca a cada evento.
 */
type ClassTarget = { classList: { add(c: string): void; remove(c: string): void } };
type Clock = {
  delay: number;
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (id: never) => void;
};

export function createScrollFlag(el: ClassTarget, { delay, setTimeout, clearTimeout }: Clock) {
  let timer: unknown = null;
  return () => {
    if (timer === null) el.classList.add("lb-scrolling");
    else clearTimeout(timer as never);
    timer = setTimeout(() => {
      timer = null;
      el.classList.remove("lb-scrolling");
    }, delay);
  };
}

export function startScrollIdleFlag() {
  if (typeof window === "undefined") return;
  const onScroll = createScrollFlag(document.documentElement, {
    delay: 180,
    setTimeout: (fn, ms) => window.setTimeout(fn, ms),
    clearTimeout: (id) => window.clearTimeout(id),
  });
  // capture: também pega a rolagem de áreas internas (chat, gaveta), não só a da janela.
  window.addEventListener("scroll", onScroll, { passive: true, capture: true });
}
