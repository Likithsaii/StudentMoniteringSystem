export interface CsvColumn<T> {
  header: string
  value: (row: T) => string | number | boolean | null | undefined
}

/**
 * Text starting with these can be run as a formula when the file is opened in Excel or Sheets
 * ("CSV injection"). Such cells get a leading apostrophe so they are shown as plain text.
 */
const FORMULA_START = /^[=+\-@\t\r]/

const cell = (value: string | number | boolean | null | undefined): string => {
  if (value === null || value === undefined) return ''
  // Numbers are written as-is: -5 is a value, not a formula
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : ''
  let text = String(value)
  if (FORMULA_START.test(text)) text = `'${text}`
  // RFC 4180: quote fields containing a comma, quote or line break, and double any quotes inside
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** Builds RFC 4180 CSV text (CRLF line endings) from rows and column definitions. */
export const toCsv = <T>(columns: readonly CsvColumn<T>[], rows: readonly T[]): string =>
  [columns.map((c) => cell(c.header)), ...rows.map((row) => columns.map((c) => cell(c.value(row))))]
    .map((line) => line.join(','))
    .join('\r\n')

/** Characters that are not allowed in file names on Windows, macOS or Linux. */
export const safeFileName = (name: string): string =>
  name.replace(/[\\/:*?"<>|\x00-\x1f]+/g, '-').replace(/\s+/g, '_').slice(0, 120) || 'export'

/** Saves text as a .csv download. The BOM makes Excel read the file as UTF-8 (names with accents). */
export const downloadCsv = (fileName: string, csv: string): void => {
  const blob = new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName.endsWith('.csv') ? fileName : `${fileName}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Revoke on the next tick: some browsers start the download asynchronously
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
