// The list page's header: a phone's settings, in groups of rows. A connection has its switch at its end; the other rows
// open a page of their own. What a press does is in src/client/catalog/settings-app.ts.
import { m } from '../shared/markup';
import { symbols } from '../shared/icons';
import { appBar, appScreen } from './app-screen';
import { authoredHtml } from './authored-html';
import { treeCodes } from './tree-code';

type Icon = keyof typeof symbols;
/** Its name, what it says, and at its end a switch (on or off) or a value. */
type Row = readonly [headline: string, text: string, end?: boolean | string];
const row = ([headline, text, end]: Row, rest: Record<string, unknown> = {}) => m('list-item', { value: headline, headline, ...(text ? { 'supporting-text': text } : {}), ...(typeof end === 'string' ? { 'trailing-text': end } : {}), ...rest },
  typeof end === 'boolean' ? m('switch', { slot: 'trailing', 'aria-label': headline, ...(end ? { checked: true } : {}) }) : '');
const group = (label: string, selection: 'single' | 'none', rows: string) => m('list', { variant: 'segmented', tone: 'surface-container', selection, 'aria-label': label }, rows);

const CONNECTIONS: readonly (readonly [Icon, Row])[] = [['wifi', ['Wi-Fi', 'Home network', true]], ['bluetooth', ['Bluetooth', 'Headphones', true]], ['flight', ['Airplane mode', 'No calls, no networks', false]]];
const ACCOUNT: readonly [Row, readonly Row[]] = [['Ada Vale', 'Account, backup, devices'], [['Email', 'ada@example.com'], ['Backup', 'Last night, over Wi-Fi', true], ['Find my phone', 'It can ring and show its place', true], ['Devices', 'This phone, a tablet', '2']]];
const DEVICE: readonly (readonly [Icon, Row, readonly Row[]])[] = [
  ['notifications', ['Notifications', 'Three apps are silent'], [['Messages', 'Sound and banner', true], ['Calendar', 'Ten minutes before', true], ['News', 'Silent', false], ['Games', 'Silent', false], ['Shopping', 'Silent', false]]],
  ['volumeUp', ['Sound', 'Ring at 70%, vibrate'], [['Ringtone', 'Morning light'], ['Ring volume', '', '70%'], ['Vibrate for calls', '', true], ['Touch sounds', '', false]]],
  ['lightMode', ['Display', 'Dark theme at sunset'], [['Dark theme', 'From sunset to sunrise', true], ['Adaptive brightness', 'Follows the light around you', true], ['Screen timeout', '', '30 s'], ['Text size', '', 'Default']]],
];
const POWER: typeof DEVICE = [
  ['batteryFull', ['Battery', '82%, until about 22:40'], [['Battery saver', 'Turns on at 15%', false], ['Show the percentage', '', true], ['Screen', 'Since the last charge', '9%'], ['Maps', 'Since the last charge', '5%'], ['Music', 'Since the last charge', '4%']]],
  ['storage', ['Storage', '82 of 128 GB used'], [['Photos', '4,120 photos', '31 GB'], ['Apps', '46 apps', '24 GB'], ['System', '', '15 GB'], ['Music', '1,300 songs', '12 GB']]],
  ['language', ['Languages', 'English, French'], [['English', 'United States', 'First'], ['French', 'France', 'Second']]],
];
const led = (icon: Icon) => ({ 'leading-icon': symbols[icon] });
/** The screen's margins, which the app gives: a list is as wide as its place. */
const MARGINS = 'padding: 0 16px 8px';
const page = ([headline]: Row, rows: readonly Row[]) => `<template data-settings-page="${headline}">${group(headline, 'none', rows.map(item => row(item)).join(''))}</template>`;

export function phoneSettings() {
  const top = appBar('Settings');
  const lists = `${group('Account', 'single', row(ACCOUNT[0], { 'leading-avatar': ACCOUNT[0][0].charAt(0) }))
    + group('Connections', 'none', CONNECTIONS.map(([icon, item]) => row(item, led(icon))).join(''))
    + group('Device', 'single', DEVICE.map(([icon, item]) => row(item, led(icon))).join(''))
    + group('Power and storage', 'single', POWER.map(([icon, item]) => row(item, led(icon))).join(''))}`;
  // Its code is the same tree, as written.
  const tree = `<m-scaffold layout="single-pane">${top}<div slot="main" style="${MARGINS}">${lists}</div></m-scaffold>`;
  return { html: authoredHtml(tree), frameworks: treeCodes(tree, { note: 'A row with no switch opens a page of its own: listen to its list\'s activate event.' }),
    markup: `<div class="property-app property-app--scaffold" data-playground-set data-settings-app>${appScreen({ top, main: `<div style="${MARGINS}">${lists}</div>` })}`
      + `<div class="property-saved property-app--scaffold" data-settings-open hidden>${appScreen({ top: appBar(' ', ['arrowBack', 'Back to settings', { 'data-settings-back': true }]), main: `<div style="${MARGINS}" data-settings-rows></div>` })}</div>`
      + `${[ACCOUNT, ...[...DEVICE, ...POWER].map(([, item, rows]) => [item, rows] as const)].map(([item, rows]) => page(item, rows)).join('')}</div>` };
}
