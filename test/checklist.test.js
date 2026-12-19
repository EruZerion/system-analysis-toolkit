import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyStore } from '../src/store.js';
import { addRequirement } from '../src/requirements.js';
import { addActor, addUseCase } from '../src/usecases.js';
import { addEntity, addRelation } from '../src/erd.js';
import { analyzeChecklist } from '../src/checklist.js';

function completeStore() {
  const store = createEmptyStore();
  addRequirement(store, { title: 'Borrow books', type: 'functional', priority: 'must', actor: 'Member' });
  addRequirement(store, { title: 'Fast responses', type: 'non-functional', priority: 'should', actor: 'Member' });
  addActor(store, { name: 'Member' });
  addUseCase(store, {
    title: 'Borrow a book',
    actor: 'Member',
    mainFlow: ['Scan book', 'Confirm loan'],
    requirementIds: ['REQ-001'],
  });
  addEntity(store, { name: 'Book', attributes: ['id:integer:pk', 'title:string'] });
  addEntity(store, { name: 'Loan', attributes: ['id:integer:pk', 'book_id:integer:fk'] });
  addRelation(store, { from: 'Loan', to: 'Book', cardinality: 'N:M' });
  return store;
}

test('an empty project scores zero', () => {
  const report = analyzeChecklist(createEmptyStore());
  assert.equal(report.score, 0);
  assert.equal(report.grade, 'E');
  assert.equal(report.passed, 0);
  assert.ok(report.checks.every((item) => item.passed === false));
});

test('a complete project scores 100 and grade A', () => {
  const report = analyzeChecklist(completeStore());
  assert.equal(report.score, 100);
  assert.equal(report.grade, 'A');
  assert.equal(report.earned, report.total);
  assert.equal(report.passed, report.checks.length);
  assert.ok(report.checks.every((item) => item.passed));
});

test('partial analysis lands between the extremes', () => {
  const store = createEmptyStore();
  addRequirement(store, { title: 'Only requirement' });
  const report = analyzeChecklist(store);
  assert.ok(report.score > 0 && report.score < 100, `unexpected score ${report.score}`);
  assert.equal(report.grade, 'E');
});

test('invalid requirement links are reported', () => {
  const store = completeStore();
  store.useCases[0].requirementIds.push('REQ-404');
  const report = analyzeChecklist(store);
  const linkCheck = report.checks.find((item) => item.id === 'UC-05');
  assert.equal(linkCheck.passed, false);
  assert.ok(report.score < 100);
});

test('invalid ERD structure is reported', () => {
  const store = completeStore();
  store.relations.push({ id: 'REL-999', from: 'Ghost', to: 'Book', cardinality: '1:1' });
  const report = analyzeChecklist(store);
  const erdCheck = report.checks.find((item) => item.id === 'ERD-05');
  assert.equal(erdCheck.passed, false);
  assert.match(erdCheck.detail, /unknown source entity/);
});
