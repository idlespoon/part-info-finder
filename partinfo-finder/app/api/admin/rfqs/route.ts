import { NextResponse } from 'next/server';
import { canAccessAdmin, supplierRoleRestricted } from '@/lib/auth/access';
import { readClerkUser } from '@/lib/auth/session';
import { getAppUser, listRfqs } from '@/lib/store/persist';
import { logServerError, USER_ERRORS } from '@/lib/errors/user-facing';

export const runtime = 'nodejs';

export async function GET() {
  const clerk = await readClerkUser();
  const user = clerk.userId ? await getAppUser(clerk.userId) : undefined;
  if (supplierRoleRestricted(user?.role)) {
    return NextResponse.json({ error: USER_ERRORS.supplierAdminDenied }, { status: 403 });
  }
  if (!canAccessAdmin(clerk.userId, user?.role)) {
    return NextResponse.json({ error: USER_ERRORS.adminRequired }, { status: 403 });
  }
  try {
    const rfqs = await listRfqs();
    return NextResponse.json({
      rfqs: rfqs.map((rfq) => ({
        id: rfq.id,
        status: rfq.status,
        title: rfq.title,
        isDemo: rfq.isDemo,
        createdAt: rfq.createdAt,
      })),
    });
  } catch (error) {
    logServerError('admin-rfqs', error);
    return NextResponse.json({ error: USER_ERRORS.adminLoadFailed }, { status: 500 });
  }
}
