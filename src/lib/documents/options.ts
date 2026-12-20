export const types = {
  word: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  pdf: 'application/pdf',
};
export type Options = { range: string; lang: string; format: 'png' | 'jpg'; kb: number; qr: string };
export const defaults: Options = { range: '', lang: 'eng', format: 'jpg', kb: 100, qr: '' };
export function pageNumbers(range: string, total: number) {
  if (!range.trim()) return Array.from({ length: total }, (_, i) => i + 1);
  const selected = new Set<number>();
  for (const part of range.split(',')) {
    const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) throw Error('Use page numbers like 1, 3-5.');
    const first = Number(match[1]),
      last = Number(match[2] ?? match[1]);
    if (first < 1 || last > total || first > last)
      throw Error('Choose pages between 1 and ' + total + ' in ascending ranges.');
    for (let i = first; i <= last; i++) selected.add(i);
  }
  return [...selected];
}
export function joinText(
  items: readonly ({ str: string; hasEOL: boolean; transform: number[] } | { type: string })[],
) {
  let lastY: number | undefined;
  let text = '';
  for (const item of items) {
    if (!('str' in item)) continue;
    const y = item.transform[5];
    if (
      lastY != null &&
      Math.abs(y - lastY) > Math.max(2, Math.abs(item.transform[3]) * 0.5) &&
      !text.endsWith('\n')
    )
      text += '\n';
    text += item.str;
    if (item.hasEOL) text += '\n';
    lastY = y;
  }
  return text.trim();
}
