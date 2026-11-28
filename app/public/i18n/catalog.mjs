// The server and service worker expose the same file inventory, including offline.
const directory = new URL('../lang/', import.meta.url);
const files =
  directory.protocol === 'file:'
    ? await (await import('node:fs/promises')).readdir(directory)
    : await (await fetch('/languages.json')).json();
export const languages = new Map(
  await Promise.all(
    files
      .filter((name) => /^[a-z]{2,3}\.mjs$/.test(name))
      .map(async (name) => {
        const { default: pack } = await import(new URL(name, directory));
        return [pack.code, pack];
      }),
  ),
);
export const choices = new Map(languages);
for (const pack of languages.values()) {
  for (const [code, dialect] of Object.entries(pack.dialects)) {
    choices.set(code, { ...pack, name: dialect.name, dialect, baseName: pack.name });
  }
}
export function languagePack(code) {
  return choices.get(code === 'or' ? 'od' : code) || choices.get('hi');
}
export function formatText(template, values = {}) {
  return template.replace(/\{(\w+)\}/g, (_, key) => String(values[key] ?? ''));
}
export function translated(code, key, values) {
  return formatText(languagePack(code).ui[key] || languages.get('en').ui[key] || '', values);
}
export function variants(value = '') {
  return value
    .split('|')
    .map((word) => word.toLowerCase().normalize('NFC').trim())
    .filter(Boolean);
}
