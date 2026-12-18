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

export function nextClarificationQuestions(
  interpretation: InterpretationResult,
  answers: ClarificationAnswer[] = []
): ClarificationQuestion[] {
  const answered = new Set(
    answers.filter((answer) => answer.unknown || Boolean(answer.value) || Boolean(answer.photoFileId)).map((answer) => answer.field)
  );
  const missing = interpretation.missingCriticalInformation.filter((field) => !answered.has(field));
  const questions: ClarificationQuestion[] = [];

  for (const field of PRIORITY) {
    if (!missing.includes(field)) continue;
    const question = QUESTION_BANK[field];
    if (!question) continue;
    if (questions.some((item) => item.field === question.field)) continue;
    questions.push(question);
    if (questions.length === 2) break;
  }

  return questions;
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
