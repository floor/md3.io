// The group turns the microphone, the camera and the raised hand on and off; the red button leaves the call.
export function joinCall(app, signal) {
  const controls = app.querySelector('[data-on-call]'), leave = controls.querySelector('m-icon-button'), rejoin = app.querySelector('[data-rejoin]');
  const [camera, off] = app.querySelectorAll('[data-state]'), said = app.querySelector('[data-said]'), clock = app.querySelector('[data-lasted]');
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
    rejoin.hidden = joined;
    say();
    if (!joined) said.textContent = 'You left the call';
  };
  controls.querySelector('m-button-group').addEventListener('change', (event) => {
    on = event.detail.value;
    camera.hidden = !on.includes('camera');
    off.hidden = !camera.hidden;
    say();
  }, { signal });
  leave.addEventListener('click', () => {
    join(false);
    rejoin.focus({ preventScroll: true });
  }, { signal });
  rejoin.addEventListener('click', () => {
    join(true);
    leave.focus({ preventScroll: true });
  }, { signal });
  signal?.addEventListener('abort', () => clearInterval(timer));
  join(true);
}
