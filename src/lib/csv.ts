export function csvCell(value: unknown): string {
  if (value == null) return "";
  let text = String(value).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  // Neutralise formula injection in Excel/LibreOffice ("=", "+", "-", "@").
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(csvCell).join(",")];
  for (const row of rows) lines.push(row.map(csvCell).join(","));
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
