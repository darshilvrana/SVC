/**
 * Formula-injection-safe CSV serialization helper.
 * Neutralizes spreadsheet formula prefixes (=, +, -, @, \t, \r) so exported
 * student/teacher lists are safe to open in Excel / Google Sheets.
 */
export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(","));
  }
  // UTF-8 BOM ensures Gujarati/Devanagari characters render properly in Excel
  return `\uFEFF${lines.join("\r\n")}`;
}
