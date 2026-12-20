import { handleRequest } from '../server';
import { describe, expect, test } from 'bun:test';
import { resolve } from 'node:path';
import ts from 'typescript';
import { exampleCode, parseExample, renderExample } from '../src/server/example-block';
import { renderDocument } from '../src/server/content';
import { appRef, frameworkCode, type Framework } from '../src/shared/frameworks';
import { elementMeta } from '../src/server/elements-meta';

const code = (source: string, framework: Framework) => exampleCode(parseExample(source)).code[framework]!;

const withEvent = 'switch:\n  label: Wi-Fi\n  checked: true\n  on change: setWifi(checked)\n';
const withAction = 'slider:\n  label: Volume\n  value: 40\n  action mute:\n    set value: 0\n    set disabled: true\n';
const withChildren = 'tabs:\n  tabs:\n    - { text: Flights, value: flights, state: active }\n    - { text: Trips, value: trips }\n  on change: showPanel(value)\n';

describe('the example fence', () => {
  test('parses the component, its options, handlers and actions', () => {
    expect(parseExample(withEvent)).toEqual({
      slug: 'switch', config: { label: 'Wi-Fi', checked: true },
      handlers: [{ event: 'change', call: 'setWifi', args: ['checked'] }], actions: [],
    });
    const button = parseExample("button:\n  icon: saveIcon\n  on click: track('save', 1)\n  action busy:\n    - set disabled: true\n    - open\n");
    expect(button.config.icon).toBe(appRef('saveIcon'));
    expect(button.handlers).toEqual([{ event: 'click', call: 'track', args: ["'save'", '1'] }]);
    expect(button.actions).toEqual([{ name: 'busy', steps: [{ set: 'disabled', value: true }, { open: true }] }]);
  });
  test('says why a block is not an example', () => {
    expect(() => parseExample('switch: 1\nbutton: 2\n')).toThrow('one component');
    expect(() => parseExample('switch:\n  on change: setWifi\n')).toThrow('is not a call');
    expect(() => parseExample('switch:\n  on change: setWifi(a + b)\n')).toThrow('neither a payload field nor a literal');
    expect(() => parseExample('switch:\n  action reset:\n    toggle: true\n')).toThrow('is not a step');
    expect(() => parseExample('switch:\n  when change: x()\n')).toThrow('neither an option');
  });
  test('a framework that cannot render a block fails it', () => {
    expect(() => exampleCode(parseExample('button:\n  text: Upload\n  progress: true\n'))).toThrow('<m-button> does not take progress');
    expect(() => exampleCode(parseExample('button:\n  text: Go\n  on click: go(event)\n'))).toThrow("click event has no detail");
    expect(() => exampleCode(parseExample('slider:\n  action reset:\n    set value: 0\n'))).toThrow('set value needs the first value');
  });
  test('a component without an element renders in Vanilla only, with a note', () => {
    const { element, code: rendered } = exampleCode(parseExample('form:\n  class: signup\n'));
    expect(element).toBe(false);
    expect(Object.keys(rendered)).toEqual(['vanilla']);
    const html = renderExample('form:\n  class: signup\n');
    expect(html.match(/class="framework-note"/g)).toHaveLength(5);
    expect(html).toContain('The form uses the material-addons factory.');
    expect(rendered.vanilla).toBe("import { createForm } from 'material-addons';\n\nconst form = createForm({ class: 'signup' });\ndocument.body.append(form.element);\n");
    expect(code('colorpicker:\n  value: red\n', 'vanilla')).toContain("import { createColorPicker } from 'material-addons';\n\nconst picker = createColorPicker({ value: 'red' });");
  });
  test('renders six highlighted panels, and the framework chips at the top of a page with examples', async () => {
    const html = renderExample(withEvent);
    expect(html.match(/class="doc-example__panel"/g)).toHaveLength(6);
    expect(html).toContain('data-framework="solid"><span class="doc-example__label">Solid</span><pre tabindex="0" role="group" aria-label="TypeScript code"><code class="hljs language-typescript">');
    const document = renderDocument('slider')!;
    // A page whose content follows the framework gets the chips (server.ts inserts the
    // row under the title and description); a framework-agnostic page gets none.
    expect(document.frameworks).toBe(true);
    expect(renderDocument('architecture')!.frameworks).toBe(false);
    expect(document.html).not.toContain('doc-example__error');
    const page = await (await handleRequest(new Request('http://localhost/components/slider/develop/'))).text();
    expect(page.match(/<m-chip value="(?:vanilla|html|react|vue|svelte|solid)"/g)).toHaveLength(6);
    expect(page).toContain('class="framework-chips-row playground--material docs-frameworks component-frameworks"');
    expect(page).not.toContain('framework-switch');
    const architecture = await (await handleRequest(new Request('http://localhost/docs/architecture/'))).text();
    expect(architecture).not.toMatch(/class="[^"]*\bdocs-frameworks(?=[\s"])/);
    const guideExample = renderExample(withEvent, 'react');
    expect(guideExample.match(/class="doc-example__panel doc-example__panel--fixed"/g)).toHaveLength(1);
    expect(guideExample).toContain('class="doc-example__label">React</span>');
    expect(guideExample).not.toContain('data-framework=');
  });
});

describe('Vanilla', () => {
  test('a switch with an event', () => {
    expect(code(withEvent, 'vanilla')).toBe("import { createSwitch } from 'material';\n\nconst toggle = createSwitch({ label: 'Wi-Fi', checked: true });\ntoggle.on('change', ({ checked }) => setWifi(checked));\ndocument.body.append(toggle.element);\n");
  });
  test('an action calls the setters', () => {
    expect(code(withAction, 'vanilla')).toContain('function mute() {\n  slider.setValue(0);\n  slider.disable();\n}\n');
  });
  test('open and close are the factory\'s own methods', () => {
    expect(code('dialog:\n  title: Hi\n  action ask:\n    open\n', 'vanilla')).toContain('function ask() {\n  dialog.open();\n}');
    expect(code('snackbar:\n  message: Saved\n  action tell:\n    - open\n    - close\n', 'vanilla')).toContain('function tell() {\n  snackbar.show();\n  snackbar.hide();\n}');
  });
  test('a tooltip\'s target is made by its own factory, and its element passed', () => {
    // The same trigger path as a menu's opener: the element is created first, as `trigger`
    expect(code('tooltip:\n  text: Save\n  target: { icon: saveIcon, ariaLabel: Save }\n', 'vanilla')).toBe("import { createTooltip, createIconButton } from 'material';\n\nconst trigger = createIconButton({ icon: saveIcon, ariaLabel: 'Save' });\ndocument.body.append(trigger.element);\n\nconst tooltip = createTooltip({ target: trigger.element, text: 'Save' });\ndocument.body.append(tooltip.element);\n");
  });
  test('children are the config array', () => {
    expect(code(withChildren, 'vanilla')).toContain("const tabs = createTabs({\n  tabs: [\n    { text: 'Flights', value: 'flights', state: 'active' },\n    { text: 'Trips', value: 'trips' },\n  ],\n});\ntabs.on('change', ({ value }) => showPanel(value));");
  });
});

describe('Web Components', () => {
  test('a switch with an event: the markup, then its listener, without the setup', () => {
    const html = code(withEvent, 'html');
    expect(html).toBe("<m-switch checked>Wi-Fi</m-switch>\n\n<script type=\"module\">\n  const switchElement = document.querySelector('m-switch');\n  switchElement.addEventListener('change', (event) => setWifi(event.detail.checked));\n</script>\n");
    expect(html).not.toContain('defineAll');
  });
  test('an action sets the live property and the attribute', () => {
    expect(code(withAction, 'html')).toContain("function mute() {\n    slider.value = 0;\n    slider.toggleAttribute('disabled', true);\n  }");
  });
  test('an action on a live property with an attribute of its own: one state, the property set', () => {
    const source = 'progress:\n  value: 30\n  action advance:\n    set value: 75\n';
    const html = code(source, 'html');
    expect(html).toContain('<m-progress value="30"></m-progress>');
    expect(html).toContain('function advance() {\n    progress.value = 75;\n  }');
    expect(html).not.toContain('progress.value = false');
    expect(code(source, 'react')).toContain('<Progress value={value} />');
  });
  test('children are elements', () => {
    expect(code(withChildren, 'html')).toContain('<m-tabs value="flights">\n  <m-tab value="flights">Flights</m-tab>\n  <m-tab value="trips">Trips</m-tab>\n</m-tabs>');
  });
});

describe('React', () => {
  test('a switch with an event runs beside the model', () => {
    const react = code(withEvent, 'react');
    expect(react).toContain("import { setWifi } from './app';");
    expect(react).toContain('<Switch checked={checked} onChange={(event) => { setChecked(event.detail.checked); setWifi(event.detail.checked); }}>Wi-Fi</Switch>');
    expect(react).not.toContain('material/styles');
  });
  test('an action is a state change', () => {
    const react = code(withAction, 'react');
    expect(react).toContain('const [disabled, setDisabled] = useState(false);\n  const mute = () => {\n    setValue(0);\n    setDisabled(true);\n  };');
    expect(react).toContain('label="Volume" disabled={disabled}');
  });
  test('children are components', () => {
    expect(code(withChildren, 'react')).toContain('<Tab value="flights">Flights</Tab>');
  });
});

describe('Vue', () => {
  test('a switch with an event', () => {
    expect(code(withEvent, 'vue')).toContain('<MSwitch v-model="checked" @change="setWifi($event.detail.checked)">Wi-Fi</MSwitch>');
  });
  test('an action is a state change', () => {
    const vue = code(withAction, 'vue');
    expect(vue).toContain('function mute() {\n  value.value = 0;\n  disabled.value = true;\n}');
    expect(vue).toContain(':disabled="disabled"');
  });
  test('children are components', () => {
    expect(code(withChildren, 'vue')).toContain('<MTabs v-model="value" @change="showPanel($event.detail.value)">\n    <MTab value="flights">Flights</MTab>');
  });
});

describe('Svelte', () => {
  test('a switch with an event', () => {
    expect(code(withEvent, 'svelte')).toContain('<Switch bind:checked onchange={(event) => setWifi(event.detail.checked)}>Wi-Fi</Switch>');
  });
  test('an action is a state change', () => {
    const svelte = code(withAction, 'svelte');
    expect(svelte).toContain('  function mute() {\n    value = 0;\n    disabled = true;\n  }');
    expect(svelte).toContain('let disabled = $state(false);');
  });
  test('children are components', () => {
    expect(code(withChildren, 'svelte')).toContain('<Tabs bind:value onchange={(event) => showPanel(event.detail.value)}>\n  <Tab value="flights">Flights</Tab>');
  });
});

describe('Solid', () => {
  test('a switch with an event', () => {
    expect(code(withEvent, 'solid')).toContain('<Switch checked={checked()} onChange={(event) => { setChecked(event.detail.checked); setWifi(event.detail.checked); }}>Wi-Fi</Switch>');
  });
  test('an action is a signal change', () => {
    const solid = code(withAction, 'solid');
    expect(solid).toContain('const [disabled, setDisabled] = createSignal(false);');
    expect(solid).toContain('disabled={disabled()}');
  });
  test('children are components', () => {
    expect(code(withChildren, 'solid')).toContain('<Tabs value={value()} onChange={(event) => { setValue(event.detail.value); showPanel(event.detail.value); }}>');
  });
});

describe('open state and bound text', () => {
  test("a handler on the open state's event runs inside its binding", () => {
    const dialog = "dialog:\n  title: Discard draft?\n  on close: track('dialog')\n  action ask: open\n";
    expect(code(dialog, 'react')).toContain("open={open} onClose={() => { setOpen(false); track('dialog'); }}");
    expect(code(dialog, 'vue')).toContain(`:open="open" @close="open = false; track('dialog')"`);
    expect(code(dialog, 'html')).toContain('function ask() {\n    dialog.show();\n  }');
  });
  test("a button's text an action sets is state", () => {
    const button = 'button:\n  text: Send\n  action sending:\n    set text: Sending\n';
    expect(code(button, 'react')).toContain('>{text}</Button>');
    expect(code(button, 'vue')).toContain('>{{ text }}</MButton>');
    expect(code(button, 'html')).toContain('button.textContent = "Sending";');
    expect(code(button, 'vanilla')).toContain("button.setText('Sending');");
  });
});

describe('slotted children a factory takes through a method', () => {
  const bar = 'app-bar:\n  title: Inbox\n  leading: { icon: backIcon, ariaLabel: Back }\n  actions:\n    - { icon: searchIcon, ariaLabel: Search }\n';
  test('Vanilla creates each one and hands it to the method, not the config', () => {
    const vanilla = code(bar, 'vanilla');
    expect(vanilla).toContain("import { createAppBar, createIconButton } from 'material';");
    expect(vanilla).toContain("const topBar = createAppBar({ title: 'Inbox' });\ntopBar.addLeadingElement(createIconButton({ icon: backIcon, ariaLabel: 'Back' }).element);\ntopBar.addTrailingElement(createIconButton({ icon: searchIcon, ariaLabel: 'Search' }).element);\n");
  });
  test('the web component takes them in its slots', () => {
    expect(code(bar, 'html')).toContain('<m-icon-button slot="leading" aria-label="Back"></m-icon-button>');
  });
  test('Vue and Svelte fill each declared slot with their own syntax; React and Solid keep the attribute', () => {
    expect(code(bar, 'vue')).toContain('<MAppBar headline="Inbox">\n    <template #leading>\n      <MIconButton :icon="backIcon" aria-label="Back" />\n    </template>\n    <template #trailing>\n      <MIconButton :icon="searchIcon" aria-label="Search" />\n    </template>\n  </MAppBar>');
    expect(code(bar, 'svelte')).toContain('<AppBar headline="Inbox">\n  {#snippet leading()}\n    <IconButton icon={backIcon} ariaLabel="Back" />\n  {/snippet}\n  {#snippet trailing()}\n    <IconButton icon={searchIcon} ariaLabel="Search" />\n  {/snippet}\n</AppBar>');
    expect(code(bar, 'react')).toContain('<IconButton slot="leading" icon={backIcon} ariaLabel="Back" />');
    expect(code(bar, 'solid')).toContain('<IconButton slot="leading" icon={backIcon} ariaLabel="Back" />');
  });
  test("a slot's children share one block, and the default slot stays as it is", () => {
    const card = 'card:\n  header: { title: Trip }\n  buttons:\n    - { text: Share }\n    - { text: Book }\n';
    expect(code(card, 'vue')).toContain('<template #actions>\n      <MButton>Share</MButton>\n      <MButton>Book</MButton>\n    </template>');
    expect(code(card, 'svelte')).toContain('{#snippet actions()}\n    <Button>Share</Button>\n    <Button>Book</Button>\n  {/snippet}');
    const bottom = 'bottom-app-bar:\n  actions:\n    - { icon: searchIcon, ariaLabel: Search }\n  fab: { icon: addIcon, ariaLabel: Add }\n';
    expect(code(bottom, 'vue')).toContain('<MBottomAppBar>\n    <MIconButton :icon="searchIcon" aria-label="Search" />\n    <template #fab>');
    expect(code(bottom, 'svelte')).toContain('<BottomAppBar>\n  <IconButton icon={searchIcon} ariaLabel="Search" />\n  {#snippet fab()}');
  });
  test('a dashed slot is a camelCase snippet in Svelte, and keeps its name in Vue', () => {
    const meta = elementMeta('card')!;
    const withMore = { ...meta, slotted: [{ from: 'more', element: 'icon-button', slot: 'header-action', attributes: { ariaLabel: 'aria-label' } }] };
    const render = (framework: 'vue' | 'svelte') => frameworkCode(framework, withMore, { more: { ariaLabel: 'More' } }, { theme: 'baseline', mode: 'light' });
    expect(render('svelte')).toContain('{#snippet headerAction()}\n    <IconButton ariaLabel="More" />\n  {/snippet}');
    expect(render('vue')).toContain('<template #header-action>\n      <MIconButton aria-label="More" />\n    </template>');
  });
  test('a slot the element does not declare keeps the attribute', () => {
    const meta = { ...elementMeta('card')!, slots: [] };
    const render = (framework: 'vue' | 'svelte') => frameworkCode(framework, meta, { buttons: [{ text: 'Book' }] }, { theme: 'baseline', mode: 'light' });
    expect(render('vue')).toContain('<MButton slot="actions">Book</MButton>');
    expect(render('svelte')).toContain("<Button {...{ slot: 'actions' }}>Book</Button>");
  });
});

describe('inline styles the element needs', () => {
  test('Vanilla gives the factory element the same, as the web component has them', () => {
    const carousel = 'carousel:\n  slides:\n    - { image: /a.svg, alt: A }\n';
    expect(code(carousel, 'vanilla')).toContain("carousel.element.style.height = '320px';\n");
    expect(code(carousel, 'html')).toContain('style="height: 320px"');
  });
});

describe('a trigger', () => {
  const menu = "menu:\n  trigger: { text: Edit }\n  items:\n    - { id: cut, text: Cut }\n  on open: track('menu')\n";
  test('renders in all six frameworks: the button, then the menu it opens', () => {
    const { element, code: rendered } = exampleCode(parseExample(menu));
    expect(element).toBe(true);
    expect(Object.keys(rendered).sort()).toEqual(['html', 'react', 'solid', 'svelte', 'vanilla', 'vue']);
    expect(rendered.html).toContain('<m-button id="menu-trigger">Edit</m-button>\n<m-menu anchor="menu-trigger">');
    expect(rendered.react).toContain('<Button id="menu-trigger">Edit</Button>');
  });
  test('Vanilla creates the button and passes its element as the opener', () => {
    const vanilla = code(menu, 'vanilla');
    expect(vanilla).toContain("import { createMenu, createButton } from 'material';");
    expect(vanilla).toContain("const trigger = createButton({ text: 'Edit' });\ndocument.body.append(trigger.element);\n\nconst menu = createMenu({ opener: trigger.element,");
    expect(vanilla).not.toContain('trigger: {');
  });
  test('the Vanilla rendering type-checks against mtrl', () => {
    const root = resolve(import.meta.dir, '..');
    const file = resolve(root, 'test', 'trigger-example.ts');
    const options: ts.CompilerOptions = {
      target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
      lib: ['lib.esnext.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'], types: [], skipLibCheck: true, noEmit: true, strict: true,
      noImplicitAny: false, strictNullChecks: false,
    };
    const source = code(menu, 'vanilla');
    // The rendering as a virtual file beside the tests, with the docs check's prelude
    const host = ts.createCompilerHost(options);
    const getSourceFile = host.getSourceFile.bind(host);
    host.getSourceFile = (name, language, ...rest) => resolve(name) === file ? ts.createSourceFile(name, source, language, true, ts.ScriptKind.TS) : getSourceFile(name, language, ...rest);
    const fileExists = host.fileExists.bind(host);
    host.fileExists = name => resolve(name) === file || fileExists(name);
    const program = ts.createProgram([resolve(root, 'scripts/check-docs/prelude.ts'), file], options, host);
    const errors = ts.getPreEmitDiagnostics(program).map(diagnostic => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
    expect(errors).toEqual([]);
  });
});

describe('payload fields the factory names differently', () => {
  test('a date picker handler reads the element\'s names, mapped in Vanilla', () => {
    const source = 'datepicker:\n  label: Check-in\n  on change: showRange(value)\n';
    expect(code(source, 'vanilla')).toContain("datePicker.on('change', ({ iso: value }) => showRange(value));");
    expect(code(source, 'html')).toContain('showRange(event.detail.value)');
  });
});

describe('built-in globals and dotted handler roots', () => {
  test('common globals like console, Math and localStorage generate no ./app import', () => {
    for (const call of ["console.log('Saved')", 'Math.max(1, 2)', "localStorage.getItem('k')"]) {
      const source = `button:\n  text: Run\n  on click: ${call}\n`;
      const rendered = exampleCode(parseExample(source)).code;
      for (const fw of ['react', 'vue', 'svelte', 'solid'] as const) {
        expect(rendered[fw]).not.toContain("from './app'");
        expect(rendered[fw]).toContain(call);
      }
    }
  });

  test('Vue binds non-allowlisted browser globals in script setup so templates do not read _ctx', async () => {
    const { parse, compileScript, compileTemplate } = await import('@vue/compiler-sfc');
    const source = "button:\n  text: Exit\n  on click: document.exitFullscreen()\n";
    const vueSrc = code(source, 'vue');
    expect(vueSrc).not.toContain("from './app'");
    expect(vueSrc).toContain('const document = globalThis.document;');
    const { descriptor } = parse(vueSrc, { filename: 'Example.vue' });
    const script = compileScript(descriptor, { id: 'test-global' });
    const tpl = compileTemplate({
      source: descriptor.template!.content,
      filename: 'Example.vue',
      id: 'test-global',
      compilerOptions: { bindingMetadata: script.bindings },
    });
    expect(tpl.errors).toEqual([]);
    expect(tpl.code).not.toContain('_ctx.document');
    expect(tpl.code).toContain('$setup.document');
  });

  test('Vue omits script bindings for globals on its template allowlist (console, Math)', () => {
    expect(code("button:\n  text: Save\n  on click: console.log('Saved')\n", 'vue')).not.toContain('globalThis.console');
    expect(code('button:\n  text: Max\n  on click: Math.max(1, 2)\n', 'vue')).not.toContain('globalThis.Math');
  });

  test('globalThis is a built-in root: no binding and no ./app import in any framework', () => {
    const source = "button:\n  text: Alert\n  on click: globalThis.alert('Hi')\n";
    const rendered = exampleCode(parseExample(source)).code;
    for (const fw of ['react', 'vue', 'svelte', 'solid'] as const) {
      expect(rendered[fw]).not.toContain("from './app'");
      expect(rendered[fw]).toContain("globalThis.alert('Hi')");
    }
    expect(rendered.vue).not.toContain('const globalThis = globalThis.globalThis');
  });

  test('a dotted call whose root is an action name does not also import it from ./app', () => {
    const source = 'button:\n  text: Reset\n  action reset:\n    set disabled: true\n  on click: reset.x()\n';
    const rendered = exampleCode(parseExample(source)).code;
    for (const fw of ['react', 'vue', 'svelte', 'solid'] as const) {
      expect(rendered[fw]).not.toContain("import { reset } from './app'");
    }
  });
});
