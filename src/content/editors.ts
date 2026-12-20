import type { ToolDefinition } from './schema';

const entries = [
  [
    'crop',
    'image-cropper',
    'Image Cropper',
    'Crop a photo freely or use a preset for a square post, story or video thumbnail.',
    'Frame the subject',
    'Draw a box on the preview or enter precise pixel dimensions. Drag inside the selection to move it.',
    'Will cropping stretch my image?',
    'No. The exported image contains the selected pixels at their original resolution.',
    'M6 3v13a2 2 0 002 2h13M3 6h13a2 2 0 012 2v13',
  ],
  [
    'rotate',
    'rotate-image',
    'Rotate & Flip',
    'Straighten a tilted horizon, turn a photo in 90° steps or mirror it horizontally or vertically.',
    'Adjust the angle',
    'Use the turn and flip buttons, then fine-tune the angle with the straighten slider.',
    'What happens to the corners?',
    'The canvas expands to preserve the full image. PNG retains transparent corners and JPEG fills them with white.',
    'M3 11a9 9 0 119 10M3 4v7h7',
  ],
  [
    'watermark',
    'image-watermark',
    'Image Watermark',
    'Add a signature, copyright line or logo. Preview its size, position and opacity before saving.',
    'Place your mark',
    'Enter text or select a logo. Choose a position and set the opacity so the mark stays legible.',
    'Can I use a transparent logo?',
    'Yes. Choose a PNG or WebP with transparency for a logo without a visible box.',
    'M4 5h16M12 5v12M8 17h8M3 21h18',
  ],
  [
    'pdf',
    'image-to-pdf',
    'Image to PDF',
    'Combine photos and scans into one PDF with a separate page for each image.',
    'Arrange the pages',
    'Move images into reading order. Choose a page size, orientation and margin.',
    'Are photos cropped to fit?',
    'Each image is centered and scaled proportionally. Transparent areas appear white. Pages contain images without searchable text.',
    'M5 3h9l5 5v13H5zM14 3v6h5M8 13h8M8 17h5',
  ],
  [
    'metadata',
    'metadata-remover',
    'Metadata Remover',
    'Save a clean PNG without the original EXIF, camera, location or embedded text fields.',
    'Review the preview',
    'Check the visible content and orientation. The new file is created from decoded pixels.',
    'Does this conceal information visible in a photo?',
    'No. A visible address, face or license plate stays in the image. Use the solid cover option in Image Blur to hide it.',
    'M12 2l8 4v6c0 5-4 8-8 10-4-2-8-5-8-10V6zM8 12l3 3 5-6',
  ],
  [
    'color',
    'image-color-picker',
    'Image Color Picker',
    'Sample exact pixels, copy HEX, RGB and HSL values, and extract a palette of dominant colors.',
    'Sample a color',
    'Tap any pixel or pick a swatch below the preview. Copy a value or save the palette.',
    'How is the palette selected?',
    'Similar colors are grouped from a reduced preview. Transparent pixels are skipped. The eyedropper samples the full image.',
    'M14 5l5 5M4 16l-1 5 5-1L21 7a3.5 3.5 0 00-5-5zM5 15l4 4',
  ],
  [
    'blur',
    'blur-image',
    'Image Blur',
    'Blur selected areas or cover sensitive details with opaque rectangles.',
    'Mark the areas',
    'Drag across each area to add a rectangle. Change the effect, adjust blur strength or undo the last selection.',
    'Is blur suitable for confidential data?',
    'Blur can leave details recognizable. Choose solid cover and check the exported image before sharing.',
    'M12 3C10 7 5 11 5 15a7 7 0 0014 0c0-4-5-8-7-12zM9 15a3 3 0 003 3',
  ],
  [
    'collage',
    'image-collage',
    'Image Collage',
    'Arrange multiple photos in a grid with custom spacing, borders and background color.',
    'Build your grid',
    'Reorder the photos and choose columns, tile shape and background. Select Fit to keep entire photos visible.',
    'How are different shapes handled?',
    'Fill centers and crops each photo to its tile. Fit preserves the whole photo and leaves the background visible around it.',
    'M3 3h18v18H3zM12 3v18M12 12h9',
  ],
] as const;

export type EditorKind = (typeof entries)[number][0];
export const editors = entries.map(([kind, id, name, summary, action, detail, question, answer, icon]) => {
  const multi = kind === 'pdf' || kind === 'collage';
  const tool: ToolDefinition = {
    id,
    slug: '/' + id,
    title: 'Free Online ' + name,
    headline: name,
    tagline: summary,
    description: summary + ' Work locally in your browser for free.',
    category: 'edit',
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Any (Web Browser)',
    stepsHeading: 'Use ' + name + ' on your device.',
    steps: [
      {
        title: multi ? 'Choose images' : 'Choose an image',
        description:
          'Drop ' +
          (multi ? 'your files' : 'a file') +
          ' here or browse for PNG, JPEG, WebP or AVIF images.',
      },
      { title: action, description: detail },
      {
        title: kind === 'color' ? 'Save your colors' : 'Save a copy',
        description:
          kind === 'color'
            ? 'Copy the value you need or download the palette as a text file.'
            : 'Review the result and download it. Your source files stay unchanged.',
      },
    ],
    features: [],
    howItWorks: {
      summary,
      technicalDetails: detail,
      privacyGuarantee: 'Processing happens on this device. Your images stay in this browser.',
    },
    faqs: [
      { question, answer },
      {
        question: 'Do I need an account or a model download?',
        answer: 'No. This tool runs in your browser without an account, API key or AI model.',
      },
    ],
  };
  return { kind, icon, tool };
});
