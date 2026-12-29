export const parts = { way: '[data-way]', left: '[data-left]', far: '[data-far]', said: '[data-said]', ready: '[data-state="ready"]', walking: '[data-state="walking"]', start: 'm-split-button', end: '[data-state="walking"] m-button' };

// Start walks the way and tells each turn; the menu shows it first, or waits until you leave. The steps stand for your own positions.
export function walkThere({ way, left, far, said, ready, walking, start, end }) {
  const path = way.querySelector('path'), here = way.querySelector('circle'), length = path.getTotalLength();
  const turns = [[0, 'From Campo de’ Fiori to the river'], [0.34, 'Left on Via Giulia'], [0.65, 'Right over Ponte Sisto'], [0.81, 'Across Piazza Trilussa']];
  let timer = 0;

  // Where you are on the way: what is behind you is no longer drawn.
  const stand = (share) => {
    const { x, y } = path.getPointAtLength(length * share), rest = 1 - share;
    here.setAttribute('cx', x);
    here.setAttribute('cy', y);
    path.style.strokeDasharray = length;
    path.style.strokeDashoffset = -length * share;
    left.textContent = `${Math.ceil(9 * rest)} min`;
    far.textContent = `${Math.round(70 * rest) * 10} m`;
  };
  const say = (text) => {
    if (said.textContent !== text) said.textContent = text;
  };
  const stop = (text, share = 0) => {
    clearInterval(timer);
    stand(share);
    ready.hidden = false;
    walking.hidden = true;
    say(text);
  };
  const planned = 'On foot, over Ponte Sisto';
  const walk = (seconds, arrive) => {
    let share = 0;
    ready.hidden = true;
    walking.hidden = false;
    clearInterval(timer);
    const step = () => {
      stand(share);
      say(turns.findLast(([from]) => share >= from)[1]);
      if (share === 1) return arrive();
      share = Math.min(1, share + 0.05 / seconds);
    };
    timer = setInterval(step, 50);
    step();
  };

  start.on('click', () => {
    walk(20, () => stop('You are there. Enjoy your dinner', 1));
    end.element.focus({ preventScroll: true });
  });
  start.on('select', ({ value }) => {
    if (value === 'preview') walk(6, () => stop(planned));
    else stop('We will tell you at 18:50');
  });
  end.on('click', () => {
    stop(planned);
    start.element.querySelector('button').focus({ preventScroll: true });
  });
}
