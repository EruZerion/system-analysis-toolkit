/**
 * Actors and use cases.
 *
 * A use case captures the actor, preconditions, a main flow, alternate flows
 * and links to requirement ids. Requirement links are validated against the
 * store so the analysis stays consistent.
 */
import { ensureCollections, nextId, toList } from './utils.js';

function assertStore(store) {
  ensureCollections(store, ['actors', 'useCases', 'requirements']);
}

/**
 * Add an actor to a store document.
 *
 * @param {object} store
 * @param {{name?: string, description?: string, id?: string}} [input]
 * @returns {object}
 */
export function addActor(store, input = {}) {
  ensureCollections(store, ['actors']);
  const name = String(input.name ?? '').trim();
  if (!name) throw new Error('Actor name is required');
  if (store.actors.some((actor) => actor.name.toLowerCase() === name.toLowerCase())) {
    throw new Error(`Actor "${name}" already exists`);
  }
  const actor = {
    id: input.id ? String(input.id) : nextId(store.actors, 'ACT'),
    name,
    description: String(input.description ?? '').trim(),
  };
  store.actors.push(actor);
  return actor;
}

/**
 * List actors.
 *
 * @param {object} store
 * @returns {object[]}
 */
export function listActors(store) {
  ensureCollections(store, ['actors']);
  return [...store.actors];
}

/**
 * Resolve an actor by name (case-insensitive) or id.
 *
 * @param {object} store
 * @param {string} reference
 * @returns {object}
 */
export function getActor(store, reference) {
  ensureCollections(store, ['actors']);
  const value = String(reference ?? '').trim();
  const actor = store.actors.find(
    (item) => item.id === value || item.name.toLowerCase() === value.toLowerCase(),
  );
  if (!actor) throw new Error(`Unknown actor "${value}". Add it first with addActor().`);
  return actor;
}

function normalizeUseCaseInput(store, input = {}) {
  const title = String(input.title ?? '').trim();
  if (!title) throw new Error('Use case title is required');

  const actor = getActor(store, input.actor).name;
  const mainFlow = toList(input.mainFlow);
  if (mainFlow.length === 0) throw new Error('Use case main flow must contain at least one step');

  const requirementIds = [...new Set(toList(input.requirementIds))];
  const knownIds = new Set(store.requirements.map((requirement) => requirement.id));
  const missing = requirementIds.filter((id) => !knownIds.has(id));
  if (missing.length > 0) throw new Error(`Unknown requirement id(s): ${missing.join(', ')}`);

  return {
    title,
    description: String(input.description ?? '').trim(),
    actor,
    preconditions: toList(input.preconditions),
    mainFlow,
    alternateFlows: toList(input.alternateFlows),
    requirementIds,
  };
}

/**
 * Add a use case to a store document.
 *
 * @param {object} store
 * @param {object} [input]
 * @returns {object}
 */
export function addUseCase(store, input = {}) {
  assertStore(store);
  const useCase = {
    id: input.id ? String(input.id) : nextId(store.useCases, 'UC'),
    ...normalizeUseCaseInput(store, input),
  };
  if (store.useCases.some((item) => item.id === useCase.id)) {
    throw new Error(`Use case with id ${useCase.id} already exists`);
  }
  store.useCases.push(useCase);
  return useCase;
}

/**
 * List use cases, optionally filtered by actor or linked requirement.
 *
 * @param {object} store
 * @param {{actor?: string, requirementId?: string}} [filter]
 * @returns {object[]}
 */
export function listUseCases(store, filter = {}) {
  ensureCollections(store, ['useCases']);
  return store.useCases.filter(
    (useCase) =>
      (!filter.actor || useCase.actor === filter.actor) &&
      (!filter.requirementId || (useCase.requirementIds ?? []).includes(filter.requirementId)),
  );
}

/**
 * Look up a use case by id.
 *
 * @param {object} store
 * @param {string} id
 * @returns {object}
 */
export function getUseCase(store, id) {
  ensureCollections(store, ['useCases']);
  const useCase = store.useCases.find((item) => item.id === id);
  if (!useCase) throw new Error(`Use case not found: ${id}`);
  return useCase;
}

/**
 * Link an existing requirement to a use case (idempotent).
 *
 * @param {object} store
 * @param {string} useCaseId
 * @param {string} requirementId
 * @returns {object}
 */
export function linkRequirement(store, useCaseId, requirementId) {
  assertStore(store);
  const useCase = getUseCase(store, useCaseId);
  if (!store.requirements.some((requirement) => requirement.id === requirementId)) {
    throw new Error(`Unknown requirement id: ${requirementId}`);
  }
  if (!useCase.requirementIds.includes(requirementId)) {
    useCase.requirementIds.push(requirementId);
  }
  return useCase;
}

/**
 * Remove a use case by id.
 *
 * @param {object} store
 * @param {string} id
 * @returns {object}
 */
export function removeUseCase(store, id) {
  const useCase = getUseCase(store, id);
  store.useCases = store.useCases.filter((item) => item.id !== id);
  return useCase;
}
