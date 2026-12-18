# MVP Release Checklist — Build 0.3.4

**Production domain:** https://partinfo.work  
**Feature branch:** `feature/mvp-0.3.1`  
**Do not merge `main` without separate Founder approval.**

## Source control

- [x] Dedicated worktree verified
- [x] Build 0.3.3 committed and pushed as `4e743f2`
- [x] No credentials found in tracked source
- [ ] Founder approval to push Build 0.3.4
- [ ] Feature branch synchronized after that approval
- [ ] `main` remains unmerged

## Preview

- [x] Existing 0.3.3 preview `dpl_6SH6DBaNbUAVn2xSB2xTqXbMhDxn` is Ready
- [x] Preview loads ClerkJS 6 and `@clerk/nextjs` 7.15.3
- [x] Preview remains behind Vercel Authentication
- [ ] Fresh preview after any approved 0.3.4 push

## Production configuration

- [x] Production Clerk keys present
- [x] Production `DATABASE_URL` present
- [x] Paid AI remains off
- [x] Existing schema files `0000` and `0001` require no destructive 0.3.4 migration
- [x] Current production deployment remains available
- [x] Previous 0.3.3 production deployment `dpl_DCNtn9Hn1FTbt2Hr9A8Bv9ct7tW6` remains Ready
- [ ] Founder approval to promote a Core 3 build
- [ ] Production alias protection against the next `main` deploy

## Authentication and ownership

- [ ] Production ClerkJS 6 after approved promotion
- [ ] Real buyer email sign-in
- [ ] Sign-out
- [ ] Signed-in RFQ submit and retrieve
- [ ] Cross-user RFQ denial
- [ ] Non-admin denial
- [ ] Administrator access after admin IDs are configured
- [ ] Supplier-role restriction with a real supplier session

## Quality

- [x] `npm test` — 52 passed
- [x] `npm run typecheck`
- [x] `npm run lint`
- [x] `npm run build`
- [x] Paid AI not activated
- [x] Demonstration catalog remains labeled

## Rollback

If an approved promotion fails:

1. Re-alias `partinfo.work` to the last known-good Ready deployment.
2. Prefer `dpl_DCNtn9Hn1FTbt2Hr9A8Bv9ct7tW6` if the goal is Core 3.
3. Use `dpl_Ae1wtGV276g8MCFfV8kq2ainaHdr` only if the Founder wants the current `main` 0.3.0 site.
4. Do not run destructive database migrations as part of rollback.
