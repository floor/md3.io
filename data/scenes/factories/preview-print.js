export const parts = { settings: 'm-select*', page: '[data-page]', print: '[data-print]' };

// The page shows each choice, and the button says what the printer does.
export function previewPrint({ settings, page, print }) {
  const [printer, paper, color, layout] = settings;
  const toFile = () => printer.getValue() === 'pdf';
  for (const setting of settings) {
    setting.on('change', () => {
      page.dataset.paper = paper.getValue();
      page.dataset.color = color.getValue();
      page.dataset.layout = layout.getValue();
      page.ariaLabel = `Preview: ${[paper, layout, color].map((choice) => choice.getText()).join(', ')}`;
      print.setText(toFile() ? 'Save' : 'Print');
    });
  }
  print.on('click', () => print.setText(toFile() ? 'Saved' : 'Sent'));
}
