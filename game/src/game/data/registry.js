// Shared data registries. Content files add entries with register(...).
export const MEMBERS = {};
export const SKILLS = {};
export const ITEMS = {};
export const ENEMIES = {};
export const PALS = {};
export const SHOPS = {};
export const ENCOUNTERS = {};

export function register(table, entries) {
  for (const [k, v] of Object.entries(entries)) {
    if (table[k]) console.warn('registry: overriding', k);
    table[k] = { id: k, ...v };
  }
}
