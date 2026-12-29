// The checkbox card: <m-checkbox>.
import 'material/elements/css/checkbox';
import { defineCheckbox } from 'material/elements';
import { addUp } from '../../../data/scenes/add-up.js';
import { runScene } from './scene-app';

type Box = HTMLElement & { checked?: boolean; indeterminate?: boolean };
// The At a glance group: the parent follows its four children (all, some, none), and sets them all.
const parentOf = (visual: Element): (() => void) | void => {
  const parent = visual.querySelector<Box>('[data-parent]');
  const children = [...visual.querySelectorAll<Box>('[data-child]')];
  if (!parent || !children.length) return;
  const sync = () => {
    const on = children.filter(child => child.checked).length;
    parent.checked = on === children.length;
    parent.indeterminate = on > 0 && on < children.length;
  };
  const onChild = () => sync();
  const onParent = () => { const all = !!parent.checked; for (const child of children) child.checked = all; sync(); };
  for (const child of children) child.addEventListener('change', onChild);
  parent.addEventListener('change', onParent);
  return () => { for (const child of children) child.removeEventListener('change', onChild); parent.removeEventListener('change', onParent); };
};

// How many of a list are ticked, said under it.
const counted = (visual: Element): (() => void) | void => {
  const list = visual.querySelector<HTMLElement>('[data-count]');
  const text = list?.querySelector('[data-counted]');
  if (!list || !text) return;
  const boxes = [...list.querySelectorAll<Box>('m-checkbox')];
  const show = () => { text.textContent = `${boxes.filter(box => box.checked).length} of ${boxes.length} ${list.dataset.count}`; };
  list.addEventListener('change', show);
  show();
  return () => list.removeEventListener('change', show);
};

export const define = (visual?: Element): void | (() => void) => {
  // A property no attribute carries, set before the elements upgrade.
  for (const checkbox of document.querySelectorAll<HTMLElement & { indeterminate?: boolean }>('.catalog-visual [data-indeterminate]')) checkbox.indeterminate = true;
  defineCheckbox();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
  if (!visual) return;
  const undo = [parentOf(visual), counted(visual), runScene(visual, 'data-bowl-app', addUp)];
  return () => { for (const stop of undo) stop?.(); };
};
