// The snackbar's Overview values: the browser shows them (src/client/catalog/snackbar.ts), the server writes
// their code from them (src/server/component-properties.ts).
import type { SnackbarConfig } from 'material/components/snackbar';

// The Overview's sections and glance (component-properties.ts): material shows one snackbar at a time and
// queues the others, so each figure is its real snackbar made visible in place, never shown: it keeps its
// action and close button, and the queue never holds it back.
export const SNACKBAR_PROPERTIES: Record<string, SnackbarConfig> = {
  glance: { message: 'Email archived', action: 'Undo' },
  'content-hero': { message: 'Photo saved to your album', action: 'View' },
  'content-message': { message: 'Photo saved' },
  'content-action': { message: 'Email archived', action: 'Undo' },
  'content-close': { message: 'Connected to Wi-Fi', dismissible: true, closeLabel: 'Dismiss' },
  'close-default': { message: 'Connected to Wi-Fi', dismissible: true, closeLabel: 'Dismiss' },
  'close-compact': { message: 'Connected to Wi-Fi', dismissible: true, closeLabel: 'Dismiss', compactClose: true },
  'content-long': { message: 'Couldn’t send the photo. It will be sent when you’re back online.', action: 'Retry', dismissible: true, closeLabel: 'Dismiss' },
};
