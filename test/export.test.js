import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyStore } from '../src/store.js';
import { addRequirement } from '../src/requirements.js';
import { addActor, addUseCase } from '../src/usecases.js';
import { addEntity, addRelation } from '../src/erd.js';
import {
  erdMarkdown,
  exportProjectDocument,
  exportTemplate,
  loadTemplate,
  renderTemplate,
  requirementsMarkdown,
  useCasesMarkdown,
} from '../src/export.js';

function fixture() {
  const store = createEmptyStore({ name: 'Library System', description: 'A small library.' });
  addRequirement(store, { title: 'Borrow books', actor: 'Member', priority: 'must' });
  addActor(store, { name: 'Member', description: 'Library member' });
  addUseCase(store, {
    title: 'Borrow a book',
    actor: 'Member',
    mainFlow: ['Scan book', 'Confirm loan'],
    requirementIds: ['REQ-001'],
    preconditions: ['Member registered'],
  });
  addEntity(store, { name: 'Book', attributes: ['id:integer:pk', 'title:string'] });
  addEntity(store, { name: 'Loan', attributes: ['id:integer:pk', 'book_id:integer:fk'] });
  addRelation(store, { from: 'Loan', to: 'Book', cardinality: 'N:M', label: 'contains' });
  return store;
}

test('renderTemplate replaces known placeholders and keeps unknown ones', () => {
  const output = renderTemplate('# {{project_name}} {{missing}}', { project_name: 'Demo' });
  assert.equal(output, '# Demo {{missing}}');
});

test('loadTemplate reads bundled templates and rejects unknown names', async () => {
  assert.match(await loadTemplate('requirements'), /Requirements Specification/);
  await assert.rejects(() => loadTemplate('does-not-exist'), /Template not found/);
});

test('requirements markdown renders a table', () => {
  const markdown = requirementsMarkdown(fixture());
  assert.match(markdown, /\| ID \| Title \| Type \| Priority \| Status \| Actor \|/);
  assert.match(markdown, /REQ-001/);
  assert.match(markdown, /Borrow books/);
});

test('use case markdown renders actors, flows and links', () => {
  const markdown = useCasesMarkdown(fixture());
  assert.match(markdown, /## Actors/);
  assert.match(markdown, /Library member/);
  assert.match(markdown, /### UC-001: Borrow a book/);
  assert.match(markdown, /1\. Scan book/);
  assert.match(markdown, /Linked requirements:\*\* REQ-001/);
});

test('erd markdown renders entities and relations', () => {
  const markdown = erdMarkdown(fixture());
  assert.match(markdown, /### Book/);
  assert.match(markdown, /\| id \| integer \| PK \| yes \|/);
  assert.match(markdown, /`Loan` -> `Book` \(N:M\) - contains/);
});

test('per-template exports work', async () => {
  const store = fixture();
  const requirements = await exportTemplate(store, 'requirements');
  assert.match(requirements, /# Requirements Specification/);
  assert.match(requirements, /Library System/);
  assert.match(requirements, /REQ-001/);

  const usecase = await exportTemplate(store, 'usecase');
  assert.match(usecase, /# Use Case Specification/);
  assert.match(usecase, /UC-001/);

  const erd = await exportTemplate(store, 'erd');
  assert.match(erd, /# Entity Relationship Diagram/);
  assert.match(erd, /Loan/);
});

test('full project document combines every section', async () => {
  const document = await exportProjectDocument(fixture());
  assert.match(document, /^# Library System - System Analysis Document/);
  for (const heading of ['## 1. Requirements', '## 2. Use Cases', '## 3. Entity Relationship Diagram', '## 4. Analysis Checklist']) {
    assert.ok(document.includes(heading), `missing ${heading}`);
  }
  assert.match(document, /\*\*Score:\*\* \d+\/100/);
});

test('empty sections render explanatory placeholders', async () => {
  const document = await exportProjectDocument(createEmptyStore());
  assert.match(document, /_No requirements documented yet._/);
  assert.match(document, /_No actors defined yet._/);
  assert.match(document, /_No entities defined yet._/);
});
