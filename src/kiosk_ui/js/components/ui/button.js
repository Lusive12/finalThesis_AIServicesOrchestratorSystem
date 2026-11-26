import { escapeHTML } from "./escape.js";

export function button({ id = "", label, variant = "secondary", icon = "", type = "button", disabled = false, ariaLabel = "" }) {
  return `<button class="button button--${escapeHTML(variant)}" type="${escapeHTML(type)}"${id ? ` id="${escapeHTML(id)}"` : ""}${ariaLabel ? ` aria-label="${escapeHTML(ariaLabel)}"` : ""}${disabled ? " disabled" : ""}>${icon ? `<span class="button__icon" aria-hidden="true">${icon}</span>` : ""}<span>${escapeHTML(label)}</span></button>`;
}
