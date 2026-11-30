import hljs from 'highlight.js/lib/core';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
hljs.registerLanguage('javascript', javascript); hljs.registerLanguage('typescript', typescript); hljs.registerLanguage('xml', xml);
export const highlightCode = (text: string, framework: string) => hljs.highlight(text, { language: framework === 'vanilla' ? 'javascript' : framework === 'react' || framework === 'solid' ? 'typescript' : 'xml' }).value;
