# md3.io: instructions for agents

## Use material components

An example uses a material component wherever one fits (the owner, 2026-11-28; FLO-1740): a list of actions is
`m-list` with `m-list-item`, a separator is `m-divider`, a tile is a clickable `m-card`, an action is `m-button`.
Do not hand-make a control the library ships (`<button class="property-…">` with its own CSS).

Where the library falls short, file the gap as a material issue and use the component as it is; do not work
around it in md3.io. Style a component only through what it offers: its attributes and its documented tokens
(`--mtrl-list-item-container-color`), never by reaching into its shadow root.
