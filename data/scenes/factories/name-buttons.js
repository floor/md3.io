export const parts = { buttons: 'm-icon-button*', tooltip: 'm-tooltip' };

// Every icon button says what it does: a plain tooltip each, with its label.
export function nameButtons({ buttons, tooltip }) {
  for (const { element } of buttons) {
    if (element !== tooltip.target) createTooltip({ text: element.ariaLabel, target: element, position: tooltip.getPosition() });
  }
}
