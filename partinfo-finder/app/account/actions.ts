'use server';

import { randomUUID } from 'crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  FormError,
  parseCost,
  parseFeedback,
  parseProfile,
  safeNextPath,
} from '@/lib/account/forms';
import { readAccount, type AccountIdentity } from '@/lib/account/identity';
import { hasCostConsent, setCostConsent } from '@/lib/account/service';
import { accountStore } from '@/lib/account/store';
import { FEEDBACK_STATUSES, type FeedbackStatus, type FormResult } from '@/lib/account/types';
import { canAccessAdmin, supplierRoleRestricted } from '@/lib/auth/access';
import { readOwnerKey } from '@/lib/auth/owner';
import { readClerkUser } from '@/lib/auth/session';
import { getPart } from '@/lib/catalog/repository';
import { checkHourlyLimit } from '@/lib/cost/limits';
import { logServerError } from '@/lib/errors/user-facing';
import { getAppUser, upsertAppUser } from '@/lib/store/persist';

async function run(scope: string, work: () => Promise<string>): Promise<FormResult> {
  try {
    return { ok: true, message: await work() };
  } catch (error) {
    if (error instanceof FormError) return { ok: false, message: error.message };
    logServerError(scope, error);
    return { ok: false, message: "That didn't save. Please try again." };
  }
}

async function requireAccount(): Promise<AccountIdentity> {
  const account = await readAccount();
  if (!account) throw new FormError('Please sign in first.');
  if (!checkHourlyLimit(`account:${account.userId}`, 120)) {
    throw new FormError('Too many changes in the last hour. Please try again later.');
  }
  return account;
}

async function rememberEmail(account: AccountIdentity): Promise<void> {
  if (account.email) await upsertAppUser({ clerkUserId: account.userId, email: account.email });
}

export async function completeWelcome(form: FormData): Promise<FormResult> {
  const result = await run('welcome', async () => {
    const account = await requireAccount();
    await accountStore().saveProfile(parseProfile(form, account.userId));
    await rememberEmail(account);
    await setCostConsent(account.userId, form.get('costSharing') === 'on', 'sign_up');
    return 'Your account is ready.';
  });
  if (!result.ok) return result;
  redirect(safeNextPath(String(form.get('next') || '')));
}

export async function updateProfile(form: FormData): Promise<FormResult> {
  return run('profile', async () => {
    const account = await requireAccount();
    await accountStore().saveProfile(parseProfile(form, account.userId));
    revalidatePath('/account');
    return 'Profile saved.';
  });
}

export async function changeCostSharing(form: FormData): Promise<FormResult> {
  return run('cost-consent', async () => {
    const account = await requireAccount();
    const granted = form.get('costSharing') === 'on';
    await setCostConsent(account.userId, granted, 'account');
    revalidatePath('/account', 'layout');
    return granted
      ? 'Cost sharing is on. You choose which costs to share as you add them.'
      : 'Cost sharing is off. None of your costs are used in typical prices.';
  });
}

export async function addCost(form: FormData): Promise<FormResult> {
  return run('add-cost', async () => {
    const account = await requireAccount();
    const consented = await hasCostConsent(account.userId);
    const cost = parseCost(form, consented);
    if (cost.shared && supplierRoleRestricted((await getAppUser(account.userId))?.role)) {
      throw new FormError('Supplier accounts can keep private costs but cannot add to typical prices.');
    }
    await accountStore().addCost({
      ...cost,
      id: randomUUID(),
      userId: account.userId,
      createdAt: new Date().toISOString(),
    });
    revalidatePath('/account/costs');
    return cost.shared ? 'Cost saved and shared.' : 'Cost saved. Only you can see it.';
  });
}

export async function deleteCost(form: FormData): Promise<FormResult> {
  return run('delete-cost', async () => {
    const account = await requireAccount();
    await accountStore().deleteCost(account.userId, String(form.get('id')));
    revalidatePath('/account/costs');
    return 'Cost deleted.';
  });
}

export async function toggleSavedPart(form: FormData): Promise<FormResult> {
  return run('saved-part', async () => {
    const account = await requireAccount();
    const partId = String(form.get('partId') || '');
    if (form.get('saved') === 'yes') {
      await accountStore().unsavePart(account.userId, partId);
    } else {
      if (!getPart(partId)) throw new FormError('That part is no longer in the catalog.');
      await accountStore().savePart({
        id: randomUUID(),
        userId: account.userId,
        partId,
        createdAt: new Date().toISOString(),
      });
    }
    revalidatePath('/account');
    revalidatePath(`/parts/${partId}`);
    return form.get('saved') === 'yes' ? 'Removed from saved parts.' : 'Saved to your account.';
  });
}

export async function submitFeedback(form: FormData): Promise<FormResult> {
  return run('feedback', async () => {
    const account = await readAccount();
    const sender = account?.userId || (await readOwnerKey()) || 'unknown';
    if (!checkHourlyLimit(`feedback:${sender}`, 10)) {
      throw new FormError('Thanks, we have several notes from you already. Please try again in an hour.');
    }
    const feedback = parseFeedback(form, Boolean(account), (id) => Boolean(getPart(id)));
    await accountStore().addFeedback({
      ...feedback,
      id: randomUUID(),
      userId: account?.userId || null,
      status: 'new',
      reply: null,
      published: false,
      createdAt: new Date().toISOString(),
    });
    if (account && feedback.mayContact) await rememberEmail(account);
    return account
      ? 'Thank you. You can follow this from your account.'
      : 'Thank you. We read every note.';
  });
}

export async function deleteFeedback(form: FormData): Promise<FormResult> {
  return run('delete-feedback', async () => {
    const account = await requireAccount();
    await accountStore().deleteFeedback(account.userId, String(form.get('id')));
    revalidatePath('/account');
    revalidatePath('/feedback');
    return 'Feedback deleted.';
  });
}

export async function deleteAccountData(form: FormData): Promise<FormResult> {
  return run('delete-account-data', async () => {
    const account = await requireAccount();
    if (form.get('confirm') !== 'on') throw new FormError('Tick the box to confirm.');
    await setCostConsent(account.userId, false, 'data_deletion');
    await accountStore().deleteAccountData(account.userId);
    revalidatePath('/account', 'layout');
    revalidatePath('/feedback');
    return 'Your profile, saved parts, costs and feedback are deleted.';
  });
}

export async function reviewFeedback(form: FormData): Promise<FormResult> {
  return run('review-feedback', async () => {
    const clerk = await readClerkUser();
    const user = clerk.userId ? await getAppUser(clerk.userId) : undefined;
    if (!canAccessAdmin(clerk.userId, user?.role)) throw new FormError('Administrator access required.');
    const status = String(form.get('status')) as FeedbackStatus;
    if (!FEEDBACK_STATUSES.includes(status)) throw new FormError('Choose a status.');
    const reply = String(form.get('reply') || '').trim().slice(0, 2000) || null;
    const found = await accountStore().reviewFeedback(String(form.get('id')), {
      status,
      reply,
      published: form.get('published') === 'on',
    });
    if (!found) throw new FormError('That feedback was deleted by its author.');
    revalidatePath('/admin/feedback');
    revalidatePath('/feedback');
    return 'Saved.';
  });
}
