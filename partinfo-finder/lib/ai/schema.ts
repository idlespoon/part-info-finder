import { z } from 'zod';

export const evidenceKindSchema = z.enum([
  'ai_hypothesis',
  'extracted_source',
  'verified_manufacturer_spec',
  'confirmed_supplier_offer',
  'user_provided',
  'unknown',
]);

export const observedFactSchema = z.object({
  field: z.string().min(1),
  value: z.string().min(1),
  kind: evidenceKindSchema,
  source: z.string().min(1),
});

export const interpretationSchema = z.object({
  schemaVersion: z.enum(['0.3.0', '0.3.1']),
  mode: z.enum(['demo', 'paid']),
  provider: z.string().min(1),
  observedFacts: z.array(observedFactSchema),
  inferences: z.array(observedFactSchema),
  probableCategory: observedFactSchema.nullable(),
  manufacturerMarkings: z.array(observedFactSchema),
  candidatePartNumbers: z.array(observedFactSchema),
  visibleDimensions: z.array(observedFactSchema),
  materialCharacteristics: z.array(observedFactSchema),
  equipmentApplication: observedFactSchema.nullable(),
  operatingRequirements: z.array(observedFactSchema),
  missingCriticalInformation: z.array(z.string()),
  safetyFlags: z.array(z.string()),
  searchParameters: z.object({
    category: z.string().nullable(),
    manufacturer: z.string().nullable(),
    partNumbers: z.array(z.string()),
    keywords: z.array(z.string()),
    dimensions: z.array(z.string()),
  }),
  inventedSpecifications: z.literal(false),
});

export type InterpretationSchema = z.infer<typeof interpretationSchema>;

export function parseInterpretation(value: unknown) {
  return interpretationSchema.parse(value);
}
