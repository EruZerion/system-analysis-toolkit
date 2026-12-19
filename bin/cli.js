#!/usr/bin/env node
/**
 * System Analysis Toolkit CLI.
 *
 * Commands: init, add-req, list, add-usecase, add-entity, add-relation,
 * check, export-md.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { Store, defaultDataDir } from '../src/store.js';
import { addRequirement, listRequirements } from '../src/requirements.js';
import { addActor, addUseCase, listActors, listUseCases } from '../src/usecases.js';
import { addEntity, addRelation, listEntities, listRelations } from '../src/erd.js';
import { analyzeChecklist } from '../src/checklist.js';
import { exportProjectDocument, exportTemplate } from '../src/export.js';

const require = createRequire(import.meta.url);
const { version: VERSION } = require('../package.json');

const HELP = `system-analysis-toolkit v${VERSION}
Zero-dependency CLI for information-system analysis documentation.

Usage:
  sat <command> [options]

Commands:
  init           Create a new data store
  add-req        Add a requirement
  list           List everything in the store
  add-usecase    Add a use case (creates the actor when missing)
  add-entity     Add an ERD entity with attributes
  add-relation   Connect two entities
  check          Score the analysis checklist
  export-md      Export Markdown from a template

Global options:
  --data <dir>   Data directory (default: $SAT_DATA_DIR or ./data)

Examples:
  sat init --name "Library System"
  sat add-req --title "Members can borrow books" --type functional --priority must --actor Member
  sat add-usecase --title "Borrow a book" --actor Member --main-flow "Scan book" --main-flow "Confirm loan" --req REQ-001
  sat add-entity --name Book --attr "id:integer:pk" --attr "title:string"
  sat add-relation --from Loan --to Book --cardinality 1:N
  sat check
  sat export-md --template project-doc --out docs/analysis.md

Run "sat --help" to show this message.`;

function parseArgs(argv) {
  const flags = {};
  const positional = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--') {
      positional.push(...argv.slice(i + 1));
      break;
    }
    if (!arg.startsWith('--')) {
      positional.push(arg);
      continue;
    }

    const eq = arg.indexOf('=');
    let key;
    let value;
    if (eq !== -1) {
      key = arg.slice(2, eq);
      value = arg.slice(eq + 1);
    } else {
      key = arg.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        value = next;
        i += 1;
      } else {
        value = true;
      }
    }

    if (Object.prototype.hasOwnProperty.call(flags, key)) {
      flags[key] = [...(Array.isArray(flags[key]) ? flags[key] : [flags[key]]), value];
    } else {
      flags[key] = value;
    }
  }
  return { flags, positional };
}

function all(flags, key) {
  const value = flags[key];
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function one(flags, key, fallback) {
  const values = all(flags, key);
  return values.length > 0 ? values[values.length - 1] : fallback;
}

function requireFlag(flags, key, hint) {
  const value = one(flags, key);
  if (value === undefined || value === true || String(value).trim() === '') {
    throw new Error(`--${key} is required${hint ? ` (${hint})` : ''}`);
  }
  return String(value);
}

function printStore(data) {
  const lines = [];
  lines.push(`Project: ${data.project.name}`);
  lines.push('');
  lines.push(`Requirements (${data.requirements.length})`);
  for (const item of listRequirements(data)) {
    lines.push(`  ${item.id} [${item.priority}/${item.status}] ${item.title}${item.actor ? ` (${item.actor})` : ''}`);
  }
  lines.push('');
  lines.push(`Actors (${data.actors.length})`);
  for (const actor of listActors(data)) lines.push(`  ${actor.id} ${actor.name}`);
  lines.push('');
  lines.push(`Use cases (${data.useCases.length})`);
  for (const useCase of listUseCases(data)) lines.push(`  ${useCase.id} ${useCase.title} (${useCase.actor})`);
  lines.push('');
  lines.push(`Entities (${data.entities.length})`);
  for (const entity of listEntities(data)) {
    lines.push(`  ${entity.id} ${entity.name} (${entity.attributes.length} attribute(s))`);
  }
  lines.push('');
  lines.push(`Relations (${data.relations.length})`);
  for (const relation of listRelations(data)) {
    lines.push(`  ${relation.id} ${relation.from} -> ${relation.to} (${relation.cardinality})`);
  }
  return lines.join('\n');
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const { flags } = parseArgs(rest);

  if (!command || command === 'help' || command === '--help' || command === '-h') {
    console.log(HELP);
    return;
  }
  if (command === '--version' || command === '-v' || command === 'version') {
    console.log(VERSION);
    return;
  }

  const dataDir = resolve(one(flags, 'data', defaultDataDir()));
  const store = new Store(dataDir);

  switch (command) {
    case 'init': {
      await store.init({
        name: one(flags, 'name', 'Untitled Project'),
        description: one(flags, 'description', ''),
      });
      console.log(`Initialized data store at ${store.filePath}`);
      return;
    }

    case 'add-req': {
      const requirement = await store.update((data) =>
        addRequirement(data, {
          title: requireFlag(flags, 'title'),
          description: one(flags, 'description', ''),
          type: one(flags, 'type', 'functional'),
          priority: one(flags, 'priority', 'should'),
          status: one(flags, 'status', 'draft'),
          actor: one(flags, 'actor'),
        }),
      );
      console.log(`Added ${requirement.id}: ${requirement.title}`);
      return;
    }

    case 'list': {
      const data = await store.load();
      const type = String(one(flags, 'type', 'all')).toLowerCase();
      if (type === 'all') {
        console.log(printStore(data));
        return;
      }
      if (['req', 'requirement', 'requirements'].includes(type)) {
        for (const item of listRequirements(data)) console.log(`${item.id} [${item.priority}/${item.status}] ${item.title}`);
        return;
      }
      if (['usecase', 'use-case', 'uc'].includes(type)) {
        for (const item of listUseCases(data)) console.log(`${item.id} ${item.title} (${item.actor})`);
        return;
      }
      if (['actor', 'actors'].includes(type)) {
        for (const item of listActors(data)) console.log(`${item.id} ${item.name}`);
        return;
      }
      if (['entity', 'entities'].includes(type)) {
        for (const item of listEntities(data)) console.log(`${item.id} ${item.name} (${item.attributes.length} attribute(s))`);
        return;
      }
      if (['relation', 'relations'].includes(type)) {
        for (const item of listRelations(data)) console.log(`${item.id} ${item.from} -> ${item.to} (${item.cardinality})`);
        return;
      }
      throw new Error(`Unknown list type "${type}". Use: all, req, usecase, actor, entity, relation`);
    }

    case 'add-usecase': {
      const actorName = requireFlag(flags, 'actor', 'actor name or id');
      const useCase = await store.update((data) => {
        const exists = data.actors.some(
          (actor) => actor.id === actorName || actor.name.toLowerCase() === actorName.toLowerCase(),
        );
        if (!exists) addActor(data, { name: actorName });
        return addUseCase(data, {
          title: requireFlag(flags, 'title'),
          description: one(flags, 'description', ''),
          actor: actorName,
          mainFlow: all(flags, 'main-flow'),
          alternateFlows: all(flags, 'alt-flow'),
          preconditions: all(flags, 'precondition'),
          requirementIds: all(flags, 'req'),
        });
      });
      console.log(`Added ${useCase.id}: ${useCase.title} (${useCase.actor})`);
      return;
    }

    case 'add-entity': {
      const entity = await store.update((data) =>
        addEntity(data, {
          name: requireFlag(flags, 'name'),
          attributes: all(flags, 'attr'),
        }),
      );
      console.log(`Added ${entity.id}: ${entity.name} (${entity.attributes.length} attribute(s))`);
      return;
    }

    case 'add-relation': {
      const relation = await store.update((data) =>
        addRelation(data, {
          from: requireFlag(flags, 'from'),
          to: requireFlag(flags, 'to'),
          cardinality: requireFlag(flags, 'cardinality', '1:1, 1:N or N:M'),
          label: one(flags, 'label', ''),
        }),
      );
      console.log(`Added ${relation.id}: ${relation.from} -> ${relation.to} (${relation.cardinality})`);
      return;
    }

    case 'check': {
      const data = await store.load();
      const report = analyzeChecklist(data);
      console.log(
        `Analysis checklist: ${report.score}/100 (grade ${report.grade}) - ${report.passed}/${report.checks.length} checks passed`,
      );
      for (const item of report.checks) {
        console.log(`${item.passed ? '[x]' : '[ ]'} ${item.label} (${item.weight} pts)`);
      }
      return;
    }

    case 'export-md': {
      const template = one(flags, 'template', 'project-doc');
      const out = one(flags, 'out');
      const data = await store.load();
      const markdown = await exportTemplate(data, template);
      if (out && out !== true) {
        const outPath = resolve(String(out));
        await mkdir(dirname(outPath), { recursive: true });
        await writeFile(outPath, markdown, 'utf8');
        console.log(`Exported ${template} to ${outPath}`);
      } else {
        process.stdout.write(markdown);
      }
      return;
    }

    default:
      throw new Error(`Unknown command "${command}". Run "sat --help" for usage.`);
  }
}

main().catch((error) => {
  console.error(`Error: ${error.message}`);
  process.exitCode = 1;
});
