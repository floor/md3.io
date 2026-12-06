/** The two public reference names, as requested for the Specs pages. */
export const guidelinesFullName = 'the Material Design 3 guidelines (m3.material.io)';
export const composeFullName = "Jetpack Compose Material 3, Google's own Material 3 library for Android";
/** Preserve the upstream records; expand their shorthand only when displaying their prose. */
export const referenceProse = (text: string) => text.replace(/\bCompose\b(?!\s+(?:Material 3|M3)\b)/g, 'Compose Material 3');
