<script>
  import { AppBar, Button, Card, Switch, TextField } from 'material/svelte';
  import { applyTheme } from './theme.js';

  let dark = $state(false);
  let name = $state('');
  let saved = $state('');

  $effect(() => applyTheme(dark));

  function clear() {
    name = '';
    saved = '';
  }
</script>

<AppBar headline="material + Svelte" />
<main>
  <TextField label="Your name" bind:value={name} />
  <Switch label="Dark theme" bind:checked={dark} />
  <div class="actions">
    <Button variant="filled" onclick={() => (saved = name)}>Save</Button>
    <Button variant="outlined" onclick={clear}>Clear</Button>
  </div>
  <Card variant="outlined" headline="Profile">
    {saved ? `Hello, ${saved}.` : 'Type your name and press Save.'}
  </Card>
</main>
