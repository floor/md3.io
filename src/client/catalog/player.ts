// The music player of the icon button's At a glance (src/server/component-properties.ts): play and pause, the seek
// bar with its times, previous and next between its tracks, the heart kept per track, and the list of them where there is
// one (the tooltip page's). Nothing plays until asked.
import { symbols } from '../../shared/icons';
import { catalogPhoto } from './photo';

interface Track { title: string; artist: string; length: number; cover: string; alt: string }

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** Runs the player in a figure; returns its undo. */
export function player(root: HTMLElement): () => void {
  const tracks = JSON.parse(root.dataset.tracks!) as Track[];
  const part = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-player="${name}"]`)!;
  const [title, artist, time, total, cover] = ['title', 'artist', 'time', 'total', 'cover'].map(name => part(name));
  const slider = root.querySelector<HTMLElement & { value: number }>('m-slider')!;
  const queue = root.querySelector<HTMLElement & { value: string | null }>('[data-queue]');
  const [like, previous, play, next] = [...root.querySelectorAll<HTMLElement & { selected: boolean }>('m-icon-button')];
  const liked = tracks.map((_, index) => index === 0);
  let current = 0, seconds = Number(slider.getAttribute('value')), timer = 0;

  const showTime = () => { time!.textContent = clock(seconds); };
  const seek = (to: number) => { seconds = to; slider.value = to; showTime(); };
  const setPlaying = (playing: boolean) => {
    clearInterval(timer);
    timer = playing ? window.setInterval(() => {
      if (document.hidden) return;
      if (seconds + 1 >= tracks[current]!.length) show(current + 1); else seek(seconds + 1);
    }, 1000) : 0;
    play!.setAttribute('icon', playing ? symbols.pauseFill : symbols.playArrowFill);
    play!.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  };
  const show = (index: number) => {
    current = (index + tracks.length) % tracks.length;
    const track = tracks[current]!;
    title!.textContent = track.title;
    artist!.textContent = track.artist;
    total!.textContent = clock(track.length);
    const entry = catalogPhoto(track.cover);
    const img = cover as HTMLImageElement;
    if (entry) {
      const picture = img.closest('picture');
      picture?.querySelector<HTMLSourceElement>('source[type="image/avif"]')?.setAttribute('srcset', `${entry.avif1} 1x, ${entry.avif2} 2x`);
      picture?.querySelector<HTMLSourceElement>('source[type="image/webp"]')?.setAttribute('srcset', `${entry.webp1} 1x, ${entry.webp2} 2x`);
      img.src = entry.jpg1;
      img.srcset = `${entry.jpg1} 1x, ${entry.jpg2} 2x`;
    } else {
      img.src = track.cover;
      img.removeAttribute('srcset');
    }
    img.alt = track.alt;
    slider.setAttribute('max', String(track.length));
    like!.selected = liked[current]!;
    if (queue) queue.value = String(current);
    seek(0);
  };

  const listeners: [HTMLElement, string, (event: Event) => void][] = [
    [play!, 'click', () => setPlaying(!timer)],
    // As players do: back to the start first, then to the track before.
    [previous!, 'click', () => { if (seconds > 3) seek(0); else show(current - 1); }],
    [next!, 'click', () => show(current + 1)],
    [like!, 'change', event => { liked[current] = (event as CustomEvent<{ selected: boolean }>).detail.selected; }],
    [slider, 'input', event => { seconds = Number((event as CustomEvent<{ value: number }>).detail.value); showTime(); }],
  ];
  // A song is played as it is pressed; pressed again, from its start.
  if (queue) listeners.push([queue, 'change', event => { show(Number((event as CustomEvent<{ value: string | null }>).detail.value ?? current)); setPlaying(true); }]);
  for (const [target, type, listener] of listeners) target.addEventListener(type, listener);
  return () => { clearInterval(timer); for (const [target, type, listener] of listeners) target.removeEventListener(type, listener); };
}
