import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyStore } from '../src/store.js';
import {
  CARDINALITIES,
  addEntity,
  addRelation,
  getEntity,
  listEntities,
  listRelations,
  removeEntity,
  validateErd,
} from '../src/erd.js';

test('adds entities with object and shorthand attributes', () => {
  const store = createEmptyStore();
  const entity = addEntity(store, {
    name: 'Book',
    attributes: [
      'id:integer:pk',
      { name: 'title', type: 'string', nullable: false },
      'author_id:integer:fk:not-null',
    ],
  });

  assert.equal(entity.id, 'ENT-001');
  assert.equal(entity.attributes[0].name, 'id');
  assert.equal(entity.attributes[0].pk, true);
  assert.equal(entity.attributes[0].nullable, true);
  assert.equal(entity.attributes[1].nullable, false);
  assert.equal(entity.attributes[2].fk, true);
  assert.equal(entity.attributes[2].nullable, false);
  assert.equal(listEntities(store).length, 1);
});

test('rejects duplicate entity names case-insensitively', () => {
  const store = createEmptyStore();
  addEntity(store, { name: 'Book' });
  assert.throws(() => addEntity(store, { name: 'book' }), /already exists/);
});

test('rejects invalid attributes', () => {
  const store = createEmptyStore();
  assert.throws(() => addEntity(store, { name: 'X', attributes: ['id'] }), /type is required/);
  assert.throws(() => addEntity(store, { name: 'X', attributes: ['id:integer', 'id:string'] }), /Duplicate attribute/);
});

test('adds relations between existing entities', () => {
  const store = createEmptyStore();
  addEntity(store, { name: 'Member' });
  addEntity(store, { name: 'Loan' });
  const relation = addRelation(store, { from: 'Member', to: 'Loan', cardinality: '1:N', label: 'borrows' });

  assert.equal(relation.id, 'REL-001');
  assert.equal(relation.from, 'Member');
  assert.equal(relation.to, 'Loan');
  assert.equal(relation.cardinality, '1:N');
  assert.deepEqual(CARDINALITIES, ['1:1', '1:N', 'N:M']);
  assert.equal(listRelations(store).length, 1);
});

test('rejects relations with unknown targets', () => {
  const store = createEmptyStore();
  addEntity(store, { name: 'Member' });
  assert.throws(() => addRelation(store, { from: 'Member', to: 'Ghost', cardinality: '1:N' }), /Unknown entity: Ghost/);
  assert.throws(() => addRelation(store, { from: 'Ghost', to: 'Member', cardinality: '1:N' }), /Unknown entity: Ghost/);
});

test('rejects invalid cardinalities', () => {
  const store = createEmptyStore();
  addEntity(store, { name: 'A' });
  addEntity(store, { name: 'B' });
  assert.throws(() => addRelation(store, { from: 'A', to: 'B', cardinality: '1:2' }), /Invalid cardinality/);
});

test('rejects duplicate relations', () => {
  const store = createEmptyStore();
  addEntity(store, { name: 'A' });
  addEntity(store, { name: 'B' });
  addRelation(store, { from: 'A', to: 'B', cardinality: '1:1' });
  assert.throws(() => addRelation(store, { from: 'A', to: 'B', cardinality: '1:1' }), /already exists/);
});

test('validateErd reports structural problems in a corrupted store', () => {
  const store = createEmptyStore();
  addEntity(store, { name: 'A' });
  store.entities.push({ id: 'ENT-002', name: 'a', attributes: [] });
  store.relations.push({ id: 'REL-001', from: 'A', to: 'Missing', cardinality: '1:N' });
  store.relations.push({ id: 'REL-002', from: 'A', to: 'A', cardinality: 'X:Y' });

  const report = validateErd(store);
  assert.equal(report.valid, false);
  assert.ok(report.errors.some((error) => /Duplicate entity "a"/.test(error)));
  assert.ok(report.errors.some((error) => /unknown target entity "Missing"/.test(error)));
  assert.ok(report.errors.some((error) => /invalid cardinality "X:Y"/.test(error)));
});

test('removeEntity refuses to break relations', () => {
  const store = createEmptyStore();
  addEntity(store, { name: 'A' });
  addEntity(store, { name: 'B' });
  addRelation(store, { from: 'A', to: 'B', cardinality: 'N:M' });
  assert.throws(() => removeEntity(store, 'A'), /referenced by 1 relation/);
  assert.equal(getEntity(store, 'A').name, 'A');
});
