// Open Science Communities worldwide.
// Source: https://osc-international.com/oscww/ (INOSC country/region lists).
//
// Individual OSC pages are intentionally not part of this static site. Links
// therefore point to each community's own external website where one is known;
// entries without a URL are shown as text so there are no links to removed
// INOSC-hosted OSC pages. See README.md for the list of links to verify.
//
// Every entry needs `country` and a `location` for the world map:
//   country: canonical country name used to group map markers into country clusters
//   label: place shown in the map details panel
//   lat/lng: city coordinates, or an approximate position for country/region-wide communities
//   approximate: true for regional or country-wide positions rather than a specific city
//
// Map projection (keep in sync with the world-map SVG asset and map script):
// equirectangular, longitude -180..180, latitude 78..-58.

export interface OscLocation {
  label: string;
  lat: number;
  lng: number;
  approximate?: boolean;
}

export interface OscCommunity {
  name: string;
  short: string;
  flag: string;
  url: string | null;
  country: string;
  location: OscLocation;
}

export interface OscGroup {
  name: string;
  flag?: string;
  communities: OscCommunity[];
}

export interface OscRegion {
  id: string;
  name: string;
  icon: string;
  groups: OscGroup[];
}

export interface OscMapPoint extends OscCommunity {
  id: string;
  x: number;
  y: number;
  regionId: string;
  regionName: string;
}

export interface OscRegionSummary extends OscRegion {
  total: number;
  mapPoints: OscMapPoint[];
}

const MAP_TOP_LAT = 78;
const MAP_BOTTOM_LAT = -58;

const regions: OscRegion[] = [
  {
    id: 'africa',
    name: 'Africa',
    icon: '🌍',
    groups: [
      {
        name: 'Africa',
        communities: [
          {
            name: 'Open Science Community Egypt',
            short: 'OSCE',
            flag: '🇪🇬',
            url: null,
            country: 'Egypt',
            location: {
              label: 'Egypt (country-wide)',
              lat: 26.82,
              lng: 30.8,
              approximate: true
            }
          },
          {
            name: 'Open Science Community Ghana',
            short: 'OSCG',
            flag: '🇬🇭',
            url: null,
            country: 'Ghana',
            location: {
              label: 'Ghana (country-wide)',
              lat: 7.95,
              lng: -1.03,
              approximate: true
            }
          },
          {
            name: 'Open Science Community Nigeria',
            short: 'OSCN',
            flag: '🇳🇬',
            url: 'https://www.oscnigeria.org/',
            country: 'Nigeria',
            location: {
              label: 'Nigeria (country-wide)',
              lat: 9.08,
              lng: 8.68,
              approximate: true
            }
          }
        ]
      }
    ]
  },
  {
    id: 'europe',
    name: 'Europe',
    icon: '🇪🇺',
    groups: [
      {
        name: 'Estonia',
        flag: '🇪🇪',
        communities: [
          {
            name: 'Open Science Community Estonia',
            short: 'OSCE',
            flag: '🇪🇪',
            url: null,
            country: 'Estonia',
            location: {
              label: 'Estonia (country-wide)',
              lat: 58.6,
              lng: 25.0,
              approximate: true
            }
          }
        ]
      },
      {
        name: 'Finland',
        flag: '🇫🇮',
        communities: [
          {
            name: 'Open Science Community Turku',
            short: 'OSCT',
            flag: '🇫🇮',
            url: 'https://sites.utu.fi/osct/',
            country: 'Finland',
            location: {
              label: 'Turku, Finland',
              lat: 60.4518,
              lng: 22.2666
            }
          }
        ]
      },
      {
        name: 'Germany',
        flag: '🇩🇪',
        communities: [
          {
            name: 'Open Science Community Hannover',
            short: 'OSCH',
            flag: '🇩🇪',
            url: 'https://events.tib.eu/opensciencehannover',
            country: 'Germany',
            location: {
              label: 'Hannover, Germany',
              lat: 52.3759,
              lng: 9.732
            }
          },
          {
            name: 'Open Science Community Kiel',
            short: 'OSCK',
            flag: '🇩🇪',
            url: 'https://en.openscience-kiel.de/',
            country: 'Germany',
            location: {
              label: 'Kiel, Germany',
              lat: 54.3233,
              lng: 10.1228
            }
          }
        ]
      },
      {
        name: 'Great Britain',
        flag: '🇬🇧',
        communities: [
          {
            name: 'Open Scholarship Community Sheffield',
            short: 'OSCS',
            flag: '🇬🇧',
            url: null,
            country: 'United Kingdom',
            location: {
              label: 'Sheffield, United Kingdom',
              lat: 53.3811,
              lng: -1.4701
            }
          },
          {
            name: 'Open Scholarship Community Sussex',
            short: 'OSCS',
            flag: '🇬🇧',
            url: null,
            country: 'United Kingdom',
            location: {
              label: 'Sussex, United Kingdom',
              lat: 50.867,
              lng: -0.087,
              approximate: true
            }
          }
        ]
      },
      {
        name: 'Greece',
        flag: '🇬🇷',
        communities: [
          {
            name: 'Open Science Community Athens',
            short: 'OSCA',
            flag: '🇬🇷',
            url: 'https://www.linkedin.com/company/osc-athens',
            country: 'Greece',
            location: {
              label: 'Athens, Greece',
              lat: 37.9838,
              lng: 23.7275
            }
          }
        ]
      },
      {
        name: 'Ireland',
        flag: '🇮🇪',
        communities: [
          {
            name: 'Open Scholarship Community Galway',
            short: 'OSCG',
            flag: '🇮🇪',
            url: null,
            country: 'Ireland',
            location: {
              label: 'Galway, Ireland',
              lat: 53.2707,
              lng: -9.0568
            }
          }
        ]
      },
      {
        name: 'Italy',
        flag: '🇮🇹',
        communities: [
          {
            name: 'Open Science Community Torino',
            short: 'OSCT',
            flag: '🇮🇹',
            url: 'https://osc.to/',
            country: 'Italy',
            location: {
              label: 'Torino, Italy',
              lat: 45.0703,
              lng: 7.6869
            }
          }
        ]
      },
      {
        name: 'Netherlands',
        flag: '🇳🇱',
        communities: [
          {
            name: 'Open Science Community the Netherlands',
            short: 'OSC-NL Network',
            flag: '🇳🇱',
            url: 'https://osc-nl.com/',
            country: 'Netherlands',
            location: {
              label: 'Netherlands (country-wide network)',
              lat: 52.1326,
              lng: 5.2913,
              approximate: true
            }
          },
          {
            name: 'Open Science Community Amsterdam',
            short: 'OSCA',
            flag: '🇳🇱',
            url: 'https://osc-amsterdam.codeberg.page/',
            country: 'Netherlands',
            location: {
              label: 'Amsterdam, Netherlands',
              lat: 52.3676,
              lng: 4.9041
            }
          },
          {
            name: 'Open Science Community Delft',
            short: 'OSCD',
            flag: '🇳🇱',
            url: 'https://www.tudelft.nl/en/open-science/community',
            country: 'Netherlands',
            location: {
              label: 'Delft, Netherlands',
              lat: 52.0116,
              lng: 4.3571
            }
          },
          {
            name: 'Open Science Community Eindhoven',
            short: 'OSC/e',
            flag: '🇳🇱',
            url: 'https://osceindhoven.nl/',
            country: 'Netherlands',
            location: {
              label: 'Eindhoven, Netherlands',
              lat: 51.4416,
              lng: 5.4697
            }
          },
          {
            name: 'Open Science Community Groningen',
            short: 'OSCG',
            flag: '🇳🇱',
            url: 'https://openscience-groningen.nl/',
            country: 'Netherlands',
            location: {
              label: 'Groningen, Netherlands',
              lat: 53.2194,
              lng: 6.5665
            }
          },
          {
            name: 'Open Science Community Leiden',
            short: 'OSCL',
            flag: '🇳🇱',
            url: 'https://www.universiteitleiden.nl/en/open-science-community-leiden',
            country: 'Netherlands',
            location: {
              label: 'Leiden, Netherlands',
              lat: 52.1601,
              lng: 4.497
            }
          },
          {
            name: 'Open Science Community Maastricht',
            short: 'OSCM',
            flag: '🇳🇱',
            url: 'https://www.openscience-maastricht.nl/',
            country: 'Netherlands',
            location: {
              label: 'Maastricht, Netherlands',
              lat: 50.8514,
              lng: 5.691
            }
          },
          {
            name: 'Open Science Community Nijmegen',
            short: 'OSCN',
            flag: '🇳🇱',
            url: null,
            country: 'Netherlands',
            location: {
              label: 'Nijmegen, Netherlands',
              lat: 51.8426,
              lng: 5.8629
            }
          },
          {
            name: 'Open Science Community Parkstad',
            short: 'OSCP',
            flag: '🇳🇱',
            url: null,
            country: 'Netherlands',
            location: {
              label: 'Parkstad (Heerlen), Netherlands',
              lat: 50.8882,
              lng: 5.9795,
              approximate: true
            }
          },
          {
            name: 'Open Science Community Rotterdam',
            short: 'OSCR',
            flag: '🇳🇱',
            url: 'https://osc-rotterdam.org/',
            country: 'Netherlands',
            location: {
              label: 'Rotterdam, Netherlands',
              lat: 51.9244,
              lng: 4.4777
            }
          },
          {
            name: 'Open Science Community Tilburg',
            short: 'OSCT',
            flag: '🇳🇱',
            url: 'https://www.tilburguniversity.edu/research/open-science-community',
            country: 'Netherlands',
            location: {
              label: 'Tilburg, Netherlands',
              lat: 51.5555,
              lng: 5.0913
            }
          },
          {
            name: 'Open Science Community Twente',
            short: 'OSCT',
            flag: '🇳🇱',
            url: 'https://www.openscience-twente.com/',
            country: 'Netherlands',
            location: {
              label: 'Twente (Enschede), Netherlands',
              lat: 52.2215,
              lng: 6.8937,
              approximate: true
            }
          },
          {
            name: 'Open Science Community Utrecht',
            short: 'OSCU',
            flag: '🇳🇱',
            url: 'https://openscience-utrecht.com/',
            country: 'Netherlands',
            location: {
              label: 'Utrecht, Netherlands',
              lat: 52.0907,
              lng: 5.1214
            }
          },
          {
            name: 'Open Science Community Wageningen',
            short: 'OSCW',
            flag: '🇳🇱',
            url: 'https://openscience-wageningen.nl/',
            country: 'Netherlands',
            location: {
              label: 'Wageningen, Netherlands',
              lat: 51.9692,
              lng: 5.6654
            }
          }
        ]
      },
      {
        name: 'Portugal',
        flag: '🇵🇹',
        communities: [
          {
            name: 'Open Science Community Lisbon',
            short: 'OSCL',
            flag: '🇵🇹',
            url: null,
            country: 'Portugal',
            location: {
              label: 'Lisbon, Portugal',
              lat: 38.7223,
              lng: -9.1393
            }
          }
        ]
      },
      {
        name: 'Serbia',
        flag: '🇷🇸',
        communities: [
          {
            name: 'Open Science Community Serbia',
            short: 'OSCS',
            flag: '🇷🇸',
            url: 'https://oscs.open.ac.rs/index.php/clanstvo',
            country: 'Serbia',
            location: {
              label: 'Serbia (country-wide)',
              lat: 44.0165,
              lng: 21.0059,
              approximate: true
            }
          }
        ]
      },
      {
        name: 'Spain',
        flag: '🇪🇸',
        communities: [
          {
            name: 'Open Science Community Madrid',
            short: 'OSCM',
            flag: '🇪🇸',
            url: null,
            country: 'Spain',
            location: {
              label: 'Madrid, Spain',
              lat: 40.4168,
              lng: -3.7038
            }
          }
        ]
      },
      {
        name: 'Sweden',
        flag: '🇸🇪',
        communities: [
          {
            name: 'Open Science Community Sweden',
            short: 'OSCS',
            flag: '🇸🇪',
            url: 'https://opensciencesweden.org/',
            country: 'Sweden',
            location: {
              label: 'Sweden (country-wide)',
              lat: 62.0,
              lng: 15.0,
              approximate: true
            }
          },
          {
            name: 'Open Science Community Umeå',
            short: 'OSCU',
            flag: '🇸🇪',
            url: null,
            country: 'Sweden',
            location: {
              label: 'Umeå, Sweden',
              lat: 63.8258,
              lng: 20.263
            }
          },
          {
            name: 'Open Science Community Uppsala',
            short: 'OSCU',
            flag: '🇸🇪',
            url: 'https://open-science-community-uppsala.github.io/open_science_community_uppsala/',
            country: 'Sweden',
            location: {
              label: 'Uppsala, Sweden',
              lat: 59.8586,
              lng: 17.6389
            }
          }
        ]
      }
    ]
  },
  {
    id: 'middle-east',
    name: 'Middle East',
    icon: '🌍',
    groups: [
      {
        name: 'Middle East',
        communities: [
          {
            name: 'Open Science Community Iraq',
            short: 'OSCI',
            flag: '🇮🇶',
            url: 'https://www.osc-iraq.com/',
            country: 'Iraq',
            location: {
              label: 'Iraq (country-wide)',
              lat: 33.2232,
              lng: 43.6793,
              approximate: true
            }
          },
          {
            name: 'Open Science Community Saudi Arabia',
            short: 'OSCSA',
            flag: '🇸🇦',
            url: 'https://osc-ksa.com/',
            country: 'Saudi Arabia',
            location: {
              label: 'Saudi Arabia (country-wide)',
              lat: 23.8859,
              lng: 45.0792,
              approximate: true
            }
          }
        ]
      }
    ]
  },
  {
    id: 'north-america',
    name: 'North America',
    icon: '🌎',
    groups: [
      {
        name: 'Canada',
        flag: '🇨🇦',
        communities: [
          {
            name: 'Open Science Community Victoria',
            short: 'OSCV',
            flag: '🇨🇦',
            url: null,
            country: 'Canada',
            location: {
              label: 'Victoria, British Columbia, Canada',
              lat: 48.4284,
              lng: -123.3656
            }
          }
        ]
      }
    ]
  },
  {
    id: 'south-america',
    name: 'South America',
    icon: '🌎',
    groups: [
      {
        name: 'Brazil',
        flag: '🇧🇷',
        communities: [
          {
            name: 'Open Science Community Pelotas',
            short: 'OSCP',
            flag: '🇧🇷',
            url: null,
            country: 'Brazil',
            location: {
              label: 'Pelotas, Brazil',
              lat: -31.7654,
              lng: -52.3376
            }
          }
        ]
      },
      {
        name: 'Chile',
        flag: '🇨🇱',
        communities: [
          {
            name: 'Open Science Community BioBío',
            short: '',
            flag: '🇨🇱',
            url: null,
            country: 'Chile',
            location: {
              label: 'BioBío (Concepción), Chile',
              lat: -36.8201,
              lng: -73.0444,
              approximate: true
            }
          },
          {
            name: 'Open Science Community Santiago',
            short: '',
            flag: '🇨🇱',
            url: null,
            country: 'Chile',
            location: {
              label: 'Santiago, Chile',
              lat: -33.4489,
              lng: -70.6693
            }
          }
        ]
      },
      {
        name: 'Peru',
        flag: '🇵🇪',
        communities: [
          {
            name: 'Open Science Community Peru',
            short: 'OSCP',
            flag: '🇵🇪',
            url: null,
            country: 'Peru',
            location: {
              label: 'Peru (country-wide)',
              lat: -9.19,
              lng: -75.0152,
              approximate: true
            }
          }
        ]
      }
    ]
  },
  {
    id: 'usa',
    name: 'United States',
    icon: '🇺🇸',
    groups: [
      {
        name: 'United States of America',
        flag: '🇺🇸',
        communities: [
          {
            name: 'Open Science Community Rochester',
            short: 'OSCR',
            flag: '🇺🇸',
            url: 'https://opensci.lib.rochester.edu/',
            country: 'United States',
            location: {
              label: 'Rochester, New York, United States',
              lat: 43.1566,
              lng: -77.6088
            }
          }
        ]
      }
    ]
  }
];

const slugify = (value: string): string =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const validateLocation = (name: string, location: OscLocation): void => {
  if (!location || typeof location.label !== 'string' || !location.label.trim()) {
    throw new Error(`OSC map data: "${name}" needs a location label.`);
  }

  if (!Number.isFinite(location.lat) || location.lat < -90 || location.lat > 90) {
    throw new Error(`OSC map data: "${name}" has an invalid latitude.`);
  }

  if (!Number.isFinite(location.lng) || location.lng < -180 || location.lng > 180) {
    throw new Error(`OSC map data: "${name}" has an invalid longitude.`);
  }
};

const projectLocation = ({lat, lng}: OscLocation): {x: number; y: number} => ({
  x: Number((((lng + 180) / 360) * 100).toFixed(3)),
  y: Number((((MAP_TOP_LAT - lat) / (MAP_TOP_LAT - MAP_BOTTOM_LAT)) * 100).toFixed(3))
});

const seenIds = new Set<string>();

// Flatten each region once so templates can show a simple total and the map can
// iterate a single list of positioned communities.
export default regions.map((region): OscRegionSummary => {
  const mapPoints: OscMapPoint[] = region.groups.flatMap(group =>
    group.communities.map((community): OscMapPoint => {
      if (typeof community.country !== 'string' || !community.country.trim()) {
        throw new Error(`OSC map data: "${community.name}" needs a country.`);
      }

      validateLocation(community.name, community.location);

      const id = slugify(community.name);
      if (seenIds.has(id)) {
        throw new Error(`OSC map data: duplicate community id "${id}".`);
      }
      seenIds.add(id);

      const {x, y} = projectLocation(community.location);

      return {
        ...community,
        id,
        x,
        y,
        regionId: region.id,
        regionName: region.name
      };
    })
  );

  return {
    ...region,
    total: mapPoints.length,
    mapPoints
  };
});
