import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyStore } from '../src/store.js';
import { addRequirement } from '../src/requirements.js';
import {
  addActor,
  addUseCase,
  getActor,
  getUseCase,
  linkRequirement,
  listActors,
  listUseCases,
  removeUseCase,
} from '../src/usecases.js';

function fixture() {
  const store = createEmptyStore();
  addRequirement(store, { title: 'Members can borrow books', actor: 'Member' });
  addActor(store, { name: 'Member', description: 'Library member' });
  return store;
}

test('adds actors with sequential ids and rejects duplicates', () => {
  const store = createEmptyStore();
  const actor = addActor(store, { name: 'Member' });
  assert.equal(actor.id, 'ACT-001');
  assert.equal(actor.name, 'Member');
  assert.throws(() => addActor(store, { name: 'member' }), /already exists/);
  assert.throws(() => addActor(store, { name: '' }), /name is required/);
  assert.equal(listActors(store).length, 1);
});

test('adds a use case with flows, preconditions and requirement links', () => {
  const store = fixture();
  const useCase = addUseCase(store, {
    title: 'Borrow a book',
    actor: 'Member',
    mainFlow: ['Scan the book', 'Confirm the loan'],
    alternateFlows: ['Book is unavailable'],
    preconditions: ['Member is registered'],
    requirementIds: ['REQ-001'],
  });

  assert.equal(useCase.id, 'UC-001');
  assert.equal(useCase.actor, 'Member');
  assert.deepEqual(useCase.mainFlow, ['Scan the book', 'Confirm the loan']);
  assert.deepEqual(useCase.preconditions, ['Member is registered']);
  assert.deepEqual(useCase.requirementIds, ['REQ-001']);
  assert.equal(listUseCases(store).length, 1);
});

test('accepts semicolon-separated flow strings', () => {
  const store = fixture();
  const useCase = addUseCase(store, {
    title: 'Return a book',
    actor: 'Member',
    mainFlow: 'Scan book; Inspect condition; Close loan',
  });
  assert.deepEqual(useCase.mainFlow, ['Scan book', 'Inspect condition', 'Close loan']);
});

test('rejects an unknown actor', () => {
  const store = fixture();
  assert.throws(
    () => addUseCase(store, { title: 'X', actor: 'Ghost', mainFlow: ['Step'] }),
    /Unknown actor "Ghost"/,
  );
  assert.throws(() => getActor(store, 'Ghost'), /Unknown actor/);
});

test('rejects an unknown linked requirement', () => {
  const store = fixture();
  assert.throws(
    () => addUseCase(store, { title: 'X', actor: 'Member', mainFlow: ['Step'], requirementIds: ['REQ-404'] }),
    /Unknown requirement id\(s\): REQ-404/,
  );
});

test('requires a main flow', () => {
  const store = fixture();
  assert.throws(
    () => addUseCase(store, { title: 'X', actor: 'Member', mainFlow: [] }),
    /main flow must contain at least one step/,
  );
});

test('links requirements idempotently', () => {
  const store = fixture();
  const useCase = addUseCase(store, { title: 'Borrow', actor: 'Member', mainFlow: ['Step'] });
  linkRequirement(store, useCase.id, 'REQ-001');
  linkRequirement(store, useCase.id, 'REQ-001');
  assert.deepEqual(getUseCase(store, useCase.id).requirementIds, ['REQ-001']);
  assert.throws(() => linkRequirement(store, useCase.id, 'REQ-404'), /Unknown requirement id/);
});

test('filters and removes use cases', () => {
  const store = fixture();
  addUseCase(store, { title: 'Borrow', actor: 'Member', mainFlow: ['Step'], requirementIds: ['REQ-001'] });
  addUseCase(store, { title: 'Search', actor: 'Member', mainFlow: ['Step'] });

  assert.equal(listUseCases(store, { actor: 'Member' }).length, 2);
  assert.equal(listUseCases(store, { requirementId: 'REQ-001' }).length, 1);
  removeUseCase(store, 'UC-001');
  assert.equal(listUseCases(store).length, 1);
  assert.throws(() => getUseCase(store, 'UC-001'), /not found/);
});
