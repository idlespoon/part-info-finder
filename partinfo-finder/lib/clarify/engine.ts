import {
  extractCategory,
  extractDimensions,
  extractManufacturers,
  extractPartNumbers,
} from '../ai/extract';
import type { ClarificationAnswer, ClarificationQuestion, InterpretationResult } from '../types';

const QUESTION_BANK: Record<string, ClarificationQuestion> = {
  readable_part_number_or_markings: {
    id: 'q-markings',
    field: 'readable_part_number_or_markings',
    prompt: 'Can you read any letters or numbers stamped on the part or nameplate?',
    reason: 'Visible markings are the fastest way to narrow the catalog search.',
    accepts: ['text', 'photo', 'unknown'],
  },
  photo_markings_not_machine_read: {
    id: 'q-photo-markings',
    field: 'readable_part_number_or_markings',
    prompt: 'If the photo shows a label or stamp, please type what it says or add a closer photo.',
    reason: 'The demonstration interpreter does not invent markings from a photograph.',
    accepts: ['text', 'photo', 'unknown'],
  },
  product_category: {
    id: 'q-category',
    field: 'product_category',
    prompt: 'What kind of part is this? For example: bearing, motor, belt, hose, or electrical.',
    reason: 'A simple category keeps later questions practical for non-expert users.',
    accepts: ['text', 'unknown'],
  },
  manufacturer_name: {
    id: 'q-manufacturer',
    field: 'manufacturer_name',
    prompt: 'Do you see a brand or manufacturer name?',
    reason: 'A manufacturer name reduces look-alike catalog matches.',
    accepts: ['text', 'photo', 'unknown'],
  },
  basic_size_or_dimensions: {
    id: 'q-size',
    field: 'basic_size_or_dimensions',
    prompt: 'If you can measure it, what size is it? An approximate size is enough.',
    reason: 'A basic measurement separates similar-looking parts.',
    accepts: ['measurement', 'text', 'unknown'],
  },
  equipment_application: {
    id: 'q-equipment',
    field: 'equipment_application',
    prompt: 'What machine or equipment did this come from?',
    reason: 'Equipment context helps sourcing even when the part name is unknown.',
    accepts: ['text', 'unknown'],
  },
};

const PRIORITY = [
  'photo_markings_not_machine_read',
  'readable_part_number_or_markings',
  'product_category',
  'manufacturer_name',
  'basic_size_or_dimensions',
  'equipment_application',
];

function knownFields(interpretation: InterpretationResult, answers: ClarificationAnswer[]): Set<string> {
  const known = new Set(
    answers
      .filter((answer) => answer.unknown || Boolean(answer.value) || Boolean(answer.photoFileId))
      .map((answer) => answer.field)
  );
  if (interpretation.searchParameters.partNumbers.length) {
    known.add('readable_part_number_or_markings');
    known.add('photo_markings_not_machine_read');
  }
  if (interpretation.searchParameters.manufacturer) known.add('manufacturer_name');
  if (interpretation.searchParameters.category) known.add('product_category');
  if (interpretation.searchParameters.dimensions.length) known.add('basic_size_or_dimensions');
  if (interpretation.equipmentApplication?.value) known.add('equipment_application');
  return known;
}

function contextualQuestion(field: string, interpretation: InterpretationResult): ClarificationQuestion | null {
  const base = QUESTION_BANK[field];
  if (!base) return null;
  const category = interpretation.searchParameters.category || interpretation.probableCategory?.value;
  if (field === 'readable_part_number_or_markings' && category === 'bearings') {
    return {
      ...base,
      prompt: 'Can you read the bearing number or letters stamped on the side or seal?',
      reason: 'A visible bearing number is the fastest way to narrow similar catalog records.',
    };
  }
  if (field === 'basic_size_or_dimensions' && category === 'bearings') {
    return {
      ...base,
      prompt: 'If you can measure it, what is the hole size or outside width? An approximate size is enough.',
      reason: 'A basic measurement separates look-alike bearings.',
    };
  }
  if (field === 'manufacturer_name' && interpretation.searchParameters.partNumbers.length) {
    return {
      ...base,
      prompt: 'Do you also see a brand name next to that part number?',
      reason: 'A manufacturer name reduces look-alike catalog matches.',
    };
  }
  return base;
}

export function nextClarificationQuestions(
  interpretation: InterpretationResult,
  answers: ClarificationAnswer[] = []
): ClarificationQuestion[] {
  const known = knownFields(interpretation, answers);
  const missing = interpretation.missingCriticalInformation.filter((field) => !known.has(field));
  const questions: ClarificationQuestion[] = [];

  for (const field of PRIORITY) {
    if (!missing.includes(field)) continue;
    const question = contextualQuestion(field, interpretation);
    if (!question) continue;
    if (questions.some((item) => item.field === question.field)) continue;
    questions.push(question);
    if (questions.length === 2) break;
  }

  return questions;
}

export function clarificationProgress(
  interpretation: InterpretationResult,
  answers: ClarificationAnswer[]
): { answered: number; remaining: number; label: string } {
  const remaining = nextClarificationQuestions(interpretation, answers).length
    ? interpretation.missingCriticalInformation.filter((field) => !knownFields(interpretation, answers).has(field))
        .length
    : 0;
  const answered = answers.length;
  return {
    answered,
    remaining,
    label:
      remaining > 0
        ? `${answered} detail${answered === 1 ? '' : 's'} saved. ${remaining} follow-up item${remaining === 1 ? '' : 's'} still open. This is progress, not a certainty score.`
        : `${answered} detail${answered === 1 ? '' : 's'} saved. No further questions are queued.`,
  };
}

export function applyClarificationAnswers(
  interpretation: InterpretationResult,
  answers: ClarificationAnswer[]
): InterpretationResult {
  const next: InterpretationResult = {
    ...interpretation,
    observedFacts: [...interpretation.observedFacts],
    candidatePartNumbers: [...interpretation.candidatePartNumbers],
    manufacturerMarkings: [...interpretation.manufacturerMarkings],
    visibleDimensions: [...interpretation.visibleDimensions],
    missingCriticalInformation: [...interpretation.missingCriticalInformation],
    searchParameters: {
      ...interpretation.searchParameters,
      partNumbers: [...interpretation.searchParameters.partNumbers],
      keywords: [...interpretation.searchParameters.keywords],
      dimensions: [...interpretation.searchParameters.dimensions],
    },
  };

  for (const answer of answers) {
    if (answer.unknown || !answer.value?.trim()) continue;
    const value = answer.value.trim();
    next.observedFacts.push({
      field: answer.field,
      value,
      kind: 'user_provided',
      source: `clarification:${answer.questionId}`,
    });
    next.missingCriticalInformation = next.missingCriticalInformation.filter((field) => field !== answer.field);
    if (answer.field === 'readable_part_number_or_markings') {
      const extractedNumbers = extractPartNumbers(value);
      const numbers = extractedNumbers.length ? extractedNumbers : [value];
      for (const number of numbers) {
        next.candidatePartNumbers.push({
          field: 'part_number',
          value: number,
          kind: 'user_provided',
          source: `clarification:${answer.questionId}`,
        });
        next.searchParameters.partNumbers.push(number);
      }
      const extractedManufacturers = extractManufacturers(value);
      for (const manufacturer of extractedManufacturers) {
        next.manufacturerMarkings.push({
          field: 'manufacturer',
          value: manufacturer,
          kind: 'user_provided',
          source: `clarification:${answer.questionId}`,
        });
        next.searchParameters.manufacturer = manufacturer;
      }
    }
    if (answer.field === 'manufacturer_name') {
      const extractedManufacturers = extractManufacturers(value);
      const manufacturers = extractedManufacturers.length ? extractedManufacturers : [value];
      for (const manufacturer of manufacturers) {
        next.manufacturerMarkings.push({
          field: 'manufacturer',
          value: manufacturer,
          kind: 'user_provided',
          source: `clarification:${answer.questionId}`,
        });
      }
      next.searchParameters.manufacturer = manufacturers[0];
    }
    if (answer.field === 'product_category') {
      const category = extractCategory(value) || value.toLowerCase();
      next.searchParameters.category = category;
      next.probableCategory = {
        field: 'category',
        value: category,
        kind: 'user_provided',
        source: `clarification:${answer.questionId}`,
      };
    }
    if (answer.field === 'basic_size_or_dimensions') {
      const extractedDimensions = extractDimensions(value);
      const dimensions = extractedDimensions.length ? extractedDimensions : [value];
      for (const dimension of dimensions) {
        next.visibleDimensions.push({
          field: 'dimension',
          value: dimension,
          kind: 'user_provided',
          source: `clarification:${answer.questionId}`,
        });
        next.searchParameters.dimensions.push(dimension);
      }
    }
    if (answer.field === 'equipment_application') {
      next.equipmentApplication = {
        field: 'equipment',
        value,
        kind: 'user_provided',
        source: `clarification:${answer.questionId}`,
      };
    }
  }

  for (const answer of answers) {
    if (answer.unknown) {
      next.missingCriticalInformation = next.missingCriticalInformation.filter((field) => field !== answer.field);
    }
  }

  return next;
}
