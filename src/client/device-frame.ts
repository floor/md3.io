// A device stage's window (src/server/device-stage.ts): its content's module defines the elements the server drew
// and wires them, as on a component page (src/client/catalog/<module>.ts).
const modules = {
  scaffold: () => import('./catalog/scaffold'),
} as const;

const root = document.querySelector<HTMLElement>('[data-module]');
const wanted = root?.dataset.module;
if (root && wanted && Object.hasOwn(modules, wanted)) {
  void modules[wanted as keyof typeof modules]().then(module => module.define(root))
    .catch(error => console.error(`Could not load the ${wanted} window`, error));
}
export {};
