/* ==========================================================================
   CSV export for the back office lists (applications, contact messages).
   --------------------------------------------------------------------------
   - UTF-8 with a BOM, so Excel reads Thai correctly when the file is opened
     by double-click.
   - The rows come from PUBLIC forms. A cell that starts with = + - @ (or a
     tab / carriage return) would be run as a formula by Excel, so such cells
     get a leading apostrophe ("CSV injection").
   - The file is built in the browser from rows the signed-in user was already
     allowed to read (row level security) — nothing new is requested.
   ========================================================================== */

/** A plain value, or a phone number that must stay text in Excel */
export type CsvCell = string | number | null | undefined | { phone: string };

const FORMULA_START = /^[=+\-@\t\r]/;
/** Digits, spaces and + - ( ) only — safe to hand to Excel as a text formula */
const PHONE_SAFE = /^\+?[0-9][0-9 ()\-]{0,30}$/;

const quote = (value: string) => `"${value.replace(/"/g, '""')}"`;
const plain = (text: string) => quote(FORMULA_START.test(text) ? `'${text}` : text);

function cell(value: CsvCell): string {
  if (value === null || value === undefined) return quote("");
  if (typeof value === "object") {
    const text = value.phone.trim();
    // ="0812345678" keeps the leading 0 and stops Excel showing 8.12E+08
    return PHONE_SAFE.test(text) ? quote(`="${text}"`) : plain(text);
  }
  return plain(String(value));
}

export function toCsv(headers: string[], rows: CsvCell[][]): string {
  const line = (cells: CsvCell[]) => cells.map(cell).join(",");
  return [line(headers), ...rows.map(line)].join("\r\n");
}

/** Starts a download of `<name>-YYYYMMDD-HHmm.csv` (Bangkok time) */
export function downloadCsv(name: string, headers: string[], rows: CsvCell[][]): void {
  const stamp = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Bangkok" }).format(new Date()).replace(/[-:]/g, "").replace(" ", "-");
  const blob = new Blob(["\uFEFF", toCsv(headers, rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}-${stamp}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
