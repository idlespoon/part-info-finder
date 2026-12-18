import { listParts } from '../catalog/repository';
import { normalizePartNumber, normalizeText } from '../catalog/normalize';
import type { InterpretationResult, MatchClass, ProductMatch } from '../types';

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

    const exactNumber = requestedNumbers.find(
      (value) => value === part.normalizedPartNumber || part.normalizedPartNumber.includes(value) || value.includes(part.normalizedPartNumber)
    );
    const manufacturerMatch = manufacturer ? normalizeText(part.manufacturer).includes(manufacturer) || manufacturer.includes(normalizeText(part.manufacturer)) : false;
    const categoryMatch = category
      ? normalizeText(part.category).includes(category) || category.includes(normalizeText(part.category))
      : false;

    if (exactNumber && (manufacturerMatch || !manufacturer)) {
      classification = 'exact_documented_match';
      score = manufacturerMatch ? 100 : 90;
      reasons.push('Documented catalog part number matches the extracted or user-provided number.');
      if (manufacturerMatch) reasons.push('Manufacturer also matches the catalog record.');
    } else if (exactNumber && manufacturer && !manufacturerMatch) {
      classification = 'possible_alternative';
      score = 55;
      reasons.push('Part number is similar, but the manufacturer does not match the catalog record.');
    } else {
      const specHits = dimensions.filter((dimension) =>
        Object.values(part.specs).some((spec) => normalizeText(spec) && dimension.includes(normalizeText(spec)))
      );
      const keywordHits = keywords.filter((keyword) =>
        normalizeText([part.title, part.description, part.category, part.manufacturer].join(' ')).includes(keyword)
      );

      if (categoryMatch && (specHits.length > 0 || manufacturerMatch)) {
        classification = 'specification_supported_candidate';
        score = 70 + specHits.length * 5;
        reasons.push('Category and documented catalog attributes support this candidate.');
      } else if (categoryMatch || keywordHits.length >= 2) {
        classification = 'possible_alternative';
        score = 40 + keywordHits.length;
        reasons.push('This is a possible alternative based on category or description overlap.');
        reasons.push('Visual or keyword similarity is not verified technical compatibility.');
        visualSimilarityOnly = !specHits.length && !exactNumber;
      }
    }

    if (classification === 'insufficient_evidence') continue;

    matches.push({
      part,
      classification,
      score,
      reasons,
      compatibilityVerified: classification === 'exact_documented_match' && part.verificationStatus === 'verified',
      visualSimilarityOnly,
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
