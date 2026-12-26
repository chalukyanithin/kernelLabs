import {
  boolean,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core'
import type { SourceFileInput, ValidationCheckResult } from '../types/contracts.js'

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  googleSub: text('google_sub').notNull().unique(),
  email: text('email').notNull(),
  name: text('name').notNull(),
  avatarUrl: text('avatar_url'),
  role: text('role').notNull().default('learner'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

export const userProgress = pgTable(
  'user_progress',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    problemSlug: text('problem_slug').notNull(),
    solvedAt: timestamp('solved_at', { withTimezone: true }),
    draftFilesJson: jsonb('draft_files_json').$type<SourceFileInput[]>(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.problemSlug] })],
)

export const submissions = pgTable('submissions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  problemSlug: text('problem_slug').notNull(),
  status: text('status').notNull(),
  validationPassed: boolean('validation_passed').notNull(),
  checkResultsJson: jsonb('check_results_json').$type<ValidationCheckResult[]>().notNull(),
  filesJson: jsonb('files_json').$type<SourceFileInput[]>().notNull(),
  durationMs: integer('duration_ms'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export type DbUser = typeof users.$inferSelect
export type DbUserProgress = typeof userProgress.$inferSelect
export type DbSubmission = typeof submissions.$inferSelect
