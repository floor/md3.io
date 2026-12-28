import { useEffect, useRef, useState } from 'react';
import {
  AppBar, Button, Card, Carousel, CarouselItem, Chip, Chips, FabMenu, FabMenuItem, IconButton,
  LoadingIndicator, Menu, MenuItem, NavigationRail, NavigationRailItem, Snackbar,
} from 'material/react';
import { areas, icons, nights, places, seeds, shown } from './data.js';
import { applyTheme } from './theme.js';

export default function App() {
  const [seed, setSeed] = useState('violet');
  const [dark, setDark] = useState(false);
  const [view, setView] = useState('explore');
  const [area, setArea] = useState('coast');
  const [sort, setSort] = useState('');
  const [trip, setTrip] = useState([]);
  const [loading, setLoading] = useState(false);
  const tripNow = useRef(trip);
  const lastAdded = useRef([]);
  const snackbar = useRef(null);
  const hero = useRef(null);
  tripNow.current = trip;
  const list = shown(view, area, trip, sort);

  useEffect(() => applyTheme(seeds.find((s) => s.id === seed).color, dark), [seed, dark]);

  function add(ids) {
    const added = ids.filter((id) => !tripNow.current.includes(id));
    if (!added.length) return;
    lastAdded.current = added;
    setTrip([...tripNow.current, ...added]);
    const name = places.find((p) => p.id === added[0]).name;
    snackbar.current.setAttribute('message', added.length > 1 ? `${added.length} places added` : `${name} added to your trip`);
    snackbar.current.show();
  }

  const remove = (ids) => setTrip((current) => current.filter((id) => !ids.includes(id)));

  function surprise() {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      const open = places.filter((p) => !tripNow.current.includes(p.id));
      const place = open[Math.floor(Math.random() * open.length)];
      if (!place) return;
      setView('explore');
      setArea(place.area);
      add([place.id]);
      hero.current.goTo(places.indexOf(place));
    }, 1200);
  }

  function action(value) {
    if (value === 'surprise') surprise();
    if (value === 'all') add(list.map((p) => p.id));
    if (value === 'clear') setTrip([]);
  }

  return (
    <div className="app">
      <div className="rail">
        <NavigationRail value={view} no-toggle aria-label="Sections" onChange={(e) => setView(e.detail.value)}>
          <NavigationRailItem value="explore" label="Explore" icon={icons.explore} />
          <NavigationRailItem value="trip" label="My trip" icon={icons.trip} badge={trip.length ? String(trip.length) : undefined} />
        </NavigationRail>
      </div>
      <div className="page">
        <AppBar
          headline="Trip planner"
          trailing={
            <>
              {seeds.map((s) => (
                <IconButton key={s.id} toggle variant="outlined" icon={s.icon} aria-label={`${s.name} theme`}
                  selected={seed === s.id} onClick={() => setSeed(s.id)} />
              ))}
              <IconButton toggle icon={dark ? icons.light : icons.dark} aria-label="Dark theme" onClick={() => setDark(!dark)} />
              <IconButton id="more" icon={icons.more} aria-label="More" />
            </>
          }
        />
        <main>
          <Carousel ref={hero} variant="hero" padding="0" aria-label="Destinations">
            {places.map((p) => (
              <CarouselItem key={p.id} value={p.id} src={p.image} alt={p.name} title={p.name} description={nights(p)} />
            ))}
          </Carousel>
          {view === 'explore' && (
            <Chips selection="single" selection-required value={area} aria-label="Area"
              onChange={(e) => setArea([e.detail.value].flat()[0])}>
              {areas.map((a) => <Chip key={a.id} value={a.id} label={a.name} variant="filter" />)}
            </Chips>
          )}
          <div className="cards">
            {list.map((p) => {
              const added = trip.includes(p.id);
              return (
                <Card key={p.id} variant="filled" headline={p.name} subhead={nights(p)}
                  media={<img src={p.image} alt="" />}
                  actions={
                    <Button variant="tonal" toggle selected={added} onClick={() => (added ? remove([p.id]) : add([p.id]))}>
                      {added ? 'Added' : 'Add to trip'}
                    </Button>
                  }
                />
              );
            })}
          </div>
          {!list.length && <p>No stops yet. Add one from Explore.</p>}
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
      {loading && <LoadingIndicator className="loading" contained aria-label="Picking a place" />}
      <Snackbar ref={snackbar} action="Undo" onAction={() => remove(lastAdded.current)} />
    </div>
  );
}
