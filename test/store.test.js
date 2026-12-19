import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SCHEMA_VERSION, Store, createEmptyStore, migrateStore } from '../src/store.js';

async function makeStore(t) {
  const dir = await mkdtemp(join(tmpdir(), 'sat-store-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return new Store(dir);
}

test('init creates a versioned JSON store', async (t) => {
  const store = await makeStore(t);
  await store.init({ name: 'Demo Project', description: 'Demo' });

  const raw = JSON.parse(await readFile(store.filePath, 'utf8'));
  assert.equal(raw.schemaVersion, SCHEMA_VERSION);
  assert.equal(raw.project.name, 'Demo Project');
  assert.deepEqual(raw.requirements, []);
  assert.deepEqual(raw.useCases, []);
});

test('save is atomic and leaves no temporary files behind', async (t) => {
  const store = await makeStore(t);
  await store.init({ name: 'Atomic' });
  await store.update((data) => {
    data.project.name = 'Atomic v2';
  });

  const entries = await readdir(store.dataDir);
  assert.deepEqual(entries, ['project.json']);
  const raw = JSON.parse(await readFile(store.filePath, 'utf8'));
  assert.equal(raw.project.name, 'Atomic v2');
});

test('init refuses to overwrite an existing store', async (t) => {
  const store = await makeStore(t);
  await store.init();
  await assert.rejects(() => store.init(), /already exists/);
});

test('load reports a missing store with a helpful message', async (t) => {
  const store = await makeStore(t);
  await assert.rejects(() => store.load(), /No data store found.*Run "sat init"/);
});

test('migrateStore upgrades legacy version 0 documents', () => {
  const migrated = migrateStore({ project: { name: 'Legacy' }, requirements: [{ id: 'REQ-001' }] });
  assert.equal(migrated.schemaVersion, 1);
  assert.equal(migrated.project.name, 'Legacy');
  assert.equal(migrated.project.description, '');
  assert.equal(migrated.requirements.length, 1);
  assert.deepEqual(migrated.entities, []);
});

test('migrateStore rejects newer schema versions', () => {
  assert.throws(() => migrateStore({ schemaVersion: SCHEMA_VERSION + 1 }), /Unsupported schema version/);
});

test('migrateStore rejects non-object documents', () => {
  assert.throws(() => migrateStore(null), /JSON object/);
  assert.throws(() => migrateStore([]), /JSON object/);
});

test('update persists mutations made by the callback', async (t) => {
  const store = await makeStore(t);
  await store.init();
  const result = await store.update((data) => {
    data.actors.push({ id: 'ACT-001', name: 'Member', description: '' });
    return data.actors.length;
  });
  assert.equal(result, 1);

  const loaded = await store.load();
  assert.equal(loaded.actors[0].name, 'Member');
});

test('load rejects malformed JSON', async (t) => {
  const store = await makeStore(t);
  await store.init();
  await writeFile(store.filePath, '{ not json', 'utf8');
  await assert.rejects(() => store.load(), /not valid JSON/);
});

test('createEmptyStore applies project defaults', () => {
  const store = createEmptyStore();
  assert.equal(store.project.name, 'Untitled Project');
  assert.equal(store.schemaVersion, SCHEMA_VERSION);
});
