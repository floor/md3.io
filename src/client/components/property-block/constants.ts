/** The classes of the server markup (render.ts) the block takes over, and its states. */
export const PROPERTY_BLOCK_CLASSES = {
  STAGES: 'property-stages',
  ROW: 'property-stages--row',
  BLOCK: 'property-stage--apart',
  VALUE: 'property-value',
  TOOL: 'property-tool',
  OPEN: 'property-tool--open',
  CODE: 'property-tool--code',
  MODE: 'property-tool--mode',
  FRAMEWORK: 'property-tool--framework',
  CODE_VIEW: 'property-code-view',
  FRAMEWORKS: 'property-frameworks',
  SURFACE: 'property-surface',
  IS_CODE: 'is-code',
} as const;

/**
 * The contract between a block and the component it shows, for components that open and close (a dialog, a
 * menu, a sheet): the component's element announces its state with `md3-surface-state` ({ open }, bubbling and
 * composed out of its shadow root); the block asks it to open again with `md3-open`.
 */
export const SURFACE_EVENTS = { OPEN: 'md3-open', STATE: 'md3-surface-state' } as const;
export interface SurfaceState { open: boolean }

/** The documentation's framework choice, saved as its chips save it (docs-frameworks.ts). */
export const FRAMEWORK_STORAGE = 'md3-example-framework';
