"use strict";
// Word and PDF for letter-style documents (receipts, contracts, applications):
// addressee block right-aligned, CAPITAL title centred (and the line under it),
// "1. HEADING" lines bold, body justified, signature lines left. A4, Times New
// Roman in Word; bundled DejaVu Serif in PDF so o‘, g‘ and Cyrillic render.
const path = require("node:path");

const isTitle = t => /^[A-ZА-ЯЁЎҚҒҲ’‘ʻ'() -]{4,40}$/.test(t) && /[A-ZА-Я]{4}/.test(t);
const isHeading = t => /^\d+\.\s+[A-ZА-ЯЁЎҚҒҲ’‘ʻ' -]{3,}$/.test(t);
const isSign = t => /(imzo|подпись|подписи|imzolar)\s*:/i.test(t) || /^Ariza qabul qilindi|^Заявление получено/.test(t);

function layout(text) {
  const lines = String(text || "").replace(/\r/g, "").split("\n");
  const ti = lines.findIndex(l => isTitle(l.trim()));
  return lines.map((line, i) => {
    const t = line.trim();
    if (!t) return { text: "", kind: "gap" };
    if (i === ti) return { text: t, kind: "title" };
    if (ti > 0 && i < ti) return { text: t, kind: "addressee" };
    if (ti >= 0 && i === ti + 1 && /^[a-zа-яўқғҳ‘’]/.test(t)) return { text: t, kind: "subtitle" };
    if (isHeading(t)) return { text: t, kind: "heading" };
    if (isSign(t)) return { text: t, kind: "sign" };
    return { text: t, kind: "body" };
  });
}

async function docx(text) {
  const { Document, Packer, Paragraph, TextRun, AlignmentType } = require("docx");
  const align = { title: AlignmentType.CENTER, subtitle: AlignmentType.CENTER, addressee: AlignmentType.RIGHT, heading: AlignmentType.LEFT, sign: AlignmentType.LEFT, body: AlignmentType.JUSTIFIED, gap: AlignmentType.LEFT };
  const children = layout(text).map(p => new Paragraph({
    alignment: align[p.kind],
    spacing: { after: p.kind === "gap" ? 0 : p.kind === "title" ? 60 : 80, line: 320 },
    children: [new TextRun({ text: p.text, bold: p.kind === "title" || p.kind === "heading", size: p.kind === "title" ? 30 : 26, font: "Times New Roman" })]
  }));
  const doc = new Document({ sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1701, right: 850 } } }, children }] });
  return Packer.toBuffer(doc);
}

function pdf(text) {
  const PDFDocument = require("pdfkit");
  const MM = 72 / 25.4;
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margins: { top: 20 * MM, bottom: 20 * MM, left: 30 * MM, right: 15 * MM }, info: { Producer: "VERIUS" } });
    const chunks = [];
    doc.on("data", c => chunks.push(c)); doc.on("end", () => resolve(Buffer.concat(chunks))); doc.on("error", reject);
    doc.registerFont("body", path.join(__dirname, "assets", "fonts", "DejaVuSerif.ttf"));
    doc.registerFont("bold", path.join(__dirname, "assets", "fonts", "DejaVuSerif-Bold.ttf"));
    const align = { title: "center", subtitle: "center", addressee: "right", heading: "left", sign: "left", body: "justify" };
    for (const p of layout(text)) {
      if (p.kind === "gap") { doc.moveDown(0.5); continue; }
      doc.font(p.kind === "title" || p.kind === "heading" ? "bold" : "body").fontSize(p.kind === "title" ? 14 : 12);
      doc.text(p.text, { align: align[p.kind], lineGap: 2.5, paragraphGap: 3 });
    }
    doc.end();
  });
}

module.exports = { layout, docx, pdf };
