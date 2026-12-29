export const parts = { list: 'm-list', buttons: '[data-does="download"]*', first: 'm-progress' };

// Each episode comes down from its own row: a circle around the button, which stops it. The steps stand for your own download.
export function downloadEpisodes({ list, buttons, first }) {
  const episodes = list.getAllItems(), running = new Map(), here = new Set();
  const show = (at, icon, label, state = '') => {
    const { headline, length } = episodes[at];
    buttons[at].setIcon(icon);
    buttons[at].setAriaLabel(`${label} ${headline}`);
    episodes[at].supportingText = length + state;
    list.refresh();
  };
  const stop = (at) => {
    clearInterval(running.get(at)?.timer);
    running.get(at)?.circle.element.remove();
    running.delete(at);
  };
  const start = (at, circle) => {
    let value = circle.getValue();
    const timer = setInterval(() => {
      value = Math.min(100, value + 4);
      circle.setValue(value);
      if (value < 100) return;
      stop(at);
      here.add(at);
      show(at, deleteIcon, 'Remove', ' · Downloaded');
    }, 400);
    running.set(at, { circle, timer });
    show(at, closeIcon, 'Stop', ' · Downloading');
  };
  buttons.forEach((button, at) => button.on('click', () => {
    if (!running.has(at) && !here.has(at)) {
      const circle = createProgress({ variant: 'circular', size: 40, value: 0, ariaLabel: `Downloading ${episodes[at].headline}` });
      circle.element.style.gridArea = '1/1';
      button.element.before(circle.element);
      return start(at, circle);
    }
    stop(at);
    here.delete(at);
    show(at, downloadIcon, 'Download');
  }));
  start(0, first);
}
