export const SIGN_IN_PATH = '/sign-in';
export const SIGN_UP_PATH = '/sign-up';
export const RFQ_RESUME_PATH = '/rfq/new?resume=1';

export function signInRedirectUrl(returnTo: string = RFQ_RESUME_PATH): string {
  return `${SIGN_IN_PATH}?redirect_url=${encodeURIComponent(returnTo)}`;
}
