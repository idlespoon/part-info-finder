/**
 * Change the version whenever the wording changes. Each consent record stores both,
 * so there is always proof of exactly what a person agreed to.
 */
export const COST_SHARING_CONSENT = {
  kind: 'cost_sharing',
  version: '2026-12-27',
  wording:
    'Yes, use the material costs I choose to share to show typical prices to other members, including paying members. ' +
    'My name, company and supplier are never shown with a price. ' +
    'A typical price appears only when at least 5 members have shared one. ' +
    'I will share only costs I am allowed to share.',
} as const;
