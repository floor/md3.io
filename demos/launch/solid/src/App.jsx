import { createEffect, createSignal, For, Show } from 'solid-js';
import {
  AppBar, Button, Card, Carousel, CarouselItem, Chip, Chips, FabMenu, FabMenuItem, IconButton,
  LoadingIndicator, Menu, MenuItem, NavigationRail, NavigationRailItem, Snackbar,
} from 'material/solid';
import { areas, icons, nights, places, seeds, shown } from './data.js';
import { applyTheme } from './theme.js';

export default function App() {
  const [seed, setSeed] = createSignal('violet');
  const [dark, setDark] = createSignal(false);
  const [view, setView] = createSignal('explore');
  const [area, setArea] = createSignal('coast');
  const [sort, setSort] = createSignal('');
  const [trip, setTrip] = createSignal([]);
  const [loading, setLoading] = createSignal(false);
  const list = () => shown(view(), area(), trip(), sort());
  let lastAdded = [];
  let snackbar;
  let hero;

  createEffect(() => applyTheme(seeds.find((s) => s.id === seed()).color, dark()));

  function add(ids) {
    const added = ids.filter((id) => !trip().includes(id));
    if (!added.length) return;
    lastAdded = added;
    setTrip([...trip(), ...added]);
    const name = places.find((p) => p.id === added[0]).name;
    snackbar.setAttribute('message', added.length > 1 ? `${added.length} places added` : `${name} added to your trip`);
    snackbar.show();
  }

  const remove = (ids) => setTrip(trip().filter((id) => !ids.includes(id)));

  function surprise() {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      const open = places.filter((p) => !trip().includes(p.id));
      const place = open[Math.floor(Math.random() * open.length)];
      if (!place) return;
      setView('explore');
      setArea(place.area);
      add([place.id]);
      hero.goTo(places.indexOf(place));
    }, 1200);
  }

  function action(value) {
    if (value === 'surprise') surprise();
    if (value === 'all') add(list().map((p) => p.id));
    if (value === 'clear') setTrip([]);
  }

  return (
    <div class="app">
      <div class="rail">
        <NavigationRail value={view()} no-toggle aria-label="Sections" onChange={(e) => setView(e.detail.value)}>
          <NavigationRailItem value="explore" label="Explore" icon={icons.explore} />
          <NavigationRailItem value="trip" label="My trip" icon={icons.trip} badge={trip().length ? String(trip().length) : undefined} />
        </NavigationRail>
      </div>
      <div class="page">
        <AppBar
          headline="Trip planner"
          trailing={
            <>
              <For each={seeds}>
                {(s) => (
                  <IconButton toggle variant="outlined" icon={s.icon} aria-label={`${s.name} theme`}
                    selected={seed() === s.id} onClick={() => setSeed(s.id)} />
                )}
              </For>
              <IconButton toggle icon={dark() ? icons.light : icons.dark} aria-label="Dark theme" onClick={() => setDark(!dark())} />
              <IconButton id="more" icon={icons.more} aria-label="More" />
            </>
          }
        />
        <main>
          <Carousel ref={(el) => (hero = el)} variant="hero" padding="0" aria-label="Destinations">
            <For each={places}>
              {(p) => <CarouselItem value={p.id} src={p.image} alt={p.name} title={p.name} description={nights(p)} />}
            </For>
          </Carousel>
          <Show when={view() === 'explore'}>
            <Chips selection="single" selection-required value={area()} aria-label="Area"
              onChange={(e) => setArea([e.detail.value].flat()[0])}>
              <For each={areas}>{(a) => <Chip value={a.id} label={a.name} variant="filter" />}</For>
            </Chips>
          </Show>
          <div class="cards">
            <For each={list()}>
              {(p) => {
                const added = () => trip().includes(p.id);
                return (
                  <Card variant="filled" headline={p.name} subhead={nights(p)}
                    media={<img src={p.image} alt="" />}
                    actions={
                      <Button variant="tonal" toggle selected={added()} onClick={() => (added() ? remove([p.id]) : add([p.id]))}>
                        {added() ? 'Added' : 'Add to trip'}
                      </Button>
                    }
                  />
                );
              }}
            </For>
          </div>
          <Show when={!list().length}><p>No stops yet. Add one from Explore.</p></Show>
        </main>
      </div>
      <Menu anchor="more" onSelect={(e) => (e.detail.value === 'violet' ? setSeed('violet') : setSort(e.detail.value))}>
        <MenuItem value="price" label="Sort by price" />
        <MenuItem value="name" label="Sort by name" />
        <MenuItem value="violet" label="Reset theme" />
      </Menu>
      <FabMenu icon={icons.add} presentation="list" placement="bottom-end" aria-label="Trip actions"
        onSelect={(e) => action(e.detail.value)}>
        <FabMenuItem value="surprise" label="Surprise me" icon={icons.surprise} />
        <FabMenuItem value="all" label="Add all shown" icon={icons.add} />
        <FabMenuItem value="clear" label="Clear trip" icon={icons.clear} />
      </FabMenu>
      <Show when={loading()}><LoadingIndicator class="loading" contained aria-label="Picking a place" /></Show>
      <Snackbar ref={(el) => (snackbar = el)} action="Undo" onAction={() => remove(lastAdded)} />
    </div>
  );
}
