import { useEffect, useState } from 'react';
import { AppBar, Button, Card, Switch, TextField } from 'material/react';
import { applyTheme } from './theme.js';

export default function App() {
  const [dark, setDark] = useState(false);
  const [name, setName] = useState('');
  const [saved, setSaved] = useState('');

  useEffect(() => applyTheme(dark), [dark]);

  return (
    <>
      <AppBar headline="material + React" />
      <main>
        <TextField label="Your name" value={name} onInput={(e) => setName(e.target.value)} />
        <Switch label="Dark theme" checked={dark} onChange={(e) => setDark(e.target.checked)} />
        <div className="actions">
          <Button variant="filled" onClick={() => setSaved(name)}>Save</Button>
          <Button variant="outlined" onClick={() => { setName(''); setSaved(''); }}>Clear</Button>
        </div>
        <Card variant="outlined" headline="Profile">
          {saved ? `Hello, ${saved}.` : 'Type your name and press Save.'}
        </Card>
      </main>
    </>
  );
}
