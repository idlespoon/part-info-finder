const FIELD_LABELS: Record<string, string> = {
  user_description: 'Description',
  user_part_number: 'Part number',
  equipment: 'Equipment',
  characteristics: 'Characteristics',
  dimensions: 'Dimensions',
  uploaded_image: 'Uploaded photo',
  uploaded_document: 'Uploaded document',
  readable_part_number_or_markings: 'Part number or markings',
  photo_markings_not_machine_read: 'Photo markings',
  product_category: 'Product category',
  manufacturer_name: 'Manufacturer',
  basic_size_or_dimensions: 'Size or dimensions',
  equipment_application: 'Equipment application',
  part_number: 'Part number',
  manufacturer: 'Manufacturer',
  category: 'Category',
  dimension: 'Dimension',
};

const SPEC_LABELS: Record<string, string> = {
  bore_mm: 'Bore diameter',
  outer_diameter_mm: 'Outside diameter',
  width_mm: 'Width',
  bore_in: 'Bore diameter',
  stroke_mm: 'Stroke',
  length_in: 'Length',
  horsepower: 'Horsepower',
  enclosure: 'Enclosure',
  voltage: 'Voltage',
  seal: 'Seal',
  housing: 'Housing',
  section: 'Section',
  dash_size: 'Dash size',
  poles: 'Poles',
  amperage: 'Amperage',
};

const SPEC_UNITS: Record<string, string> = {
  bore_mm: 'mm',
  outer_diameter_mm: 'mm',
  width_mm: 'mm',
  stroke_mm: 'mm',
  bore_in: 'in',
  length_in: 'in',
  horsepower: 'HP',
  amperage: 'A',
};

export function readableFieldLabel(field: string): string {
  return FIELD_LABELS[field] || field.replaceAll('_', ' ');
}

export function readableEvidenceKind(kind: string): string {
  switch (kind) {
    case 'user_provided':
      return 'User-provided';
    case 'extracted_source':
      return 'Extracted';
    case 'ai_hypothesis':
      return 'AI-generated hypothesis';
    case 'verified_manufacturer_spec':
      return 'Verified catalog specification';
    default:
      return kind.replaceAll('_', ' ');
  }
}

export function formatSpecification(key: string, value: string): { label: string; display: string } {
  const label = SPEC_LABELS[key] || key.replaceAll('_', ' ');
  const unit = SPEC_UNITS[key];
  if (!unit) {
    return { label, display: value };
  }
  const alreadyHasUnit = new RegExp(`\\b${unit}\\b`, 'i').test(value);
  return { label, display: alreadyHasUnit ? value : `${value} ${unit}` };
}

export function formatPrice(cents: number | null): string {
  if (cents == null) return 'Price unknown';
  return `$${(cents / 100).toFixed(2)}`;
}

export function formatDelivery(days: number | null): string {
  if (days == null) return 'Delivery unknown';
  return `${days} days`;
}
