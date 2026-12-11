"use strict";
// Claim PDF (A4) with the same layout rules as the Word export: centred
// title, bold section headings, justified text, first-line indents.
// DejaVu Serif is bundled (assets/fonts, free licence) so Uzbek Latin
// (o‘, g‘) and Cyrillic render correctly.
const path = require("node:path");
const FONT = path.join(__dirname, "assets", "fonts", "DejaVuSerif.ttf");
const FONT_BOLD = path.join(__dirname, "assets", "fonts", "DejaVuSerif-Bold.ttf");
const MM = 72 / 25.4;

function claimPdfBuffer(rawText) {
  const PDFDocument = require("pdfkit");
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margins: { top: 20 * MM, bottom: 20 * MM, left: 25 * MM, right: 18 * MM }, info: { Title: "Da’vo arizasi", Producer: "VERIUS" } });
    const chunks = [];
    doc.on("data", c => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.registerFont("body", FONT);
    doc.registerFont("bold", FONT_BOLD);
    const lines = String(rawText || "").replace(/\r/g, "").split("\n");
    lines.forEach((line, index) => {
      const t = line.trim();
      if (!t) { doc.moveDown(0.35); return; }
      const title = /^(DA[’'ʻ]?VO ARIZASI|ИСКОВОЕ ЗАЯВЛЕНИЕ|STATEMENT OF CLAIM|ARIZA|ЗАЯВЛЕНИЕ|APPLICATION)$/i.test(t);
      const heading = /^(?:[IVX]+\.\s+)?(?:ISHNING|MULK TARKIBI|HUQUQIY ASOS|SUDDAN|ILOVALAR|HISOB-KITOB|ОБСТОЯТЕЛЬСТВА|ПРАВОВЫЕ ОСНОВАНИЯ|ПРОШУ СУД|ПРИЛОЖЕНИЯ)/i.test(t);
      const isMeta = index < 7 && /^(?:Da[’'ʻ]?vogar|Javobgar|Manzil|Da[’'ʻ]?vo bahosi|Истец|Ответчик|Адрес)/i.test(t);
      doc.font(title || heading ? "bold" : "body").fontSize(title ? 15 : 13);
      const align = title ? "center" : index === 0 ? "right" : isMeta ? "left" : "justify";
      doc.text(t, { align, indent: (!title && !heading && !isMeta && index > 7) ? 10 * MM : 0, lineGap: 3, paragraphGap: title ? 8 : heading ? 5 : 3 });
    });
    doc.end();
  });
}

module.exports = { claimPdfBuffer };
