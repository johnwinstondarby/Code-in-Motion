// ADR 0062: Player-side terminal colouring, derived from rendered text like the wrap binding.
// The console renderer's output and its protected oracle are unchanged: after each render this
// binding divides prompts and git output into role-bearing spans, keeping every line's text
// exactly as rendered. Themes decide what the roles look like.
import { gitOutputSegments, promptSegments } from './console-git-colours.mjs';

const DONE = 'data-cim-coloured';

function fill(document, node, segments, attribute) {
  const text = node.textContent;
  if (segments.map(part => part.text).join('') !== text) return; // never alter rendered text
  node.replaceChildren(...segments.map(part => {
    if (part.role === null) return document.createTextNode(part.text);
    const span = document.createElement('span');
    span.setAttribute(attribute, part.role);
    span.textContent = part.text;
    return span;
  }));
}

export function createConsoleColourBinding({ rendererRoot }) {
  const document = rendererRoot.ownerDocument;
  let disposed = false;
  return Object.freeze({
    refresh() {
      if (disposed) return;
      for (const prompt of rendererRoot.querySelectorAll(`[data-role="prompt"]:not([${DONE}])`)) {
        prompt.setAttribute(DONE, '');
        fill(document, prompt, promptSegments(prompt.textContent), 'data-sh');
      }
      for (const entry of rendererRoot.querySelectorAll('[data-role="entry"]')) {
        const lines = [...entry.querySelectorAll('[data-role="output-line"]')];
        if (!lines.length || lines.every(line => line.hasAttribute(DONE))) continue;
        const command = entry.querySelector('[data-role="command"]')?.textContent ?? '';
        const texts = lines.map(line => ({ text: line.querySelector('[data-role="output-text"]')?.textContent ?? '' }));
        const segments = gitOutputSegments(command, texts);
        lines.forEach((line, index) => {
          if (line.hasAttribute(DONE)) return;
          line.setAttribute(DONE, '');
          const target = line.querySelector('[data-role="output-text"]');
          if (target && segments[index]) fill(document, target, segments[index], 'data-git');
        });
      }
    },
    dispose() { disposed = true; }
  });
}
