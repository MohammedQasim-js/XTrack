import "server-only";

import {
  ALLOWED_DOCUMENT_EXTENSIONS,
  LOW_RES_IMAGE_WIDTH,
  MAX_DOCUMENT_BYTES,
  MAX_IMAGE_DIMENSION,
  MAX_PDF_PAGES,
  MIN_IMAGE_DIMENSION,
  type AllowedDocumentMimeType,
} from "@/lib/supabase/config";

export interface FileInspectionResult {
  mimeType: AllowedDocumentMimeType;
  extension: ".pdf" | ".jpg" | ".jpeg" | ".png";
  pageCount: number | null;
  imageWidth: number | null;
  imageHeight: number | null;
  qualityWarning: string | null;
}

export class FileValidationError extends Error {
  readonly code:
    | "UNSUPPORTED_FILE"
    | "FILE_TOO_LARGE"
    | "EMPTY_FILE"
    | "SIGNATURE_MISMATCH"
    | "UNREADABLE_PDF"
    | "PASSWORD_PROTECTED"
    | "TOO_MANY_PAGES"
    | "INVALID_IMAGE";

  constructor(code: FileValidationError["code"], message: string) {
    super(message);
    this.name = "FileValidationError";
    this.code = code;
  }
}

function getExtension(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  if (dot === -1) return "";
  return fileName.slice(dot).toLowerCase();
}

function sniffMimeFromBytes(bytes: Buffer): AllowedDocumentMimeType | null {
  if (bytes.length < 8) return null;

  // PDF: %PDF-
  if (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return "application/pdf";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  return null;
}

function parsePngDimensions(bytes: Buffer): { width: number; height: number } {
  if (bytes.length < 24) {
    throw new FileValidationError("INVALID_IMAGE", "PNG file header is truncated or corrupt.");
  }
  const chunkType = bytes.toString("ascii", 12, 16);
  if (chunkType !== "IHDR") {
    throw new FileValidationError("INVALID_IMAGE", "PNG file is missing a valid IHDR header.");
  }
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  if (!width || !height) {
    throw new FileValidationError("INVALID_IMAGE", "PNG image dimensions are invalid.");
  }
  return { width, height };
}

function parseJpegDimensions(bytes: Buffer): { width: number; height: number } {
  let offset = 2; // Skip SOI (FF D8)
  while (offset + 3 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    // Skip padding 0xFF bytes.
    while (offset < bytes.length && bytes[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= bytes.length) break;

    const marker = bytes[offset];
    offset += 1;

    // Standalone markers without length field
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      continue;
    }
    if (offset + 1 >= bytes.length) break;

    const segmentLength = bytes.readUInt16BE(offset);
    if (segmentLength < 2 || offset + segmentLength > bytes.length) {
      break;
    }

    // Start of Frame markers (SOF0..SOF15, excluding DHT/JPG/DAC)
    const isSof =
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc;

    if (isSof && segmentLength >= 7 && offset + 6 < bytes.length) {
      const height = bytes.readUInt16BE(offset + 3);
      const width = bytes.readUInt16BE(offset + 5);
      if (width > 0 && height > 0) {
        return { width, height };
      }
    }

    // Start of Scan ends header parsing.
    if (marker === 0xda) break;
    offset += segmentLength;
  }

  throw new FileValidationError(
    "INVALID_IMAGE",
    "Could not read JPEG dimensions. The image may be corrupted.",
  );
}

function inspectPdfBuffer(bytes: Buffer): { pageCount: number } {
  const raw = bytes.toString("latin1");

  if (!raw.includes("%%EOF")) {
    throw new FileValidationError(
      "UNREADABLE_PDF",
      "This PDF appears incomplete or corrupted (missing EOF marker).",
    );
  }

  if (/\/Encrypt\b/.test(raw)) {
    throw new FileValidationError(
      "PASSWORD_PROTECTED",
      "This PDF is password protected or encrypted. Remove the password and upload it again.",
    );
  }

  // Count individual /Type /Page dictionaries (excluding /Type /Pages tree nodes).
  const pageMatches = raw.match(/\/Type\s*\/Page\b(?!s)/g);
  // Fallback to largest /Count N in Pages tree when object streams compress leaf dicts.
  const countMatches = Array.from(raw.matchAll(/\/Count\s+(\d+)/g)).map((m) =>
    Number(m[1]),
  );
  const maxTreeCount = countMatches.length > 0 ? Math.max(...countMatches) : 0;
  const estimatedPages = Math.max(pageMatches?.length ?? 0, maxTreeCount);

  if (estimatedPages <= 0) {
    // Allow compressed-stream PDFs if structural xref/obj markers exist; PDF.js will verify exact count.
    if (!/\bobj\b/.test(raw)) {
      throw new FileValidationError(
        "UNREADABLE_PDF",
        "This PDF could not be read. Verify the file is a valid PDF document.",
      );
    }
    return { pageCount: 1 };
  }

  if (estimatedPages > MAX_PDF_PAGES) {
    throw new FileValidationError(
      "TOO_MANY_PAGES",
      `PDF exceeds the ${MAX_PDF_PAGES}-page limit (detected ${estimatedPages} pages).`,
    );
  }

  return { pageCount: estimatedPages };
}

/**
 * Validates extension, declared MIME, binary file signature (magic bytes),
 * byte size, PDF page count / encryption, and image dimensions before saving.
 */
export function inspectUploadedDocument(params: {
  fileName: string;
  declaredMime: string;
  bytes: Buffer;
}): FileInspectionResult {
  const { fileName, declaredMime, bytes } = params;

  if (bytes.byteLength <= 0) {
    throw new FileValidationError("EMPTY_FILE", "The selected file is empty.");
  }

  if (bytes.byteLength > MAX_DOCUMENT_BYTES) {
    throw new FileValidationError(
      "FILE_TOO_LARGE",
      "File exceeds the 10 MB upload limit.",
    );
  }

  const ext = getExtension(fileName);
  if (
    !ALLOWED_DOCUMENT_EXTENSIONS.includes(
      ext as (typeof ALLOWED_DOCUMENT_EXTENSIONS)[number],
    )
  ) {
    throw new FileValidationError(
      "UNSUPPORTED_FILE",
      "Unsupported file type. Upload a PDF, JPG, or PNG file.",
    );
  }

  const sniffedMime = sniffMimeFromBytes(bytes);
  if (!sniffedMime) {
    throw new FileValidationError(
      "SIGNATURE_MISMATCH",
      "File content does not match a valid PDF, JPG, or PNG signature.",
    );
  }

  const expectedExtMimes: Record<string, AllowedDocumentMimeType> = {
    ".pdf": "application/pdf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
  };

  if (expectedExtMimes[ext] !== sniffedMime) {
    throw new FileValidationError(
      "SIGNATURE_MISMATCH",
      `File extension (${ext}) does not match the actual file content (${sniffedMime}).`,
    );
  }

  // If browser declared a non-empty MIME type, ensure it matches the sniffed signature.
  const normalizedDeclared = declaredMime.trim().toLowerCase();
  if (
    normalizedDeclared &&
    normalizedDeclared !== "application/octet-stream" &&
    normalizedDeclared !== sniffedMime &&
    !(normalizedDeclared === "image/jpg" && sniffedMime === "image/jpeg")
  ) {
    throw new FileValidationError(
      "SIGNATURE_MISMATCH",
      `Declared MIME type (${normalizedDeclared}) does not match file signature (${sniffedMime}).`,
    );
  }

  if (sniffedMime === "application/pdf") {
    const { pageCount } = inspectPdfBuffer(bytes);
    return {
      mimeType: "application/pdf",
      extension: ".pdf",
      pageCount,
      imageWidth: null,
      imageHeight: null,
      qualityWarning: null,
    };
  }

  const dimensions =
    sniffedMime === "image/png"
      ? parsePngDimensions(bytes)
      : parseJpegDimensions(bytes);

  if (
    dimensions.width < MIN_IMAGE_DIMENSION ||
    dimensions.height < MIN_IMAGE_DIMENSION
  ) {
    throw new FileValidationError(
      "INVALID_IMAGE",
      `Image resolution (${dimensions.width}×${dimensions.height}) is too small to read reliably. Minimum is ${MIN_IMAGE_DIMENSION}×${MIN_IMAGE_DIMENSION} px.`,
    );
  }

  if (
    dimensions.width > MAX_IMAGE_DIMENSION ||
    dimensions.height > MAX_IMAGE_DIMENSION
  ) {
    throw new FileValidationError(
      "INVALID_IMAGE",
      `Image dimensions (${dimensions.width}×${dimensions.height}) exceed the ${MAX_IMAGE_DIMENSION}px limit.`,
    );
  }

  const qualityWarning =
    dimensions.width < LOW_RES_IMAGE_WIDTH
      ? `Low image resolution (${dimensions.width}×${dimensions.height} px). OCR accuracy may be reduced; consider a clearer scan.`
      : null;

  return {
    mimeType: sniffedMime,
    extension: ext as ".jpg" | ".jpeg" | ".png",
    pageCount: 1,
    imageWidth: dimensions.width,
    imageHeight: dimensions.height,
    qualityWarning,
  };
}
