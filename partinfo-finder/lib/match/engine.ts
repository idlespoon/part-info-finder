import { listParts } from '../catalog/repository';
import { normalizePartNumber, normalizeText } from '../catalog/normalize';
import type {
  CatalogPart,
  EvidenceLayers,
  InterpretationResult,
  MatchClass,
  ProductMatch,
} from '../types';

function classificationRank(value: MatchClass): number {
  switch (value) {
    case 'exact_documented_match':
      return 4;
    case 'specification_supported_candidate':
      return 3;
    case 'possible_alternative':
      return 2;
    default:
      return 1;
  }
}

function partNumberRelation(
  requestedNumbers: string[],
  part: CatalogPart
): 'exact' | 'partial' | 'none' {
  const catalog = part.normalizedPartNumber;
  if (requestedNumbers.some((value) => value === catalog)) return 'exact';
  if (
    requestedNumbers.some(
      (value) =>
        value.length >= 4 &&
        catalog.length >= 4 &&
        (catalog.startsWith(value) || value.startsWith(catalog))
    )
  ) {
    return 'partial';
  }
  return 'none';
}

function evidenceFor(
  interpretation: InterpretationResult,
  part: CatalogPart,
  classification: MatchClass,
  compatibilityVerified: boolean
): EvidenceLayers {
  return {
    aiInterpretation: {
      used: interpretation.inferences.length > 0,
      hypotheses: interpretation.inferences.map((item) => `${item.field}: ${item.value}`),
      note: 'AI hypotheses are not verified engineering facts.',
    },
    documentedProductMatch: {
      classification,
      catalogPartId: part.id,
      documentedPartNumber: part.partNumber,
      manufacturer: part.manufacturer,
      note:
        classification === 'exact_documented_match'
          ? 'Catalog record matches the documented or user-provided part number.'
          : 'Catalog candidate is supported by partial evidence and is not an exact documented match.',
    },
    technicalCompatibility: {
      verified: compatibilityVerified,
      basis: compatibilityVerified ? 'documented_exact_match' : 'not_verified',
      note: compatibilityVerified
        ? 'Compatibility is limited to a documented exact catalog match. Installation still needs qualified review when the part is safety-critical.'
        : 'Technical compatibility is not verified. Visual, keyword, or partial-number similarity is not a compatibility certification.',
    },
    supplierOfferVerification: {
      confirmedLiveOffer: false,
      note: 'Supplier offers are evaluated separately. Demo or unverified listings are not confirmed live offers.',
    },
  };
}

export function matchProducts(interpretation: InterpretationResult): ProductMatch[] {
  const parts = listParts();
  const requestedNumbers = interpretation.searchParameters.partNumbers.map(normalizePartNumber).filter(Boolean);
  const manufacturer = interpretation.searchParameters.manufacturer
    ? normalizeText(interpretation.searchParameters.manufacturer)
    : null;
  const category = interpretation.searchParameters.category
    ? normalizeText(interpretation.searchParameters.category)
    : null;
  const dimensions = interpretation.searchParameters.dimensions.map(normalizeText);
  const keywords = interpretation.searchParameters.keywords.map(normalizeText);

  const matches: ProductMatch[] = [];

  for (const part of parts) {
    const reasons: string[] = [];
    let classification: MatchClass = 'insufficient_evidence';
    let score = 0;
    let visualSimilarityOnly = false;

    const numberRelation = partNumberRelation(requestedNumbers, part);
    const manufacturerMatch = manufacturer
      ? normalizeText(part.manufacturer).includes(manufacturer) || manufacturer.includes(normalizeText(part.manufacturer))
      : false;
    const categoryMatch = category
      ? normalizeText(part.category).includes(category) || category.includes(normalizeText(part.category))
      : false;
    const specHits = dimensions.filter((dimension) =>
      Object.values(part.specs).some((spec) => {
        const normalizedSpec = normalizeText(spec);
        return Boolean(normalizedSpec) && (dimension.includes(normalizedSpec) || normalizedSpec.includes(dimension));
      })
    );
    const keywordHits = keywords.filter((keyword) =>
      normalizeText([part.title, part.description, part.category, part.manufacturer].join(' ')).includes(keyword)
    );

    if (numberRelation === 'exact' && (manufacturerMatch || !manufacturer)) {
      classification = 'exact_documented_match';
      score = manufacturerMatch ? 100 : 90;
      reasons.push('Documented catalog part number matches the extracted or user-provided number.');
      if (manufacturerMatch) reasons.push('Manufacturer also matches the catalog record.');
    } else if (numberRelation === 'exact' && manufacturer && !manufacturerMatch) {
      classification = 'possible_alternative';
      score = 55;
      reasons.push('Part number is similar, but the manufacturer does not match the catalog record.');
    } else if (numberRelation === 'partial' && (manufacturerMatch || categoryMatch || specHits.length > 0)) {
      classification = 'specification_supported_candidate';
      score = 68 + specHits.length * 5 + (manufacturerMatch ? 6 : 0);
      reasons.push('A partial part number matches this catalog record, with supporting manufacturer, category, or size evidence.');
      reasons.push('A partial number is not treated as an exact documented match.');
    } else if (numberRelation === 'partial') {
      classification = 'possible_alternative';
      score = 48;
      reasons.push('A partial part number overlaps this catalog record.');
      reasons.push('Partial-number similarity is not verified technical compatibility.');
    } else if (categoryMatch && (specHits.length > 0 || manufacturerMatch)) {
      classification = 'specification_supported_candidate';
      score = 70 + specHits.length * 5;
      reasons.push('Category and documented catalog attributes support this candidate.');
    } else if (categoryMatch || keywordHits.length >= 2) {
      classification = 'possible_alternative';
      score = 40 + keywordHits.length;
      reasons.push('This is a possible alternative based on category or description overlap.');
      reasons.push('Visual or keyword similarity is not verified technical compatibility.');
      visualSimilarityOnly = !specHits.length && numberRelation === 'none';
    }

    if (classification === 'insufficient_evidence') continue;

    const compatibilityVerified =
      classification === 'exact_documented_match' && part.verificationStatus === 'verified';

    matches.push({
      part,
      classification,
      score,
      reasons,
      compatibilityVerified,
      visualSimilarityOnly,
      evidence: evidenceFor(interpretation, part, classification, compatibilityVerified),
    });
  }

  return matches.sort((a, b) => {
    const rank = classificationRank(b.classification) - classificationRank(a.classification);
    if (rank !== 0) return rank;
    return b.score - a.score;
  });
}

export function overallMatchConfidence(matches: ProductMatch[]): MatchClass {
  if (!matches.length) return 'insufficient_evidence';
  return matches[0].classification;
}
