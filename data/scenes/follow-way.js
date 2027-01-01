import steps from '../../assets/playground/walk.json';

// Walk follows the way, and the list marks the step you are at; a step pressed takes you there. The timer stands for your own position.
export function followWay(app, signal) {
  const list = app.querySelector('m-list'), bar = app.querySelector('[data-way-bar]'), play = app.querySelector('[data-way-play]');
  const path = app.querySelector('[data-way] path'), here = app.querySelector('[data-way] circle'), length = path.getTotalLength();
  let share = 0, timer = 0;
  // Where you are on the way: what is behind you is no longer drawn.
  const stand = (next) => {
    share = next;
    const { x, y } = path.getPointAtLength(length * share);
    here.setAttribute('cx', x);
    here.setAttribute('cy', y);
    path.style.strokeDasharray = length;
    path.style.strokeDashoffset = -length * share;
    bar.setAttribute('headline', share < 1 ? `${Math.ceil(9 * (1 - share))} min, ${Math.ceil(70 * (1 - share)) * 10} m` : 'You are there');
    list.value = steps.findLast(({ at }) => share >= at).id;
  };
  const walk = () => {
    stand(Math.min(1, share + 0.002));
    if (share < 1) return;
    clearInterval(timer);
    play.selected = false;
  };
  play.addEventListener('change', (event) => {
    clearInterval(timer);
    if (!event.detail.selected) return;
    if (share === 1) stand(0);
    timer = setInterval(walk, 40);
  }, { signal });
  list.addEventListener('change', (event) => stand(steps.find(({ id }) => id === event.detail?.value)?.at ?? share), { signal });
  signal?.addEventListener('abort', () => clearInterval(timer));
  stand(0);
}
