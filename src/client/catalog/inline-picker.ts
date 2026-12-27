// The time picker in an app's page: <m-timepicker inline>, drawn on the server (server-render.ts).
import 'material/elements/css/progress';
import 'material/elements/css/button';
import 'material/elements/css/icon-button';
import 'material/elements/css/timepicker';
import { defineTimepicker } from 'material/elements';

export const define = (): void => { defineTimepicker(); };
