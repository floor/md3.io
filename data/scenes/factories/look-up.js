export const parts = { photos: '[data-look]*', found: '[data-found]', says: '[data-says]', states: '[data-state]*', cancel: '[data-does="cancel"]', other: '[data-does="other"]', start: '[data-does="start"]' };

// Says what is on a photo, the indicator over it until the answer comes. The pause stands for your own request.
export function lookUp({ photos, found, says, states, cancel, other, start }) {
  let search = 0, at = 0;
  const say = (state, name, about) => {
    const held = states.some((part) => part.contains(document.activeElement));
    found.textContent = name;
    says.textContent = about;
    for (const part of states) part.hidden = part.dataset.state !== state;
    // The button that takes the place of the one pressed takes its focus.
    if (held) states.find((part) => !part.hidden && part.querySelector('button')).querySelector('button').focus();
  };
  const look = () => {
    photos.forEach((photo, index) => { photo.hidden = index !== at; });
    say('wait', 'Looking at your photo', 'It takes a moment');
    search = setTimeout(() => say('done', photos[at].dataset.look, photos[at].dataset.about), 3200);
  };
  cancel.on('click', () => {
    clearTimeout(search);
    say('off', 'Not looked up', 'Your photo is still here');
  });
  start.on('click', look);
  other.on('click', () => {
    at = (at + 1) % photos.length;
    look();
  });
  look();
}
