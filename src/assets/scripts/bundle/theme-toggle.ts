export {};

type Theme = 'light' | 'dark';

const storageKey = 'theme-preference';
const themeColors = {
  dark: '{{ meta.themeLight }}',
  light: '{{ meta.themeDark }}'
};

const theme: {value: Theme} = {
  value: getColorPreference()
};

window.onload = () => {
  const lightThemeToggle = document.querySelector<HTMLButtonElement>('#light-theme-toggle');
  const darkThemeToggle = document.querySelector<HTMLButtonElement>('#dark-theme-toggle');
  const switcher = document.querySelector('[data-theme-switcher]');

  if (!switcher || !lightThemeToggle || !darkThemeToggle) {
    return;
  }

  reflectPreference();
  updateMetaThemeColor();

  lightThemeToggle.addEventListener('click', () => onClick('light'));
  darkThemeToggle.addEventListener('click', () => onClick('dark'));

  lightThemeToggle.setAttribute('aria-pressed', String(theme.value === 'light'));
  darkThemeToggle.setAttribute('aria-pressed', String(theme.value === 'dark'));
};

// sync with system changes
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', ({matches: isDark}) => {
  theme.value = isDark ? 'dark' : 'light';
  setPreference();
  updateMetaThemeColor();
});

function onClick(themeValue: Theme): void {
  document
    .querySelector<HTMLButtonElement>('#light-theme-toggle')
    ?.setAttribute('aria-pressed', String(themeValue === 'light'));
  document
    .querySelector<HTMLButtonElement>('#dark-theme-toggle')
    ?.setAttribute('aria-pressed', String(themeValue === 'dark'));
  setPreference();
  updateMetaThemeColor();
}

function getColorPreference(): Theme {
  const storedPreference = localStorage.getItem(storageKey);
  if (storedPreference === 'light' || storedPreference === 'dark') {
    return storedPreference;
  } else {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
}

function setPreference(): void {
  localStorage.setItem(storageKey, theme.value);
  reflectPreference();
  updateMetaThemeColor();
}

function reflectPreference(): void {
  document.firstElementChild?.setAttribute('data-theme', theme.value);
}

function updateMetaThemeColor(): void {
  const metaThemeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!metaThemeColor) return;
  const newColor = theme.value === 'dark' ? themeColors.dark : themeColors.light;
  metaThemeColor.setAttribute('content', newColor);
}

// set early so no page flashes / CSS is made aware
reflectPreference();
