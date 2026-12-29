// Each switch acts at once: airplane mode turns the connections off, and back on after it; Dark theme turns the page dark.
export function switchSettings(app, signal) {
  const [wifi, bluetooth, airplane, dark, quiet] = app.querySelectorAll('m-switch');
  const connections = [wifi, bluetooth];
  const says = [[wifi, 'Home network', 'Off'], [bluetooth, 'Headphones, 82%', 'Off'], [airplane, 'No calls, no networks', 'Calls and networks are on'], [quiet, 'Only alarms ring', 'Calls and messages ring']];
  let before = connections.map((one) => one.checked);
  app.addEventListener('change', (event) => {
    if (event.target === airplane) {
      if (airplane.checked) before = connections.map((one) => one.checked);
      connections.forEach((one, index) => { one.checked = !airplane.checked && before[index]; });
    }
    if (event.target === dark) document.documentElement.classList.toggle('dark-theme', dark.checked);
    for (const [one, on, off] of says) {
      one.setAttribute('supporting-text', one.checked ? on : airplane.checked && connections.includes(one) ? 'Airplane mode is on' : off);
    }
  }, { signal });
}
