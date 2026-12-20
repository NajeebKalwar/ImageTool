export interface Download {
  name: string;
  blob: Blob;
}

export function uniqueName(stem: string, ext: string, used: Set<string>) {
  let clean =
    Array.from(
      stem
        .normalize('NFC')
        .replace(/[<>:"/\\|?*\p{Cc}]/gu, '_')
        .trim()
        .replace(/^\.+|\.+$/g, ''),
    )
      .slice(0, 55)
      .join('') || 'image';
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(clean)) clean = '_' + clean;
  let name = clean + '.' + ext;
  for (let i = 2; used.has(name.toLowerCase()); i++) name = clean + '-' + i + '.' + ext;
  used.add(name.toLowerCase());
  return name;
}

export function saveFile({ name, blob }: Download) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

export async function archive(files: Download[]) {
  if (!files.length) throw Error('No files to download.');
  if (files.reduce((sum, f) => sum + f.blob.size, 0) > 2 ** 31)
    throw Error('This ZIP is too large. Download the images individually or use smaller batches.');
  const { Zip, ZipPassThrough } = await import('fflate');
  const parts: Blob[] = [];
  const names = new Set<string>();
  // Images are already encoded. Store them directly and read one file at a time.
  const zip = new Zip((err, data) => {
    if (err) throw err;
    parts.push(new Blob([new Uint8Array(data)]));
  });
  for (const { name, blob } of files) {
    const dot = name.lastIndexOf('.');
    const entry = new ZipPassThrough(uniqueName(name.slice(0, dot), name.slice(dot + 1), names));
    zip.add(entry);
    entry.push(new Uint8Array(await blob.arrayBuffer()), true);
  }
  zip.end();
  return new Blob(parts, { type: 'application/zip' });
}
