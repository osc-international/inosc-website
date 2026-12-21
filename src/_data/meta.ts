export const url = process.env.URL || 'http://localhost:8080';
export const domain = new URL(url).hostname;
// Preview builds live on the production domain under a subpath and should not
// be indexed as duplicate pages.
export const isPreview = process.env.PREVIEW === 'true';

export const siteName = 'INOSC';
export const siteLongName = 'International Network of Open Science & Scholarship Communities';
export const siteDescription =
  'INOSC connects local Open Science and Scholarship Communities (OSCs) worldwide. Explore the network, read community news and learn how to start your own OSC.';
export const siteType = 'Organization'; // schema
export const locale = 'en_US';
export const lang = 'en';
export const skipContent = 'Skip to content';
export const contactEmail = 'privacy@osc-international.com';

export const author = {
  name: 'INOSC'
};
export const creator = {
  name: 'INOSC',
  website: 'https://osc-international.com'
};

export const themeColor = '#002060'; // used in manifest and browser chrome
export const themeLight = '#f5f7fa';
export const themeDark = '#0f1c2e';

export const opengraph_default = '/assets/images/og/inosc-opengraph-default.jpg';
export const opengraph_default_alt =
  'INOSC logo and the words “Open Science & Scholarship Communities worldwide” on a navy background.';

export const blog = {
  name: 'INOSC News',
  description: 'News from the International Network of Open Science & Scholarship Communities.',
  feedLinks: [
    {
      title: 'Atom Feed',
      url: '/feed.xml',
      type: 'application/atom+xml'
    },
    {
      title: 'JSON Feed',
      url: '/feed.json',
      type: 'application/json'
    }
  ],
  paginationLabel: 'INOSC News pagination',
  paginationPage: 'Page',
  paginationPrevious: 'Previous',
  paginationNext: 'Next',
  paginationNumbers: true
};

export const navigation = {
  navLabel: 'Menu',
  ariaTop: 'Main',
  ariaBottom: 'Complementary',
  ariaPlatforms: 'Platforms',
  drawerNav: true,
  subMenu: true
};

export const themeSwitch = {
  title: 'Theme',
  light: 'light',
  dark: 'dark'
};

export const tests = {
  pa11y: {
    customPaths: [],
    globalIgnore: []
  }
};

export const easteregg = false;
