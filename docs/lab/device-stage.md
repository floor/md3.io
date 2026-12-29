---
created: 2026-12-24
updated: 2026-12-24
status: draft
---

# Device stage

A device stage shows content on a phone, a tablet or a desktop, at the device's own size. The reader chooses the device, its model and whether it is turned, then zooms and moves it. The content follows the window size class, as it would on the real device.

## Where it lives

The device stage is part of md3.io for now, not of material-addons yet; its import will change when it moves there. The server draws a stage with `deviceStage(config, options?)` in `src/server/device-stage.ts`. In the browser, `src/client/device-stage` takes over every `[data-device-stage]` figure. The model, the cameras and the sizes are in `src/shared/device-stage.ts`, shared by both.

## Create a stage

```ts fragment
import { deviceStage } from './src/server/device-stage';

const html = deviceStage({
  content: 'inbox',
  title: 'Inbox',
  devices: ['phone', 'tablet', 'desktop'],
  device: 'phone',
  height: 640,
});
```

The server draws the whole stage before the first paint: the device's frame, its content at the device's size, and the controls. A short script in the stage places the device from its camera before the stage is shown, so the device never appears in another place first.

## Configuration

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `content` | `string` | (required) | The content to show, by name: `inbox`, `trips` or `feed`. |
| `title` | `string` | (required) | Names the stage with its device: "Inbox on iPhone 17". |
| `devices` | `('phone' \| 'tablet' \| 'desktop' \| 'none')[]` | (required) | The kinds of device offered, in order; `none` is no device (see [No device](#no-device)). |
| `device` | `'phone' \| 'tablet' \| 'desktop' \| 'none'` | (required) | The kind shown first. |
| `models` | `{ phone?, tablet?, desktop? }` | each kind's own | The model each kind shows first, such as `{ phone: 'iphone-17' }`. |
| `landscape` | `boolean` | `false` | Phones and tablets start turned. |
| `cameras` | `{ phone?, tablet?, desktop? }` | `fit` | Where each kind's camera looks (see [Cameras](#cameras)). A device the reader turns is shown whole, within the camera's `margin`. |
| `window` | `boolean \| 'near'` | `false` | Draws the content in a real window (see [In the page or in a window](#in-the-page-or-in-a-window)). |
| `params` | `Record<string, string>` | `{}` | Passed to the content. |
| `height` | `number` | `600` | The stage's height in CSS pixels. |
| `overlays` | `boolean` | `false` | The content opens Material's tooltips or menus. They open in the browser's top layer, which a scaled device does not contain: with this option they are drawn at the device's scale too. Thin lines can then look uneven below 100%. |
| `still` | `boolean` | `false` | Shown, not handled, as in a page's header: no controls, no drag or zoom; the camera places the device as the stage resizes. |

The second argument holds what a configuration cannot, as JSON: `frameDocument`, the document of a real window (`window: true`), and `markup`, content the caller has drawn (a playground's figure, its elements already rendered), shown in place of a named content, in the page. With `markup`, `module` names the catalog module that brings it to life, when the page does not already. `folded` starts the controls folded, for the settings button of the playground around the stage.

## Devices and models

Each kind has its models; the reader chooses one in the stage's menu, and the stage keeps each kind's choice while the reader switches kinds. A phone's or a tablet's size is its whole screen in CSS pixels; its app's window is the screen under the status bar. A desktop's size is its browser window's page, under the title bar. Phones and tablets turn; a desktop does not.

| Model | Kind | Screen | Size class, upright | Source |
| --- | --- | --- | --- | --- |
| iPhone SE | Phone | 375 × 667 | Compact | Apple Tech Specs, 1334 by 750 pixels |
| iPhone 13 mini | Phone | 375 × 812 | Compact | Playwright 1.63 |
| iPhone 17 | Phone | 402 × 874 | Compact | Playwright 1.63 |
| iPhone Air | Phone | 420 × 912 | Compact | Playwright 1.63 |
| iPhone 17 Pro Max | Phone | 440 × 956 | Compact | Playwright 1.63 |
| Pixel 10 | Phone | 360 × 808 | Compact | Playwright 1.63 |
| Pixel 10 Pro | Phone | 427 × 952 | Compact | Playwright 1.63 |
| Galaxy Z Flip 7 | Phone | 360 × 840 | Compact | Playwright 1.63 |
| Galaxy Z Fold 7, open | Phone | 984 × 1092 | Expanded | Playwright 1.63 |
| iPad mini | Tablet | 744 × 1133 | Medium | Apple Tech Specs, 2266 by 1488 pixels |
| iPad Air 11-inch | Tablet | 820 × 1180 | Medium | Apple Tech Specs, 2360 by 1640 pixels |
| iPad Pro 11-inch | Tablet | 834 × 1210 | Medium | Apple Tech Specs, 2420 by 1668 pixels |
| Galaxy Tab S9 | Tablet | 640 × 1024 | Medium | Playwright 1.63 |
| 1024 × 768 | Desktop | 1024 × 768 | Expanded | A browser window |
| 1280 × 800 | Desktop | 1280 × 800 | Large | A browser window |
| 1440 × 900 | Desktop | 1440 × 900 | Large | A browser window |
| 1920 × 1080 | Desktop | 1920 × 1080 | Extra-large | A browser window |

Playwright's sizes are those of its device list, the one its emulation uses. Apple's resolutions are read on its Tech Specs pages, at 2 pixels to the CSS pixel. Each kind starts on its own model unless the configuration names another: the Pixel 10 Pro, the iPad Pro 11-inch and the 1440 × 900 window.

The frames are drawn, not measured: one per family, with its corners and its camera's cutout (an island, a notch or a punch hole), and the iPhone SE's chins and home button. Turned, a phone leaves its cutout out, as it would sit at a side, in the app's way.

### No device

`none` shows the content alone on the stage, as a playground shows a component: no frame, no bar, no model, no turn. The content is the stage's size, at its real size in the stage's middle unless its camera says otherwise; Fit brings it back there. An app fills it and paints its window, and its size class is the stage's; a component sits in the middle, on the stage's background.

## Window size classes

The controls name the device's size and its window size class, by the window's width, as M3 defines them:

| Class | Window width |
| --- | --- |
| Compact | Under 600 |
| Medium | 600 to 839 |
| Expanded | 840 to 1199 |
| Large | 1200 to 1599 |
| Extra-large | 1600 and up |

The server writes the class from these widths. In the browser, the stage reads it from material's `observeSize` on the screen the content meets, the same measure the scaffold uses.

## Cameras

A camera says where the stage looks: `zoom` is the device's scale (`1` is its real size) or `'fit'`, the whole device in the stage with a 24 px margin. `at` is a point of the device and `on` a point of the stage, both in fractions of their width and height: the camera puts the one on the other. `margin` is the least room, in CSS pixels, at each side of the device: a stage too narrow for it zooms out.

```ts fragment
deviceStage({
  content: 'inbox',
  title: 'Inbox',
  devices: ['phone'],
  device: 'phone',
  height: 420,
  cameras: { phone: { zoom: 0.8, at: [0.5, 1], on: [0.5, 0.96] } },
});
```

Here the phone's bottom edge sits near the stage's bottom edge, at 80%: the rest of the phone runs off the stage. The stage cuts what leaves it; the device's frame is never cut. The reader can zoom from 10% to 200%, and at least 64 px of the device stay on the stage however it is moved.

## In the page or in a window

| `window` | The content | For |
| --- | --- | --- |
| `false` | Drawn in the page, in a screen at the device's size. | Content that sizes itself by its container, as material's scaffold does. |
| `true` | A real window (an iframe) whose document is written into the page. | Content that reads the window itself: its media queries, or overlays on the body or in the top layer. A stage seen on load. |
| `'near'` | A real window that loads its own address as the stage nears the screen. | The same, further down the page, where the request costs nothing seen. |

A real window follows the page's theme, its light or dark mode and its direction as the reader changes them.

## Accessibility

### The stage

- The stage is a group described as a "device stage" and named after its content and device, with how to use it: "Inbox on iPhone 17: drag the frame to move it, Ctrl and the wheel or a pinch to zoom". It takes the focus with Tab.
- The screen is a region named "Inbox on iPhone 17", or a real window with that title. The device's frame, its status bar and its title bar are hidden from assistive technology.
- Changing the device, the model or the turn renames the stage and its screen.

### Keyboard

| Key | Action |
| --- | --- |
| Arrow keys | Move the view, 40 px a press. |
| Shift + arrow keys | Move the view, 120 px a press. |
| + or = | Zoom in. |
| − | Zoom out. |
| 0 | Back to the camera's view. |

Keys pressed inside the app are the app's own.

### Pointer and touch

- A drag on the stage or on the frame moves the device, and selects no text; a drag inside the app is the app's.
- Ctrl or ⌘ with the wheel zooms around the pointer; the wheel alone scrolls the page.
- On a touch screen, one finger scrolls the page, as anywhere else, and two fingers move and zoom the device.

### Controls

- The kinds are material's connected button group, one choice at a time; each button is named Phone, Tablet or Desktop.
- The model is a button named "Model: iPhone 17" that opens material's menu of the kind's models. The arrow keys move in the menu, Enter chooses, and Escape closes it, the focus back on the button.
- The turn is a toggle button named "Landscape", pressed while the device is turned. It is not shown for a desktop.
- The zoom buttons are named Zoom out, Zoom in and Fit the device, each with a tooltip. The scale between them shows the zoom and returns the device to its real size.
- The controls are extra small (32 px) with a mouse, and small (40 px) on a touch screen.

### Not handled yet

- A change of zoom is not announced; the scale's name changes with it.
- The arrow keys do not follow the page's direction in right to left.
- A part of the device off the stage is still read by a screen reader: the whole app is in the page.
