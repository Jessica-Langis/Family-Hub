// Something was saved from outside the screen that lists it (the Add
// sheet): that screen's own loader reloads.
export const announceSaved = table => window.dispatchEvent(new CustomEvent('fh-saved', { detail: { table } }))
export function onSaved(table, reload) {
  const hear = e => { if (e.detail?.table === table) reload() }
  window.addEventListener('fh-saved', hear)
  return () => window.removeEventListener('fh-saved', hear)
}
