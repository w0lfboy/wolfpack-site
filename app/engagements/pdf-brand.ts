import "server-only";

import {
  PDFDocument,
  PDFFont,
  PDFPage,
  StandardFonts,
  rgb,
  type RGB,
} from "pdf-lib";

/* Wolfpack's document brand, for PDFs the site generates itself.
 *
 * The .docx documents are built outside this repo by a Python pipeline, which
 * can embed Georgia and Calibri. pdf-lib can only use the standard PDF fonts
 * without shipping font files into the deployment, so Times / Helvetica /
 * Courier stand in. The brand still reads through the layout: dark masthead,
 * one rust rule, hairline borders, tracked mono labels, square corners. */

export const PAGE_W = 612; // US Letter, points
export const PAGE_H = 792;
export const MARGIN_X = 57.6; // 0.8in, matching the Word documents
export const MARGIN_TOP = 44.6;
export const MARGIN_BOTTOM = 56;
export const CONTENT_W = PAGE_W - MARGIN_X * 2;

export const STONE_950 = hex("0C0A09");
export const STONE_900 = hex("1C1917");
export const STONE_700 = hex("44403C");
export const STONE_600 = hex("57534E");
export const STONE_500 = hex("78716C");
export const STONE_400 = hex("A8A29E");
export const STONE_300 = hex("D6D3D1");
export const STONE_100 = hex("F5F5F4");
export const STONE_050 = hex("FAFAF9");
export const ACCENT = hex("C4654A");
export const ACCENT_DK = hex("8B3A2A");

export function hex(value: string): RGB {
  const n = parseInt(value, 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

export interface Fonts {
  serif: PDFFont;
  sans: PDFFont;
  sansBold: PDFFont;
  mono: PDFFont;
  monoBold: PDFFont;
}

export async function embedFonts(pdf: PDFDocument): Promise<Fonts> {
  return {
    serif: await pdf.embedFont(StandardFonts.TimesRoman),
    sans: await pdf.embedFont(StandardFonts.Helvetica),
    sansBold: await pdf.embedFont(StandardFonts.HelveticaBold),
    mono: await pdf.embedFont(StandardFonts.Courier),
    monoBold: await pdf.embedFont(StandardFonts.CourierBold),
  };
}

/** pdf-lib has no letter-spacing, so tracked text is drawn a glyph at a time. */
export function drawTracked(
  page: PDFPage,
  text: string,
  opts: {
    x: number;
    y: number;
    size: number;
    font: PDFFont;
    color: RGB;
    track: number;
  },
): number {
  const extra = opts.size * opts.track;
  let x = opts.x;
  for (const ch of text) {
    page.drawText(ch, {
      x,
      y: opts.y,
      size: opts.size,
      font: opts.font,
      color: opts.color,
    });
    x += opts.font.widthOfTextAtSize(ch, opts.size) + extra;
  }
  return x - opts.x;
}

export function trackedWidth(
  text: string,
  font: PDFFont,
  size: number,
  track: number,
): number {
  return font.widthOfTextAtSize(text, size) + size * track * text.length;
}

/** Greedy wrap, breaking over-long words so a pasted URL cannot overflow. */
export function wrap(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  let line = "";

  const push = () => {
    if (line) lines.push(line);
    line = "";
  };

  for (const rawWord of String(text ?? "").split(/\s+/)) {
    if (!rawWord) continue;
    let word = rawWord;

    // A single token wider than the column is split rather than clipped.
    while (font.widthOfTextAtSize(word, size) > maxWidth) {
      let cut = 1;
      while (
        cut < word.length &&
        font.widthOfTextAtSize(word.slice(0, cut + 1), size) <= maxWidth
      ) {
        cut += 1;
      }
      if (line) push();
      lines.push(word.slice(0, cut));
      word = word.slice(cut);
    }

    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) > maxWidth && line) {
      push();
      line = word;
    } else {
      line = candidate;
    }
  }
  push();
  return lines.length > 0 ? lines : [""];
}

export function drawMasthead(
  page: PDFPage,
  fonts: Fonts,
  opts: { metaTop: string; metaBottom: string },
): number {
  const left = MARGIN_X;
  const right = MARGIN_X + CONTENT_W;
  const bandH = 52;
  const bandY = PAGE_H - MARGIN_TOP - bandH;

  page.drawRectangle({
    x: left,
    y: bandY,
    width: CONTENT_W,
    height: bandH,
    color: STONE_950,
  });

  drawTracked(page, "WOLFPACK", {
    x: left + 15,
    y: bandY + 28,
    size: 12,
    font: fonts.monoBold,
    color: STONE_100,
    track: 0.22,
  });
  drawTracked(page, "SECURITY LLC", {
    x: left + 15,
    y: bandY + 15,
    size: 7,
    font: fonts.mono,
    color: STONE_400,
    track: 0.22,
  });

  drawTracked(page, opts.metaTop, {
    x: right - 15 - trackedWidth(opts.metaTop, fonts.mono, 7.5, 0.14),
    y: bandY + 28,
    size: 7.5,
    font: fonts.mono,
    color: ACCENT,
    track: 0.14,
  });
  drawTracked(page, opts.metaBottom, {
    x: right - 15 - trackedWidth(opts.metaBottom, fonts.mono, 7.5, 0.06),
    y: bandY + 15,
    size: 7.5,
    font: fonts.mono,
    color: STONE_400,
    track: 0.06,
  });

  page.drawRectangle({
    x: left,
    y: bandY - 3.2,
    width: CONTENT_W,
    height: 3.2,
    color: ACCENT,
  });

  return bandY - 3.2;
}

export function drawFooter(page: PDFPage, fonts: Fonts, text: string): void {
  const y = 46;
  page.drawLine({
    start: { x: MARGIN_X, y: y + 12 },
    end: { x: MARGIN_X + CONTENT_W, y: y + 12 },
    thickness: 0.75,
    color: STONE_300,
  });
  drawTracked(page, text, {
    x: MARGIN_X,
    y,
    size: 7.5,
    font: fonts.mono,
    color: STONE_500,
    track: 0.05,
  });
}
