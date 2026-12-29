export const parts = { buttons: '[data-play]*' };

// One plays at a time, and its button shows what stops it.
export function playOne({ buttons }) {
  let playing;
  const set = (button, on) => {
    button.setIcon(on ? pauseCircleIcon : playCircleIcon);
    button.setAriaLabel(`${on ? 'Pause' : 'Play'} ${button.element.dataset.play}`);
  };
  for (const button of buttons) {
    button.on('click', () => {
      if (playing) set(playing, false);
      playing = playing === button ? undefined : button;
      if (playing) set(playing, true);
    });
  }
}
