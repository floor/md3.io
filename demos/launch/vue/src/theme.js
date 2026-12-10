import { applyScheme, createScheme } from 'material/theme';

const seed = '#6750A4';

export function applyTheme(dark) {
  applyScheme(createScheme(seed, { mode: dark ? 'dark' : 'light' }));
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}
