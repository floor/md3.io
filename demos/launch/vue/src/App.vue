<script setup>
import { computed, ref, watchEffect } from 'vue';
import {
  MAppBar, MButton, MCard, MCarousel, MCarouselItem, MChip, MChips, MFabMenu, MFabMenuItem, MIconButton,
  MLoadingIndicator, MMenu, MMenuItem, MNavigationRail, MNavigationRailItem, MSnackbar,
} from 'material/vue';
import { areas, icons, nights, places, seeds, shown } from './data.js';
import { applyTheme } from './theme.js';

const seed = ref('violet');
const dark = ref(false);
const view = ref('explore');
const area = ref('coast');
const sort = ref('');
const trip = ref([]);
const loading = ref(false);
const snackbar = ref(null);
const hero = ref(null);
const list = computed(() => shown(view.value, area.value, trip.value, sort.value));
let lastAdded = [];

watchEffect(() => applyTheme(seeds.find((s) => s.id === seed.value).color, dark.value));

function add(ids) {
  const added = ids.filter((id) => !trip.value.includes(id));
  if (!added.length) return;
  lastAdded = added;
  trip.value = [...trip.value, ...added];
  const name = places.find((p) => p.id === added[0]).name;
  const bar = snackbar.value.element;
  bar.setAttribute('message', added.length > 1 ? `${added.length} places added` : `${name} added to your trip`);
  bar.show();
}

function remove(ids) {
  trip.value = trip.value.filter((id) => !ids.includes(id));
}

function surprise() {
  loading.value = true;
  setTimeout(() => {
    loading.value = false;
    const open = places.filter((p) => !trip.value.includes(p.id));
    const place = open[Math.floor(Math.random() * open.length)];
    if (!place) return;
    view.value = 'explore';
    area.value = place.area;
    add([place.id]);
    hero.value.element.goTo(places.indexOf(place));
  }, 1200);
}

function action(value) {
  if (value === 'surprise') surprise();
  if (value === 'all') add(list.value.map((p) => p.id));
  if (value === 'clear') trip.value = [];
}

function choose(value) {
  if (value === 'violet') seed.value = 'violet';
  else sort.value = value;
}
</script>

<template>
  <div class="app">
    <div class="rail">
      <MNavigationRail :model-value="view" :no-toggle="true" aria-label="Sections" @change="view = $event.detail.value">
        <MNavigationRailItem value="explore" label="Explore" :icon="icons.explore" />
        <MNavigationRailItem value="trip" label="My trip" :icon="icons.trip" :badge="trip.length ? String(trip.length) : undefined" />
      </MNavigationRail>
    </div>
    <div class="page">
      <MAppBar headline="Trip planner">
        <template #trailing>
          <MIconButton v-for="s in seeds" :key="s.id" :toggle="true" variant="outlined" :icon="s.icon"
            :aria-label="`${s.name} theme`" :selected="seed === s.id" @click="seed = s.id" />
          <MIconButton :toggle="true" :icon="dark ? icons.light : icons.dark" aria-label="Dark theme" @click="dark = !dark" />
          <MIconButton id="more" :icon="icons.more" aria-label="More" />
        </template>
      </MAppBar>
      <main>
        <MCarousel ref="hero" variant="hero" padding="0" aria-label="Destinations">
          <MCarouselItem v-for="p in places" :key="p.id" :value="p.id" :src="p.image" :alt="p.name" :title="p.name" :description="nights(p)" />
        </MCarousel>
        <MChips v-if="view === 'explore'" selection="single" :selection-required="true" :model-value="area"
          aria-label="Area" @change="area = [$event.detail.value].flat()[0]">
          <MChip v-for="a in areas" :key="a.id" :value="a.id" :label="a.name" variant="filter" />
        </MChips>
        <div class="cards">
          <MCard v-for="p in list" :key="p.id" variant="filled" :headline="p.name" :subhead="nights(p)">
            <template #media><img :src="p.image" alt="" /></template>
            <template #actions>
              <MButton variant="tonal" :toggle="true" :selected="trip.includes(p.id)"
                @click="trip.includes(p.id) ? remove([p.id]) : add([p.id])">
                {{ trip.includes(p.id) ? 'Added' : 'Add to trip' }}
              </MButton>
            </template>
          </MCard>
        </div>
        <p v-if="!list.length">No stops yet. Add one from Explore.</p>
      </main>
    </div>
    <MMenu anchor="more" @select="choose($event.detail.value)">
      <MMenuItem value="price" label="Sort by price" />
      <MMenuItem value="name" label="Sort by name" />
      <MMenuItem value="violet" label="Reset theme" />
    </MMenu>
    <MFabMenu :icon="icons.add" presentation="list" placement="bottom-end" aria-label="Trip actions"
      @select="action($event.detail.value)">
      <MFabMenuItem value="surprise" label="Surprise me" :icon="icons.surprise" />
      <MFabMenuItem value="all" label="Add all shown" :icon="icons.add" />
      <MFabMenuItem value="clear" label="Clear trip" :icon="icons.clear" />
    </MFabMenu>
    <MLoadingIndicator v-if="loading" class="loading" :contained="true" aria-label="Picking a place" />
    <MSnackbar ref="snackbar" action="Undo" @action="remove(lastAdded)" />
  </div>
</template>
