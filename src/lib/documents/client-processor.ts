"use client";

import {
  LOW_OCR_CONFIDENCE,
  LOW_RES_IMAGE_WIDTH,
} from "@/lib/supabase/config";
import type { DocumentRow, EvidenceRow } from "@/lib/supabase/database.types";

export interface ProcessedPagePayload {
  pageNumber: number;
  text: string;
  method: "pdf-text" | "pdf-ocr" | "image-ocr";
  confidence: number | null;
  qualityWarning: string | null;
}

export interface ProcessProgress {
  stage:
    | "starting"
    | "downloading"
    | "extracting"
    | "ocr"
    | "saving"
    | "done"
    | "failed";
  message: string;
  progress?: number; // 0–100
}

export interface ProcessDocumentResult {
  document: DocumentRow;
  evidence: EvidenceRow[];
  extractionProvider: string;
}

const MIN_SELECTABLE_CHARS_PER_PAGE = 25;

function isPasswordError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const name = "name" in error ? String(error.name) : "";
  const message = "message" in error ? String(error.message) : "";
  return (
    name === "PasswordException" ||
    /password|encrypted/i.test(message)
  );
}

async function runOcrOnSource(
  source: HTMLCanvasElement | Blob | string,
  onStatus?: (message: string, progress?: number) => void,
): Promise<{ text: string; confidence: number | null }> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    logger: (entry) => {
      if (entry.status === "recognizing text" && typeof entry.progress === "number") {
        onStatus?.(
          `Running OCR… ${Math.round(entry.progress * 100)}%`,
          Math.round(entry.progress * 100),
        );
      }
    },
  });

  try {
    const result = await worker.recognize(source);
    const text = (result.data.text ?? "").trim();
    const confidence =
      typeof result.data.confidence === "number" &&
      Number.isFinite(result.data.confidence)
        ? Number(result.data.confidence.toFixed(2))
        : null;
    return { text, confidence };
  } finally {
    await worker.terminate();
  }
}

async function measureImageDimensions(
  blob: Blob,
): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      resolve(null);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

async function extractPdfPages(
  arrayBuffer: ArrayBuffer,
  onProgress: (p: ProcessProgress) => void,
): Promise<{
  pages: ProcessedPagePayload[];
  pageCount: number;
  extractionMethod: "pdf-text" | "pdf-ocr" | "mixed";
  ocrConfidence: number | null;
  qualityWarning: string | null;
}> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;

  const pages: ProcessedPagePayload[] = [];
  let textPages = 0;
  let ocrPages = 0;
  const ocrConfidences: number[] = [];
  const warnings: string[] = [];

  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
    onProgress({
      stage: "extracting",
      message: `Reading PDF page ${pageNumber} of ${pageCount}…`,
      progress: Math.round(((pageNumber - 1) / pageCount) * 100),
    });

    const page = await pdf.getPage(pageNumber);
    const textContent = await page.getTextContent();

    // Preserve readable line structure from PDF text items.
    const lines: string[] = [];
    let currentLine = "";
    for (const rawItem of textContent.items) {
      if (!("str" in rawItem)) continue;
      currentLine += rawItem.str;
      if (rawItem.hasEOL) {
        lines.push(currentLine.trimEnd());
        currentLine = "";
      } else {
        currentLine += " ";
      }
    }
    if (currentLine.trim()) lines.push(currentLine.trimEnd());
    const selectableText = lines
      .map((line) => line.replace(/[ \t]+/g, " ").trim())
      .filter(Boolean)
      .join("\n")
      .trim();

    if (selectableText.length >= MIN_SELECTABLE_CHARS_PER_PAGE) {
      textPages += 1;
      pages.push({
        pageNumber,
        text: selectableText,
        method: "pdf-text",
        confidence: null,
        qualityWarning: null,
      });
      continue;
    }

    // Selectable text is absent or insufficient: render page to canvas and run Tesseract.js OCR.
    onProgress({
      stage: "ocr",
      message: `Scanned page detected — running OCR on page ${pageNumber} of ${pageCount}…`,
    });

    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not initialize browser canvas for PDF OCR.");
    }

    await page.render({
      canvasContext: ctx,
      canvas,
      viewport,
    }).promise;

    const ocr = await runOcrOnSource(canvas, (msg, progress) =>
      onProgress({
        stage: "ocr",
        message: `Page ${pageNumber}/${pageCount}: ${msg}`,
        progress,
      }),
    );

    ocrPages += 1;
    if (ocr.confidence !== null) ocrConfidences.push(ocr.confidence);

    let pageWarning: string | null = null;
    if (ocr.confidence !== null && ocr.confidence < LOW_OCR_CONFIDENCE) {
      pageWarning = `Page ${pageNumber} OCR confidence is low (${Math.round(ocr.confidence)}%). Verify every extracted field carefully.`;
      warnings.push(pageWarning);
    } else if (ocr.text.length < 15) {
      pageWarning = `Page ${pageNumber} returned very little text. Check the original scan quality.`;
      warnings.push(pageWarning);
    }

    pages.push({
      pageNumber,
      text: ocr.text,
      method: "pdf-ocr",
      confidence: ocr.confidence,
      qualityWarning: pageWarning,
    });
  }

  await loadingTask.destroy();

  const extractionMethod =
    textPages > 0 && ocrPages > 0
      ? "mixed"
      : ocrPages > 0
        ? "pdf-ocr"
        : "pdf-text";

  const avgConfidence =
    ocrConfidences.length > 0
      ? Number(
          (
            ocrConfidences.reduce((sum, value) => sum + value, 0) /
            ocrConfidences.length
          ).toFixed(2),
        )
      : null;

  return {
    pages,
    pageCount,
    extractionMethod,
    ocrConfidence: avgConfidence,
    qualityWarning: warnings.length > 0 ? warnings.join(" ") : null,
  };
}

/**
 * Full client-assisted ingestion processor:
 * 1. Marks document `PROCESSING` via server API.
 * 2. Downloads the original private file via a 60s signed URL.
 * 3. Runs PDF.js text extraction (falling back to canvas + Tesseract.js OCR per page)
 *    or Tesseract.js OCR directly for JPG/PNG images.
 * 4. Persists page boundaries, OCR metadata, structured candidate fields, and
 *    evidence rows via `/process/complete` (or records `OCR_FAILED` on error).
 */
export async function processDocumentPipeline(
  doc: DocumentRow,
  onProgress: (progress: ProcessProgress) => void,
): Promise<ProcessDocumentResult> {
  const startedAt = performance.now();

  onProgress({ stage: "starting", message: "Starting processing…" });
  const startRes = await fetch(`/api/documents/${doc.id}/process/start`, {
    method: "POST",
  });
  if (startRes.status === 401) {
    throw new Error("SESSION_EXPIRED");
  }
  if (!startRes.ok) {
    const body = (await startRes.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? "Failed to start processing.");
  }

  const recordFailure = async (
    errorCode:
      | "UNREADABLE_PDF"
      | "PASSWORD_PROTECTED"
      | "EMPTY_OCR_RESULT"
      | "POOR_IMAGE_QUALITY"
      | "TESSERACT_FAILURE"
      | "PREVIEW_LOAD_FAILED"
      | "UNKNOWN",
    message: string,
  ) => {
    await fetch(`/api/documents/${doc.id}/process/fail`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ errorCode, message }),
    }).catch(() => {
      // Surface original error even if failure recording also fails.
    });
  };

  try {
    onProgress({
      stage: "downloading",
      message: "Fetching private document securely…",
    });

    const signedRes = await fetch(`/api/documents/${doc.id}/signed-url`);
    if (signedRes.status === 401) {
      throw new Error("SESSION_EXPIRED");
    }
    const signedBody = (await signedRes.json().catch(() => ({}))) as {
      url?: string;
      error?: string;
    };
    if (!signedRes.ok || !signedBody.url) {
      const msg = signedBody.error ?? "Unable to access private storage file.";
      await recordFailure("PREVIEW_LOAD_FAILED", msg);
      throw new Error(msg);
    }

    const fileRes = await fetch(signedBody.url);
    if (!fileRes.ok) {
      const msg = "Could not download the stored file for processing.";
      await recordFailure("PREVIEW_LOAD_FAILED", msg);
      throw new Error(msg);
    }

    let completePayload: {
      extractionMethod: "pdf-text" | "pdf-ocr" | "image-ocr" | "mixed";
      pageCount: number;
      ocrConfidence: number | null;
      qualityWarning: string | null;
      pages: ProcessedPagePayload[];
      processingMs: number;
      engine: string;
    };

    if (doc.mime_type === "application/pdf") {
      const buffer = await fileRes.arrayBuffer();
      const pdfResult = await extractPdfPages(buffer, onProgress);
      completePayload = {
        ...pdfResult,
        processingMs: Math.round(performance.now() - startedAt),
        engine:
          pdfResult.extractionMethod === "pdf-text"
            ? "pdfjs-dist"
            : "pdfjs-dist + tesseract.js",
      };
    } else {
      const blob = await fileRes.blob();
      const dims = await measureImageDimensions(blob);
      const warnings: string[] = [];
      if (dims && dims.width < LOW_RES_IMAGE_WIDTH) {
        warnings.push(
          `Low image resolution (${dims.width}×${dims.height} px). OCR accuracy may be reduced.`,
        );
      }

      onProgress({ stage: "ocr", message: "Running Tesseract.js OCR on image…" });
      const ocr = await runOcrOnSource(blob, (msg, progress) =>
        onProgress({ stage: "ocr", message: msg, progress }),
      );

      if (ocr.confidence !== null && ocr.confidence < LOW_OCR_CONFIDENCE) {
        warnings.push(
          `Low OCR confidence (${Math.round(ocr.confidence)}%). Review and edit fields carefully before confirming.`,
        );
      }

      completePayload = {
        extractionMethod: "image-ocr",
        pageCount: 1,
        ocrConfidence: ocr.confidence,
        qualityWarning: warnings.length > 0 ? warnings.join(" ") : null,
        pages: [
          {
            pageNumber: 1,
            text: ocr.text,
            method: "image-ocr",
            confidence: ocr.confidence,
            qualityWarning: warnings.length > 0 ? warnings.join(" ") : null,
          },
        ],
        processingMs: Math.round(performance.now() - startedAt),
        engine: "tesseract.js",
      };
    }

    const totalTextLen = completePayload.pages.reduce(
      (sum, page) => sum + page.text.trim().length,
      0,
    );
    if (totalTextLen === 0) {
      const msg =
        "No readable text was found in this document. Upload a sharper scan or enter fields manually.";
      await recordFailure("EMPTY_OCR_RESULT", msg);
      throw new Error(msg);
    }

    onProgress({
      stage: "saving",
      message: "Running extraction and persisting evidence…",
    });

    const completeRes = await fetch(`/api/documents/${doc.id}/process/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(completePayload),
    });

    if (completeRes.status === 401) {
      throw new Error("SESSION_EXPIRED");
    }

    const completeBody = (await completeRes.json().catch(() => ({}))) as {
      document?: DocumentRow;
      evidence?: EvidenceRow[];
      extractionProvider?: string;
      error?: string;
    };

    if (!completeRes.ok || !completeBody.document) {
      throw new Error(
        completeBody.error ?? "Failed to save extraction results to database.",
      );
    }

    onProgress({ stage: "done", message: "Ready for review." });
    return {
      document: completeBody.document,
      evidence: completeBody.evidence ?? [],
      extractionProvider: completeBody.extractionProvider ?? "deterministic",
    };
  } catch (err) {
    if (err instanceof Error && err.message === "SESSION_EXPIRED") {
      throw err;
    }

    const message =
      err instanceof Error
        ? err.message
        : "Document processing failed unexpectedly.";

    if (isPasswordError(err)) {
      await recordFailure(
        "PASSWORD_PROTECTED",
        "This PDF is password protected. Remove the password and upload it again.",
      );
    } else if (/pdf/i.test(message) && doc.mime_type === "application/pdf") {
      await recordFailure("UNREADABLE_PDF", message);
    } else if (/tesseract|ocr/i.test(message)) {
      await recordFailure("TESSERACT_FAILURE", message);
    } else if (!/No readable text|Failed to save/i.test(message)) {
      await recordFailure("UNKNOWN", message);
    }

    onProgress({ stage: "failed", message });
    throw err;
  }
}
