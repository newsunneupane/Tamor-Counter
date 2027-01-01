import ExcelJS from "exceljs";
import { APP_NAME } from "@/shared/constants";
import {
  AMOUNT_NOTE,
  formatCell,
  type Cell,
  type CellType,
  type ReportData,
  type ReportRow,
} from "@/shared/reports";

const FORMATS: Partial<Record<CellType, string>> = {
  money: "#,##0.00",
  quantity: "General",
  number: "0",
  percent: "0.0%",
};

// Stored integers (paisa, thousandths) become real numbers so Excel can add them up
const SCALES: Partial<Record<CellType, number>> = { money: 100, quantity: 1000, percent: 100 };

function toExcelValue(value: Cell | undefined, type: CellType) {
  if (typeof value === "number") return value / (SCALES[type] ?? 1);
  return formatCell(value, type);
}

export async function toExcel(report: ReportData) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = APP_NAME;
  const sheet = workbook.addWorksheet(report.title.slice(0, 31));
  const widths: number[] = [];

  sheet.addRow([`${APP_NAME} · ${report.title}`]).font = { bold: true, size: 14 };
  sheet.addRow([`${report.period} · ${AMOUNT_NOTE}`]);

  for (const { title, columns, rows, totals } of report.sections) {
    sheet.addRow([]);
    if (title) sheet.addRow([title]).font = { bold: true };
    const header = sheet.addRow(columns.map((column) => column.label));
    header.font = { bold: true };
    header.eachCell((cell) => {
      cell.border = { bottom: { style: "thin" } };
    });

    const write = (row: ReportRow) => {
      const line = sheet.addRow(columns.map(({ key, type }) => toExcelValue(row[key], type)));
      columns.forEach(({ key, type, label }, index) => {
        const format = FORMATS[type];
        if (format) line.getCell(index + 1).numFmt = format;
        const length = Math.max(label.length, formatCell(row[key], type).length);
        widths[index] = Math.max(widths[index] ?? 10, Math.min(length + 2, 48));
      });
      return line;
    };
    rows.forEach(write);
    if (totals) write(totals).font = { bold: true };
  }

  widths.forEach((width, index) => {
    sheet.getColumn(index + 1).width = width;
  });
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
