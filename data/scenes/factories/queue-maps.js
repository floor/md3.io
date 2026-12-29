export const parts = { list: 'm-list', buttons: '[data-download]*', all: '[data-download-all]', snackbar: 'm-snackbar' };

// Each map tells when it is here: the messages wait for one another. The pause stands for your own download.
export function queueMaps({ list, buttons, all, snackbar }) {
  const maps = list.getAllItems(), asked = new Set(), ready = [];
  let shown = false;
  const next = () => {
    if (shown || !ready.length) return;
    shown = true;
    snackbar.setMessage(`${ready.shift()} is ready to use offline`);
    snackbar.show();
  };
  const download = (at, wait) => {
    const map = maps[at], size = map.supportingText;
    const say = (state) => {
      map.supportingText = `${size} · ${state}`;
      list.refresh();
    };
    asked.add(at);
    buttons[at].disable();
    say('Downloading');
    setTimeout(() => {
      say('On this phone');
      ready.push(map.headline);
      next();
    }, wait);
  };
  buttons.forEach((button, at) => button.on('click', () => download(at, 1500)));
  all.on('click', () => {
    [...maps.keys()].filter((at) => !asked.has(at)).forEach((at, index) => download(at, 1200 + index * 500));
  });
  snackbar.on('close', () => {
    shown = false;
    setTimeout(next, 200);
  });
}
