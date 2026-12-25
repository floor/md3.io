// Material's elements as markup, written the same on the server and in the browser.
export type Attributes = Record<string, string | number | boolean | undefined>;
export const escape = (text: string) => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const m = (name: string, attrs: Attributes = {}, content = '') => `<m-${name}${Object.entries(attrs)
  .map(([key, value]) => value === true ? ` ${key}` : value === false || value === undefined ? '' : ` ${key}="${escape(String(value))}"`).join('')}>${content}</m-${name}>`;
