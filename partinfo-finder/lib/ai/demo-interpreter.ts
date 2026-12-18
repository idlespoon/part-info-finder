import { parseInterpretation } from './schema';
import {
  extractCategory,
  extractDimensions,
  extractManufacturers,
  extractPartNumbers,
  extractPdfText,
} from './extract';
import type { IdentifyInput, InterpretationResult, ObservedFact, StoredFile } from '../types';

export interface InterpreterContext {
  input: IdentifyInput;
  files: Array<StoredFile & { bytes?: Buffer }>;
}

function fact(
  field: string,
  value: string,
  kind: ObservedFact['kind'],
  source: string
): ObservedFact {
  return { field, value, kind, source };
}

export function interpretDemo(context: InterpreterContext): InterpretationResult {
  const observedFacts: ObservedFact[] = [];
  const inferences: ObservedFact[] = [];
  const sources: Array<{ label: string; text: string; kind: ObservedFact['kind'] }> = [];

  if (context.input.text?.trim()) {
    sources.push({ label: 'user_text', text: context.input.text.trim(), kind: 'user_provided' });
    observedFacts.push(fact('user_description', context.input.text.trim(), 'user_provided', 'text_input'));
  }
  if (context.input.partNumber?.trim()) {
    sources.push({
      label: 'user_part_number',
      text: context.input.partNumber.trim(),
      kind: 'user_provided',
    });
    observedFacts.push(
      fact('user_part_number', context.input.partNumber.trim(), 'user_provided', 'part_number_input')
    );
  }
  if (context.input.equipment?.trim()) {
    sources.push({
      label: 'user_equipment',
      text: context.input.equipment.trim(),
      kind: 'user_provided',
    });
    observedFacts.push(
      fact('equipment', context.input.equipment.trim(), 'user_provided', 'equipment_input')
    );
  }
  if (context.input.characteristics?.trim()) {
    sources.push({
      label: 'user_characteristics',
      text: context.input.characteristics.trim(),
      kind: 'user_provided',
    });
    observedFacts.push(
      fact('characteristics', context.input.characteristics.trim(), 'user_provided', 'characteristics_input')
    );
  }
  if (context.input.dimensions?.trim()) {
    sources.push({
      label: 'user_dimensions',
      text: context.input.dimensions.trim(),
      kind: 'user_provided',
    });
    observedFacts.push(
      fact('dimensions', context.input.dimensions.trim(), 'user_provided', 'dimensions_input')
    );
  }

  let imageCount = 0;
  for (const file of context.files) {
    if (file.kind === 'image') {
      imageCount += 1;
      observedFacts.push(
        fact('uploaded_image', file.originalName, 'extracted_source', `file:${file.id}`)
      );
    }
    if (file.kind === 'document' && file.bytes) {
      const extracted =
        file.mimeType === 'application/pdf' ? extractPdfText(file.bytes) : file.bytes.toString('utf8');
      if (extracted.trim()) {
        sources.push({
          label: `document:${file.id}`,
          text: extracted.trim(),
          kind: 'extracted_source',
        });
        observedFacts.push(
          fact('document_text', extracted.trim().slice(0, 500), 'extracted_source', `file:${file.id}`)
        );
      }
    }
  }

  const combined = sources.map((item) => item.text).join('\n');
  const partNumbers = extractPartNumbers(combined);
  const manufacturers = extractManufacturers(combined);
  const category = extractCategory(combined);
  const dimensions = extractDimensions(combined);

  const candidatePartNumbers = partNumbers.map((value) => {
    const source = sources.find((item) => item.text.toUpperCase().includes(value.toUpperCase()));
    return fact(
      'part_number',
      value,
      source?.kind || 'extracted_source',
      source?.label || 'combined_input'
    );
  });

  const manufacturerMarkings = manufacturers.map((value) => {
    const source = sources.find((item) => item.text.toLowerCase().includes(value.toLowerCase()));
    return fact(
      'manufacturer',
      value,
      source?.kind || 'extracted_source',
      source?.label || 'combined_input'
    );
  });

  const visibleDimensions = dimensions.map((value) =>
    fact('dimension', value, 'user_provided', 'combined_input')
  );

  let probableCategory: ObservedFact | null = null;
  if (category) {
    probableCategory = fact('category', category, 'ai_hypothesis', 'demo_keyword_classifier');
    inferences.push(probableCategory);
  }

  const missingCriticalInformation: string[] = [];
  if (!partNumbers.length) missingCriticalInformation.push('readable_part_number_or_markings');
  if (!manufacturers.length) missingCriticalInformation.push('manufacturer_name');
  if (!category) missingCriticalInformation.push('product_category');
  if (!dimensions.length) missingCriticalInformation.push('basic_size_or_dimensions');
  if (!context.input.equipment?.trim()) missingCriticalInformation.push('equipment_application');
  if (imageCount > 0 && !partNumbers.length && !manufacturers.length) {
    missingCriticalInformation.push('photo_markings_not_machine_read');
  }

  const safetyFlags: string[] = [];
  if (['bearings', 'motors', 'hydraulics', 'electrical'].includes(category || '')) {
    safetyFlags.push('Safety-critical replacement. Qualified review is required before installation.');
  }
  if (!partNumbers.length) {
    safetyFlags.push('Identification is incomplete. Do not treat suggestions as verified compatibility.');
  }
  if (imageCount > 0) {
    safetyFlags.push('Photograph evidence is stored privately and is not a verified technical specification.');
  }

  const result: InterpretationResult = {
    schemaVersion: '0.3.1',
    mode: 'demo',
    provider: 'partintel-demo-interpreter',
    observedFacts,
    inferences,
    probableCategory,
    manufacturerMarkings,
    candidatePartNumbers,
    visibleDimensions,
    materialCharacteristics: [],
    equipmentApplication: context.input.equipment?.trim()
      ? fact('equipment', context.input.equipment.trim(), 'user_provided', 'equipment_input')
      : null,
    operatingRequirements: [],
    missingCriticalInformation: [...new Set(missingCriticalInformation)],
    safetyFlags,
    searchParameters: {
      category,
      manufacturer: manufacturers[0] || null,
      partNumbers,
      keywords: combined
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((token) => token.length > 2)
        .slice(0, 12),
      dimensions,
    },
    inventedSpecifications: false,
  };

  return parseInterpretation(result);
}
