// Everything the site says about the studio: change these to re-skin it for a client.

export const STUDIO = {
  name: 'Obsidian Detail',
  owner: 'Dan',
  place: 'Cobham, Surrey',
  address: ['Unit 4, Mill Lane Works', 'Cobham, Surrey', 'KT11'],
  // Ofcom keeps 01632 960xxx and 07700 900xxx for drama, so these are never anyone's real number.
  phone: '01632 960 418',
  timeZone: 'Europe/London',
  // Opening hours, Sunday first: [opens, closes] in hours, or null when closed.
  hours: [null, [8, 18], [8, 18], [8, 18], [8, 18], [8, 18], [9, 16]],
  collectionMiles: 15,
  collectionPrice: 25,
  // Where the pin goes on the map, and where the map starts before it glides in: the nearest
  // motorway junction. For a real client, use their own address.
  location: { lat: 51.3343, lng: -0.4312 }, // just off the Painshill junction of the A3

  approach: { lat: 51.3222, lng: -0.4502, name: 'M25 J10' },
};

export const SIZES = [
  { id: 'hatch', name: 'Hatchback', examples: 'Golf, Polo, Mini', factor: 1 },
  { id: 'saloon', name: 'Saloon & Estate', examples: '3 Series, A4, Octavia', factor: 1.15 },
  { id: 'suv', name: 'SUV & 4×4', examples: 'Range Rover, X5, Q7', factor: 1.35 },
  { id: 'performance', name: 'Performance', examples: '911, M3, RS6', factor: 1.5 },
];

export const PACKAGES = [
  {
    id: 'valet',
    name: 'Maintenance Valet',
    from: 75,
    length: 'Same day',
    days: 0,
    line: 'A safe hand wash, wheels, glass and an interior tidy.',
    includes: ['Snow foam and two-bucket hand wash', 'Wheels, tyres and arches', 'Glass, vacuum and wipe-down'],
  },
  {
    id: 'enhance',
    name: 'Enhancement Polish',
    from: 350,
    length: '1 day',
    days: 1,
    line: 'A single-stage polish that brings the deep gloss back.',
    includes: ['Decontamination and clay', 'Single-stage machine polish', 'Six-month sealant'],
  },
  {
    id: 'correct',
    name: 'Paint Correction',
    from: 650,
    length: '2 days',
    days: 2,
    line: 'Two-stage correction under inspection lights. The swirls come out.',
    includes: ['Paint depth readings on every panel', 'Two-stage cut and finish', 'Twelve-month sealant'],
  },
  {
    id: 'ceramic',
    name: 'Ceramic Coating',
    from: 950,
    length: '3 days',
    days: 3,
    featured: true,
    line: 'Correction, then five years of glass. Rain just leaves.',
    includes: ['Everything in Paint Correction', 'Five-year ceramic coating', 'Wheels and glass coated too'],
  },
];

export const CARE = {
  name: 'Obsidian Care',
  price: 65,
  includes: ['A maintenance wash every month', 'Coating top-up every six months', 'First pick of Saturday slots'],
};

export const REVIEWS = {
  rating: 4.9,
  count: 212,
  quotes: [
    {
      text: 'Picked the Cayman up on Saturday and just stood there for a minute. It looks deeper than the day I bought it.',
      name: 'Richard H.',
      car: 'Porsche Cayman',
    },
    {
      text: 'They collected the Range Rover from the office and had it back by six. I didn’t lift a finger.',
      name: 'Priya S.',
      car: 'Range Rover Sport',
    },
    {
      text: 'Three winters of M25 grime, gone in a day. Now it rinses clean with a hose.',
      name: 'Tom W.',
      car: 'Audi RS6 Avant',
    },
  ],
};

/** The price of a package for a size of car, rounded to the nearest £5. VAT included. */
export const priceFor = (pkg, size) => Math.round((pkg.from * size.factor) / 5) * 5;

export const money = (amount) => `£${amount.toLocaleString('en-GB')}`;

export const sizeById = (id) => SIZES.find((size) => size.id === id) ?? SIZES[0];
export const packageById = (id) => PACKAGES.find((pkg) => pkg.id === id) ?? PACKAGES[0];
