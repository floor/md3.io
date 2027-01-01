export const parts = { list: 'm-list', bar: '[data-way-bar]', play: '[data-way-play]', way: '[data-way]' };

// Walk follows the way, and the list marks the step you are at; a step pressed takes you there. The timer stands for your own position.
export function followWay({ list, bar, play, way }) {
  const path = way.querySelector('path'), here = way.querySelector('circle'), length = path.getTotalLength();
  let share = 0, timer = 0;
  // Where you are on the way: what is behind you is no longer drawn.
  const stand = (next) => {
    share = next;
    const { x, y } = path.getPointAtLength(length * share);
    here.setAttribute('cx', x);
    here.setAttribute('cy', y);
    path.style.strokeDasharray = length;
    path.style.strokeDashoffset = -length * share;
    bar.setTitle(share < 1 ? `${Math.ceil(9 * (1 - share))} min, ${Math.ceil(70 * (1 - share)) * 10} m` : 'You are there');
    list.setSelection([steps.findLast(({ at }) => share >= at).id]);
  };
  const walk = () => {
    stand(Math.min(1, share + 0.002));
    if (share < 1) return;
    clearInterval(timer);
    play.deselect();
  };
  play.on('change', ({ selected }) => {
    clearInterval(timer);
    if (!selected) return;
    if (share === 1) stand(0);
    timer = setInterval(walk, 40);
  });
  list.on('select', (event) => {
    event.preventDefault();
    stand(steps.find(({ id }) => id === event.item.id).at);
  });
  stand(0);
}
