import { escapeHTML } from "./escape.js";

export function chip(label, selected = false, group = "style") {
  return `<button type="button" class="chip${selected ? " is-selected" : ""}" data-chip="${escapeHTML(label)}" data-group="${escapeHTML(group)}" aria-pressed="${selected}">${escapeHTML(label)}</button>`;
}
