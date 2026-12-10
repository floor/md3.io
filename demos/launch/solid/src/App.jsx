import { createEffect, createSignal } from 'solid-js';
import { AppBar, Button, Card, Switch, TextField } from 'material/solid';
import { applyTheme } from './theme.js';

export default function App() {
  const [dark, setDark] = createSignal(false);
  const [name, setName] = createSignal('');
  const [saved, setSaved] = createSignal('');

  createEffect(() => applyTheme(dark()));

  return (
    <>
      <AppBar headline="material + Solid" />
      <main>
        <TextField label="Your name" value={name()} onInput={(e) => setName(e.target.value)} />
        <Switch label="Dark theme" checked={dark()} onChange={(e) => setDark(e.target.checked)} />
        <div class="actions">
          <Button variant="filled" onClick={() => setSaved(name())}>Save</Button>
          <Button variant="outlined" onClick={() => { setName(''); setSaved(''); }}>Clear</Button>
        </div>
        <Card variant="outlined" headline="Profile">
          {saved() ? `Hello, ${saved()}.` : 'Type your name and press Save.'}
        </Card>
      </main>
    </>
  );
}
