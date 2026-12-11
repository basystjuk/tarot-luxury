/**
 * Where snow can lie on a page: top edges of cards, photos and buttons, thin
 * dividing lines, dark full-width blocks such as the footer.
 *
 * Pages carry no markup for this. The finder looks at what is really drawn
 * (borders, fills, sizes), so a new page gets its snow by itself. To keep snow
 * off a block, put `data-no-snow` on it.
 */

export type EdgeKind = "card" | "button" | "line" | "ground";

export interface Edge {
  el: HTMLElement;
  /** Snow lies on the top edge of the element or on the line along its bottom. */
  side: "top" | "bottom";
  kind: EdgeKind;
  /** Radii of the two top corners the snow wraps around, px. */
  radius: [left: number, right: number];
  /** The line fades out towards its ends (gold divider), so does the snow. */
  fades: boolean;
  /** Scroll boxes around the element that can hide a part of the edge. */
  clips: HTMLElement[];
}

type Rgba = [number, number, number, number];

const SKIP = "svg, canvas, script, style, template, iframe, video, [data-no-snow], [role='dialog'], [role='tooltip']";
const MEDIA = new Set(["IMG", "PICTURE"]);
const COLOR = /(?:rgba?|hsla?|oklab|oklch|lab|lch|color)\([^()]*\)|#[0-9a-f]{3,8}\b|\btransparent\b/gi;

let probe: CanvasRenderingContext2D | null = null;
const parsed = new Map<string, Rgba>();

/** Any CSS colour the browser understands; alpha is 0…1. */
function rgba(css: string): Rgba {
  let c = parsed.get(css);
  const plain = c ? null : css.match(/^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/);
  if (plain) parsed.set(css, (c = [+plain[1], +plain[2], +plain[3], plain[4] === undefined ? 1 : +plain[4]]));
  if (!c) {
    if (!probe) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      probe = canvas.getContext("2d", { willReadFrequently: true });
    }
    if (!probe) return [0, 0, 0, 0];
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = "transparent";
    probe.fillStyle = css;
    probe.fillRect(0, 0, 1, 1);
    const d = probe.getImageData(0, 0, 1, 1).data;
    c = [d[0], d[1], d[2], d[3] / 255];
    parsed.set(css, c);
  }
  return c;
}

const over = (top: Rgba, under: Rgba): Rgba => [
  top[0] * top[3] + under[0] * (1 - top[3]),
  top[1] * top[3] + under[1] * (1 - top[3]),
  top[2] * top[3] + under[2] * (1 - top[3]),
  1,
];

const difference = (a: Rgba, b: Rgba) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
const lightness = (c: Rgba) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];

/** What the element is filled with: a colour (for a gradient, its most solid stop), or a picture. */
function fillOf(style: CSSStyleDeclaration): Rgba | "picture" | null {
  // Clipped to the letters (gold text, the logo's shine): only the letters are painted, there is no box to lie on.
  if (style.backgroundClip === "text" || style.webkitBackgroundClip === "text") return null;
  if (style.backgroundImage.includes("url(")) return "picture";
  if (style.backgroundImage !== "none") {
    const stops = (style.backgroundImage.match(COLOR) ?? []).map(rgba);
    const solid = stops.reduce<Rgba | null>((best, c) => (!best || c[3] > best[3] ? c : best), null);
    if (solid && solid[3] > 0) return solid;
  }
  const c = rgba(style.backgroundColor);
  return c[3] > 0 ? c : null;
}

function borderOf(style: CSSStyleDeclaration, side: "Top" | "Bottom" | "Left" | "Right"): boolean {
  return (
    parseFloat(style[`border${side}Width`]) >= 1 &&
    style[`border${side}Style`] !== "none" &&
    rgba(style[`border${side}Color`])[3] >= 0.06
  );
}

/**
 * Looks through `root` and lists the edges. A generator, so the caller can
 * spread the work: it yields every few dozen elements. `moving` means that
 * something was turning over or growing just then and deserves another look.
 */
export function* findEdges(root: HTMLElement): Generator<void, { edges: Edge[]; moving: boolean }> {
  const page = document.documentElement.clientWidth;
  const found: { edge: Edge; y: number; from: number; to: number }[] = [];
  /** Cards met so far; `true` for a solid one: a photo, a dark block, a main button. */
  const boxes = new Map<Element, boolean>();
  const backdrops = new Map<Element, Rgba>();
  let moving = false;

  const backdrop = (el: Element | null): Rgba => {
    if (!el || el === document.documentElement) return [255, 255, 255, 1];
    const known = backdrops.get(el);
    if (known) return known;
    const fill = fillOf(getComputedStyle(el));
    const under = backdrop(el.parentElement);
    const result: Rgba = fill === "picture" ? [128, 128, 128, 1] : fill ? over(fill, under) : under;
    backdrops.set(el, result);
    return result;
  };

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, (node) =>
    (node as Element).matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  );

  let seen = 0;
  for (let node: Node | null = root; node; ) {
    if (++seen % 40 === 0) yield;
    const el = node as HTMLElement;
    const next = look(el);
    node = next === "inside" ? walker.nextNode() : walker.nextSibling() ?? climb(walker);
  }

  return { edges: found.map((f) => f.edge), moving };

  /** Examines one element; "past" means there is nothing for snow inside it either. */
  function look(el: HTMLElement): "inside" | "past" {
    const style = getComputedStyle(el);
    if (style.display === "none" || style.position === "fixed" || style.position === "sticky") return "past";
    if (style.display === "inline" || style.display === "contents") return "inside";

    const rect = el.getBoundingClientRect();
    const own = el.offsetWidth;
    if (own < 56) return rect.width === 0 && rect.height === 0 ? "past" : "inside";
    // Glows, spinners and tilted things are scenery, not something to lie on.
    if (style.pointerEvents === "none" && rect.height > 3) return "inside";
    if (style.filter.includes("blur")) return "inside";
    if (Math.abs(rect.width - own) > own * 0.03) {
      moving = true;
      return "inside";
    }

    const top = borderOf(style, "Top");
    const bottom = borderOf(style, "Bottom");
    const sides = borderOf(style, "Left") || borderOf(style, "Right");
    const media = MEDIA.has(el.tagName);
    // A cut-out or a picture inside a larger box: its own edge is not where the box ends.
    if (media && (style.filter.includes("drop-shadow") || style.objectFit === "contain" || style.objectFit === "scale-down")) return "past";
    const fill = media ? "picture" : fillOf(style);
    const under = backdrop(el.parentElement);
    const contrast = fill === "picture" ? 255 : fill ? difference(over(fill, under), under) : 0;

    const solidCard = holder(el);
    if (rect.height <= 3) {
      // A line inside any card is its ornament: on a light card snow there reads as a grey bar.
      if ((contrast >= 10 || top) && solidCard === undefined) add(el, rect, "top", "line", style);
      return "past";
    }

    if (rect.width >= page * 0.97) {
      // A change of one light section to another is not an edge, a dark block is.
      const dark = fill && fill !== "picture" && contrast >= 80 && lightness(over(fill, under)) < 90;
      if (dark && rect.height >= 60) add(el, rect, "top", "ground", style);
      else if (top) add(el, rect, "top", "line", style);
      return "inside";
    }

    const visible = (top && sides) || contrast >= 10 || (fill !== null && style.boxShadow !== "none");
    if (visible && rect.height >= 30) {
      // Round badges and small square icons are too small for a layer of snow.
      const square = rect.width < rect.height * 1.4 && rect.width < 110;
      const circle = Math.abs(rect.width - rect.height) < 6 && parseFloat(style.borderTopLeftRadius) >= rect.width * 0.4;
      // Inside a card only its solid parts get snow: main buttons and photos.
      if (!square && !circle && (solidCard === undefined || (!solidCard && contrast >= 60))) {
        add(el, rect, "top", rect.height < 90 ? "button" : "card", style);
        boxes.set(el, contrast >= 60);
      }
    } else if (!sides && solidCard === undefined && rect.width >= 100) {
      if (top) add(el, rect, "top", "line", style);
      if (bottom && parseFloat(style.paddingBottom) >= 10) add(el, rect, "bottom", "line", style);
    }
    return "inside";
  }

  /** The card around the element: solid or not; undefined when there is none. */
  function holder(el: HTMLElement): boolean | undefined {
    for (let p = el.parentElement; p && p !== root; p = p.parentElement) {
      const solid = boxes.get(p);
      if (solid !== undefined) return solid;
    }
    return undefined;
  }

  function add(el: HTMLElement, rect: DOMRect, side: Edge["side"], kind: EdgeKind, style: CSSStyleDeclaration) {
    const y = (side === "top" ? rect.top : rect.bottom) + window.scrollY;
    // A dark page begins here: its snow would lie above the window.
    if (y < 10) return;
    // Nested boxes often share one edge (a photo filling the top of its card): one layer of snow.
    for (const f of found) {
      const shared = Math.min(rect.right, f.to) - Math.max(rect.left, f.from);
      if (Math.abs(f.y - y) < 9 && shared > Math.min(rect.width, f.to - f.from) * 0.5) return;
    }
    const limit = Math.min(rect.width, rect.height) / 2;
    const corner = (v: string) => (side === "top" && kind !== "line" ? Math.min(parseFloat(v) || 0, limit) : 0);
    const clips: HTMLElement[] = [];
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (p.scrollWidth > p.clientWidth + 1 || p.scrollHeight > p.clientHeight + 1) {
        const s = getComputedStyle(p);
        if (s.overflowX !== "visible" || s.overflowY !== "visible") clips.push(p);
      }
    }
    found.push({
      y,
      from: rect.left,
      to: rect.right,
      edge: {
        el,
        side,
        kind,
        radius: [corner(style.borderTopLeftRadius), corner(style.borderTopRightRadius)],
        fades: kind === "line" && /gradient\(/.test(style.backgroundImage),
        clips,
      },
    });
  }
}

/** Next element after the current one and everything inside it. */
function climb(walker: TreeWalker): Node | null {
  while (walker.parentNode()) {
    if (walker.currentNode === walker.root) return null;
    const next = walker.nextSibling();
    if (next) return next;
  }
  return null;
}
