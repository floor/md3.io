export const parts = { field: '[data-photo-info] m-text-field', caption: '[data-photo-caption]' };

// The caption, on the photo's page as it is typed in the sheet.
export function captionPhoto({ field, caption }) {
  field.on('input', () => { caption.textContent = field.getValue(); });
}
