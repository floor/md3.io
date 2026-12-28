// A screen's tree in every framework (src/server/tree-code.ts): the whole tree, each framework's names and slots,
// its icons imported, the site's data-* hooks left out, and Vanilla built from the factory with material elements.
import { describe, expect, test } from 'bun:test';
import { LIST_DETAIL_NOTE, treeCodes } from '../src/server/tree-code';
import { renderTree } from '../src/server/content';
import { symbols } from '../src/shared/icons';

// As the server's markup writes an attribute (an icon's SVG in it, escaped whole).
const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const markup = `<m-scaffold layout="list-detail" list-label="Inbox" detail-label="Message">`
  + `<m-navigation-rail slot="leading" value="inbox" no-toggle><m-fab slot="header" icon="${escape(symbols.edit)}" aria-label="Compose"></m-fab></m-navigation-rail>`
  + `<m-list slot="list" aria-label="Inbox"><m-list-item value="0" headline="Ali Connors"></m-list-item></m-list>`
  + `<article slot="detail" class="mail" data-mail-body><h2>Brunch {soon}</h2></article></m-scaffold>`;
const codes = treeCodes(markup);

describe('treeCodes', () => {
  test('React keeps a part that is not edited inside one that is', () => {
    const { react } = treeCodes('<div contenteditable="true"><p>Text</p><div contenteditable="false"><img src="a.jpg" alt="A"></div></div>');
    expect(react).toContain('<div contentEditable suppressContentEditableWarning>');
    expect(react).toContain('<div contentEditable={false}>');
  });

  test('React writes the whole tree, its components imported and its icons from their files', () => {
    expect(codes.react).toContain("import { Scaffold } from 'material/react/scaffold';");
    expect(codes.react).toContain("import { Fab, List, ListItem, NavigationRail } from 'material/react';");
    expect(codes.react).toContain("import editIcon from './icons/edit.svg?raw';");
    expect(codes.react).toContain('<NavigationRail slot="leading" defaultValue="inbox" noToggle>');
    expect(codes.react).toContain('<Fab slot="header" icon={editIcon} ariaLabel="Compose" />');
    expect(codes.react).toContain('<ListItem value="0" headline="Ali Connors" />');
    expect(codes.react).toContain('<article slot="detail" className="mail">');
    expect(codes.react).toContain("<h2>Brunch {'{'}soon{'}'}</h2>");
    expect(codes.react).not.toContain('data-mail');
  });
  test('Solid keeps class; Vue its M components and kebab-case attributes', () => {
    expect(codes.solid).toContain("from 'material/solid/scaffold'");
    expect(codes.solid).toContain('<article slot="detail" class="mail">');
    expect(codes.vue).toContain("import { MScaffold } from 'material/vue/scaffold';");
    expect(codes.vue).toContain('<MFab slot="header" :icon="editIcon" aria-label="Compose" />');
    expect(codes.vue).toContain('<MList slot="list" aria-label="Inbox">');
  });
  test('Svelte imports its scaffold by default and spreads each slot', () => {
    expect(codes.svelte).toContain("import Scaffold from 'material/svelte/scaffold';");
    expect(codes.svelte).toContain("<List {...{ slot: 'list' }} ariaLabel=\"Inbox\">");
    expect(codes.svelte).toContain("<article {...{ slot: 'detail' }} class=\"mail\">");
  });
  test('Vanilla builds each pane from material elements and gives the factory its panes, labels and rail', () => {
    expect(codes.vanilla).toContain("import { createScaffold } from 'material/components/scaffold';");
    expect(codes.vanilla).toContain('defineAll();');
    expect(codes.vanilla).toContain('const list = html(`\n  <m-list aria-label="Inbox">');
    expect(codes.vanilla).not.toContain("createElement('div')");
    expect(codes.vanilla).toContain("navigationRail.querySelector('m-fab[aria-label=\"Compose\"]').setAttribute('icon', editIcon);");
    expect(codes.vanilla).toContain("  panes: { list, detail },\n  labels: { list: 'Inbox', detail: 'Message' },\n  leading: navigationRail,\n");
  });
});

describe('renderTree', () => {
  test("a list-detail block's code says how a message opens, in every framework", () => {
    const block = renderTree('<m-scaffold layout="list-detail"><m-list slot="list"></m-list><article slot="detail"><p>Hi</p></article></m-scaffold>');
    const said = LIST_DETAIL_NOTE.replace(/'/g, '&#x27;').split(':')[0]!;
    for (const framework of ['vanilla', 'react', 'vue', 'svelte', 'solid'])
      expect(block.split(`doc-code__panel" data-framework="${framework}"`)[1]!.split('</pre>')[0]).toContain(said);
  });
});
