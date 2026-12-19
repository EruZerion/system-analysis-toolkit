/**
 * Analysis checklist scoring.
 *
 * Produces a weighted completeness report for requirements, use cases and
 * the ERD. Every check is a pass/fail item with a weight, so the score is a
 * transparent percentage rather than a black box.
 */
import { ensureCollections } from './utils.js';
import { validateErd } from './erd.js';

const MOSCOW = ['must', 'should', 'could', 'wont'];

function check(id, label, weight, passed, detail = '') {
  return { id, label, weight, passed: Boolean(passed), detail };
}

/**
 * Run every analysis check against a store document.
 *
 * @param {object} store
 * @returns {{score: number, grade: string, earned: number, total: number, passed: number, checks: object[]}}
 */
export function analyzeChecklist(store) {
  ensureCollections(store, ['requirements', 'actors', 'useCases', 'entities', 'relations']);
  const { requirements, actors, useCases, entities, relations } = store;
  const erd = validateErd(store);

  const checks = [
    check('REQ-01', 'At least one requirement documented', 10, requirements.length > 0, `${requirements.length} requirement(s)`),
    check(
      'REQ-02',
      'Functional and non-functional requirements covered',
      5,
      requirements.some((item) => item.type === 'functional') &&
        requirements.some((item) => item.type === 'non-functional'),
      'needs at least one of each type',
    ),
    check(
      'REQ-03',
      'Every requirement has a valid MoSCoW priority',
      5,
      requirements.length > 0 && requirements.every((item) => MOSCOW.includes(item.priority)),
    ),
    check(
      'REQ-04',
      'Every requirement has an owning actor',
      5,
      requirements.length > 0 && requirements.every((item) => Boolean(item.actor)),
    ),
    check('UC-01', 'At least one actor defined', 5, actors.length > 0, `${actors.length} actor(s)`),
    check('UC-02', 'At least one use case documented', 10, useCases.length > 0, `${useCases.length} use case(s)`),
    check(
      'UC-03',
      'Every use case has a main flow',
      5,
      useCases.length > 0 && useCases.every((item) => Array.isArray(item.mainFlow) && item.mainFlow.length > 0),
    ),
    check(
      'UC-04',
      'Every use case is linked to a requirement',
      5,
      useCases.length > 0 &&
        useCases.every((item) => Array.isArray(item.requirementIds) && item.requirementIds.length > 0),
    ),
    check(
      'UC-05',
      'All use case requirement links are valid',
      5,
      useCases.length > 0 &&
        useCases.every((item) =>
          (item.requirementIds ?? []).every((id) => requirements.some((requirement) => requirement.id === id)),
        ),
    ),
    check('ERD-01', 'At least one entity defined', 10, entities.length > 0, `${entities.length} entity(ies)`),
    check(
      'ERD-02',
      'Every entity has attributes',
      5,
      entities.length > 0 && entities.every((item) => Array.isArray(item.attributes) && item.attributes.length > 0),
    ),
    check(
      'ERD-03',
      'Every entity has a primary key',
      5,
      entities.length > 0 && entities.every((item) => item.attributes.some((attribute) => attribute.pk)),
    ),
    check('ERD-04', 'At least one relation defined', 5, relations.length > 0, `${relations.length} relation(s)`),
    check(
      'ERD-05',
      'ERD structure is valid',
      10,
      (entities.length > 0 || relations.length > 0) && erd.valid,
      erd.errors.join('; '),
    ),
  ];

  const total = checks.reduce((sum, item) => sum + item.weight, 0);
  const earned = checks.filter((item) => item.passed).reduce((sum, item) => sum + item.weight, 0);
  const score = Math.round((earned / total) * 100);
  const grade = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'E';

  return {
    score,
    grade,
    earned,
    total,
    passed: checks.filter((item) => item.passed).length,
    checks,
  };
}
