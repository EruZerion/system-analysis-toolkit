/**
 * Entity Relationship Diagram (ERD) model.
 *
 * Entities own attributes (`name`, `type`, `pk`, `fk`, `nullable`) and
 * relations connect two entities with a cardinality of 1:1, 1:N or N:M.
 * Structural problems (duplicate entities, unknown relation targets and
 * invalid cardinalities) are rejected when data is added; `validateErd`
 * re-checks a document and returns every issue it finds.
 */
import { ensureCollections, nextId, toBoolean } from './utils.js';

/** Supported relation cardinalities. */
export const CARDINALITIES = Object.freeze(['1:1', '1:N', 'N:M']);

function normalizeAttribute(raw, index) {
  if (typeof raw === 'string') {
    const [name, type, ...flags] = raw.split(':').map((part) => part.trim());
    return normalizeAttribute(
      {
        name,
        type,
        pk: flags.includes('pk'),
        fk: flags.includes('fk'),
        nullable: flags.includes('not-null') || flags.includes('required') ? false : true,
      },
      index,
    );
  }

  const name = String(raw?.name ?? '').trim();
  if (!name) throw new Error(`Attribute #${index + 1} name is required`);
  const type = String(raw?.type ?? '').trim();
  if (!type) throw new Error(`Attribute "${name}" type is required`);

  return {
    name,
    type,
    pk: toBoolean(raw.pk, false),
    fk: toBoolean(raw.fk, false),
    nullable: toBoolean(raw.nullable, true),
  };
}

/**
 * Add an entity to a store document.
 *
 * @param {object} store
 * @param {{name?: string, attributes?: Array<string|object>, id?: string}} [input]
 * @returns {object}
 */
export function addEntity(store, input = {}) {
  ensureCollections(store, ['entities', 'relations']);
  const name = String(input.name ?? '').trim();
  if (!name) throw new Error('Entity name is required');
  if (store.entities.some((entity) => entity.name.toLowerCase() === name.toLowerCase())) {
    throw new Error(`Entity "${name}" already exists`);
  }

  const attributes = (input.attributes ?? []).map(normalizeAttribute);
  const seen = new Set();
  for (const attribute of attributes) {
    const key = attribute.name.toLowerCase();
    if (seen.has(key)) throw new Error(`Duplicate attribute "${attribute.name}" on entity "${name}"`);
    seen.add(key);
  }

  const entity = {
    id: input.id ? String(input.id) : nextId(store.entities, 'ENT'),
    name,
    attributes,
  };
  store.entities.push(entity);
  return entity;
}

/**
 * Resolve an entity by name (case-insensitive) or id.
 *
 * @param {object} store
 * @param {string} reference
 * @returns {object}
 */
export function getEntity(store, reference) {
  ensureCollections(store, ['entities']);
  const value = String(reference ?? '').trim();
  const entity = store.entities.find(
    (item) => item.id === value || item.name.toLowerCase() === value.toLowerCase(),
  );
  if (!entity) throw new Error(`Unknown entity: ${value}`);
  return entity;
}

/**
 * List entities.
 *
 * @param {object} store
 * @returns {object[]}
 */
export function listEntities(store) {
  ensureCollections(store, ['entities']);
  return [...store.entities];
}

/**
 * Add a relation between two existing entities.
 *
 * @param {object} store
 * @param {{from?: string, to?: string, cardinality?: string, label?: string, id?: string}} [input]
 * @returns {object}
 */
export function addRelation(store, input = {}) {
  ensureCollections(store, ['entities', 'relations']);
  const from = getEntity(store, input.from).name;
  const to = getEntity(store, input.to).name;

  const cardinality = String(input.cardinality ?? '').trim();
  if (!CARDINALITIES.includes(cardinality)) {
    throw new Error(`Invalid cardinality "${cardinality}". Expected one of: ${CARDINALITIES.join(', ')}`);
  }

  if (store.relations.some((rel) => rel.from === from && rel.to === to && rel.cardinality === cardinality)) {
    throw new Error(`Relation ${from} -> ${to} (${cardinality}) already exists`);
  }

  const relation = {
    id: input.id ? String(input.id) : nextId(store.relations, 'REL'),
    from,
    to,
    cardinality,
    label: String(input.label ?? '').trim(),
  };
  store.relations.push(relation);
  return relation;
}

/**
 * List relations.
 *
 * @param {object} store
 * @returns {object[]}
 */
export function listRelations(store) {
  ensureCollections(store, ['relations']);
  return [...store.relations];
}

/**
 * Remove an entity that is not referenced by any relation.
 *
 * @param {object} store
 * @param {string} reference
 * @returns {object}
 */
export function removeEntity(store, reference) {
  const entity = getEntity(store, reference);
  const references = (store.relations ?? []).filter(
    (relation) => relation.from === entity.name || relation.to === entity.name,
  );
  if (references.length > 0) {
    throw new Error(`Cannot remove entity "${entity.name}": referenced by ${references.length} relation(s)`);
  }
  store.entities = store.entities.filter((item) => item.id !== entity.id);
  return entity;
}

/**
 * Validate the whole ERD section of a document.
 *
 * @param {object} store
 * @returns {{valid: boolean, errors: string[]}}
 */
export function validateErd(store) {
  ensureCollections(store, ['entities', 'relations']);
  const errors = [];
  const names = new Set();

  for (const entity of store.entities) {
    const name = String(entity.name ?? '').trim();
    if (!name) {
      errors.push('Entity with an empty name');
      continue;
    }
    const key = name.toLowerCase();
    if (names.has(key)) errors.push(`Duplicate entity "${name}"`);
    names.add(key);
  }

  for (const relation of store.relations) {
    const label = relation.id ?? `${relation.from} -> ${relation.to}`;
    if (!names.has(String(relation.from ?? '').toLowerCase())) {
      errors.push(`Relation ${label} has unknown source entity "${relation.from}"`);
    }
    if (!names.has(String(relation.to ?? '').toLowerCase())) {
      errors.push(`Relation ${label} has unknown target entity "${relation.to}"`);
    }
    if (!CARDINALITIES.includes(relation.cardinality)) {
      errors.push(`Relation ${label} has invalid cardinality "${relation.cardinality}"`);
    }
  }

  return { valid: errors.length === 0, errors };
}
