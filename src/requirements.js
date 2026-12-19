/**
 * Requirements management: create, read, update and delete requirements.
 *
 * A requirement is `{ id, title, description, type, priority, status, actor }`
 * where `type` is functional/non-functional, `priority` uses MoSCoW and
 * `status` tracks the analysis lifecycle.
 */
import { ensureCollections, nextId } from './utils.js';

/** Allowed requirement types. */
export const REQUIREMENT_TYPES = Object.freeze(['functional', 'non-functional']);

/** MoSCoW priority values. */
export const MOSCOW_PRIORITIES = Object.freeze(['must', 'should', 'could', 'wont']);

/** Allowed lifecycle statuses. */
export const REQUIREMENT_STATUSES = Object.freeze(['draft', 'approved', 'in-progress', 'done', 'rejected']);

function assertStore(store) {
  ensureCollections(store, ['requirements']);
}

function normalizeEnum(value, allowed, field, fallback) {
  const normalized = String(value ?? fallback).trim().toLowerCase();
  if (!allowed.includes(normalized)) {
    throw new Error(`Invalid ${field} "${value}". Expected one of: ${allowed.join(', ')}`);
  }
  return normalized;
}

/**
 * Validate and normalise requirement fields (id is handled separately).
 *
 * @param {object} [input]
 * @returns {{title: string, description: string, type: string, priority: string, status: string, actor: string|null}}
 */
export function normalizeRequirementInput(input = {}) {
  const title = String(input.title ?? '').trim();
  if (!title) throw new Error('Requirement title is required');

  return {
    title,
    description: String(input.description ?? '').trim(),
    type: normalizeEnum(input.type, REQUIREMENT_TYPES, 'requirement type', 'functional'),
    priority: normalizeEnum(input.priority, MOSCOW_PRIORITIES, 'priority', 'should'),
    status: normalizeEnum(input.status, REQUIREMENT_STATUSES, 'status', 'draft'),
    actor: input.actor == null || String(input.actor).trim() === '' ? null : String(input.actor).trim(),
  };
}

/**
 * Add a requirement to a store document (mutates the store).
 *
 * @param {object} store
 * @param {object} [input]
 * @returns {object} the created requirement
 */
export function addRequirement(store, input = {}) {
  assertStore(store);
  const requirement = {
    id: input.id ? String(input.id) : nextId(store.requirements, 'REQ'),
    ...normalizeRequirementInput(input),
  };
  if (store.requirements.some((item) => item.id === requirement.id)) {
    throw new Error(`Requirement with id ${requirement.id} already exists`);
  }
  store.requirements.push(requirement);
  return requirement;
}

/**
 * List requirements, optionally filtered.
 *
 * @param {object} store
 * @param {{type?: string, priority?: string, status?: string, actor?: string}} [filter]
 * @returns {object[]}
 */
export function listRequirements(store, filter = {}) {
  assertStore(store);
  return store.requirements.filter(
    (item) =>
      (!filter.type || item.type === filter.type) &&
      (!filter.priority || item.priority === filter.priority) &&
      (!filter.status || item.status === filter.status) &&
      (!filter.actor || item.actor === filter.actor),
  );
}

/**
 * Look up one requirement by id.
 *
 * @param {object} store
 * @param {string} id
 * @returns {object}
 */
export function getRequirement(store, id) {
  assertStore(store);
  const requirement = store.requirements.find((item) => item.id === id);
  if (!requirement) throw new Error(`Requirement not found: ${id}`);
  return requirement;
}

/**
 * Update a requirement. The id is immutable.
 *
 * @param {object} store
 * @param {string} id
 * @param {object} [changes]
 * @returns {object}
 */
export function updateRequirement(store, id, changes = {}) {
  const requirement = getRequirement(store, id);
  if (changes.id !== undefined && changes.id !== requirement.id) {
    throw new Error('Requirement id cannot be changed');
  }
  Object.assign(requirement, normalizeRequirementInput({ ...requirement, ...changes }));
  return requirement;
}

/**
 * Remove a requirement by id.
 *
 * @param {object} store
 * @param {string} id
 * @returns {object} the removed requirement
 */
export function removeRequirement(store, id) {
  const requirement = getRequirement(store, id);
  store.requirements = store.requirements.filter((item) => item.id !== id);
  return requirement;
}
