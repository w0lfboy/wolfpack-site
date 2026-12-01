import "server-only";

import {
  PDFDocument,
  PDFFont,
  PDFPage,
  StandardFonts,
  rgb,
  type RGB,
} from "pdf-lib";

import type { SignatureRecord } from "./store";

/* Appends an executed signature page to a source PDF.
 *
 * The signature is stamped onto a page of our own rather than onto the
 * document's existing signature block. The source PDFs are laid out by Word,
 * so the exact position of that block shifts whenever the text above it
 * changes; guessing coordinates would eventually put a signature through a
 * paragraph. A dedicated counterpart page is both stable and what the
 * counterparts clause in each document contemplates.
 *
 * The page carries the SHA-256 of the exact bytes that were signed. That is
 * what stops a different document being presented later as the signed one. */

const PAGE_W = 612; // US Letter, points
const PAGE_H = 792;
const MARGIN_X = 57.6; // 0.8in, matching the Word documents
const MARGIN_TOP = 44.6;
const CONTENT_W = PAGE_W - MARGIN_X * 2;

const STONE_950 = hex("0C0A09");
const STONE_700 = hex("44403C");
const STONE_600 = hex("57534E");
const STONE_500 = hex("78716C");
const STONE_400 = hex("A8A29E");
const STONE_300 = hex("D6D3D1");
const STONE_100 = hex("F5F5F4");
const ACCENT = hex("C4654A");

function hex(value: string): RGB {
  const n = parseInt(value, 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

interface Fonts {
  serif: PDFFont;
  sans: PDFFont;
  sansBold: PDFFont;
  mono: PDFFont;
  monoBold: PDFFont;
}

/** pdf-lib has no letter-spacing, so tracked text is drawn a glyph at a time. */
function drawTracked(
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

function trackedWidth(
  text: string,
  font: PDFFont,
  size: number,
  track: number,
): number {
  return font.widthOfTextAtSize(text, size) + size * track * text.length;
}

function wrap(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** A ruled field: the value sits on a hairline with a small caps caption under it. */
function drawField(
  page: PDFPage,
  fonts: Fonts,
  opts: {
    x: number;
    y: number;
    width: number;
    caption: string;
    value?: string;
    valueSize?: number;
  },
): void {
  if (opts.value) {
    page.drawText(opts.value, {
      x: opts.x,
      y: opts.y + 4,
      size: opts.valueSize ?? 11,
      font: fonts.serif,
      color: STONE_950,
    });
  }
  page.drawLine({
    start: { x: opts.x, y: opts.y },
    end: { x: opts.x + opts.width, y: opts.y },
    thickness: 0.75,
    color: STONE_700,
  });
  drawTracked(page, opts.caption.toUpperCase(), {
    x: opts.x,
    y: opts.y - 10,
    size: 7,
    font: fonts.sans,
    color: STONE_500,
    track: 0.14,
  });
}

export interface CertificateInput {
  documentTitle: string;
  engagementCode: string;
  clientName: string;
  record: Omit<SignatureRecord, "signedSha256">;
  /** PNG bytes of the drawn signature. */
  signatureImage: Uint8Array;
}

export async function appendSignatureCertificate(
  sourcePdf: Uint8Array,
  input: CertificateInput,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(sourcePdf);

  const fonts: Fonts = {
    serif: await pdf.embedFont(StandardFonts.TimesRoman),
    sans: await pdf.embedFont(StandardFonts.Helvetica),
    sansBold: await pdf.embedFont(StandardFonts.HelveticaBold),
    mono: await pdf.embedFont(StandardFonts.Courier),
    monoBold: await pdf.embedFont(StandardFonts.CourierBold),
  };

  const page = pdf.addPage([PAGE_W, PAGE_H]);
  const left = MARGIN_X;
  const right = MARGIN_X + CONTENT_W;

  /* ── masthead ─────────────────────────────────────────────── */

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

  const metaTop = "SIGNATURE CERTIFICATE";
  const metaBottom = input.engagementCode;
  drawTracked(page, metaTop, {
    x: right - 15 - trackedWidth(metaTop, fonts.mono, 7.5, 0.14),
    y: bandY + 28,
    size: 7.5,
    font: fonts.mono,
    color: ACCENT,
    track: 0.14,
  });
  drawTracked(page, metaBottom, {
    x: right - 15 - trackedWidth(metaBottom, fonts.mono, 7.5, 0.06),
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

  /* ── title ────────────────────────────────────────────────── */

  let y = bandY - 34;
  drawTracked(page, "EXECUTED COUNTERPART", {
    x: left,
    y,
    size: 8.5,
    font: fonts.mono,
    color: ACCENT,
    track: 0.2,
  });

  y -= 30;
  page.drawText("Electronic Signature Certificate", {
    x: left,
    y,
    size: 22,
    font: fonts.serif,
    color: STONE_950,
  });

  y -= 20;
  page.drawText(`${input.documentTitle} — ${input.engagementCode}`, {
    x: left,
    y,
    size: 11.5,
    font: fonts.serif,
    color: STONE_600,
  });

  y -= 24;
  const intro =
    `This page records the electronic signature applied to the ${input.documentTitle} ` +
    `through Wolfpack Security's passcode-protected document portal. It is a counterpart ` +
    `of that document and forms part of it. The SHA-256 digest below identifies the exact ` +
    `file that was signed; any alteration to that file produces a different digest.`;
  for (const line of wrap(intro, fonts.sans, 9.5, CONTENT_W)) {
    page.drawText(line, {
      x: left,
      y,
      size: 9.5,
      font: fonts.sans,
      color: STONE_600,
    });
    y -= 13;
  }

  /* ── signature block ──────────────────────────────────────── */

  y -= 18;
  drawTracked(page, `FOR ${input.clientName.toUpperCase()}`, {
    x: left,
    y,
    size: 9,
    font: fonts.mono,
    color: STONE_950,
    track: 0.16,
  });

  const colW = (CONTENT_W - 28) / 2;
  const colRightX = left + colW + 28;

  // Drawn signature, sitting on the signature rule.
  y -= 62;
  const png = await pdf.embedPng(input.signatureImage);
  const maxW = colW - 6;
  const maxH = 52;
  const scale = Math.min(maxW / png.width, maxH / png.height, 1);
  page.drawImage(png, {
    x: left + 2,
    y: y + 4,
    width: png.width * scale,
    height: png.height * scale,
  });

  const signedAt = new Date(input.record.signedAt);
  drawField(page, fonts, {
    x: left,
    y,
    width: colW,
    caption: "Signature",
  });
  drawField(page, fonts, {
    x: colRightX,
    y,
    width: colW,
    caption: "Date signed (UTC)",
    value: `${signedAt.toISOString().slice(0, 19).replace("T", "  ")} UTC`,
    valueSize: 10,
  });

  y -= 48;
  drawField(page, fonts, {
    x: left,
    y,
    width: colW,
    caption: "Name (printed)",
    value: input.record.signerName,
  });
  drawField(page, fonts, {
    x: colRightX,
    y,
    width: colW,
    caption: "Title",
    value: input.record.signerTitle,
  });

  /* ── audit panel ──────────────────────────────────────────── */

  y -= 44;
  page.drawText("Signature Record", {
    x: left,
    y,
    size: 12.5,
    font: fonts.serif,
    color: STONE_950,
  });

  const digest = input.record.sourceSha256;
  const rows: Array<[string, string]> = [
    ["Signer", input.record.signerName],
    ["Title", input.record.signerTitle || "—"],
    ["Email", input.record.signerEmail],
    ["Organization", input.record.signerOrganization],
    ["Signed at", `${input.record.signedAt} (UTC)`],
    ["IP address", input.record.ipAddress],
    ["Browser", input.record.userAgent],
    ["Document SHA-256", `${digest.slice(0, 32)} ${digest.slice(32)}`],
  ];

  y -= 12;
  const rowH = 15;
  const labelW = 104;
  const panelTop = y;

  /* The rows are drawn first and the border afterwards, sized to where the
     text actually ended. A height guessed from the row count clips the last
     row as soon as any value wraps — the user agent string always does. */
  let rowY = panelTop - 18;
  let lowestBaseline = rowY;
  for (const [label, value] of rows) {
    drawTracked(page, label.toUpperCase(), {
      x: left + 10,
      y: rowY,
      size: 6.5,
      font: fonts.sans,
      color: STONE_500,
      track: 0.1,
    });
    const valueLines = wrap(
      value,
      fonts.mono,
      7.5,
      CONTENT_W - labelW - 24,
    ).slice(0, 2);
    let vy = rowY;
    for (const line of valueLines) {
      page.drawText(line, {
        x: left + labelW,
        y: vy,
        size: 7.5,
        font: fonts.mono,
        color: STONE_950,
      });
      lowestBaseline = Math.min(lowestBaseline, vy);
      vy -= 10;
    }
    rowY -= Math.max(rowH, valueLines.length * 10 + 5);
  }

  const panelBottom = lowestBaseline - 9;
  page.drawRectangle({
    x: left,
    y: panelBottom,
    width: CONTENT_W,
    height: panelTop - panelBottom,
    borderColor: STONE_300,
    borderWidth: 0.75,
  });
  rowY = panelBottom;

  /* ── consent ──────────────────────────────────────────────── */

  let cy = rowY - 12;
  drawTracked(page, "CONSENT GIVEN AT SIGNING", {
    x: left,
    y: cy,
    size: 7,
    font: fonts.sans,
    color: STONE_500,
    track: 0.14,
  });
  cy -= 13;
  for (const line of wrap(input.record.consentText, fonts.sans, 8.5, CONTENT_W)) {
    page.drawText(line, {
      x: left,
      y: cy,
      size: 8.5,
      font: fonts.sans,
      color: STONE_600,
    });
    cy -= 11.5;
  }

  /* ── footer ───────────────────────────────────────────────── */

  const footerY = 46;
  page.drawLine({
    start: { x: left, y: footerY + 12 },
    end: { x: right, y: footerY + 12 },
    thickness: 0.75,
    color: STONE_300,
  });
  drawTracked(
    page,
    `${input.engagementCode}   |   SIGNATURE CERTIFICATE   |   CONFIDENTIAL`,
    {
      x: left,
      y: footerY,
      size: 7.5,
      font: fonts.mono,
      color: STONE_500,
      track: 0.05,
    },
  );

  return pdf.save();
}
