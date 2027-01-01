/** The classes of the server markup (render.ts) the block takes over, and its states. */
export const PLAYGROUND_CLASSES = {
  STAGES: 'playground-group',
  ROW: 'playground-group--row',
  BLOCK: 'playground',
  VALUE: 'property-value',
  TOOL: 'playground__tool',
  /** A corner of the block holding its buttons (playground__corner--top-start…). */
  CORNER: 'playground__corner',
  OPEN: 'playground__tool--open',
  CODE: 'playground__tool--code',
  MODE: 'playground__tool--mode',
  TURN: 'playground__tool--turn',
  OPTION: 'playground__tool--option',
  /** Opens the figure's settings (withSettings), and the block while they show. */
  SETTINGS: 'playground__tool--settings',
  IS_SETTINGS: 'playground--settings',
  /** The place of a block's controls (controls.ts), and each control's icon button. */
  CONTROLS: 'playground__controls',
  CONTROL: 'playground__tool--control',
  /** A control's menu: the framework menu's spacing (playground.css). */
  MENU: 'playground__control-menu',
  FRAMEWORK: 'playground__tool--framework',
  CODE_VIEW: 'playground__code',
  FRAMEWORKS: 'playground__frameworks',
  /**
   * The component a playground shows, when it opens and closes: data-playground-surface="events" for one that
   * keeps the events' contract (surface.ts), "attribute" for an element whose open attribute is its state.
   */
  SURFACE: 'data-playground-surface',
  /** The figure's settings, folded until the block's settings button opens them (a device stage's controls). */
  SETTINGS_PANEL: 'data-playground-settings',
  /** A modal figure's drawn scrim: a press on it closes the element. */
  SCRIM: 'data-playground-scrim',
  /** A block whose figure is a layout the reader builds (builder/). */
  IS_BUILDER: 'playground--builder',
  IS_CODE: 'playground--code',
  COPY: 'playground__copy',
  REVEAL: 'playground__reveal',
} as const;

/**
 * The contract between a block and the component it shows, for components that open and close (a dialog, a
 * menu, a sheet): the component's element announces its state with `playground:state` ({ open }, bubbling and
 * composed out of its shadow root); the block asks it to open again with `playground:open`.
 */
export const SURFACE_EVENTS = { OPEN: 'playground:open', STATE: 'playground:state', EDIT: 'playground:edit' } as const;
export interface SurfaceState { open: boolean }
/** The edited code as elements' markup (edit.ts, componentMarkup); a surface that shows it prevents the event's default. */
export interface SurfaceEdit { markup: string }
