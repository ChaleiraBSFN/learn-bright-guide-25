// Traçado do mapa da trilha: distribui as conquistas por regiões, em um caminho
// que vai e volta de um lado ao outro, e devolve as curvas que ligam os pontos.

export interface TrailPoint { x: number; y: number }
export interface TrailRegion { top: number; height: number }
export interface TrailLayout {
  points: TrailPoint[];
  /** Curva SVG de cada ponto até o próximo. */
  segments: string[];
  regions: TrailRegion[];
  height: number;
  labelWidth: number;
}

const HEADER = 104;
const ROW = 138;
const BOTTOM = 34;
const WOBBLE = 9;

export function layoutTrail(regionSizes: number[], width: number): TrailLayout {
  const narrow = width < 560;
  const perRow = narrow ? 3 : width < 860 ? 4 : 5;
  const margin = narrow ? 58 : 92;
  // Quanto a curva sai para fora do último ponto antes de descer de linha.
  const bulge = narrow ? 62 : 104;
  const labelWidth = Math.min(136, Math.floor((width - margin * 2) / (perRow - 1)) - 6, margin * 2 - 14);

  const points: TrailPoint[] = [];
  const regions: TrailRegion[] = [];
  const segments: string[] = [];
  const rowOf: number[] = [];
  let top = 0;
  let row = 0;

  for (const size of regionSizes) {
    const rows = Math.ceil(size / perRow);
    let left = size;
    for (let r = 0; r < rows; r++) {
      const count = Math.ceil(left / (rows - r));
      left -= count;
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0.5 : i / (count - 1);
        const x = margin + (row % 2 === 0 ? t : 1 - t) * (width - margin * 2);
        points.push({ x: Math.round(x), y: top + HEADER + 26 + r * ROW + (i % 2 ? WOBBLE : -WOBBLE) });
        rowOf.push(row);
      }
      row++;
    }
    const height = HEADER + rows * ROW + BOTTOM;
    regions.push({ top, height });
    top += height;
  }

  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    if (rowOf[i] === rowOf[i - 1]) {
      const mid = Math.round((a.x + b.x) / 2);
      segments.push(`M ${a.x} ${a.y} C ${mid} ${a.y}, ${mid} ${b.y}, ${b.x} ${b.y}`);
    } else {
      const side = rowOf[i - 1] % 2 === 0 ? width - margin + bulge : margin - bulge;
      segments.push(`M ${a.x} ${a.y} C ${side} ${a.y}, ${side} ${b.y}, ${b.x} ${b.y}`);
    }
  }

  return { points, segments, regions, height: top, labelWidth };
}

/** Os títulos premium vêm do banco com emoji; no mapa ficam só as palavras. */
export const plainText = (text: string) =>
  text.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").replace(/\s+/g, " ").trim();
