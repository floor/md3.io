import { describe, expect, test } from 'bun:test';
import { renderElement } from 'material/ssr';
import { handleRequest } from '../server';
import { NOT_DRAWN, RENDERED, serverRender } from '../src/server/server-render';
import { components } from '../src/shared/components';

const CHILD_TAG = /-(item|option|suggestion)$|^m-(radio|chip|tab|segment)$/;

function stripCodeBlocks(html: string): string {
  return html.replace(/<pre[\s\S]*?<\/pre>/g, '').replace(/<code[\s\S]*?<\/code>/g, '');
}

function canMaterialRender(tag: string): boolean {
  try {
    return renderElement(tag, {}, '').includes('<template shadowrootmode');
  } catch {
    return false;
  }
}

describe('serverRender allow-list and figure SSR guard', () => {
  test('RENDERED and NOT_DRAWN are disjoint and every NOT_DRAWN tag carries a reason', () => {
    for (const [tag, reason] of Object.entries(NOT_DRAWN)) {
      expect(RENDERED.has(tag), `${tag} must not appear in both RENDERED and NOT_DRAWN`).toBe(false);
      expect(reason.trim().length, `${tag} in NOT_DRAWN needs a non-empty reason`).toBeGreaterThan(0);
    }
  });

  test('serverRender is idempotent on already-rendered declarative shadow DOM', () => {
    const sample = '<div class="wrap"><m-scroll-field label="Unit" values="[&quot;°F&quot;,&quot;°C&quot;]" value="°F" size="small"></m-scroll-field></div>';
    const once = serverRender(sample);
    expect(once).toContain('<template shadowrootmode');
    expect(serverRender(once)).toBe(once);
  });

  test('every renderable m-* tag placed in component page figures is listed in RENDERED or NOT_DRAWN', async () => {
    const figureTags = new Set<string>();
    for (const slug of Object.keys(components)) {
      for (const tab of ['', 'develop/', 'accessibility/']) {
        const res = await handleRequest(new Request(`http://127.0.0.1/components/${slug}/${tab}`));
        if (res.status !== 200) continue;
        const html = await res.text();
        const start = html.indexOf('id="content"');
        const main = stripCodeBlocks(start >= 0 ? html.slice(start) : html);
        for (const match of main.matchAll(/<(m-[a-z-]+)(?=[\s>])/g)) {
          const tag = match[1]!;
          if (!CHILD_TAG.test(tag)) figureTags.add(tag);
        }
      }
    }

    expect(figureTags.size).toBeGreaterThan(25);
    const unlisted: string[] = [];
    for (const tag of [...figureTags].sort()) {
      if (!canMaterialRender(tag)) continue;
      if (!RENDERED.has(tag) && !(tag in NOT_DRAWN)) unlisted.push(tag);
    }
    expect(unlisted, `Unlisted renderable tags in component figures: ${unlisted.join(', ')}`).toEqual([]);
  }, 30000);

  test('a time picker in the page is drawn on the server, its dialog is not', () => {
    expect(serverRender('<m-timepicker inline type="scroll" value="07:00"></m-timepicker>')).toContain('<template shadowrootmode');
    expect(serverRender('<m-timepicker type="scroll" value="07:00" title="Inline time"></m-timepicker>')).not.toContain('<template shadowrootmode');
  });

  test('scroll-fields Overview, Develop, and Accessibility render every m-scroll-field on the server', async () => {
    for (const [path, minCount] of [
      // Usage, Anatomy and Behavior are hidden while Usage is redone (the owner, 2026-12-18).
      ['/components/scroll-fields/', 12],
      ['/components/scroll-fields/develop/', 1],
      ['/components/scroll-fields/accessibility/', 6],
    ] as const) {
      const res = await handleRequest(new Request(`http://127.0.0.1${path}`));
      expect(res.status).toBe(200);
      const html = await res.text();
      const start = html.indexOf('id="content"');
      const main = stripCodeBlocks(start >= 0 ? html.slice(start) : html);
      const total = (main.match(/<m-scroll-field[\s>]/g) ?? []).length;
      const drawn = (main.match(/<m-scroll-field[^>]*><template shadowrootmode/g) ?? []).length;
      expect(total, `${path} should include scroll fields`).toBeGreaterThanOrEqual(minCount);
      expect(drawn, `${path}: all m-scroll-field tags must be server-rendered`).toBe(total);
    }
  });

  test('text-field Overview server-renders all three connected m-text-field-group figures', async () => {
    const res = await handleRequest(new Request('http://127.0.0.1/components/text-field/'));
    expect(res.status).toBe(200);
    const html = await res.text();
    const start = html.indexOf('id="content"');
    const main = stripCodeBlocks(start >= 0 ? html.slice(start) : html);
    const total = (main.match(/<m-text-field-group[\s>]/g) ?? []).length;
    const drawn = (main.match(/<m-text-field-group[^>]*><template shadowrootmode/g) ?? []).length;
    expect(total).toBe(3);
    expect(drawn).toBe(3);
    expect(main).toContain('--mtrl-text-field-corner-es:');
    expect(main).toContain('mtrl-text-field-group--horizontal');
  });
});
