import { readFileSync } from 'fs';
import path from 'path';

const FILE = path.join(__dirname, '..', '..', 'docs', 'mental', 'page.md');

/** The lines that one page must have: each `> ` line under `## <section>` in docs/mental/page.md. */
export function proseOf(section: string): string[] {
  const text = readFileSync(FILE, 'utf8').split(/^## /m).find(part => part.startsWith(`${section}\n`));
  if (text === undefined) throw new Error(`docs/mental/page.md has no section "${section}"`);
  return text.split('\n').filter(line => line.startsWith('> ')).map(line => line.slice(2));
}
