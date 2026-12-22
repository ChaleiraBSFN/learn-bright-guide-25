// "Videoaula" na tela inicial: gera o material e abre o vídeo assim que a lousa aparece.
let wanted: string | null = null;
export const requestVideo = (tema: string | null) => { wanted = tema; };
/** Verdadeiro uma única vez, e só para o tema pedido. */
export function takeVideoRequest(tema: string) {
  const hit = wanted !== null && wanted === tema;
  if (hit) wanted = null;
  return hit;
}
