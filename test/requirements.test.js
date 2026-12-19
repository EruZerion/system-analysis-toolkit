import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyStore } from '../src/store.js';
import {
  MOSCOW_PRIORITIES,
  REQUIREMENT_STATUSES,
  REQUIREMENT_TYPES,
  addRequirement,
  getRequirement,
  listRequirements,
  removeRequirement,
  updateRequirement,
} from '../src/requirements.js';

test('adds requirements with sequential ids and defaults', () => {
  const store = createEmptyStore();
  const first = addRequirement(store, { title: 'Members can log in' });
  const second = addRequirement(store, {
    title: 'Audit every login',
    type: 'non-functional',
    priority: 'must',
    actor: 'Member',
  });

  assert.equal(first.id, 'REQ-001');
  assert.equal(second.id, 'REQ-002');
  assert.equal(first.type, 'functional');
  assert.equal(first.priority, 'should');
  assert.equal(first.status, 'draft');
  assert.equal(second.type, 'non-functional');
  assert.equal(second.actor, 'Member');
  assert.deepEqual(REQUIREMENT_TYPES, ['functional', 'non-functional']);
  assert.ok(MOSCOW_PRIORITIES.includes('must'));
  assert.ok(REQUIREMENT_STATUSES.includes('draft'));
});

test('requires a title', () => {
  const store = createEmptyStore();
  assert.throws(() => addRequirement(store, { description: 'No title' }), /title is required/);
});

test('rejects invalid type, priority and status', () => {
  const store = createEmptyStore();
  assert.throws(() => addRequirement(store, { title: 'X', type: 'technical' }), /Invalid requirement type/);
  assert.throws(() => addRequirement(store, { title: 'X', priority: 'urgent' }), /Invalid priority/);
  assert.throws(() => addRequirement(store, { title: 'X', status: 'open' }), /Invalid status/);
});

test('lists requirements with filters', () => {
  const store = createEmptyStore();
  addRequirement(store, { title: 'A', type: 'functional', priority: 'must', actor: 'Member' });
  addRequirement(store, { title: 'B', type: 'non-functional', priority: 'could', actor: 'Admin' });
  addRequirement(store, { title: 'C', type: 'functional', priority: 'could' });

  assert.equal(listRequirements(store).length, 3);
  assert.deepEqual(listRequirements(store, { type: 'functional' }).map((item) => item.title), ['A', 'C']);
  assert.deepEqual(listRequirements(store, { priority: 'could' }).map((item) => item.title), ['B', 'C']);
  assert.deepEqual(listRequirements(store, { actor: 'Admin' }).map((item) => item.title), ['B']);
});

test('updates a requirement without changing its id', () => {
  const store = createEmptyStore();
  const requirement = addRequirement(store, { title: 'Old title' });
  const updated = updateRequirement(store, requirement.id, { title: 'New title', status: 'approved' });

  assert.equal(updated.id, 'REQ-001');
  assert.equal(updated.title, 'New title');
  assert.equal(updated.status, 'approved');
  assert.throws(() => updateRequirement(store, requirement.id, { id: 'REQ-999' }), /id cannot be changed/);
});

test('gets and removes requirements', () => {
  const store = createEmptyStore();
  addRequirement(store, { title: 'Keep' });
  const removable = addRequirement(store, { title: 'Remove' });

  assert.equal(getRequirement(store, removable.id).title, 'Remove');
  const removed = removeRequirement(store, removable.id);
  assert.equal(removed.title, 'Remove');
  assert.equal(store.requirements.length, 1);
  assert.throws(() => getRequirement(store, removable.id), /not found/);
});

test('rejects duplicate explicit ids', () => {
  const store = createEmptyStore();
  addRequirement(store, { title: 'First', id: 'REQ-007' });
  assert.throws(() => addRequirement(store, { title: 'Second', id: 'REQ-007' }), /already exists/);
});
