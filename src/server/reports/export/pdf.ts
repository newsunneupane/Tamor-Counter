import path from "node:path";
import PDFDocument from "pdfkit";
import { APP_NAME } from "@/shared/constants";
import {
  AMOUNT_NOTE,
  formatCell,
  isNumericCell,
  type ReportData,
  type ReportRow,
  type ReportSection,
} from "@/shared/reports";

// Covers English and Nepali. Listed in next.config so Vercel ships the files.
// Spelled out in full so the build traces these two files and not every weight
const FONTS = {
  regular: path.join(
    process.cwd(),
    "node_modules/@expo-google-fonts/noto-sans-devanagari/400Regular/NotoSansDevanagari_400Regular.ttf",
  ),
  bold: path.join(
    process.cwd(),
    "node_modules/@expo-google-fonts/noto-sans-devanagari/700Bold/NotoSansDevanagari_700Bold.ttf",
  ),
};

const MARGIN = 30;
const FOOTER = 20;
const PADDING = 3;
const SIZE = 8;
const LINE_COLOR = "#cbd5e1";

type Doc = InstanceType<typeof PDFDocument>;

/** Shares the page width according to how long each column's content is. */
function columnWidths({ columns, rows, totals }: ReportSection, width: number) {
  const sample = totals ? [...rows.slice(0, 200), totals] : rows.slice(0, 200);
  const weights = columns.map(({ key, label, type }) => {
    const longest = sample.reduce(
      (max, row) => Math.max(max, formatCell(row[key], type).length),
      label.length,
    );
    return Math.min(Math.max(longest, 5), 32);
  });
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return weights.map((weight) => (width * weight) / total);
}

function tableWriter(doc: Doc, section: ReportSection) {
  const widths = columnWidths(section, doc.page.width - MARGIN * 2);
  const limit = () => doc.page.height - MARGIN - FOOTER;

  function draw(texts: string[], bold: boolean) {
    doc.font(bold ? "bold" : "regular").fontSize(SIZE);
    const options = (index: number) => ({
      width: widths[index] - PADDING * 2,
      align: isNumericCell(section.columns[index].type) ? ("right" as const) : ("left" as const),
    });
    const height =
      Math.max(...texts.map((text, i) => doc.heightOfString(text || " ", options(i)))) + PADDING * 2;
    return {
      height,
      render() {
        const top = doc.y;
        let x = MARGIN;
        texts.forEach((text, i) => {
          doc.text(text, x + PADDING, top + PADDING, options(i));
          x += widths[i];
        });
        doc
          .moveTo(MARGIN, top + height)
          .lineTo(x, top + height)
          .lineWidth(0.5)
          .stroke(LINE_COLOR);
        doc.x = MARGIN;
        doc.y = top + height;
      },
    };
  }

  const header = () => draw(section.columns.map((column) => column.label), true).render();

  return {
    header,
    row(row: ReportRow, bold = false) {
      const line = draw(
        section.columns.map(({ key, type }) => formatCell(row[key], type)),
        bold,
      );
      if (doc.y + line.height > limit()) {
        doc.addPage();
        header();
        // The header changed the font
        doc.font(bold ? "bold" : "regular");
      }
      line.render();
    },
  };
}

function writeSection(doc: Doc, section: ReportSection) {
  // Keep a heading together with the first lines of its table
  if (doc.y > doc.page.height - MARGIN - FOOTER - 60) doc.addPage();
  if (section.title) {
    doc.moveDown(0.5).font("bold").fontSize(10).text(section.title, MARGIN);
    doc.moveDown(0.2);
  }
  const table = tableWriter(doc, section);
  table.header();
  if (!section.rows.length) {
    doc.font("regular").fontSize(SIZE).text("Nothing to show.", MARGIN, doc.y + PADDING);
    return;
  }
  for (const row of section.rows) table.row(row);
  if (section.totals) table.row(section.totals, true);
}

function numberPages(doc: Doc) {
  const { start, count } = doc.bufferedPageRange();
  for (let page = start; page < start + count; page++) {
    doc.switchToPage(page);
    // Writing inside the bottom margin would otherwise start a new page
    doc.page.margins.bottom = 0;
    doc
      .font("regular")
      .fontSize(7)
      .text(`Page ${page + 1} of ${count}`, MARGIN, doc.page.height - MARGIN, {
        width: doc.page.width - MARGIN * 2,
        align: "right",
        lineBreak: false,
      });
  }
}

export function toPdf(report: ReportData) {
  const doc = new PDFDocument({
    size: "A4",
    layout: "landscape",
    margin: MARGIN,
    bufferPages: true,
    font: FONTS.regular,
  });
  doc.registerFont("regular", FONTS.regular);
  doc.registerFont("bold", FONTS.bold);

  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  doc.font("bold").fontSize(14).text(`${APP_NAME} · ${report.title}`);
  doc.font("regular").fontSize(9).text(`${report.period} · ${AMOUNT_NOTE}`);
  doc.moveDown(0.5);
  for (const section of report.sections) writeSection(doc, section);

  numberPages(doc);
  doc.end();
  return done;
}
