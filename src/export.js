/**
 * Markdown export.
 *
 * Templates live in `templates/*.md` and use `{{placeholder}}` tokens. The
 * same rendered values are available to every template, so users can copy a
 * template and rearrange the sections without touching JavaScript.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeChecklist } from './checklist.js';

/** Absolute path of the bundled templates directory. */
export const TEMPLATE_DIR = fileURLToPath(new URL('../templates', import.meta.url));

/**
 * Load a bundled template by name (without the `.md` extension).
 *
 * @param {string} name
 * @returns {Promise<string>}
 */
export async function loadTemplate(name) {
  const file = join(TEMPLATE_DIR, `${name}.md`);
  try {
    return await readFile(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(`Template not found: ${name}`);
    throw error;
  }
}

/**
 * Replace `{{key}}` placeholders with values. Unknown placeholders are kept
 * verbatim so template mistakes are visible instead of silently dropped.
 *
 * @param {string} source
 * @param {Record<string, unknown>} values
 * @returns {string}
 */
export function renderTemplate(source, values) {
  return String(source).replace(/\{\{\s*([\w.]+)\s*\}\}/g, (match, key) => {
    if (!Object.prototype.hasOwnProperty.call(values, key)) return match;
    const value = values[key];
    return value == null ? '' : String(value);
  });
}

function escapeCell(value) {
  return String(value ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, ' ');
}

/**
 * Render the requirements section as a Markdown table.
 *
 * @param {object} store
 * @returns {string}
 */
export function requirementsMarkdown(store) {
  const requirements = store.requirements ?? [];
  if (requirements.length === 0) return '_No requirements documented yet._';
  const rows = requirements.map(
    (item) =>
      `| ${item.id} | ${escapeCell(item.title)} | ${item.type} | ${item.priority} | ${item.status} | ${escapeCell(item.actor ?? '-')} |`,
  );
  return [
    '| ID | Title | Type | Priority | Status | Actor |',
    '| --- | --- | --- | --- | --- | --- |',
    ...rows,
  ].join('\n');
}

/**
 * Render actors and use cases.
 *
 * @param {object} store
 * @returns {string}
 */
export function useCasesMarkdown(store) {
  const actors = store.actors ?? [];
  const useCases = store.useCases ?? [];

  const actorBlock =
    actors.length > 0
      ? actors
          .map(
            (actor) =>
              `- **${actor.name}** (${actor.id})${actor.description ? ` - ${actor.description}` : ''}`,
          )
          .join('\n')
      : '_No actors defined yet._';

  const blocks = useCases.map((useCase) => {
    const lines = [`### ${useCase.id}: ${useCase.title}`, '', `**Actor:** ${useCase.actor}`, ''];
    if (useCase.preconditions?.length) {
      lines.push('**Preconditions:**', ...useCase.preconditions.map((item) => `- ${item}`), '');
    }
    lines.push('**Main flow:**', ...useCase.mainFlow.map((step, index) => `${index + 1}. ${step}`), '');
    if (useCase.alternateFlows?.length) {
      lines.push(
        '**Alternate flows:**',
        ...useCase.alternateFlows.map((step, index) => `${index + 1}. ${step}`),
        '',
      );
    }
    if (useCase.requirementIds?.length) {
      lines.push(`**Linked requirements:** ${useCase.requirementIds.join(', ')}`, '');
    }
    return lines.join('\n');
  });

  return [
    '## Actors',
    '',
    actorBlock,
    '',
    '## Use Cases',
    '',
    useCases.length > 0 ? blocks.join('\n') : '_No use cases documented yet._',
  ].join('\n');
}

/**
 * Render entities and relations.
 *
 * @param {object} store
 * @returns {string}
 */
export function erdMarkdown(store) {
  const entities = store.entities ?? [];
  const relations = store.relations ?? [];

  const entityBlocks = entities.map((entity) => {
    const rows = entity.attributes.map(
      (attribute) =>
        `| ${escapeCell(attribute.name)} | ${escapeCell(attribute.type)} | ${attribute.pk ? 'PK' : ''}${attribute.fk ? ' FK' : ''} | ${attribute.nullable ? 'yes' : 'no'} |`,
    );
    return [
      `### ${entity.name}`,
      '',
      '| Attribute | Type | Key | Nullable |',
      '| --- | --- | --- | --- |',
      ...rows,
    ].join('\n');
  });

  const relationLines = relations.map(
    (relation) =>
      `- \`${relation.from}\` -> \`${relation.to}\` (${relation.cardinality})${relation.label ? ` - ${relation.label}` : ''}`,
  );

  return [
    '## Entities',
    '',
    entityBlocks.length > 0 ? entityBlocks.join('\n\n') : '_No entities defined yet._',
    '',
    '## Relations',
    '',
    relationLines.length > 0 ? relationLines.join('\n') : '_No relations defined yet._',
  ].join('\n');
}

/**
 * Render the checklist as a Markdown task list.
 *
 * @param {object} store
 * @returns {string}
 */
export function checklistMarkdown(store) {
  const report = analyzeChecklist(store);
  return [
    `**Score:** ${report.score}/100 (grade ${report.grade}) - ${report.passed}/${report.checks.length} checks passed`,
    '',
    ...report.checks.map((item) => `- [${item.passed ? 'x' : ' '}] ${item.label} (${item.weight} pts)`),
  ].join('\n');
}

/**
 * Every value a template can reference.
 *
 * @param {object} store
 * @returns {Record<string, string>}
 */
export function projectValues(store) {
  return {
    project_name: store.project?.name ?? 'Untitled Project',
    project_description: store.project?.description ?? '',
    requirements: requirementsMarkdown(store),
    use_cases: useCasesMarkdown(store),
    erd: erdMarkdown(store),
    checklist: checklistMarkdown(store),
  };
}

/**
 * Export one template by name.
 *
 * @param {object} store
 * @param {string} templateName
 * @returns {Promise<string>}
 */
export async function exportTemplate(store, templateName) {
  const template = await loadTemplate(templateName);
  return `${renderTemplate(template, projectValues(store)).trimEnd()}\n`;
}

/**
 * Export the complete project document.
 *
 * @param {object} store
 * @returns {Promise<string>}
 */
export async function exportProjectDocument(store) {
  return exportTemplate(store, 'project-doc');
}
