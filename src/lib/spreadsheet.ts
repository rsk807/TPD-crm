import { readSheet, type CellValue } from "read-excel-file/browser";
import writeXlsxFile, { type Row } from "write-excel-file/browser";

export const MAX_SPREADSHEET_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_SPREADSHEET_ROWS = 10_000;

export type SpreadsheetCell = string | number | boolean | Date | null | undefined;

/**
 * Escapes a single cell for CSV output and neutralizes spreadsheet formula injection.
 */
export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '""';
  }
  const raw = value instanceof Date ? value.toISOString() : String(value);
  const singleLine = raw.replace(/\r?\n/g, " ");
  const formulaSafe = /^[\s]*[=+\-@\t\r]/.test(singleLine) ? `'${singleLine}` : singleLine;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

export function formatCsvContent(
  headers: string[],
  rows: unknown[][],
  includeBom = true
): string {
  const lines = [
    headers.map(sanitizeCsvCell).join(","),
    ...rows.map((row) => row.map(sanitizeCsvCell).join(",")),
  ];
  return (includeBom ? "\uFEFF" : "") + lines.join("\r\n");
}

export function downloadCsv(
  fileName: string,
  headers: string[],
  rows: unknown[][]
): void {
  const content = formatCsvContent(headers, rows, true);
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function normalizeCellValue(cell: CellValue): string {
  if (cell === null || cell === undefined) {
    return "";
  }
  if (cell instanceof Date) {
    return Number.isNaN(cell.getTime()) ? "" : cell.toISOString().split("T")[0];
  }
  return String(cell);
}

/**
 * Safely parses the first sheet of an `.xlsx` workbook into string rows with strict size bounds.
 */
export async function parseXlsxRows(file: File): Promise<string[][]> {
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith(".xls") && !lowerName.endsWith(".xlsx")) {
    throw new Error(
      "Legacy .xls binary format is not supported for security reasons. Please save as .xlsx or .csv."
    );
  }
  if (file.size > MAX_SPREADSHEET_FILE_BYTES) {
    throw new Error("Spreadsheet exceeds the maximum allowed size of 10 MB.");
  }

  const rawRows = await readSheet(file);
  if (rawRows.length > MAX_SPREADSHEET_ROWS) {
    throw new Error(`Spreadsheet exceeds the maximum limit of ${MAX_SPREADSHEET_ROWS} rows.`);
  }

  return rawRows.map((row) => row.map(normalizeCellValue));
}

export async function downloadXlsxSheet(
  fileName: string,
  sheetName: string,
  rows: SpreadsheetCell[][]
): Promise<void> {
  const formattedRows: Row[] = rows.map((row) =>
    row.map((cell) => {
      if (cell === null || cell === undefined) {
        return { value: "" };
      }
      if (cell instanceof Date) {
        return { value: cell, type: Date };
      }
      if (typeof cell === "number") {
        return { value: cell, type: Number };
      }
      if (typeof cell === "boolean") {
        return { value: cell, type: Boolean };
      }
      const formulaSafe = /^[\s]*[=+\-@\t\r]/.test(cell) ? `'${cell}` : cell;
      return { value: formulaSafe, type: String };
    })
  );

  await writeXlsxFile(formattedRows, { sheet: sheetName }).toFile(fileName);
}
