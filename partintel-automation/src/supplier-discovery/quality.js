'use strict';

const DATA_QUALITY_WEIGHTS = {
  sourceAttribution: 25,
  fieldCompleteness: 25,
  provenanceCompleteness: 20,
  geographicValidation: 15,
  conflictPenaltyAppliedSeparately: true,
  verifiedFieldBonus: 15,
};

function completenessScore(record) {
  const fields = [
    record.companyName,
    record.website,
    record.streetAddress,
    record.city,
    record.state,
    record.postalCode,
    record.publicBusinessPhone,
    record.productCategories && record.productCategories.length ? record.productCategories : null,
  ];
  const present = fields.filter(function (value) { return value !== null && value !== undefined && value !== ''; }).length;
  return Math.round((present / fields.length) * DATA_QUALITY_WEIGHTS.fieldCompleteness);
}

function provenanceScore(record) {
  const provenance = record.fieldProvenance || [];
  if (!provenance.length) return 0;
  const known = provenance.filter(function (item) {
    return item.fieldValue !== null && item.verificationStatus !== 'UNKNOWN';
  }).length;
  return Math.round((known / provenance.length) * DATA_QUALITY_WEIGHTS.provenanceCompleteness);
}

function geographyScore(record) {
  if (record.geographicValidationStatus === 'VALIDATED') return DATA_QUALITY_WEIGHTS.geographicValidation;
  if (record.geographicValidationStatus === 'SOURCE_COORDINATES') return 10;
  if (record.geographicValidationStatus === 'DEMO_CITY_CENTROID') return 5;
  return 0;
}

function verifiedBonus(record) {
  const provenance = record.fieldProvenance || [];
  const verified = provenance.filter(function (item) {
    return item.verificationStatus === 'HUMAN_VERIFIED' || item.verificationStatus === 'CROSS_REFERENCED';
  }).length;
  if (!provenance.length) return 0;
  return Math.round((verified / provenance.length) * DATA_QUALITY_WEIGHTS.verifiedFieldBonus);
}

function calculateDataQualityScore(record) {
  const sourceAttribution = Array.isArray(record.sourceReferences) && record.sourceReferences.length
    ? DATA_QUALITY_WEIGHTS.sourceAttribution
    : 0;
  const fieldCompleteness = completenessScore(record);
  const provenanceCompleteness = provenanceScore(record);
  const geographicValidation = geographyScore(record);
  const verifiedFieldBonus = verifiedBonus(record);
  let total = sourceAttribution + fieldCompleteness + provenanceCompleteness + geographicValidation + verifiedFieldBonus;
  const conflicts = (record.fieldConflicts || []).length;
  if (conflicts > 0) total = Math.max(0, total - Math.min(20, conflicts * 5));
  return {
    total: total,
    breakdown: {
      sourceAttribution: sourceAttribution,
      fieldCompleteness: fieldCompleteness,
      provenanceCompleteness: provenanceCompleteness,
      geographicValidation: geographicValidation,
      verifiedFieldBonus: verifiedFieldBonus,
      conflictCount: conflicts,
      note: 'Data-quality score is separate from research priority and is not a supplier reliability rating. Unknown fields do not receive verified-field credit.',
    },
  };
}

module.exports = {
  DATA_QUALITY_WEIGHTS: DATA_QUALITY_WEIGHTS,
  calculateDataQualityScore: calculateDataQualityScore,
};
