// Raw API trial: compare a single element with its scene-less factory reference
// (?stage=factory), not the normal playground's full scenes. Explicit opt-in:
// bun run test:stage-elements, or STAGE_ELEMENTS as a slug list. Never skip silently.
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Page } from 'playwright';
import { handleRequest } from '../server';
import { components } from '../src/shared/components';
import { elementStage, type ElementStageSlug } from '../src/shared/stage-elements';
import { MAX_STAGE_PIXEL_DIFFERENCE, STAGE_COLOR_FUZZ_PERCENT, requestedStageElements, stageVisualProblems, checkStageScenario } from './stage-element-checks';

const slugs = requestedStageElements(process.env.STAGE_ELEMENTS);
console.log(`Stage pixel tolerance: ${MAX_STAGE_PIXEL_DIFFERENCE} beyond ${STAGE_COLOR_FUZZ_PERCENT}% color distance; adopted pages must have zero replacements.`);

const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: handleRequest });
const browser = await chromium.launch({ headless: true });
const dir = await mkdtemp(join(tmpdir(), 'stage-elements-'));
const lines: string[] = [];
let failed = 0;

const fail = (message: string) => { failed++; lines.push(`FAIL ${message}`); console.error(message); };

async function differ(a: string, b: string): Promise<number> {
  const proc = Bun.spawn(['magick', 'compare', '-fuzz', `${STAGE_COLOR_FUZZ_PERCENT}%`, '-metric', 'AE', a, b, 'null:'], { stderr: 'pipe', stdout: 'ignore' });
  const err = await new Response(proc.stderr).text();
  const code = await proc.exited;
  const count = Number(err.trim().split(/\s+/)[0]);
  if (code > 1 || !err.trim() || !Number.isFinite(count) || count < 0) throw new Error(`pixel comparison failed (${code}): ${err.trim()}`);
  return count;
}

const scenarioValue = (page: Page) => page.locator('#scenario').evaluate(el => String((el as HTMLElement & { value?: string }).value ?? ''));

async function open(page: Page, slug: string, scenario: string, elements: boolean) {
  const query = new URLSearchParams();
  query.set('stage', elements ? 'elements' : 'factory');
  if (scenario !== 'default') query.set('scenario', scenario);
  const search = query.size ? `?${query}` : '';
  const errors: string[] = [];
  const onError = (error: Error) => errors.push(error.message);
  page.on('pageerror', onError);
  try {
    await page.goto(`${server.url}components/${slug}/playground/${search}`, { waitUntil: 'networkidle' });
    await page.getByRole('status').filter({ hasText: 'Ready to try' }).waitFor();
  } finally { page.off('pageerror', onError); }
  const frame = page.frame({ url: /\/preview\// });
  if (!frame) throw new Error(`no preview frame for ${slug}`);
  const root = frame.locator('#stage > *');
  await root.waitFor();
  await frame.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);
  const box = await root.boundingBox();
  const select = await page.locator('#scenario').count() ? await scenarioValue(page) : 'default';
  return { errors, box, select, root, frame };
}

try {
  for (const mode of ['light', 'dark'] as const) {
    const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
    await context.addInitScript(appearance => {
      localStorage.setItem('md3-preview-appearance', appearance);
      // This canvas animates with performance.now/RAF, beyond screenshot's CSS
      // animation control. Compare the same initial morph frame in both APIs.
      if (location.pathname === '/preview/loading-indicator/') Object.defineProperty(performance, 'now', { value: () => 0 });
    }, JSON.stringify({ theme: 'baseline', mode }));
    const factory = await context.newPage();
    const element = await context.newPage();
    factory.setDefaultTimeout(20000);
    element.setDefaultTimeout(20000);
    for (const slug of slugs) {
      const scenarios = ['default', ...components[slug].scenarios.map(item => item.id)];
      for (const scenario of scenarios) {
        await checkStageScenario(`${slug} ${scenario} ${mode}`, async () => {
          const left = await open(factory, slug, scenario, false);
          const right = await open(element, slug, scenario, true);
          if (left.errors.length || right.errors.length) fail(`${slug} ${scenario} ${mode} console ${JSON.stringify([...left.errors, ...right.errors])}`);
          if (left.select !== scenario || right.select !== scenario) fail(`${slug} ${scenario} ${mode} scenario select factory=${left.select} element=${right.select}`);
          const lb = left.box ? `${Math.round(left.box.width)}×${Math.round(left.box.height)}` : 'none';
          const rb = right.box ? `${Math.round(right.box.width)}×${Math.round(right.box.height)}` : 'none';
          const sameBox = left.box && right.box && Math.abs(left.box.width - right.box.width) < 1 && Math.abs(left.box.height - right.box.height) < 1;
          if (!sameBox) fail(`${slug} ${scenario} ${mode} box factory ${lb} element ${rb}`);
          const a = join(dir, `${slug}-${scenario}-${mode}-factory.png`);
          const b = join(dir, `${slug}-${scenario}-${mode}-element.png`);
          await left.root.screenshot({ path: a, animations: 'disabled' });
          await right.root.screenshot({ path: b, animations: 'disabled' });
          const count = await differ(a, b);
          const replaced = await right.frame.evaluate(() => (window as unknown as { __stageReplaced?: number }).__stageReplaced ?? -1);
          for (const problem of stageVisualProblems(count, replaced)) fail(`${slug} ${scenario} ${mode} ${problem}`);
          const note = Number(count) === 0 ? 'ok' : `${count} pixels`;
          lines.push(`${slug} ${scenario} ${mode} box ${lb} diff ${note} replaced ${replaced}`);
          console.log(lines.at(-1));
          const listen = elementStage[slug as ElementStageSlug].listen as readonly string[];
          if (mode === 'light' && (listen.includes('click') || listen.includes('checked'))) {
            if (scenario === 'default' && (slug === 'button' || slug === 'switch')) {
              const key = slug === 'switch' ? 'Space' : 'Enter';
              // The factory switch toggles from its input. Focusing the host does not.
              const press = async (page: Page, root: typeof left.root) => {
                if (slug === 'switch') {
                  const input = root.locator('input');
                  if (await input.count()) await input.first().focus();
                  else await root.focus();
                  await page.keyboard.press(key);
                } else await root.press(key);
              };
              await press(factory, left.root);
              await press(element, right.root);
              await factory.waitForTimeout(150);
              const factoryKey = await factory.locator('#playground-status').innerText();
              const elementKey = await element.locator('#playground-status').innerText();
              if (factoryKey !== elementKey) fail(`${slug} ${key} factory "${factoryKey}" element "${elementKey}"`);
              else lines.push(`${slug} ${key} ${factoryKey}`);
            }
            const position = scenario === 'default' ? '' : String(components[slug].scenarios.find(item => item.id === scenario)?.options.position ?? '');
            const clickStage = async (item: typeof left) => {
              // Corner FABs are fixed to the iframe viewport. Align that edge of
              // the iframe with the page viewport before a real pointer click.
              const iframe = await item.frame.frameElement();
              await iframe.evaluate((node, atBottom) => (node as HTMLIFrameElement).scrollIntoView({ block: atBottom ? 'end' : 'start', behavior: 'instant' }), position.startsWith('bottom'));
              await item.root.click();
            };
            await clickStage(left);
            await clickStage(right);
            await factory.waitForTimeout(150);
            const factoryStatus = await factory.locator('#playground-status').innerText();
            const elementStatus = await element.locator('#playground-status').innerText();
            const factorySelect = await factory.locator('#scenario').count() ? await scenarioValue(factory) : '';
            const elementSelect = await element.locator('#scenario').count() ? await scenarioValue(element) : '';
            if (slug === 'button' && scenario === 'favorite') {
              // The element has no toggle attribute, so this click cannot select it.
              lines.push(`${slug} favorite click factory "${factoryStatus}" / ${factorySelect} element "${elementStatus}" / ${elementSelect}`);
            } else if (factoryStatus !== elementStatus || factorySelect !== elementSelect) {
              fail(`${slug} ${scenario} click factory "${factoryStatus}" / ${factorySelect} element "${elementStatus}" / ${elementSelect}`);
            } else lines.push(`${slug} ${scenario} click ${factoryStatus} scenario ${factorySelect}`);
          }
        }, fail);
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
  server.stop(true);
  if (!failed) await rm(dir, { recursive: true, force: true });
}

console.log(lines.join('\n'));
if (failed) {
  console.error(`Stage comparison captures retained at ${dir}`);
  console.error(`${failed} stage element checks failed`);
  process.exit(1);
}
console.log('Stage elements check passed.');
