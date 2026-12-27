/**
 * Zero-dependency PDF 1.4 generator for exporting approved XTrack drafts.
 * Produces a valid multi-page PDF using standard Type1 Helvetica without any
 * external network calls or heavy client libraries.
 */

function toAsciiPdfSafe(input: string): string {
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2192/g, "->")
    .replace(/\u2026/g, "...")
    .replace(/[^\x20-\x7E]/g, " ");
}

function escapePdfString(input: string): string {
  return toAsciiPdfSafe(input)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapLines(text: string, maxChars = 88): string[] {
  const output: string[] = [];
  const paragraphs = text.replace(/\r\n/g, "\n").split("\n");
  for (const para of paragraphs) {
    const trimmedRight = para.replace(/\s+$/, "");
    if (!trimmedRight) {
      output.push("");
      continue;
    }
    const words = trimmedRight.split(/\s+/);
    let current = "";
    for (const word of words) {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= maxChars) {
        current = `${current} ${word}`;
      } else {
        output.push(current);
        current = word;
      }
    }
    if (current) output.push(current);
  }
  return output;
}

export function buildDraftPdfBytes(params: {
  title: string;
  subject: string;
  content: string;
  footerNote?: string;
}): Uint8Array {
  const linesPerPage = 48;
  const headerLines = [
    ...wrapLines(`XTRACK EXPORT - ${params.title.toUpperCase()}`, 80),
    ...wrapLines(`Subject: ${params.subject}`, 82),
    "--------------------------------------------------------------------------------",
    "",
  ];
  const bodyLines = wrapLines(params.content, 88);
  const footerLines = params.footerNote
    ? [
        "",
        "--------------------------------------------------------------------------------",
        ...wrapLines(params.footerNote, 88),
      ]
    : [];

  const allLines = [...headerLines, ...bodyLines, ...footerLines];
  const pages: string[][] = [];
  for (let i = 0; i < allLines.length; i += linesPerPage) {
    pages.push(allLines.slice(i, i + linesPerPage));
  }
  if (pages.length === 0) pages.push([""]);

  // Build PDF objects:
  // 1: Catalog, 2: Pages, 3: Helvetica font
  // Then per page: content stream obj, page obj
  const objects: string[] = [];
  const pageObjNums: number[] = [];

  objects.push(""); // placeholder 1: Catalog
  objects.push(""); // placeholder 2: Pages
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"); // 3: Font

  for (const pageLines of pages) {
    const streamCmds = [
      "BT",
      "/F1 10 Tf",
      "50 750 Td",
      "14 TL",
    ];
    for (let i = 0; i < pageLines.length; i += 1) {
      const escaped = escapePdfString(pageLines[i]);
      if (i === 0) {
        streamCmds.push(`(${escaped}) Tj`);
      } else {
        streamCmds.push(`T* (${escaped}) Tj`);
      }
    }
    streamCmds.push("ET");
    const stream = streamCmds.join("\n");
    const contentObjNum = objects.length + 1;
    objects.push(
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    );

    const pageObjNum = objects.length + 1;
    pageObjNums.push(pageObjNum);
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentObjNum} 0 R >>`,
    );
  }

  objects[0] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[1] = `<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(" ")}] /Count ${pageObjNums.length} >>`;

  const encoder = new TextEncoder();
  const chunks: string[] = [];
  const offsets: number[] = [0];
  let byteLength = 0;

  const push = (str: string) => {
    chunks.push(str);
    byteLength += encoder.encode(str).byteLength;
  };

  push("%PDF-1.4\n");
  for (let i = 0; i < objects.length; i += 1) {
    offsets.push(byteLength);
    push(`${i + 1} 0 obj\n${objects[i]}\nendobj\n`);
  }

  const xrefOffset = byteLength;
  push(`xref\n0 ${objects.length + 1}\n`);
  push("0000000000 65535 f \n");
  for (let i = 1; i < offsets.length; i += 1) {
    push(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }

  push(
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  );

  return encoder.encode(chunks.join(""));
}
