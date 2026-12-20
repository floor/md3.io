// Progress indicator playground scenes: each named scenario wraps the live
// progress indicator in a small real context built from material components
// (card, list, button, icon-button, divider), while Default shows the indicator alone.
import createButton from 'material/components/button';
import createCard from 'material/components/card';
import { createDivider } from 'material/components/divider';
import createIconButton from 'material/components/icon-button';
import createList from 'material/components/list';
import createProgress from 'material/components/progress';
import { components, type ComponentState } from '../../shared/components';
import { symbols } from '../../shared/icons';

type Destroyable = { destroy(): void };

const iconEl = (svg: string) => {
  const span = document.createElement('span');
  span.className = 'progress-scene__icon';
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = svg;
  return span;
};

const heading = (title: string, subtitle?: string) => {
  const wrap = document.createElement('div');
  wrap.className = 'progress-scene__titles';
  const h = document.createElement('p');
  h.className = 'progress-scene__title';
  h.textContent = title;
  wrap.append(h);
  if (subtitle) {
    const p = document.createElement('p');
    p.className = 'progress-scene__subtitle';
    p.textContent = subtitle;
    wrap.append(p);
  }
  return wrap;
};

export function createProgressScene(state: ComponentState, message: (text: string) => void): { element: HTMLElement; destroy: () => void } {
  const progress = createProgress(components.progress.config(state));
  const scene = String(state.scene ?? 'none');
  if (scene === 'none') return progress;

  const owned: Destroyable[] = [progress];
  const destroy = () => { for (let i = owned.length - 1; i >= 0; i--) owned[i]!.destroy(); };

  if (scene === 'loading-episodes') {
    const card = createCard({ variant: 'outlined' });
    owned.push(card);
    card.element.classList.add('progress-scene', 'progress-scene--episodes');

    const header = document.createElement('div');
    header.className = 'progress-scene__head';
    const more = createIconButton({ icon: symbols.moreVert, ariaLabel: 'Episode options', variant: 'standard' });
    owned.push(more);
    more.on('click', () => message('Episode options clicked'));
    header.append(iconEl(symbols.podcasts), heading('My episodes', 'Updating feed…'), more.element);

    const bar = document.createElement('div');
    bar.className = 'progress-scene__bar';
    bar.append(progress.element);

    const divider = createDivider({});
    owned.push(divider);

    const list = createList({
      ariaLabel: 'Recent episodes',
      items: [
        { id: 'ep-14', headline: 'Ep. 14 · Color roles in M3', supportingText: '32 min · Downloaded', leading: { type: 'icon', content: symbols.playCircle } },
        { id: 'ep-13', headline: 'Ep. 13 · Motion physics', supportingText: '28 min · Downloaded', leading: { type: 'icon', content: symbols.playCircle } },
      ],
    });
    owned.push(list);

    card.element.append(header, bar, divider.element, list.element);
    return { element: card.element, destroy };
  }

  if (scene === 'loading-article') {
    const card = createCard({ variant: 'outlined' });
    owned.push(card);
    card.element.classList.add('progress-scene', 'progress-scene--article');

    const header = document.createElement('div');
    header.className = 'progress-scene__head';
    const actions = document.createElement('div');
    actions.className = 'progress-scene__head-actions';
    const bookmark = createIconButton({ icon: symbols.bookmark, ariaLabel: 'Bookmark article', variant: 'standard' });
    const share = createIconButton({ icon: symbols.share, ariaLabel: 'Share article', variant: 'standard' });
    owned.push(bookmark, share);
    bookmark.on('click', () => message('Article bookmarked'));
    share.on('click', () => message('Share clicked'));
    actions.append(bookmark.element, share.element);
    header.append(iconEl(symbols.article), heading('The Morning Brief', 'Technology · 6 min read'), actions);

    const bar = document.createElement('div');
    bar.className = 'progress-scene__bar';
    bar.append(progress.element);

    const body = document.createElement('div');
    body.className = 'progress-scene__body';
    const headline = document.createElement('h3');
    headline.className = 'progress-scene__headline';
    headline.textContent = 'Design systems at scale';
    const excerpt = document.createElement('p');
    excerpt.className = 'progress-scene__copy';
    excerpt.textContent = 'Shared color roles and adaptive typography keep surfaces legible across themes without per-screen overrides.';
    body.append(headline, excerpt);

    card.element.append(header, bar, body);
    return { element: card.element, destroy };
  }

  if (scene === 'copying-files') {
    const card = createCard({ variant: 'filled' });
    owned.push(card);
    card.element.classList.add('progress-scene', 'progress-scene--copy');

    const value = Number(state.value) || 0;
    const copied = ((value / 100) * 128).toFixed(1);
    const subtitle = state.indeterminate === true ? 'Calculating size…' : `${copied} GB of 128 GB`;

    const header = document.createElement('div');
    header.className = 'progress-scene__head';
    header.append(iconEl(symbols.folder), heading('Copying files', subtitle));

    const bar = document.createElement('div');
    bar.className = 'progress-scene__bar progress-scene__bar--padded';
    bar.append(progress.element);

    const footer = document.createElement('div');
    footer.className = 'progress-scene__actions';
    const cancel = createButton({ text: 'Cancel', variant: 'text' });
    owned.push(cancel);
    cancel.on('click', () => message('Copy cancelled'));
    footer.append(cancel.element);

    card.element.append(header, bar, footer);
    return { element: card.element, destroy };
  }

  if (scene === 'more-photos') {
    const card = createCard({ variant: 'outlined' });
    owned.push(card);
    card.element.classList.add('progress-scene', 'progress-scene--photos');

    const header = document.createElement('div');
    header.className = 'progress-scene__head';
    header.append(iconEl(symbols.photoLibrary), heading('Summer trip', '4 photos loaded'));

    const grid = document.createElement('div');
    grid.className = 'progress-scene__grid';
    for (const [label, icon] of [['Coastline', symbols.landscape], ['Pine trail', symbols.forest], ['Harbor', symbols.image], ['Sunset', symbols.photoLibrary]] as const) {
      const tile = createCard({ variant: 'filled' });
      owned.push(tile);
      tile.element.classList.add('progress-scene__tile');
      const caption = document.createElement('span');
      caption.textContent = label;
      tile.element.append(iconEl(icon), caption);
      grid.append(tile.element);
    }

    const more = document.createElement('div');
    more.className = 'progress-scene__loader';
    const note = document.createElement('span');
    note.className = 'progress-scene__subtitle';
    note.textContent = 'Loading more photos…';
    more.append(progress.element, note);

    card.element.append(header, grid, more);
    return { element: card.element, destroy };
  }

  // download
  const card = createCard({ variant: 'outlined' });
  owned.push(card);
  card.element.classList.add('progress-scene', 'progress-scene--download');

  const list = createList({
    ariaLabel: 'Episode',
    items: [
      { id: 'ep-15', headline: 'Ep. 15 · Adaptive layouts', supportingText: '41 min · 48 MB', leading: { type: 'icon', content: symbols.podcasts } },
    ],
  });
  owned.push(list);

  const divider = createDivider({});
  owned.push(divider);

  const actions = document.createElement('div');
  actions.className = 'progress-scene__actions progress-scene__actions--download';
  const play = createButton({ text: 'Play', variant: 'tonal', icon: symbols.playArrow });
  const cancel = createButton({ text: 'Cancel', variant: 'text' });
  owned.push(play, cancel);
  play.on('click', () => message('Play clicked'));
  cancel.on('click', () => message('Download cancelled'));

  const status = document.createElement('div');
  status.className = 'progress-scene__download-slot';
  status.append(progress.element);

  actions.append(play.element, status, cancel.element);
  card.element.append(list.element, divider.element, actions);
  return { element: card.element, destroy };
}
