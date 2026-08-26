/**
 * Geometry for the document page unit. The page is a fixed-width sheet
 * centered on the canvas; it holds the prose column and, when there is
 * room, the comments rail. The column shrinks continuously from COL_MAX
 * down to COL_MIN before the rail gives up (spec decision 2).
 */
export const PAD_L = 48;
export const COL_MAX = 672;
export const COL_MIN = 480;
export const GAP = 56;
export const RAIL = 280;
/**
 * How wide the rail may grow once the prose column has reached its cap and there is still width
 * to spare. Without this the sheet is a fixed width centred on the canvas, so a large screen adds
 * empty margin and leaves comments squeezed into 280px no matter how much room there is.
 *
 * Capped rather than unbounded: a comment is short prose, and past roughly this width a line
 * becomes hard to track back to its start. 560 is double the floor, which is enough to hold a
 * small table or a collapsed diagram without turning the rail into a second document column.
 */
export const RAIL_MAX = 560;
export const PAD_R = 24;
export const RAIL_FOOTPRINT = GAP + RAIL + PAD_R; // 360
export const CANVAS_GUTTER = 24;

/** Prose column caps for the Document width setting. */
export const DOC_WIDTH_COLS = { narrow: 520, default: COL_MAX, wide: 860 } as const;

export interface PageGeometry {
  /** The rail fits by width alone (>= 888px content width). */
  railFits: boolean;
  /** Actual rail width: RAIL at the floor, growing to RAIL_MAX where there is spare canvas. */
  railWidth: number;
  /** The rail actually shows: railFits AND railAllowed. */
  railShown: boolean;
  colWidth: number;
  pageWidth: number;
}

/**
 * `reserveRail` collapses the empty right gutter while keeping the rail
 * logically shown. When the anchored rail has no cards to place, the sheet
 * drops the rail footprint and re-centers on the prose (symmetric PAD_L),
 * but colWidth stays on the rail-shown track so the prose column never
 * reflows across the transition — only the sheet slides as the gutter opens
 * with the first comment. railShown is unaffected, so the rail's chrome
 * (density toggle, open count) stays visible.
 */
export function pageGeometry(
  contentWidth: number,
  railAllowed: boolean,
  colMax: number = COL_MAX,
  reserveRail: boolean = true,
): PageGeometry {
  const railCol = contentWidth - PAD_L - RAIL_FOOTPRINT;
  const railFits = railCol >= COL_MIN;
  if (railAllowed && railFits) {
    const colWidth = Math.min(railCol, colMax);
    // Spend leftover width on the rail. The prose column is capped by the reader's Document
    // width setting, so beyond that cap the extra space was previously discarded as margin.
    const spare = contentWidth - PAD_L - colWidth - GAP - RAIL - PAD_R;
    const railWidth = RAIL + Math.max(0, Math.min(spare, RAIL_MAX - RAIL));
    const pageWidth = reserveRail
      ? PAD_L + colWidth + GAP + railWidth + PAD_R
      : PAD_L + colWidth + PAD_L;
    return { railFits, railShown: true, colWidth, railWidth, pageWidth };
  }
  const colWidth = Math.max(Math.min(contentWidth - 2 * PAD_L, colMax), 320);
  return { railFits, railShown: false, railWidth: RAIL, colWidth, pageWidth: PAD_L + colWidth + PAD_L };
}
