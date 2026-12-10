<script setup>
import { ref, watchEffect } from 'vue';
import { MAppBar, MButton, MCard, MSwitch, MTextField } from 'material/vue';
import { applyTheme } from './theme.js';

const dark = ref(false);
const name = ref('');
const saved = ref('');

watchEffect(() => applyTheme(dark.value));

function clear() {
  name.value = '';
  saved.value = '';
}
</script>

<template>
  <MAppBar headline="material + Vue" />
  <main>
    <MTextField :model-value="name" label="Your name" @input="name = $event.target.value" />
    <MSwitch v-model="dark" label="Dark theme" />
    <div class="actions">
      <MButton variant="filled" @click="saved = name">Save</MButton>
      <MButton variant="outlined" @click="clear">Clear</MButton>
    </div>
    <MCard variant="outlined" headline="Profile">
      {{ saved ? `Hello, ${saved}.` : 'Type your name and press Save.' }}
    </MCard>
  </main>
</template>
