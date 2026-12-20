import { docxToPdf, pptxToPdf, type PdfFontSource } from 'ooxml-pages/pdf';
import 'ooxml-pages/docx.css';
import 'ooxml-pages/pptx.css';
import f0 from '@fontsource/carlito/files/carlito-latin-400-normal.woff?inline';
import f1 from '@fontsource/carlito/files/carlito-latin-400-italic.woff?inline';
import f2 from '@fontsource/carlito/files/carlito-latin-700-normal.woff?inline';
import f3 from '@fontsource/carlito/files/carlito-latin-700-italic.woff?inline';
import f4 from '@fontsource/tinos/files/tinos-latin-400-normal.woff?inline';
import f5 from '@fontsource/tinos/files/tinos-latin-400-italic.woff?inline';
import f6 from '@fontsource/tinos/files/tinos-latin-700-normal.woff?inline';
import f7 from '@fontsource/tinos/files/tinos-latin-700-italic.woff?inline';
import f8 from '@fontsource/noto-sans-arabic/files/noto-sans-arabic-arabic-400-normal.woff?inline';
import f9 from '@fontsource/noto-sans-arabic/files/noto-sans-arabic-arabic-700-normal.woff?inline';

const faces = [f0, f1, f2, f3, f4, f5, f6, f7, f8, f9].map((uri) =>
  Uint8Array.from(atob(uri.split(',')[1]), (c) => c.charCodeAt(0)),
);
const fonts: PdfFontSource = async (name, { bold, italic }) => {
  const style = (bold ? 2 : 0) + (italic ? 1 : 0);
  switch (name.toLowerCase()) {
    case 'carlito':
    case 'calibri':
    case 'arial':
    case 'aptos':
    case 'sans-serif':
      return [faces[style], faces[bold ? 9 : 8]];
    case 'serif':
    case 'times new roman':
    case 'tinos':
      return faces[style + 4];
    default:
      return null;
  }
};
export async function officePdf(file: File, word: boolean, progress: (label: string) => void) {
  const convert = word ? docxToPdf : pptxToPdf;
  const { pdf, notes } = await convert(file, {
    fonts,
    creator: 'ImageTool',
    title: file.name,
    onProgress: ({ phase, fraction }) =>
      progress(
        { fonts: 'Loading local fonts', layout: 'Laying out pages', pages: 'Creating PDF' }[phase] +
          (fraction == null ? '' : ' · ' + Math.round(fraction * 100) + '%'),
      ),
  });
  return { blob: new Blob([new Uint8Array(pdf)], { type: 'application/pdf' }), notes };
}
