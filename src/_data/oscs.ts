// Open Science Communities worldwide.
// Source: https://osc-international.com/oscww/ (INOSC country/region lists).
//
// Individual OSC pages are intentionally not part of this static site. Links
// therefore point to each community's own external website where one is known;
// entries without a URL are shown as text so there are no links to removed
// INOSC-hosted OSC pages. See README.md for the list of links to verify.
export interface OscCommunity {
  name: string;
  short: string;
  flag: string;
  url: string | null;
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

export interface OscRegionSummary extends OscRegion {
  total: number;
}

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
            url: null
          },
          {
            name: 'Open Science Community Ghana',
            short: 'OSCG',
            flag: '🇬🇭',
            url: null
          },
          {
            name: 'Open Science Community Nigeria',
            short: 'OSCN',
            flag: '🇳🇬',
            url: 'https://www.oscnigeria.org/'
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
            url: null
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
            url: 'https://sites.utu.fi/osct/'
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
            url: 'https://events.tib.eu/opensciencehannover'
          },
          {
            name: 'Open Science Community Kiel',
            short: 'OSCK',
            flag: '🇩🇪',
            url: 'https://en.openscience-kiel.de/'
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
            url: null
          },
          {
            name: 'Open Scholarship Community Sussex',
            short: 'OSCS',
            flag: '🇬🇧',
            url: null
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
            url: 'https://www.linkedin.com/company/osc-athens'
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
            url: null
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
            url: 'https://osc.to/'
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
            url: 'https://osc-nl.com/'
          },
          {
            name: 'Open Science Community Amsterdam',
            short: 'OSCA',
            flag: '🇳🇱',
            url: 'https://osc-amsterdam.codeberg.page/'
          },
          {
            name: 'Open Science Community Delft',
            short: 'OSCD',
            flag: '🇳🇱',
            url: 'https://www.tudelft.nl/en/open-science/community'
          },
          {
            name: 'Open Science Community Eindhoven',
            short: 'OSC/e',
            flag: '🇳🇱',
            url: 'https://osceindhoven.nl/'
          },
          {
            name: 'Open Science Community Groningen',
            short: 'OSCG',
            flag: '🇳🇱',
            url: 'https://openscience-groningen.nl/'
          },
          {
            name: 'Open Science Community Leiden',
            short: 'OSCL',
            flag: '🇳🇱',
            url: 'https://www.universiteitleiden.nl/en/open-science-community-leiden'
          },
          {
            name: 'Open Science Community Maastricht',
            short: 'OSCM',
            flag: '🇳🇱',
            url: 'https://www.openscience-maastricht.nl/'
          },
          {
            name: 'Open Science Community Nijmegen',
            short: 'OSCN',
            flag: '🇳🇱',
            url: null
          },
          {
            name: 'Open Science Community Parkstad',
            short: 'OSCP',
            flag: '🇳🇱',
            url: null
          },
          {
            name: 'Open Science Community Rotterdam',
            short: 'OSCR',
            flag: '🇳🇱',
            url: 'https://osc-rotterdam.org/'
          },
          {
            name: 'Open Science Community Tilburg',
            short: 'OSCT',
            flag: '🇳🇱',
            url: 'https://www.tilburguniversity.edu/research/open-science-community'
          },
          {
            name: 'Open Science Community Twente',
            short: 'OSCT',
            flag: '🇳🇱',
            url: 'https://www.openscience-twente.com/'
          },
          {
            name: 'Open Science Community Utrecht',
            short: 'OSCU',
            flag: '🇳🇱',
            url: 'https://openscience-utrecht.com/'
          },
          {
            name: 'Open Science Community Wageningen',
            short: 'OSCW',
            flag: '🇳🇱',
            url: 'https://openscience-wageningen.nl/'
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
            url: null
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
            url: 'https://oscs.open.ac.rs/index.php/clanstvo'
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
            url: null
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
            url: 'https://opensciencesweden.org/'
          },
          {
            name: 'Open Science Community Umeå',
            short: 'OSCU',
            flag: '🇸🇪',
            url: null
          },
          {
            name: 'Open Science Community Uppsala',
            short: 'OSCU',
            flag: '🇸🇪',
            url: 'https://open-science-community-uppsala.github.io/open_science_community_uppsala/'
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
            url: 'https://www.osc-iraq.com/'
          },
          {
            name: 'Open Science Community Saudi Arabia',
            short: 'OSCSA',
            flag: '🇸🇦',
            url: 'https://osc-ksa.com/'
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
            url: null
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
            url: null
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
            url: null
          },
          {
            name: 'Open Science Community Santiago',
            short: '',
            flag: '🇨🇱',
            url: null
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
            url: null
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
            url: 'https://opensci.lib.rochester.edu/'
          }
        ]
      }
    ]
  }
];

// Flatten each region once so templates can show a simple total.
export default regions.map((region): OscRegionSummary => ({
  ...region,
  total: region.groups.reduce((sum, group) => sum + group.communities.length, 0)
}));
