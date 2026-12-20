import type { ToolDefinition } from './schema';

export type Preset = {
  id: string;
  country: string;
  name: string;
  // Exact output pixels, or minimum original dimensions for a check-only preset.
  width: number;
  height: number;
  print?: [number, number]; // millimetres, used for the PDF sheet
  minKB?: number;
  maxKB?: number;
  original?: boolean;
  head: number; // approximate crown-to-chin fraction for the on-screen guide
  note: string;
  source: string;
};

const print = (w: number, h: number) => ({
  print: [w, h] as [number, number],
  width: Math.round((w * 300) / 25.4),
  height: Math.round((h * 300) / 25.4),
});
export const passportPresets: Preset[] = [
  {
    id: 'pk-passport',
    country: 'Pakistan',
    name: 'Online passport',
    width: 350,
    height: 467,
    maxKB: 3000,
    head: 0.71,
    note: 'Use a colour photo with a white background. Check the DGI&P instructions for your application category.',
    source: 'https://dgip.gov.pk/eServices/online-passport.php',
  },
  {
    id: 'pk-visa',
    country: 'Pakistan',
    name: 'Visa · paper form',
    ...print(35, 45),
    head: 0.71,
    note: 'For the paper visa form requesting two passport photos. Online visa instructions may differ.',
    source: 'https://www.dgip.gov.pk/downloads/visa_form.pdf',
  },
  {
    id: 'us-visa',
    country: 'United States',
    name: 'Visa · digital',
    width: 600,
    height: 600,
    maxKB: 240,
    head: 0.6,
    note: 'Use a white or off-white background. Head height should be 50–69% of the photo. This preset uses the 600 px square option.',
    source:
      'https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/photos/digital-image-requirements.html',
  },
  {
    id: 'us-passport',
    country: 'United States',
    name: 'Passport · 2 × 2 in print',
    ...print(50.8, 50.8),
    head: 0.6,
    note: 'For paper applications. Use a white or off-white background and a head height of 25–35 mm. For online renewal, follow the original-photo instructions.',
    source: 'https://travel.state.gov/content/travel/en/passports/how-apply/photos.html',
  },
  {
    id: 'uk-print',
    country: 'United Kingdom',
    name: 'Passport · print',
    ...print(35, 45),
    head: 0.7,
    note: 'Use a light grey or cream background. Crown to chin should measure 29–34 mm. Print two identical copies.',
    source: 'https://www.gov.uk/photos-for-passports/photo-requirements',
  },
  {
    id: 'uk-passport',
    country: 'United Kingdom',
    name: 'Online passport · check only',
    width: 600,
    height: 750,
    minKB: 50,
    maxKB: 10000,
    original: true,
    head: 0.7,
    note: 'For a photo taken on your own device, include your head, shoulders and upper body. Leave it uncropped. The passport service crops it for you.',
    source: 'https://www.gov.uk/photos-for-passports',
  },
  {
    id: 'uk-visa',
    country: 'United Kingdom',
    name: 'Visa · check only',
    width: 600,
    height: 750,
    minKB: 50,
    maxKB: 6000,
    original: true,
    head: 0.7,
    note: 'Use an unaltered portrait JPEG with a plain light background. Show your whole head down to the top of your shoulders.',
    source: 'https://www.gov.uk/guidance/how-to-take-a-photo-for-a-visa-application-or-permission',
  },
  {
    id: 'uae-transit',
    country: 'United Arab Emirates',
    name: 'Transit visa · Etihad',
    ...print(43, 55),
    maxKB: 1000,
    head: 0.72,
    note: 'Etihad specifies 4.3 × 5.5 cm for this visa route. Check your own airline or sponsor for other UAE visas.',
    source: 'https://www.etihad.com/en-us/plan/travel-essentials/visa',
  },
  {
    id: 'sa-visa',
    country: 'Saudi Arabia',
    name: 'Tourist eVisa',
    width: 200,
    height: 200,
    minKB: 5,
    maxKB: 100,
    head: 0.75,
    note: 'Use a plain white background. Show the top of your shoulders and aim for 70–80% face coverage.',
    source: 'https://visa.visitsaudi.com/Home/PhotoSpecifications',
  },
  {
    id: 'au-passport',
    country: 'Australia',
    name: 'Passport · print',
    ...print(35, 45),
    head: 0.75,
    note: 'This uses 35 × 45 mm within the permitted range. Aim for 32–36 mm from chin to crown. Use a white or light grey background.',
    source: 'https://www.passports.gov.au/PhotoGuidelines',
  },
  {
    id: 'ca-visa',
    country: 'Canada',
    name: 'Visitor visa · print',
    ...print(35, 45),
    head: 0.74,
    note: 'For temporary resident visas. Use a white or light background. Head height should be 31–36 mm.',
    source:
      'https://www.canada.ca/en/immigration-refugees-citizenship/services/application/application-forms-guides/temporary-resident-visa-application-photograph-specifications.html',
  },
  {
    id: 'de-visa',
    country: 'Germany',
    name: 'Visa · biometric print',
    ...print(35, 45),
    head: 0.75,
    note: 'Use a plain light background. For adults, aim for 32–36 mm from chin to crown. Check your consulate’s submission instructions.',
    source:
      'https://pakistan.diplo.de/resource/blob/1673176/6e3eee9fd4d86e16aaefe0e92d809332/photos-samples-data.pdf',
  },
  {
    id: 'in-visa',
    country: 'India',
    name: 'e-Visa',
    width: 600,
    height: 600,
    minKB: 10,
    maxKB: 1000,
    head: 0.72,
    note: 'Square JPEG on a plain light or white background. This preset uses 600 × 600 pixels.',
    source: 'https://www.indianvisaonline.gov.in/visa/tvoa.html',
  },
  {
    id: 'sg-id',
    country: 'Singapore',
    name: 'Passport · ICA e-Service',
    width: 400,
    height: 514,
    maxKB: 8000,
    head: 0.72,
    note: 'Use a new colour photo on a white background. Show the full face and keep both eyes visible.',
    source: 'https://www.ica.gov.sg/photo-guidelines',
  },
];
export const passportTool: ToolDefinition = {
  id: 'passport-photo',
  slug: '/passport-photo',
  category: 'edit',
  applicationCategory: 'MultimediaApplication',
  operatingSystem: 'Any (Web Browser)',
  title: 'Passport and Visa Photo Maker with Auto Crop',
  headline: 'Passport & visa photos',
  description:
    'Make a passport or visa photo on your phone. Choose a country, adjust the crop and save a JPEG or a correctly sized print sheet.',
  tagline: 'Choose your application, then frame your photo on this device.',
  steps: [
    {
      title: 'Select the destination',
      description:
        'For a visa, choose the country you are applying to. For a passport, choose the issuing country.',
    },
    {
      title: 'Check your framing',
      description:
        'Use a recent, unfiltered colour portrait. Look straight ahead, keep your expression neutral and leave room above the head. Drag or zoom to correct the suggested crop.',
    },
    {
      title: 'Save or print',
      description:
        'Choose JPEG for an upload. For print sizes, use the PDF at actual size and measure the result. Check the application instructions before submitting.',
    },
  ],
  features: [],
  howItWorks: {
    summary: 'Your photo stays on this device.',
    technicalDetails:
      'A local face detector suggests a crop using eye position and estimated head size. Guides are approximate and never appear in the download.',
    privacyGuarantee: 'No photo or face coordinates are sent to a server.',
  },
  faqs: [
    {
      question: 'Is acceptance guaranteed?',
      answer:
        'No. The tool helps with sizing and framing. It cannot verify your identity, background, lighting, pose, photo age or every application rule. The issuing authority decides.',
    },
    {
      question: 'Can I replace the background?',
      answer:
        'Use the required background when taking the photo. This tool leaves the background and your appearance unchanged.',
    },
    {
      question: 'Why do some options only check the file?',
      answer:
        'Some applications require the original photo. Those options check file properties without cropping or resaving the image.',
    },
  ],
};
