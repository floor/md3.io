<script>
  import {
    AppBar, Button, Card, Carousel, CarouselItem, Chip, Chips, FabMenu, FabMenuItem, IconButton,
    LoadingIndicator, Menu, MenuItem, NavigationRail, NavigationRailItem, Snackbar,
  } from 'material/svelte';
  import { areas, icons, nights, places, seeds, shown } from './data.js';
  import { applyTheme } from './theme.js';

  let seed = $state('violet');
  let dark = $state(false);
  let view = $state('explore');
  let area = $state('coast');
  let sort = $state('');
  let trip = $state([]);
  let loading = $state(false);
  let snackbar;
  let hero;
  let lastAdded = [];
  let list = $derived(shown(view, area, trip, sort));

  $effect(() => applyTheme(seeds.find((s) => s.id === seed).color, dark));

  function add(ids) {
    const added = ids.filter((id) => !trip.includes(id));
    if (!added.length) return;
    lastAdded = added;
    trip = [...trip, ...added];
    const name = places.find((p) => p.id === added[0]).name;
    snackbar.element.setAttribute('message', added.length > 1 ? `${added.length} places added` : `${name} added to your trip`);
    snackbar.element.show();
  }

  function remove(ids) {
    trip = trip.filter((id) => !ids.includes(id));
  }

  function surprise() {
    loading = true;
    setTimeout(() => {
      loading = false;
      const open = places.filter((p) => !trip.includes(p.id));
      const place = open[Math.floor(Math.random() * open.length)];
      if (!place) return;
      view = 'explore';
      area = place.area;
      add([place.id]);
      hero.element.goTo(places.indexOf(place));
    }, 1200);
  }

  function action(value) {
    if (value === 'surprise') surprise();
    if (value === 'all') add(list.map((p) => p.id));
    if (value === 'clear') trip = [];
  }

  function choose(value) {
    if (value === 'violet') seed = 'violet';
    else sort = value;
  }
</script>

<div class="app">
  <div class="rail">
    <NavigationRail value={view} no-toggle={true} aria-label="Sections" onchange={(e) => (view = e.detail.value)}>
      <NavigationRailItem value="explore" label="Explore" icon={icons.explore} />
      <NavigationRailItem value="trip" label="My trip" icon={icons.trip} badge={trip.length ? String(trip.length) : undefined} />
    </NavigationRail>
  </div>
  <div class="page">
    <AppBar headline="Trip planner">
      {#snippet trailing()}
        {#each seeds as s (s.id)}
          <IconButton toggle={true} variant="outlined" icon={s.icon} aria-label={`${s.name} theme`}
            selected={seed === s.id} onclick={() => (seed = s.id)} />
        {/each}
        <IconButton toggle={true} icon={dark ? icons.light : icons.dark} aria-label="Dark theme" onclick={() => (dark = !dark)} />
        <IconButton id="more" icon={icons.more} aria-label="More" />
      {/snippet}
    </AppBar>
    <main>
      <Carousel bind:this={hero} variant="hero" padding="0" aria-label="Destinations">
        {#each places as p (p.id)}
          <CarouselItem value={p.id} src={p.image} alt={p.name} title={p.name} description={nights(p)} />
        {/each}
      </Carousel>
      {#if view === 'explore'}
        <Chips selection="single" selection-required={true} value={area} aria-label="Area"
          onchange={(e) => (area = [e.detail.value].flat()[0])}>
          {#each areas as a (a.id)}
            <Chip value={a.id} label={a.name} variant="filter" />
          {/each}
        </Chips>
      {/if}
      <div class="cards">
        {#each list as p (p.id)}
          <Card variant="filled" headline={p.name} subhead={nights(p)}>
            {#snippet media()}<img src={p.image} alt="" />{/snippet}
            {#snippet actions()}
              <Button variant="tonal" toggle={true} selected={trip.includes(p.id)}
                onclick={() => (trip.includes(p.id) ? remove([p.id]) : add([p.id]))}>
                {trip.includes(p.id) ? 'Added' : 'Add to trip'}
              </Button>
            {/snippet}
          </Card>
        {/each}
      </div>
      {#if !list.length}<p>No stops yet. Add one from Explore.</p>{/if}
    </main>
  </div>
  <Menu anchor="more" onselect={(e) => choose(e.detail.value)}>
    <MenuItem value="price" label="Sort by price" />
    <MenuItem value="name" label="Sort by name" />
    <MenuItem value="violet" label="Reset theme" />
  </Menu>
  <FabMenu icon={icons.add} presentation="list" placement="bottom-end" aria-label="Trip actions"
    onselect={(e) => action(e.detail.value)}>
    <FabMenuItem value="surprise" label="Surprise me" icon={icons.surprise} />
    <FabMenuItem value="all" label="Add all shown" icon={icons.add} />
    <FabMenuItem value="clear" label="Clear trip" icon={icons.clear} />
  </FabMenu>
  {#if loading}<LoadingIndicator class="loading" contained={true} aria-label="Picking a place" />{/if}
  <Snackbar bind:this={snackbar} action="Undo" onaction={() => remove(lastAdded)} />
</div>
