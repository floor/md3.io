export const parts = { fields: 'm-scroll-field*', view: '[data-view]', exposure: '[data-exposure]', shoot: '[data-shoot]', last: '[data-last]' };

// The picture shows what the three values do, in stops from ISO 400, 1/250 s and f/4: twice the light is one more.
export function exposePhoto({ fields, view, exposure, shoot, last }) {
  const show = () => {
    const [iso, shutter, aperture] = fields.map((field) => Number(field.getValue()));
    const stops = Math.round(Math.log2(iso / 400) + Math.log2(250 / shutter) - 2 * Math.log2(aperture / 4));
    view.style.filter = `brightness(${2 ** (stops * 0.45)})`;
    exposure.textContent = `Exposure ${stops > 0 ? '+' : stops < 0 ? '−' : ''}${Math.abs(stops)}`;
  };
  for (const field of fields) field.on('change', show);
  shoot.on('click', () => {
    const shot = view.cloneNode();
    shot.alt = 'The last photo';
    last.replaceChildren(shot);
  });
}
