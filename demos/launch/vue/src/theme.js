import { applyScheme, createScheme, vibrant } from 'material/theme';

export function applyTheme(seed, dark) {
  const mode = dark ? 'dark' : 'light';
  applyScheme(createScheme(seed, { mode, variant: vibrant }));
  document.documentElement.style.colorScheme = mode;
}
