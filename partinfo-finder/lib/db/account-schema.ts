import { boolean, date, numeric, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

// Kept apart from app_users on purpose: existing queries select every app_users
// column, so adding columns there would break them until the migration has run.
export const accountProfiles = pgTable('account_profiles', {
  userId: text('user_id').primaryKey(),
  displayName: text('display_name'),
  company: text('company'),
  trade: text('trade'),
  region: text('region'),
  isPublic: boolean('is_public').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/** Append-only. The newest row for a user and kind is the current choice. */
export const consentEvents = pgTable('consent_events', {
  id: uuid('id').primaryKey(),
  userId: text('user_id').notNull(),
  kind: text('kind').notNull(),
  granted: boolean('granted').notNull(),
  version: text('version').notNull(),
  wording: text('wording').notNull(),
  source: text('source').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});

export const savedParts = pgTable('saved_parts', {
  id: uuid('id').primaryKey(),
  userId: text('user_id').notNull(),
  partId: text('part_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});

export const materialCosts = pgTable('material_costs', {
  id: uuid('id').primaryKey(),
  userId: text('user_id').notNull(),
  item: text('item').notNull(),
  manufacturer: text('manufacturer'),
  partNumber: text('part_number'),
  manufacturerKey: text('manufacturer_key').notNull(),
  partKey: text('part_key').notNull(),
  unitPrice: numeric('unit_price', { precision: 12, scale: 4 }).notNull(),
  unit: text('unit').notNull(),
  quantity: numeric('quantity', { precision: 14, scale: 3 }).notNull(),
  supplier: text('supplier'),
  region: text('region'),
  purchasedOn: date('purchased_on', { mode: 'string' }).notNull(),
  shared: boolean('shared').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});

export const feedbackItems = pgTable('feedback_items', {
  id: uuid('id').primaryKey(),
  userId: text('user_id'),
  kind: text('kind').notNull(),
  verdict: text('verdict'),
  comment: text('comment').notNull(),
  partId: text('part_id'),
  mayPublish: boolean('may_publish').notNull().default(false),
  mayContact: boolean('may_contact').notNull().default(false),
  status: text('status').notNull().default('new'),
  reply: text('reply'),
  published: boolean('published').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});
