import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../bin/cli.js', import.meta.url));

function run(args, cwd) {
  return spawnSync(process.execPath, [CLI, ...args], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, SAT_DATA_DIR: join(cwd, 'data') },
  });
}

test('CLI demo works end-to-end', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sat-cli-'));
  try {
    let result = run(['init', '--name', 'Library System'], dir);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.match(result.stdout, /Initialized data store/);
    assert.ok(existsSync(join(dir, 'data', 'project.json')));

    result = run(
      ['add-req', '--title', 'Members can borrow books', '--type', 'functional', '--priority', 'must', '--actor', 'Member'],
      dir,
    );
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.match(result.stdout, /Added REQ-001/);

    result = run(
      [
        'add-usecase',
        '--title', 'Borrow a book',
        '--actor', 'Member',
        '--main-flow', 'Scan the book',
        '--main-flow', 'Confirm the loan',
        '--precondition', 'Member is registered',
        '--req', 'REQ-001',
      ],
      dir,
    );
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.match(result.stdout, /Added UC-001/);

    result = run(['add-entity', '--name', 'Book', '--attr', 'id:integer:pk', '--attr', 'title:string'], dir);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.match(result.stdout, /Added ENT-001: Book/);

    result = run(['add-entity', '--name', 'Loan', '--attr', 'id:integer:pk', '--attr', 'book_id:integer:fk'], dir);
    assert.equal(result.status, 0, result.stderr || result.stdout);

    result = run(['add-relation', '--from', 'Loan', '--to', 'Book', '--cardinality', 'N:M'], dir);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.match(result.stdout, /Added REL-001/);

    result = run(['list'], dir);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.match(result.stdout, /REQ-001/);
    assert.match(result.stdout, /UC-001/);
    assert.match(result.stdout, /Book/);

    result = run(['check'], dir);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.match(result.stdout, /Analysis checklist: \d+\/100 \(grade [A-E]\)/);

    result = run(['export-md', '--template', 'project-doc', '--out', 'docs/analysis.md'], dir);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const exported = readFileSync(join(dir, 'docs', 'analysis.md'), 'utf8');
    assert.match(exported, /# Library System - System Analysis Document/);
    assert.match(exported, /REQ-001/);
    assert.match(exported, /UC-001/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI reports errors with a non-zero exit code', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sat-cli-'));
  try {
    let result = run(['add-req', '--title', 'No store yet'], dir);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /No data store found/);

    result = run(['init'], dir);
    assert.equal(result.status, 0, result.stderr);

    result = run(['add-req'], dir);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /--title is required/);

    result = run(['unknown-command'], dir);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Unknown command/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI prints help and version', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sat-cli-'));
  try {
    const help = run(['--help'], dir);
    assert.equal(help.status, 0);
    assert.match(help.stdout, /Usage:/);
    assert.match(help.stdout, /export-md/);

    const version = run(['--version'], dir);
    assert.equal(version.status, 0);
    assert.match(version.stdout.trim(), /^\d+\.\d+\.\d+$/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
