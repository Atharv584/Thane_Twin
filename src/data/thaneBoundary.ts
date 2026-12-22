// Geographical boundaries and key urban nodes for Thane Municipal Corporation (TMC), Maharashtra

export const THANE_CENTER: [number, number] = [72.9781, 19.2183];

// Strict bounding box constraining pan/zoom to Thane City
export const THANE_BOUNDS: [[number, number], [number, number]] = [
  [72.915, 19.145], // Southwest
  [73.045, 19.305], // Northeast
];

// Approximate Thane Municipal Corporation boundary polygon (lon, lat)
export const THANE_BOUNDARY_GEOJSON = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'Thane Municipal Corporation' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [72.932, 19.168],
            [72.948, 19.156],
            [72.968, 19.158],
            [72.988, 19.166],
            [73.012, 19.176],
            [73.028, 19.194],
            [73.032, 19.218],
            [73.024, 19.245],
            [73.008, 19.272],
            [72.992, 19.292],
            [72.972, 19.294],
            [72.952, 19.282],
            [72.936, 19.262],
            [72.926, 19.236],
            [72.924, 19.205],
            [72.928, 19.182],
            [72.932, 19.168],
          ],
        ],
      },
    },
  ],
};

// Inverted mask polygon (world minus Thane) to visually crop/dim surrounding regions
export const THANE_MASK_GEOJSON = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'Polygon',
        coordinates: [
          // Outer ring (covers surrounding region)
          [
            [72.5, 18.8],
            [73.5, 18.8],
            [73.5, 19.6],
            [72.5, 19.6],
            [72.5, 18.8],
          ],
          // Inner hole (Thane boundary)
          THANE_BOUNDARY_GEOJSON.features[0].geometry.type === 'Polygon'
            ? THANE_BOUNDARY_GEOJSON.features[0].geometry.coordinates[0]
            : [],
        ],
      },
    },
  ],
};

export interface ThaneZone {
  id: string;
  name: string;
  category: 'Transit' | 'Lake' | 'Nature' | 'Commercial' | 'Residential';
  coordinates: [number, number];
  description: string;
}

export const THANE_ZONES: ThaneZone[] = [
  {
    id: 'thane-station',
    name: 'Thane Railway Station',
    category: 'Transit',
    coordinates: [72.9756, 19.186],
    description: 'Major Central Railway junction & SATIS transit hub',
  },
  {
    id: 'teen-hath-naka',
    name: 'Teen Hath Naka',
    category: 'Transit',
    coordinates: [72.9636, 19.1905],
    description: 'Primary Eastern Express Highway arterial intersection',
  },
  {
    id: 'majiwada',
    name: 'Majiwada Junction',
    category: 'Transit',
    coordinates: [72.9815, 19.2116],
    description: 'Key flyover connecting EEH, Ghodbunder & Bhiwandi',
  },
  {
    id: 'upvan-lake',
    name: 'Upvan Lake',
    category: 'Lake',
    coordinates: [72.9562, 19.2225],
    description: 'Scenic urban lake at the foothills of Yeoor',
  },
  {
    id: 'yeoor-hills',
    name: 'Yeoor Hills',
    category: 'Nature',
    coordinates: [72.9395, 19.2365],
    description: 'Sanjay Gandhi National Park ecological buffer zone',
  },
  {
    id: 'kasarvadavali',
    name: 'Kasarvadavali',
    category: 'Residential',
    coordinates: [72.9658, 19.2665],
    description: 'Ghodbunder Road growth corridor & Metro Line 4 node',
  },
];
