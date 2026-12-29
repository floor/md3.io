export const parts = { density: 'm-radios', times: '[data-mail-settings] m-checkbox', list: 'm-list' };

// Each density shows less of a message; the times come and go.
export function settleMail({ density, times, list }) {
  const mails = list.getAllItems().map((item) => ({ ...item }));
  const show = () => {
    const chosen = density.getValue();
    list.getAllItems().forEach((item, index) => {
      const { leading, supportingText, trailing } = mails[index];
      item.leading = chosen === 'default' ? leading : undefined;
      item.supportingText = chosen === 'compact' ? undefined : supportingText;
      item.trailing = times.isChecked() ? trailing : undefined;
    });
    list.refresh();
  };
  density.on('change', show);
  times.on('change', show);
}
