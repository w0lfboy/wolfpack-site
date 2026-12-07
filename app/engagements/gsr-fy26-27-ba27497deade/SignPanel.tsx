"use client";

import { useActionState, useCallback, useEffect, useRef, useState } from "react";

import { signDocument, type SignState } from "../actions";
import { CONSENT_TEXT } from "../documents";

/* Signature pad.
 *
 * Strokes are kept as points normalised to the box (0..1) rather than as
 * pixels, so the drawing survives a resize and can be re-rendered at export
 * resolution instead of at whatever size the viewport happened to be. The
 * display box and the export canvas share one aspect ratio, which is what
 * keeps a signature from being stretched on its way into the PDF. */

const ASPECT = 25 / 8;
const EXPORT_W = 1000;
const EXPORT_H = EXPORT_W / ASPECT;
const INK = "#1C1917";

type Point = { x: number; y: number };

function renderStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: Point[][],
  width: number,
  height: number,
) {
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.5, width * 0.0032);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const stroke of strokes) {
    if (stroke.length === 0) continue;
    ctx.beginPath();
    if (stroke.length === 1) {
      // A tap still leaves a mark.
      ctx.arc(
        stroke[0].x * width,
        stroke[0].y * height,
        ctx.lineWidth / 2,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = INK;
      ctx.fill();
      continue;
    }
    ctx.moveTo(stroke[0].x * width, stroke[0].y * height);
    for (let i = 1; i < stroke.length; i += 1) {
      ctx.lineTo(stroke[i].x * width, stroke[i].y * height);
    }
    ctx.stroke();
  }
}

export function SignPanel({
  documentId,
  documentTitle,
  defaultEmail,
  defaultName,
  defaultTitle,
}: {
  documentId: string;
  documentTitle: string;
  defaultEmail: string;
  defaultName: string;
  defaultTitle?: string;
}) {
  const [state, formAction, isPending] = useActionState<SignState, FormData>(
    signDocument,
    {},
  );

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<Point[][]>([]);
  const drawingRef = useRef(false);
  const [signature, setSignature] = useState("");

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const ratio = window.devicePixelRatio || 1;
    const cssW = canvas.clientWidth;
    const cssH = Math.round(cssW / ASPECT);
    if (canvas.width !== Math.round(cssW * ratio)) {
      canvas.width = Math.round(cssW * ratio);
      canvas.height = Math.round(cssH * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    renderStrokes(ctx, strokesRef.current, cssW, cssH);
  }, []);

  useEffect(() => {
    redraw();
    window.addEventListener("resize", redraw);
    return () => window.removeEventListener("resize", redraw);
  }, [redraw]);

  /** Re-render the strokes at export resolution on a transparent ground. */
  const exportPng = useCallback(() => {
    if (strokesRef.current.length === 0) return "";
    const off = document.createElement("canvas");
    off.width = EXPORT_W;
    off.height = EXPORT_H;
    const ctx = off.getContext("2d");
    if (!ctx) return "";
    renderStrokes(ctx, strokesRef.current, EXPORT_W, EXPORT_H);
    return off.toDataURL("image/png");
  }, []);

  const pointFrom = (event: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    };
  };

  const start = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    strokesRef.current.push([pointFrom(event)]);
    redraw();
  };

  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    event.preventDefault();
    strokesRef.current[strokesRef.current.length - 1].push(pointFrom(event));
    redraw();
  };

  const end = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    setSignature(exportPng());
  };

  const clear = () => {
    strokesRef.current = [];
    setSignature("");
    redraw();
  };

  const hasInk = signature.length > 0;

  return (
    <form action={formAction} className="mt-6 border border-stone-800 bg-stone-900/30">
      <input type="hidden" name="documentId" value={documentId} />
      <input type="hidden" name="signature" value={signature} />

      <div className="border-b border-stone-800 px-5 py-3">
        <p className="font-mono text-[10.5px] tracking-[0.2em] text-stone-500">
          SIGN {documentTitle.toUpperCase()}
        </p>
      </div>

      <div className="space-y-5 px-5 py-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor={`name-${documentId}`}
              className="block font-mono text-[10px] tracking-[0.18em] text-stone-500"
            >
              FULL LEGAL NAME
            </label>
            <input
              id={`name-${documentId}`}
              name="signerName"
              type="text"
              required
              defaultValue={defaultName}
              autoComplete="name"
              className="mt-2 w-full border border-stone-800 bg-stone-950/60 px-3 py-2.5 text-sm text-stone-200 outline-none focus:border-accent"
            />
          </div>
          <div>
            <label
              htmlFor={`title-${documentId}`}
              className="block font-mono text-[10px] tracking-[0.18em] text-stone-500"
            >
              TITLE
            </label>
            <input
              id={`title-${documentId}`}
              name="signerTitle"
              defaultValue={defaultTitle}
              type="text"
              required
              placeholder="e.g. Chief Technology Officer"
              autoComplete="organization-title"
              className="mt-2 w-full border border-stone-800 bg-stone-950/60 px-3 py-2.5 text-sm text-stone-200 outline-none placeholder:text-stone-700 focus:border-accent"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor={`email-${documentId}`}
            className="block font-mono text-[10px] tracking-[0.18em] text-stone-500"
          >
            EMAIL
          </label>
          <input
            id={`email-${documentId}`}
            name="signerEmail"
            type="email"
            required
            defaultValue={defaultEmail}
            autoComplete="email"
            className="mt-2 w-full border border-stone-800 bg-stone-950/60 px-3 py-2.5 font-mono text-[13px] text-stone-200 outline-none focus:border-accent"
          />
        </div>

        <div>
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-[10px] tracking-[0.18em] text-stone-500">
              SIGNATURE
            </span>
            <button
              type="button"
              onClick={clear}
              className="font-mono text-[10px] tracking-[0.18em] text-stone-500 underline-offset-4 hover:text-accent hover:underline"
            >
              CLEAR
            </button>
          </div>
          <div className="mt-2 border border-stone-800 bg-stone-100">
            <canvas
              ref={canvasRef}
              onPointerDown={start}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={end}
              onPointerLeave={end}
              className="block w-full cursor-crosshair touch-none"
              style={{ aspectRatio: `${ASPECT}` }}
              aria-label={`Draw your signature for the ${documentTitle}`}
            />
          </div>
          <p className="mt-2 text-[12.5px] leading-relaxed text-stone-600">
            Draw with a mouse, trackpad or finger. On a phone, turn it sideways
            for more room.
          </p>
        </div>

        <label className="flex gap-3 text-[13px] leading-relaxed text-stone-400">
          <input
            name="consent"
            type="checkbox"
            required
            className="mt-1 size-4 shrink-0 accent-[#C4654A]"
          />
          <span>{CONSENT_TEXT}</span>
        </label>

        {state.error ? (
          <p
            role="alert"
            className="border-l-2 border-accent-dark bg-accent-10 px-4 py-3 text-[13px] leading-relaxed text-accent-light"
          >
            {state.error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={!hasInk || isPending}
          className="w-full border border-accent/40 bg-accent-10 px-5 py-3 font-mono text-xs tracking-[0.2em] text-accent transition-colors hover:border-accent hover:bg-accent-20 disabled:cursor-not-allowed disabled:border-stone-800 disabled:bg-transparent disabled:text-stone-700"
        >
          {isPending
            ? "APPLYING SIGNATURE…"
            : hasInk
              ? "SIGN AND FILE"
              : "DRAW YOUR SIGNATURE TO CONTINUE"}
        </button>
      </div>
    </form>
  );
}
