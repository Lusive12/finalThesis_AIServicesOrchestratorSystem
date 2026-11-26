import { escapeHTML } from "./escape.js";

export function emptyState({ title, description, icon = "✦" }) {
  return `<div class="empty-state"><span class="empty-state__icon" aria-hidden="true">${icon}</span><strong>${escapeHTML(title)}</strong><p>${escapeHTML(description)}</p></div>`;
}
