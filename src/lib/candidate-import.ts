import * as XLSX from 'xlsx';

/** Excel template and row checks for adding many candidates at once. Limits match register_candidate in the database. */
export const COLUMNS = ['Candidate number', 'Full name', 'Position', 'Grade', 'Section', 'Party', 'Campaign slogan', 'Biography', 'Campaign platform', 'Achievements'] as const;
export const MAX_ROWS = 500;

export type ImportRow = {
  row: number;
  data: { candidate_number: number; full_name: string; grade: string; section: string; party: string; slogan: string; biography: string; platform: string; achievements: string[] };
  positionIds: string[];
};
type Position = { id: string; title: string };

export function buildTemplate(positions: Position[]): Buffer {
  const book = XLSX.utils.book_new();
  const main = XLSX.utils.aoa_to_sheet([[...COLUMNS]]);
  main['!cols'] = [18, 28, 24, 10, 14, 20, 30, 40, 40, 40].map((wch) => ({ wch }));
  XLSX.utils.book_append_sheet(book, main, 'Candidates');
  const help = XLSX.utils.aoa_to_sheet([
    ['How to fill in the Candidates sheet'],
    ['One candidate per row. Do not rename the column headings. Photos are added on the website after the upload.'],
    ['Required: Candidate number (1 to 9999, no repeats), Full name, Position.'],
    ['Position: copy a title from the list below. For more than one, separate with a semicolon (;).'],
    ['Achievements: separate with a semicolon (;) or a new line inside the cell (Alt+Enter). Up to 20.'],
    [],
    ['Positions in this election'],
    ...positions.map((p) => [p.title]),
  ]);
  help['!cols'] = [{ wch: 100 }];
  XLSX.utils.book_append_sheet(book, help, 'Read me');
  return XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}

const split = (value: string) => value.split(/[;\n]/).map((x) => x.trim()).filter(Boolean);

export function readRows(bytes: Buffer, positions: Position[], usedNumbers: number[]): { rows: ImportRow[]; errors: string[] } {
  const rows: ImportRow[] = [], errors: string[] = [];
  let table: string[][];
  try {
    const book = XLSX.read(bytes, { type: 'buffer', cellFormula: false, cellHTML: false });
    const sheet = book.Sheets['Candidates'] ?? book.Sheets[book.SheetNames[0]];
    table = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, defval: '', raw: false, blankrows: true });
  } catch {
    return { rows, errors: ['The file could not be read. Use the Excel template.'] };
  }
  const header = (table[0] ?? []).map((x) => String(x).trim().toLowerCase());
  const missing = ['Candidate number', 'Full name', 'Position'].filter((c) => !header.includes(c.toLowerCase()));
  if (missing.length) return { rows, errors: [`Missing column: ${missing.join(', ')}. Use the Excel template.`] };

  const used = new Set(usedNumbers), seen = new Set<number>();
  table.slice(1).forEach((line, i) => {
    if (line.every((x) => !String(x).trim())) return;
    const row = i + 2; // the row number shown in Excel
    const problems: string[] = [];
    const text = (column: (typeof COLUMNS)[number], max: number) => {
      const value = String(line[header.indexOf(column.toLowerCase())] ?? '').trim();
      if (value.length > max) problems.push(`${column} is longer than ${max} characters`);
      return value;
    };
    const numberText = text('Candidate number', 4), number = Number(numberText);
    if (!/^\d+$/.test(numberText) || number < 1) problems.push('Candidate number must be a whole number from 1 to 9999');
    else if (used.has(number)) problems.push(`Candidate number ${number} is already registered`);
    else if (seen.has(number)) problems.push(`Candidate number ${number} appears twice in the file`);
    seen.add(number);
    const full_name = text('Full name', 160);
    if (full_name.length < 2) problems.push('Full name is required');

    const titles = split(text('Position', 2000));
    if (!titles.length) problems.push('Position is required');
    const ids = titles.map((title) => {
      const found = positions.filter((p) => p.title.trim().toLowerCase() === title.toLowerCase());
      if (found.length !== 1) problems.push(found.length ? `More than one position is named "${title}"` : `Position "${title}" is not in this election`);
      return found[0]?.id;
    }).filter(Boolean) as string[];
    const positionIds = [...new Set(ids)];
    if (positionIds.length > 10) problems.push('No more than 10 positions');

    const achievements = split(text('Achievements', 5000));
    if (achievements.length > 20 || achievements.some((a) => a.length > 200)) problems.push('Achievements: up to 20, each up to 200 characters');

    const data = {
      candidate_number: number, full_name, achievements,
      grade: text('Grade', 40), section: text('Section', 80), party: text('Party', 120), slogan: text('Campaign slogan', 300),
      biography: text('Biography', 3000), platform: text('Campaign platform', 5000),
    };
    if (problems.length) errors.push(`Row ${row}: ${problems.join('; ')}.`);
    else rows.push({ row, data, positionIds });
  });
  if (rows.length + errors.length === 0) errors.push('The file has no candidates.');
  if (rows.length + errors.length > MAX_ROWS) return { rows: [], errors: [`Upload no more than ${MAX_ROWS} candidates at a time.`] };
  return { rows, errors };
}
