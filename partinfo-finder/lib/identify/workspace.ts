export type IdentifyMode = 'photo' | 'describe' | 'part-number' | 'document';

export interface IdentifyFieldVisibility {
  description: boolean;
  partNumber: boolean;
  equipment: boolean;
  characteristics: boolean;
  dimensions: boolean;
  photos: boolean;
  documents: boolean;
}

export const IDENTIFY_OPTIONS: Array<{ id: IdentifyMode; title: string; body: string }> = [
  {
    id: 'photo',
    title: 'Upload a Photo',
    body: 'Take or choose a picture of the part, label, or nameplate.',
  },
  {
    id: 'describe',
    title: 'Describe a Part',
    body: 'Use everyday language. Technical terms are optional.',
  },
  {
    id: 'part-number',
    title: 'Enter a Part Number',
    body: 'Full or partial numbers both work.',
  },
  {
    id: 'document',
    title: 'Upload Documentation',
    body: 'Add a PDF, spec sheet, or maintenance note.',
  },
];

export function fieldsForModes(modes: IdentifyMode[]): IdentifyFieldVisibility {
  const selected = new Set(modes);
  const any = selected.size > 0;
  return {
    description: selected.has('describe') || selected.has('photo') || selected.has('document'),
    partNumber: selected.has('part-number') || selected.has('describe'),
    equipment: selected.has('describe'),
    characteristics: selected.has('describe') || selected.has('photo'),
    dimensions: selected.has('describe') || selected.has('part-number'),
    photos: selected.has('photo') || !any,
    documents: selected.has('document'),
  };
}
