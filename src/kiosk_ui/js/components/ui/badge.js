import { escapeHTML } from "./escape.js";

export function badge(label, tone = "neutral") {
  return `<span class="badge badge--${escapeHTML(tone)}"><i aria-hidden="true"></i>${escapeHTML(label)}</span>`;
}
