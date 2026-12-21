const bylawsUrl =
  'https://zenodo.org/records/17721891/files/Governance%20Structure%20INOSC%20v1.2.pdf?download=1';

export default {
  top: [
    {text: 'Home', url: '/'},
    {text: 'News', url: '/inosc-news/'},
    {text: 'Events', url: '/events/'},
    {text: 'OSCs', url: '/oscww/'},
    {
      text: 'About',
      url: '/vision-mission/',
      submenu: [
        {text: 'Vision & Mission', url: '/vision-mission/'},
        {text: 'INOSC Board', url: '/inosc-board/'},
        {text: 'Code of conduct', url: '/code-of-conduct/'},
        {text: 'Bylaws INOSC', url: bylawsUrl, external: true}
      ]
    },
    {text: 'Start your own OSC', url: '/start-your-own-osc/'},
    {text: 'Contact', url: '/contact/'}
  ],
  bottom: [
    {text: 'Code of conduct', url: '/code-of-conduct/'},
    {text: 'Privacy statement', url: '/inosc-privacy-statement/'},
    {text: 'Terms & conditions', url: '/inosc-terms-and-conditions/'},
    {text: 'Bylaws INOSC', url: bylawsUrl, external: true}
  ]
};
