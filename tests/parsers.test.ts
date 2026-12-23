import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { SubjectDeck } from '../src/lib/arcade.ts';
import { sortLessonsInSequence } from '../src/lib/lesson-note.ts';
import {
  cycleConfidenceLevel,
  nextLessonStatus,
  normalizeExamPlans,
  normalizeLessonStatus,
  parseDualConfidence,
  parseProjectLink,
  serializeDualConfidence,
} from '../src/lib/subject-note.ts';
import {
  buildStandaloneProjectStubMarkdown,
  extractInlineProject,
  formatObsidianTaskLine,
  parseSmartTaskInput,
} from '../src/lib/tasks-hub.ts';

const SAMPLE_DECKS: SubjectDeck[] = [
  {
    id: 'nurs-101',
    code: 'NURS 101',
    title: 'Fundamentals',
    taskTag: 'nurs101',
    hue: 'teal',
    icon: 'stethoscope',
    notePath: 'Subjects/NURS 101.md',
    year: 1,
    semester: 1,
    term: 'midterm',
  },
];

describe('subject-note parsers', () => {
  it('parses wikilinks across quoted, aliased, nested YAML array, and object shapes', () => {
    assert.deepEqual(parseProjectLink('[[Projects/Care Plan|Care Plan]]'), {
      path: 'Projects/Care Plan',
      display: 'Care Plan',
      rawLink: '[[Projects/Care Plan|Care Plan]]',
    });

    // Unquoted [[Path|Name]] in YAML parses as nested array
    assert.deepEqual(parseProjectLink([['Projects/Lab Report.md']]), {
      path: 'Projects/Lab Report.md',
      display: 'Lab Report',
      rawLink: '[[Projects/Lab Report.md]]',
    });

    assert.deepEqual(parseProjectLink({ path: 'Projects/Sim', display: 'Simulation' }), {
      path: 'Projects/Sim',
      display: 'Simulation',
      rawLink: '[[Projects/Sim|Simulation]]',
    });

    assert.equal(parseProjectLink(''), null);
    assert.equal(parseProjectLink(null), null);
    assert.equal(parseProjectLink([[]]), null);
  });

  it('preserves numeric vs text confidence formats during round-tripping', () => {
    const num = parseDualConfidence(2);
    assert.deepEqual(num, { level: 'okay', format: 'number' });
    assert.equal(serializeDualConfidence(num.level, num.format), 2);

    const strNum = parseDualConfidence('3');
    assert.deepEqual(strNum, { level: 'solid', format: 'number' });
    assert.equal(serializeDualConfidence(strNum.level, strNum.format), 3);

    const txt = parseDualConfidence('high');
    assert.deepEqual(txt, { level: 'solid', format: 'text' });
    assert.equal(serializeDualConfidence(txt.level, txt.format), 'solid');

    assert.equal(cycleConfidenceLevel(undefined), 'shaky');
    assert.equal(cycleConfidenceLevel('shaky'), 'okay');
    assert.equal(cycleConfidenceLevel('okay'), 'solid');
    assert.equal(cycleConfidenceLevel('solid'), undefined);
  });

  it('normalizes and cycles lesson statuses and exam plans', () => {
    assert.equal(normalizeLessonStatus('Completed'), 'done');
    assert.equal(normalizeLessonStatus('not started'), 'not-started');
    assert.equal(normalizeLessonStatus('in progress'), 'ongoing');

    assert.equal(nextLessonStatus('not-started'), 'ongoing');
    assert.equal(nextLessonStatus('ongoing'), 'done');
    assert.equal(nextLessonStatus('done'), 'not-started');

    const plans = normalizeExamPlans({
      midterm: { date: ' 2027-01-15 ', target: 92, coverage: ['Unit 1', ' ', 'Unit 2'] },
    });
    assert.equal(plans.midterm.date, '2027-01-15');
    assert.equal(plans.midterm.target, '92');
    assert.deepEqual(plans.midterm.coverage, ['Unit 1', 'Unit 2']);
    assert.deepEqual(plans.final, { date: '', target: '', coverage: [], notes: '' });
  });
});

describe('lesson-note sequence sorting', () => {
  it('sorts lessons numerically by unit then subUnit', () => {
    const items = [
      { unit: 10, subUnit: '1', path: 'u10.md', topic: 'Ten' },
      { unit: 2, subUnit: '10', path: 'u2-10.md', topic: 'Two Ten' },
      { unit: 2, subUnit: '2', path: 'u2-2.md', topic: 'Two Two' },
      { unit: 1, subUnit: '', path: 'u1.md', topic: 'One' },
    ];
    assert.deepEqual(
      sortLessonsInSequence(items).map((l) => l.path),
      ['u1.md', 'u2-2.md', 'u2-10.md', 'u10.md'],
    );
  });
});

describe('tasks-hub syntax and project note generation', () => {
  it('parses smart quick-add input into task metadata', () => {
    const parsed = parseSmartTaskInput(
      'Review vital signs #nurs101 !high tomorrow due 2026-12-28',
      SAMPLE_DECKS,
      '2026-12-23',
    );
    assert.equal(parsed.title, 'Review vital signs');
    assert.equal(parsed.subjectId, 'nurs-101');
    assert.equal(parsed.priority, 'high');
    assert.equal(parsed.scheduled, '2026-12-24');
    assert.equal(parsed.due, '2026-12-28');
  });

  it('formats Obsidian Tasks emoji lines and extracts inline project fields', () => {
    const line = formatObsidianTaskLine(
      {
        title: 'Submit reflection',
        subjectId: 'nurs-101',
        project: 'Care Plan',
        priority: 'high',
        scheduled: '2026-12-24',
        due: '2026-12-28',
      },
      SAMPLE_DECKS,
    );
    assert.equal(
      line,
      '- [ ] Submit reflection #nurs101 [project:: Care Plan] ⏫ ⏳ 2026-12-24 📅 2026-12-28',
    );

    assert.deepEqual(extractInlineProject(line), {
      project: 'Care Plan',
      strippedLine: '- [ ] Submit reflection #nurs101 ⏫ ⏳ 2026-12-24 📅 2026-12-28',
    });

    assert.deepEqual(extractInlineProject('- [ ] Draft slides (project:: Capstone)'), {
      project: 'Capstone',
      strippedLine: '- [ ] Draft slides',
    });
  });

  it('generates frontmatter for standalone Project Notes synced with Tasks Hub', () => {
    const md = buildStandaloneProjectStubMarkdown(
      {
        name: 'Patient "Case" Study',
        subjectId: 'nurs-101',
        status: 'not-started',
        due: '2027-01-10',
      },
      SAMPLE_DECKS,
      '2026-12-23',
    );
    assert.match(md, /^---\n/);
    assert.match(md, /type: project/);
    assert.match(md, /title: "Patient \\"Case\\" Study"/);
    assert.match(md, /course_number: "NURS 101"/);
    assert.match(md, /category: "NURS 101"/);
    assert.match(md, /status: not-started/);
    assert.match(md, /start: 2026-12-23/);
  });
});
