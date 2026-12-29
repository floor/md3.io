export const parts = { switches: 'm-switch*' };

// Each switch acts at once: airplane mode turns the connections off, and back on after it; Dark theme turns the page dark.
export function switchSettings({ switches }) {
  const [wifi, bluetooth, airplane, dark, quiet] = switches, connections = [wifi, bluetooth];
  const says = [[wifi, 'Home network', 'Off'], [bluetooth, 'Headphones, 82%', 'Off'], [airplane, 'No calls, no networks', 'Calls and networks are on'], [quiet, 'Only alarms ring', 'Calls and messages ring']];
  let before = [true, true];
  const say = () => {
    for (const [one, on, off] of says) {
      one.setSupportingText(one.isChecked() ? on : airplane.isChecked() && connections.includes(one) ? 'Airplane mode is on' : off);
    }
  };
  airplane.on('change', () => {
    if (airplane.isChecked()) before = connections.map((one) => one.isChecked());
    connections.forEach((one, index) => one.setValue(!airplane.isChecked() && before[index]));
    say();
  });
  dark.on('change', () => document.documentElement.classList.toggle('dark-theme', dark.isChecked()));
  for (const one of [...connections, quiet]) one.on('change', say);
}
