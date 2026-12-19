/**
 * Small internal helpers shared by the domain modules.
 *
 * Nothing here is part of the public API; it is deliberately kept free of
 * dependencies so the toolkit stays usable fully offline.
 */

/**
 * Return the next sequential identifier for a collection, e.g. `REQ-003`.
 * Uses the highest existing numeric suffix so ids stay stable after deletes.
 *
 * @param {Array<{id?: string}>} items
 * @param {string} prefix
 * @returns {string}
 */
export function nextId(items, prefix) {
  let max = 0;
  const pattern = new RegExp(`^${prefix}-(\\d+)$`);
  for (const item of items ?? []) {
    const match = pattern.exec(String(item?.id ?? ''));
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `${prefix}-${String(max + 1).padStart(3, '0')}`;
}

/**
 * Normalise a value that may be a single string, an array, or a
 * newline/semicolon/pipe separated string into a clean array of strings.
 *
 * @param {unknown} value
 * @returns {string[]}
 */
export function toList(value) {
  if (value == null) return [];
  const parts = Array.isArray(value) ? value : String(value).split(/\r?\n|;|\|/);
  return parts.map((part) => String(part).trim()).filter(Boolean);
}

/**
 * Assert that a value is a store-like object and make sure the requested
 * collection properties exist as arrays.
 *
 * @param {Record<string, unknown>} store
 * @param {string[]} keys
 * @returns {Record<string, unknown>}
 */
export function ensureCollections(store, keys) {
  if (!store || typeof store !== 'object' || Array.isArray(store)) {
    throw new Error('A project store object is required');
  }
  for (const key of keys) {
    if (!Array.isArray(store[key])) store[key] = [];
  }
  return store;
}

/**
 * Interpret common boolean-ish values coming from JSON or the CLI.
 *
 * @param {unknown} value
 * @param {boolean} fallback
 * @returns {boolean}
 */
export function toBoolean(value, fallback = false) {
  if (value === undefined || value === null) return fallback;
  if (typeof value === 'string') {
    return !['false', '0', 'no', 'off', ''].includes(value.trim().toLowerCase());
  }
  return Boolean(value);
}
