export const USER_ERRORS = {
  authRequired: 'Please sign in to submit your request.',
  identificationFailed:
    "We couldn't complete the identification. Your information has been preserved.",
  identificationInput: 'Provide a photo, description, part number, or document.',
  identificationLimit: 'Identification request limit reached. Try again later.',
  clarificationFailed: "We couldn't save those answers. Your identification session is still available.",
  rfqSubmitFailed: "Your request wasn't submitted. Please try again.",
  rfqEmailRequired: 'Contact email is required.',
  rfqQuantityInvalid: 'Quantity must be greater than zero.',
  rfqLimit: 'RFQ request limit reached. Try again later.',
  rfqNotFound: 'RFQ not found.',
  sessionNotFound: 'Identification session not found.',
  adminRequired: 'Administrator access required.',
  adminLoadFailed: "We couldn't load RFQs. Please try again.",
  supplierAdminDenied: 'Supplier accounts cannot access administration.',
  supplierRfqDenied: 'Supplier accounts cannot submit buyer RFQs.',
  uploadFailed: "We couldn't store that file. Please try again.",
  referralFailed: "We couldn't record that referral. Please try again.",
} as const;

export function logServerError(scope: string, error: unknown): void {
  const name = error instanceof Error ? error.name : 'UnknownError';
  const message = error instanceof Error ? error.message : 'Unknown failure';
  console.error(`[partintel:${scope}] ${name}: ${message}`);
}

export function isRateLimitMessage(message: string): boolean {
  return /limit/i.test(message);
}
