// O desenho vem de uma IA: aqui ele é remontado só com formas e animações conhecidas. Nada de script,
// estilo, imagem externa, link ou evento passa; o que não está nas listas some.
const TAGS = new Set(["svg", "g", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon", "text", "tspan", "defs", "lineargradient", "radialgradient", "stop", "clippath", "mask", "symbol", "use", "marker", "animate", "animatetransform", "animatemotion", "mpath"]);
const ATTRS = new Set(("id d x y x1 y1 x2 y2 cx cy r rx ry fx fy width height points transform viewbox preserveaspectratio fill fill-opacity fill-rule clip-rule stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset stroke-miterlimit opacity offset stop-color stop-opacity gradientunits gradienttransform spreadmethod clip-path clippathunits mask maskunits maskcontentunits marker-start marker-mid marker-end markerwidth markerheight markerunits refx refy orient pathlength font-size font-weight font-style font-family text-anchor dominant-baseline letter-spacing dx dy paint-order "
  + "attributename attributetype from to by values dur begin end repeatcount repeatdur fill keytimes keysplines keypoints calcmode additive accumulate type path rotate data-beat").split(" "));
const ANIMATES = new Set(["animate", "animatetransform", "animatemotion"]);
const SAFE_TARGET = /^(d|x|y|x1|y1|x2|y2|cx|cy|r|rx|ry|width|height|points|transform|fill|fill-opacity|stroke|stroke-width|stroke-opacity|stroke-dasharray|stroke-dashoffset|opacity|offset|stop-color|stop-opacity|font-size|letter-spacing)$/;
const MAX_NODES = 900;

/** Um valor não pode apontar para fora do próprio desenho. */
export const safeValue = (v: string) => !/url\(\s*['"]?\s*(?!#)|javascript:|data:|https?:|expression|@import|[<>]/i.test(v);

/** `begin` em segundos; qualquer outra coisa (clique, outro elemento) vira 0. */
export const beginSeconds = (v: string | null) => { const m = /^\s*(\d+(?:\.\d+)?)(ms|s)?\s*$/.exec(v ?? ""); return m ? Math.min(20, Number(m[1]) / (m[2] === "ms" ? 1000 : 1)) : 0; };

/** Contorno que deixa o rótulo legível sobre qualquer parte do desenho: claro em letra escura, escuro em letra clara. */
export function halo(fill: string): string {
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(fill.trim())?.[1];
  if (!hex) return /^white$/i.test(fill.trim()) ? "rgba(12,22,28,.6)" : "rgba(255,255,255,.75)";
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex, [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 140 ? "rgba(12,22,28,.6)" : "rgba(255,255,255,.75)";
}

/** SVG da IA → elemento pronto para entrar na página, ou null quando não dá para aproveitar. */
export function cleanDrawing(source: string): SVGSVGElement | null {
  if (!source || source.length > 60_000) return null;
  // O leitor de HTML perdoa uma etiqueta mal fechada, que o de XML recusaria por inteiro.
  const from = new DOMParser().parseFromString(source, "text/html").querySelector("svg");
  if (!from) return null;
  let left = MAX_NODES;
  const tag = `f${Math.random().toString(36).slice(2, 8)}-`, NS = "http://www.w3.org/2000/svg";
  const local = (v: string) => v.replace(/url\(\s*['"]?#([^)'"]+)['"]?\s*\)/g, `url(#${tag}$1)`);
  const copy = (node: Element, inBeat: boolean): SVGElement | null => {
    const name = node.localName.toLowerCase();
    if (!TAGS.has(name) || --left < 0) return null;
    const out = document.createElementNS(NS, node.localName) as SVGElement;
    for (const { name: raw, value } of Array.from(node.attributes)) {
      const key = raw.toLowerCase();
      if ((key === "href" || key === "xlink:href") && (name === "use" || name === "mpath")) { if (/^#[\w-]+$/.test(value)) out.setAttribute("href", `#${tag}${value.slice(1)}`); continue; }
      if (!ATTRS.has(key) || !safeValue(value)) continue;
      out.setAttribute(raw, key === "id" ? tag + value : local(value));
    }
    const moving = ANIMATES.has(name), beat = /^[1-6]$/.test(node.getAttribute("data-beat") ?? "");
    if (!beat) out.removeAttribute("data-beat");
    // Quem faz a parte surgir é o palco; um surgimento próprio da IA brigaria com o dele.
    const appears = beat && !moving;
    if (appears && Number(node.getAttribute("opacity")) === 0) out.removeAttribute("opacity");
    if (moving) {
      if (name !== "animatemotion" && !SAFE_TARGET.test(node.getAttribute("attributeName") ?? "")) return null;
      const wait = beginSeconds(node.getAttribute("begin"));
      // O que depende da narração só começa quando ela chega lá.
      if (beat || inBeat) { out.setAttribute("begin", "indefinite"); out.setAttribute("data-wait", String(wait)); if (!beat) out.setAttribute("data-inner", ""); } else out.setAttribute("begin", `${wait}s`);
    }
    for (const child of Array.from(node.childNodes)) {
      if (appears && child.nodeType === 1 && (child as Element).localName === "animate" && (child as Element).getAttribute("attributeName") === "opacity" && (child as Element).getAttribute("repeatCount") !== "indefinite") continue;
      if (child.nodeType === 3) { if (name === "text" || name === "tspan") out.appendChild(document.createTextNode(child.textContent ?? "")); }
      else if (child.nodeType === 1) { const c = copy(child as Element, inBeat || (beat && !moving)); if (c) out.appendChild(c); }
    }
    return out;
  };
  const svg = copy(from, false) as SVGSVGElement | null;
  if (!svg || svg.querySelectorAll("path,rect,circle,ellipse,polygon,line,polyline").length < 4) return null;
  svg.querySelectorAll("text").forEach((t) => {
    const own = (name: string) => t.closest(`[${name}]`)?.getAttribute(name) ?? "", size = Math.max(34, Math.min(110, parseFloat(own("font-size")) || 42));
    t.setAttribute("font-size", String(size)); t.removeAttribute("font-family"); t.querySelectorAll("[font-family]").forEach((s) => s.removeAttribute("font-family"));
    t.setAttribute("stroke", halo(own("fill") || "#000000")); t.setAttribute("stroke-width", String(size * 0.12)); t.setAttribute("stroke-linejoin", "round"); t.setAttribute("paint-order", "stroke");
  });
  svg.setAttribute("viewBox", "0 0 1600 900");
  svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
  svg.setAttribute("overflow", "visible");
  svg.removeAttribute("width"); svg.removeAttribute("height"); svg.removeAttribute("data-beat");
  return svg;
}
