export const parts = { controls: '[data-on-call]', group: 'm-button-group', leave: '[data-on-call] m-icon-button', rejoin: '[data-rejoin]', camera: '[data-state="camera"]', off: '[data-state="off"]', said: '[data-said]', clock: '[data-lasted]' };

// The group turns the microphone, the camera and the raised hand on and off; the red button leaves the call.
export function joinCall({ controls, group, leave, rejoin, camera, off, said, clock }) {
  let seconds = 761, on = ['mic', 'camera'], timer;
  const say = () => { said.textContent = [!on.includes('mic') && 'You are muted', on.includes('hand') && 'Your hand is raised'].filter(Boolean).join(' · '); };
  const tick = () => {
    seconds += 1;
    clock.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  };
  const join = (joined) => {
    clearInterval(timer);
    if (joined) timer = setInterval(tick, 1000);
    controls.hidden = !joined;
    rejoin.element.hidden = joined;
    say();
    if (!joined) said.textContent = 'You left the call';
  };
  group.on('change', () => {
    on = group.getValue() ?? [];
    camera.hidden = !on.includes('camera');
    off.hidden = !camera.hidden;
    say();
  });
  leave.on('click', () => {
    join(false);
    rejoin.element.focus({ preventScroll: true });
  });
  rejoin.on('click', () => {
    join(true);
    leave.element.focus({ preventScroll: true });
  });
  join(true);
}
