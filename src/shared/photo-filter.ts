/** A photo's adjustments (light and contrast from -100 to 100, warmth from 0 to 100) as a CSS filter: the slider's header, drawn by the server and as its sliders move. */
export const photoFilter = (light: number, contrast: number, warmth: number): string =>
  `brightness(${1 + light / 200}) contrast(${1 + contrast / 200}) sepia(${warmth / 160}) saturate(${1 + warmth / 200})`;
