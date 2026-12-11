import 'material/styles/base';
import './app.css';
import 'material/elements/css/top-app-bar';
import 'material/elements/css/button';
import 'material/elements/css/card';
import 'material/elements/css/progress';
import 'material/elements/css/switch';
import 'material/elements/css/text-field';
import {
  defineAppBar,
  defineButton,
  defineCard,
  defineSwitch,
  defineTextField,
} from 'material/elements';
import { applyTheme } from './theme.js';

defineAppBar();
defineButton();
defineCard();
defineSwitch();
defineTextField();
applyTheme(false);

const name = document.querySelector('#name');
const dark = document.querySelector('#dark');
const greeting = document.querySelector('#greeting');
const empty = greeting.textContent;

dark.addEventListener('change', () => applyTheme(dark.checked));

document.querySelector('#save').addEventListener('click', () => {
  greeting.textContent = name.value ? `Hello, ${name.value}.` : empty;
});

document.querySelector('#clear').addEventListener('click', () => {
  name.value = '';
  greeting.textContent = empty;
});
