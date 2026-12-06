import { elementStage, type ElementStageSlug } from '../src/shared/stage-elements';

/** Ignore at most 1% color distance from rasterization; no pixels may differ beyond it. */
export const STAGE_COLOR_FUZZ_PERCENT = 1;
export const MAX_STAGE_PIXEL_DIFFERENCE = 0;

export function requestedStageElements(requested: string | undefined): ElementStageSlug[] {
  if (!requested?.trim()) throw new Error('Set STAGE_ELEMENTS=1 or a comma-separated element-stage slug list.');
  if (requested === '1') return (Object.keys(elementStage) as ElementStageSlug[]).filter(slug => slug !== 'slider');
  const slugs = [...new Set(requested.split(',').map(slug => slug.trim()))];
  for (const slug of slugs) {
    if (!Object.hasOwn(elementStage, slug)) throw new Error(`not an element-stage page: ${slug || '(empty)'}`);
  }
  return slugs as ElementStageSlug[];
}

export function stageVisualProblems(pixels: number, replaced: number): string[] {
  const problems: string[] = [];
  if (!Number.isFinite(pixels) || pixels < 0 || pixels > MAX_STAGE_PIXEL_DIFFERENCE) {
    problems.push(`pixel difference ${pixels}, tolerance ${MAX_STAGE_PIXEL_DIFFERENCE}`);
  }
  if (replaced !== 0) problems.push(`adopted stage replaced ${replaced} times (expected 0)`);
  return problems;
}

/** A failed gesture or load belongs to its scenario, not the rest of the sweep. */
export async function checkStageScenario(label: string, check: () => Promise<void>, fail: (message: string) => void): Promise<void> {
  try { await check(); }
  catch (error) {
    const message = error instanceof Error ? error.message.split('\n')[0] : String(error);
    fail(`${label}: ${message}`);
  }
}
