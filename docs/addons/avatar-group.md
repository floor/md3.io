---
created: 2026-12-15
updated: 2026-12-15
status: published
---

# Avatar group

An avatar group shows collaborators, attendees, or other people together. An overflow count shows how many people do not have a visible avatar.

## Show document collaborators

```js
import 'material/styles/base';
import 'material-addons/styles';
import { createAvatarGroup } from 'material-addons/components/avatar-group';

const group = createAvatarGroup({
  label: 'Document collaborators',
  items: [{ name: 'Ada Lovelace' }, { name: 'Grace Hopper' }, { name: 'Mary Jackson' }],
  maxVisible: 2,
});
document.body.append(group.element);
```

Name the group with `label` and give each person a name. The library derives initials from the name, or uses `initials` or an image `src` when supplied. Call `group.destroy()` when removing it.

[Upstream Avatar group guide](https://github.com/floor/material-addons/blob/main/src/components/avatar-group/README.md#avatar-group).
