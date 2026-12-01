import "server-only";

import { PDFDocument, PDFPage } from "pdf-lib";

import {
  ACCENT,
  ACCENT_DK,
  CONTENT_W,
  Fonts,
  MARGIN_BOTTOM,
  MARGIN_TOP,
  MARGIN_X,
  PAGE_H,
  PAGE_W,
  STONE_050,
  STONE_100,
  STONE_300,
  STONE_600,
  STONE_700,
  STONE_900,
  STONE_950,
  drawFooter,
  drawMasthead,
  drawTracked,
  embedFonts,
  wrap,
} from "./pdf-brand";

/* A small flowing-document builder over pdf-lib.
 *
 * pdf-lib draws at absolute coordinates and knows nothing about pages filling
 * up, so anything longer than one page needs a cursor, a page-break rule and
 * table headers that repeat. That is all this is. It exists because the
 * completed access request is generated from whatever the client typed, so its
 * length is not known until it is rendered. */

export interface Column {
  label: string;
  /** Fraction of the content width. The fractions in a table should sum to 1. */
  width: number;
  mono?: boolean;
  center?: boolean;
}

export class FlowDocument {
  private constructor(
    private readonly pdf: PDFDocument,
    private readonly fonts: Fonts,
    private readonly footerText: string,
    private readonly meta: { metaTop: string; metaBottom: string },
  ) {}

  private pages: PDFPage[] = [];
  private page!: PDFPage;
  private y = 0;

  static async create(opts: {
    metaTop: string;
    metaBottom: string;
    footer: string;
  }): Promise<FlowDocument> {
    const pdf = await PDFDocument.create();
    const doc = new FlowDocument(pdf, await embedFonts(pdf), opts.footer, {
      metaTop: opts.metaTop,
      metaBottom: opts.metaBottom,
    });
    doc.addPage(true);
    return doc;
  }

  private addPage(withMasthead: boolean): void {
    this.page = this.pdf.addPage([PAGE_W, PAGE_H]);
    this.pages.push(this.page);
    this.y = withMasthead
      ? drawMasthead(this.page, this.fonts, this.meta)
      : PAGE_H - MARGIN_TOP;
  }

  /** Breaks to a new page when the next block will not fit. */
  private ensure(height: number): void {
    if (this.y - height < MARGIN_BOTTOM) this.addPage(false);
  }

  gap(points: number): void {
    this.y -= points;
  }

  title(opts: {
    eyebrow: string;
    title: string;
    lede?: string;
    partyline?: string;
  }): void {
    this.y -= 34;
    drawTracked(this.page, opts.eyebrow.toUpperCase(), {
      x: MARGIN_X,
      y: this.y,
      size: 8.5,
      font: this.fonts.mono,
      color: ACCENT,
      track: 0.2,
    });

    this.y -= 32;
    this.page.drawText(opts.title, {
      x: MARGIN_X,
      y: this.y,
      size: 24,
      font: this.fonts.serif,
      color: STONE_950,
    });

    if (opts.lede) {
      this.y -= 20;
      for (const line of wrap(opts.lede, this.fonts.serif, 11.5, CONTENT_W)) {
        this.page.drawText(line, {
          x: MARGIN_X,
          y: this.y,
          size: 11.5,
          font: this.fonts.serif,
          color: STONE_600,
        });
        this.y -= 15;
      }
      this.y += 15;
    }

    if (opts.partyline) {
      this.y -= 16;
      drawTracked(this.page, opts.partyline.toUpperCase(), {
        x: MARGIN_X,
        y: this.y,
        size: 8,
        font: this.fonts.sans,
        color: STONE_600,
        track: 0.1,
      });
    }
    this.y -= 22;
  }

  section(number: string, heading: string): void {
    this.ensure(46);
    this.y -= 24;
    const numberW = number
      ? drawTracked(this.page, number, {
          x: MARGIN_X,
          y: this.y,
          size: 10.5,
          font: this.fonts.mono,
          color: ACCENT,
          track: 0.04,
        }) + 10
      : 0;
    this.page.drawText(heading, {
      x: MARGIN_X + numberW,
      y: this.y,
      size: 14.5,
      font: this.fonts.serif,
      color: STONE_950,
    });
    this.y -= 7;
    this.page.drawLine({
      start: { x: MARGIN_X, y: this.y },
      end: { x: MARGIN_X + CONTENT_W, y: this.y },
      thickness: 0.75,
      color: STONE_300,
    });
    this.y -= 14;
  }

  paragraph(text: string, opts: { flag?: string } = {}): void {
    const size = 9.5;
    let x = MARGIN_X;
    let firstLineWidth = CONTENT_W;

    if (opts.flag) {
      this.ensure(18);
      const w = drawTracked(this.page, opts.flag.toUpperCase(), {
        x: MARGIN_X,
        y: this.y,
        size: 8.5,
        font: this.fonts.mono,
        color: ACCENT_DK,
        track: 0.08,
      });
      x = MARGIN_X + w + 9;
      firstLineWidth = CONTENT_W - w - 9;
    }

    const words = wrap(text, this.fonts.sans, size, firstLineWidth);
    // First line sits beside the flag; the rest run the full measure.
    const first = words[0];
    const restText = text.slice(first.length).trim();

    this.ensure(13);
    this.page.drawText(first, {
      x,
      y: this.y,
      size,
      font: this.fonts.sans,
      color: STONE_600,
    });
    this.y -= 13;

    if (restText) {
      for (const line of wrap(restText, this.fonts.sans, size, CONTENT_W)) {
        this.ensure(13);
        this.page.drawText(line, {
          x: MARGIN_X,
          y: this.y,
          size,
          font: this.fonts.sans,
          color: STONE_600,
        });
        this.y -= 13;
      }
    }
    this.y -= 3;
  }

  note(text: string): void {
    const size = 9;
    const lines = wrap(text, this.fonts.sans, size, CONTENT_W - 12);
    this.ensure(lines.length * 12 + 6);
    const top = this.y + 7;
    for (const line of lines) {
      this.page.drawText(line, {
        x: MARGIN_X + 12,
        y: this.y,
        size,
        font: this.fonts.sans,
        color: STONE_600,
      });
      this.y -= 12;
    }
    this.page.drawRectangle({
      x: MARGIN_X,
      y: this.y + 9,
      width: 2,
      height: top - this.y - 9,
      color: ACCENT,
    });
    this.y -= 6;
  }

  /** Two-column label/value block with a tinted label column. */
  keyValues(rows: Array<[string, string]>): void {
    this.table({
      columns: [
        { label: "", width: 0.3 },
        { label: "", width: 0.7 },
      ],
      rows: rows.map(([k, v]) => [k, v]),
      labelColumn: true,
    });
  }

  table(opts: {
    columns: Column[];
    rows: string[][];
    /** Tint and de-emphasise the first column, for key/value blocks. */
    labelColumn?: boolean;
  }): void {
    const { columns, rows, labelColumn } = opts;
    const widths = columns.map((c) => c.width * CONTENT_W);
    const xs: number[] = [];
    let acc = MARGIN_X;
    for (const w of widths) {
      xs.push(acc);
      acc += w;
    }

    const hasHeader = columns.some((c) => c.label !== "");
    const padX = 8;
    const MONO_SIZE = 8.5;
    const padY = 5;
    const lineH = 11.5;
    const size = 9.5;

    const drawHeader = () => {
      if (!hasHeader) return;
      const h = 17;
      this.ensure(h);
      columns.forEach((col, i) => {
        this.page.drawRectangle({
          x: xs[i],
          y: this.y - h,
          width: widths[i],
          height: h,
          color: STONE_900,
          borderColor: STONE_900,
          borderWidth: 0.75,
        });
        drawTracked(this.page, col.label.toUpperCase(), {
          x: xs[i] + padX,
          y: this.y - h + padY + 1,
          size: 8,
          font: this.fonts.sans,
          color: STONE_050,
          track: 0.12,
        });
      });
      this.y -= h;
    };

    drawHeader();

    for (const row of rows) {
      const cellLines = columns.map((col, i) =>
        wrap(
          row[i] ?? "",
          col.mono ? this.fonts.mono : this.fonts.sans,
          col.mono ? MONO_SIZE : size,
          widths[i] - padX * 2,
        ),
      );
      const rowH = Math.max(
        18,
        Math.max(...cellLines.map((l) => l.length)) * lineH + padY * 2,
      );

      if (this.y - rowH < MARGIN_BOTTOM) {
        this.addPage(false);
        drawHeader();
      }

      columns.forEach((col, i) => {
        const tinted = labelColumn && i === 0;
        this.page.drawRectangle({
          x: xs[i],
          y: this.y - rowH,
          width: widths[i],
          height: rowH,
          color: tinted ? STONE_100 : undefined,
          borderColor: STONE_300,
          borderWidth: 0.75,
        });
        let ty = this.y - padY - 8;
        for (const line of cellLines[i]) {
          const font = col.mono ? this.fonts.mono : this.fonts.sans;
          const textW = font.widthOfTextAtSize(line, col.mono ? MONO_SIZE : size);
          this.page.drawText(line, {
            x: col.center
              ? xs[i] + (widths[i] - textW) / 2
              : xs[i] + padX,
            y: ty,
            size: col.mono ? MONO_SIZE : size,
            font,
            color: tinted ? STONE_900 : STONE_950,
          });
          ty -= lineH;
        }
      });

      this.y -= rowH;
    }

    this.y -= 12;
  }

  /** A ruled field for a wet-ink signature, mirroring the Word documents. */
  signatureBlock(heading: string, names: Array<[string, string]>): void {
    this.ensure(110);
    this.y -= 18;
    drawTracked(this.page, heading.toUpperCase(), {
      x: MARGIN_X,
      y: this.y,
      size: 9,
      font: this.fonts.mono,
      color: STONE_950,
      track: 0.16,
    });

    const colW = (CONTENT_W - 28) / 2;
    const cols = [MARGIN_X, MARGIN_X + colW + 28];

    for (const [leftCap, rightCap] of [names[0], names[1]].filter(Boolean)) {
      this.y -= 40;
      [leftCap, rightCap].forEach((caption, i) => {
        this.page.drawLine({
          start: { x: cols[i], y: this.y },
          end: { x: cols[i] + colW, y: this.y },
          thickness: 0.75,
          color: STONE_700,
        });
        drawTracked(this.page, caption.toUpperCase(), {
          x: cols[i],
          y: this.y - 10,
          size: 7,
          font: this.fonts.sans,
          color: STONE_600,
          track: 0.14,
        });
      });
      this.y -= 14;
    }
    this.y -= 6;
  }

  async save(): Promise<Uint8Array> {
    const total = this.pages.length;
    this.pages.forEach((page, i) => {
      drawFooter(
        page,
        this.fonts,
        `${this.footerText}   |   PAGE ${i + 1} OF ${total}`,
      );
    });
    return this.pdf.save();
  }
}
