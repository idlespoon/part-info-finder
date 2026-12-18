import {
  boolean,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

export const verificationStatusEnum = pgEnum('verification_status', [
  'unverified',
  'pending',
  'verified',
  'rejected',
  'stale',
]);
export const listingStatusEnum = pgEnum('listing_status', ['draft', 'active', 'paused', 'archived']);
export const rfqStatusEnum = pgEnum('rfq_status', [
  'draft',
  'submitted',
  'in_review',
  'quoted',
  'closed',
  'cancelled',
]);
export const userRoleEnum = pgEnum('user_role', ['buyer', 'admin', 'supplier']);
export const matchClassEnum = pgEnum('match_class', [
  'exact_documented_match',
  'specification_supported_candidate',
  'possible_alternative',
  'insufficient_evidence',
]);

export const appUsers = pgTable('app_users', {
  id: uuid('id').defaultRandom().primaryKey(),
  clerkUserId: text('clerk_user_id').notNull().unique(),
  email: text('email'),
  displayName: text('display_name'),
  role: userRoleEnum('role').notNull().default('buyer'),
  companyName: text('company_name'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const manufacturers = pgTable('manufacturers', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  website: text('website'),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const categories = pgTable('categories', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  parentId: uuid('parent_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const parts = pgTable('parts', {
  id: uuid('id').defaultRandom().primaryKey(),
  partNumber: text('part_number').notNull(),
  normalizedPartNumber: text('normalized_part_number').notNull(),
  manufacturerId: uuid('manufacturer_id'),
  categoryId: uuid('category_id'),
  title: text('title').notNull(),
  description: text('description'),
  specs: jsonb('specs').notNull().default({}),
  unitOfMeasure: text('unit_of_measure'),
  isDemo: boolean('is_demo').notNull().default(false),
  verificationStatus: verificationStatusEnum('verification_status').notNull().default('unverified'),
  safetyCritical: boolean('safety_critical').notNull().default(false),
  source: text('source'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const suppliers = pgTable('suppliers', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  website: text('website'),
  city: text('city'),
  region: text('region'),
  isDemo: boolean('is_demo').notNull().default(false),
  verificationStatus: verificationStatusEnum('verification_status').notNull().default('unverified'),
  status: listingStatusEnum('status').notNull().default('draft'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const offerings = pgTable('offerings', {
  id: uuid('id').defaultRandom().primaryKey(),
  partId: uuid('part_id').notNull(),
  supplierId: uuid('supplier_id').notNull(),
  sku: text('sku'),
  priceCents: integer('price_cents'),
  currency: text('currency').default('USD'),
  leadTimeDays: integer('lead_time_days'),
  quantityAvailable: numeric('quantity_available'),
  isDemo: boolean('is_demo').notNull().default(false),
  verificationStatus: verificationStatusEnum('verification_status').notNull().default('unverified'),
  status: listingStatusEnum('status').notNull().default('draft'),
});

export const identifySessions = pgTable('identify_sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerKey: text('owner_key').notNull(),
  clerkUserId: text('clerk_user_id'),
  status: text('status').notNull(),
  input: jsonb('input').notNull(),
  interpretation: jsonb('interpretation'),
  payload: jsonb('payload'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const uploadedFiles = pgTable('uploaded_files', {
  id: uuid('id').defaultRandom().primaryKey(),
  sessionId: text('session_id'),
  ownerKey: text('owner_key').notNull(),
  clerkUserId: text('clerk_user_id'),
  originalName: text('original_name').notNull(),
  mimeType: text('mime_type').notNull(),
  kind: text('kind').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  sha256: text('sha256').notNull(),
  storageKey: text('storage_key').notNull(),
  contentBase64: text('content_base64'),
  isPublic: boolean('is_public').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const clarificationTurns = pgTable('clarification_turns', {
  id: uuid('id').defaultRandom().primaryKey(),
  sessionId: uuid('session_id').notNull(),
  questions: jsonb('questions').notNull(),
  answers: jsonb('answers').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const productMatches = pgTable('product_matches', {
  id: uuid('id').defaultRandom().primaryKey(),
  sessionId: uuid('session_id').notNull(),
  partId: text('part_id'),
  classification: matchClassEnum('classification').notNull(),
  score: integer('score').notNull(),
  reasons: jsonb('reasons').notNull(),
  compatibilityVerified: boolean('compatibility_verified').notNull().default(false),
});

export const aiUsageEvents = pgTable('ai_usage_events', {
  id: uuid('id').defaultRandom().primaryKey(),
  sessionId: uuid('session_id'),
  ownerKey: text('owner_key').notNull(),
  mode: text('mode').notNull(),
  provider: text('provider').notNull(),
  requestCount: integer('request_count').notNull(),
  estimatedCostUsd: numeric('estimated_cost_usd'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const rfqs = pgTable('rfqs', {
  id: uuid('id').defaultRandom().primaryKey(),
  buyerUserId: uuid('buyer_user_id'),
  ownerKey: text('owner_key').notNull(),
  clerkUserId: text('clerk_user_id'),
  status: rfqStatusEnum('status').notNull().default('draft'),
  title: text('title'),
  notes: text('notes'),
  contactEmail: text('contact_email'),
  quantity: integer('quantity').notNull().default(1),
  partId: text('part_id'),
  offeringId: text('offering_id'),
  sessionId: uuid('session_id'),
  evidenceFileIds: jsonb('evidence_file_ids').notNull().default([]),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const referralEvents = pgTable('referral_events', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerKey: text('owner_key').notNull(),
  clerkUserId: text('clerk_user_id'),
  offeringId: text('offering_id'),
  supplierId: text('supplier_id'),
  destination: text('destination'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const supplierApplications = pgTable('supplier_applications', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerKey: text('owner_key').notNull(),
  clerkUserId: text('clerk_user_id'),
  companyName: text('company_name').notNull(),
  contactEmail: text('contact_email').notNull(),
  notes: text('notes'),
  status: text('status').notNull().default('submitted'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
