export type VarietyId = 'classic-red' | 'ultra-thin' | 'ribbed' | 'scented';

export interface ProductSpecs {
  thicknessMm: string;
  nominalWidthMm: string;
  lengthMm: string;
  texture: string;
  lubrication: string;
  aroma: string;
  isoStandard: string;
}

export interface ProductVariety {
  id: VarietyId;
  shortLabel: string;
  name: string;
  heroTitleLines: [string, string, string];
  tagline: string;
  subline: string;
  description: string;
  boxHeadline: string;
  boxSubtitle: string;
  packCountLabel: string;
  price3Pack: number;
  price12Pack: number;
  palette: {
    primaryHex: string;
    secondaryHex: string;
    accentHex: string;
    foilHex: string;
    foilTextHex: string;
    bgTopHex: string;
    bgRadialHex: string;
    ribbonPrimaryHex: string;
    ribbonSecondaryHex: string;
  };
  specs: ProductSpecs;
  highlights: string[];
  hasTactileDots: boolean;
  motif: 'classic-seal' | 'feather' | 'ribbed-wave' | 'berry-silk';
}

export const PRODUCTS: ProductVariety[] = [
  {
    id: 'classic-red',
    shortLabel: 'Classic Red',
    name: 'Classic Red',
    heroTitleLines: ['EXPERIENCE', 'PURE', 'SMOOTHNESS'],
    tagline: 'KISS by dKT International.',
    subline: 'As smooth as silk, with a soft natural feel.',
    description:
      'Our original smooth natural latex condom. Soft, gentle, and dependable, with a light vanilla note that keeps standard latex odor away.',
    boxHeadline: 'As smooth as silk,',
    boxSubtitle: 'with a soft natural feel',
    packCountLabel: '3 condoms to increase pleasure and protection',
    price3Pack: 5.5,
    price12Pack: 18.0,
    palette: {
      primaryHex: '#940A18',
      secondaryHex: '#4E030A',
      accentHex: '#E6C88B',
      foilHex: '#B01322',
      foilTextHex: '#FBF5EF',
      bgTopHex: '#130206',
      bgRadialHex: '#3B0813',
      ribbonPrimaryHex: '#960D1A',
      ribbonSecondaryHex: '#D8B46A',
    },
    specs: {
      thicknessMm: '0.060 mm',
      nominalWidthMm: '53 mm',
      lengthMm: '185 mm',
      texture: 'Smooth parallel fit',
      lubrication: 'Silky medical-grade silicone',
      aroma: 'Light natural vanilla',
      isoStandard: 'ISO 4074 Certified',
    },
    highlights: [
      'Individually tested electronically for safety',
      'Comfortable straight-walled shape with reservoir tip',
      'Easy-tear crimson foil pouch',
    ],
    hasTactileDots: false,
    motif: 'classic-seal',
  },
  {
    id: 'ultra-thin',
    shortLabel: 'Ultra Thin',
    name: 'Ultra Thin',
    heroTitleLines: ['FEEL EVERY', 'BARELY THERE', 'MOMENT'],
    tagline: 'KISS Ultra Thin by dKT International.',
    subline: 'Thin enough at 0.045 mm to let natural body warmth right through.',
    description:
      'Our sheerest natural latex condom. Designed to feel almost invisible against the skin while meeting the exact same safety standards as our classic fit.',
    boxHeadline: 'Ultra Thin',
    boxSubtitle: 'Barely there, maximum sensitivity',
    packCountLabel: '3 condoms to increase pleasure and protection',
    price3Pack: 6.5,
    price12Pack: 21.0,
    palette: {
      primaryHex: '#D0B172',
      secondaryHex: '#916F32',
      accentHex: '#593D12',
      foilHex: '#D5B67C',
      foilTextHex: '#3F2A0C',
      bgTopHex: '#140C05',
      bgRadialHex: '#35200B',
      ribbonPrimaryHex: '#C29A52',
      ribbonSecondaryHex: '#8E121E',
    },
    specs: {
      thicknessMm: '0.045 mm',
      nominalWidthMm: '53 mm',
      lengthMm: '185 mm',
      texture: 'Sheer smooth finish',
      lubrication: 'Light, non-sticky silicone',
      aroma: 'Clean unscented latex',
      isoStandard: 'ISO 4074 Certified',
    },
    highlights: [
      '25% thinner than our Classic Red wall thickness',
      'Transfers warmth quickly for natural closeness',
      'Champagne satin carton with soft gold foil',
    ],
    hasTactileDots: false,
    motif: 'feather',
  },
  {
    id: 'ribbed',
    shortLabel: 'Ribbed & Dotted',
    name: 'Ribbed & Dotted',
    heroTitleLines: ['TEXTURED', 'FOR DEEPER', 'FEELING'],
    tagline: 'KISS Ribbed & Dotted by dKT International.',
    subline: 'Soft raised ribs and subtle dots placed right where sensation matters.',
    description:
      'Gentle rings paired with fine raised dots bring extra rhythm and stimulation for both partners, finished with generous silky lubrication.',
    boxHeadline: 'Ribbed & Dotted',
    boxSubtitle: 'For intensified pleasure & sensation',
    packCountLabel: '3 condoms to increase pleasure and protection',
    price3Pack: 6.5,
    price12Pack: 21.0,
    palette: {
      primaryHex: '#132A60',
      secondaryHex: '#071232',
      accentHex: '#9EB3FF',
      foilHex: '#243C85',
      foilTextHex: '#F3F6FF',
      bgTopHex: '#060A1B',
      bgRadialHex: '#172352',
      ribbonPrimaryHex: '#25398E',
      ribbonSecondaryHex: '#D8B46A',
    },
    specs: {
      thicknessMm: '0.065 mm',
      nominalWidthMm: '53 mm',
      lengthMm: '188 mm',
      texture: 'Ribbed and dotted',
      lubrication: 'Long-lasting silicone',
      aroma: 'Clean neutral finish',
      isoStandard: 'ISO 4074 Certified',
    },
    highlights: [
      'Over 240 soft raised dots paired with gentle ribs',
      'Contoured shape that stays comfortably in place',
      'Deep sapphire carton with subtle tactile print',
    ],
    hasTactileDots: true,
    motif: 'ribbed-wave',
  },
  {
    id: 'scented',
    shortLabel: 'Scented',
    name: 'Scented & Flavoured',
    heroTitleLines: ['PLAYFUL', 'SWEET', 'ALLURE'],
    tagline: 'KISS Scented & Flavoured by dKT International.',
    subline: 'Soft hints of wild berry and rose for a fresh, playful mood.',
    description:
      'Infused with light, food-grade wild berry and rose notes that leave things smelling fresh and tasting sweet, without any sticky sugar.',
    boxHeadline: 'Scented & Flavoured',
    boxSubtitle: 'Playful intimacy, natural feel',
    packCountLabel: '3 condoms to increase pleasure and protection',
    price3Pack: 6.0,
    price12Pack: 19.5,
    palette: {
      primaryHex: '#6D114D',
      secondaryHex: '#350526',
      accentHex: '#F4B6DF',
      foilHex: '#8E1A6B',
      foilTextHex: '#FFF1FA',
      bgTopHex: '#14030F',
      bgRadialHex: '#3B092E',
      ribbonPrimaryHex: '#8C1968',
      ribbonSecondaryHex: '#D8B46A',
    },
    specs: {
      thicknessMm: '0.058 mm',
      nominalWidthMm: '53 mm',
      lengthMm: '185 mm',
      texture: 'Smooth classic fit',
      lubrication: 'Scented silky silicone',
      aroma: 'Wild berry and soft rose',
      isoStandard: 'ISO 4074 Certified',
    },
    highlights: [
      'Subtle berry and rose scent that never overpowers',
      'Sugar-free and gentle on sensitive skin',
      'Deep plum foil pouch with easy-open edge',
    ],
    hasTactileDots: false,
    motif: 'berry-silk',
  },
];

export interface ScienceLayer {
  id: string;
  category: string;
  title: string;
  metric: string;
  unit: string;
  summary: string;
  detail: string;
}

export const SCIENCE_LAYERS: ScienceLayer[] = [
  {
    id: 'micro-latex',
    category: 'Material',
    title: 'Double-Dipped Natural Latex',
    metric: '0.045',
    unit: 'mm sheer wall',
    summary: 'Triple-filtered Malaysian rubber latex cured for even thickness and stretch.',
    detail:
      'Each condom goes through two cleanroom dipping baths so the walls stay remarkably even, thin, and flexible without developing weak spots.',
  },
  {
    id: 'electronic-test',
    category: 'Safety Check',
    title: 'Tested One by One',
    metric: '100',
    unit: '% individually checked',
    summary: 'Every single condom passes an electronic pinhole test before packing.',
    detail:
      'Alongside checking every unit individually, batch samples are water-tested and inflated past ISO 4074 air-burst limits before a single box ships.',
  },
  {
    id: 'silk-lubrication',
    category: 'Comfort',
    title: 'Body-Safe Silicone Lube',
    metric: '550',
    unit: 'mg pure dimethicone',
    summary: 'Generous, non-spermicidal silicone lubricant that stays smooth longer.',
    detail:
      'Made without parabens or sticky glycerin, our pure silicone coating keeps friction low and warms quickly to match your body.',
  },
  {
    id: 'hermetic-foil',
    category: 'Freshness',
    title: 'Four-Layer Foil Wrapper',
    metric: '5',
    unit: 'year shelf life',
    summary: 'Sealed foil blocks out light, air, and moisture until the moment you need it.',
    detail:
      'Each crimped pouch locks in smooth lubricant coverage for up to five years and opens cleanly with a single pull, even in low light.',
  },
];

export interface SustainabilityPillar {
  id: string;
  title: string;
  metric: string;
  description: string;
}

export const SUSTAINABILITY_PILLARS: SustainabilityPillar[] = [
  {
    id: 'latex',
    title: 'Responsibly Sourced Rubber',
    metric: '100% Natural Latex',
    description:
      'Tapped from smallholder farms across Southeast Asia that care for local biodiversity and pay fair wages to harvesters.',
  },
  {
    id: 'cartons',
    title: 'Recyclable Paper Cartons',
    metric: 'FSC-Certified Board',
    description:
      'Printed with low-VOC vegetable inks on sturdy, responsibly harvested paperboard that drops straight into household recycling.',
  },
  {
    id: 'mission',
    title: 'Every Box Gives Back',
    metric: '60+ Countries Reached',
    description:
      'KISS is backed by dKT International, funding reproductive health clinics, youth education, and affordable family planning worldwide.',
  },
];

export interface ExplodedCallout {
  id: string;
  label: string;
  detail: string;
  positionClass: string;
}

export const EXPLODED_CALLOUTS: ExplodedCallout[] = [
  {
    id: 'carton',
    label: 'Recyclable Silk Carton',
    detail: 'FSC-certified flip-top box with soft matte finish',
    positionClass: 'top-[16%] left-[37%]',
  },
  {
    id: 'foil',
    label: 'Easy-Tear Foil Wrapper',
    detail: 'Four-layer seal keeps out air, light, and moisture',
    positionClass: 'top-[22%] right-[6%]',
  },
  {
    id: 'latex',
    label: 'Natural Rubber Latex',
    detail: 'Electronically tested one by one to ISO 4074',
    positionClass: 'bottom-[26%] right-[6%]',
  },
];
