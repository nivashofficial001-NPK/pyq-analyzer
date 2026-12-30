import {
  sqliteTable,
  text,
  integer,
  real,
  uniqueIndex,
  index,
} from "drizzle-orm/sqlite-core";

export const subjects = sqliteTable("subjects", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  code: text("code"),
  weightFrequency: real("weight_frequency").notNull().default(0.5),
  weightRecency: real("weight_recency").notNull().default(0.25),
  weightMarks: real("weight_marks").notNull().default(0.25),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const units = sqliteTable(
  "units",
  {
    id: text("id").primaryKey(),
    subjectId: text("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    unitNumber: integer("unit_number").notNull(),
    title: text("title").notNull(),
    keywords: text("keywords").notNull().default(""),
  },
  (table) => [
    uniqueIndex("uq_units_subject_number").on(table.subjectId, table.unitNumber),
  ]
);

export const papers = sqliteTable(
  "papers",
  {
    id: text("id").primaryKey(),
    subjectId: text("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    originalName: text("original_name").notNull(),
    fileHash: text("file_hash").notNull(),
    filePath: text("file_path").notNull(),
    mimeType: text("mime_type").notNull(),
    fileSize: integer("file_size").notNull(),
    pageCount: integer("page_count"),
    year: integer("year"),
    session: text("session"), // e.g., "April/May", "Nov/Dec", "Mid-Term", "Annual"
    metadataConfirmed: integer("metadata_confirmed", { mode: "boolean" })
      .notNull()
      .default(false),
    status: text("status").notNull().default("uploaded"), // uploaded|queued|reading|extracting|grouping|done|failed
    errorMessage: text("error_message"),
    rawAiCache: text("raw_ai_cache"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("uq_papers_subject_hash").on(table.subjectId, table.fileHash),
    index("ix_papers_subject_year").on(table.subjectId, table.year),
  ]
);

export const questions = sqliteTable(
  "questions",
  {
    id: text("id").primaryKey(),
    paperId: text("paper_id")
      .notNull()
      .references(() => papers.id, { onDelete: "cascade" }),
    number: text("number"),
    part: text("part"),
    subPart: text("sub_part"),
    textOriginal: text("text_original").notNull(),
    textNormalized: text("text_normalized").notNull(),
    language: text("language").notNull().default("en"), // en | ta | mixed
    marks: integer("marks"),
    page: integer("page").notNull().default(1),
    isEitherOr: integer("is_either_or", { mode: "boolean" })
      .notNull()
      .default(false),
    confidence: real("confidence").notNull().default(1),
    needsReview: integer("needs_review", { mode: "boolean" })
      .notNull()
      .default(false),
    unitId: text("unit_id").references(() => units.id, { onDelete: "set null" }),
    embeddingJson: text("embedding_json"),
    isDeleted: integer("is_deleted", { mode: "boolean" })
      .notNull()
      .default(false),
    isHidden: integer("is_hidden", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("ix_questions_paper_page").on(table.paperId, table.page)]
);

export const groups = sqliteTable(
  "groups",
  {
    id: text("id").primaryKey(),
    subjectId: text("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    representativeQuestionId: text("representative_question_id").references(
      () => questions.id,
      { onDelete: "set null" }
    ),
    labelOverride: text("label_override"),
    isNotImportant: integer("is_not_important", { mode: "boolean" })
      .notNull()
      .default(false),
    timesAsked: integer("times_asked").notNull().default(0),
    score: real("score").notNull().default(0),
    priorityLabel: text("priority_label").notNull().default("If time permits"), // Must study | Should study | If time permits
    rankReason: text("rank_reason").notNull().default(""),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("ix_groups_subject_score").on(table.subjectId, table.score)]
);

export const groupMembers = sqliteTable(
  "group_members",
  {
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    questionId: text("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("uq_group_members_question").on(table.questionId),
    index("ix_group_members_group").on(table.groupId),
  ]
);

export const pairJudgements = sqliteTable(
  "pair_judgements",
  {
    questionAId: text("question_a_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    questionBId: text("question_b_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    verdict: text("verdict").notNull(), // same | related | different
    reason: text("reason").notNull(),
    model: text("model").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("uq_pair_judgements").on(table.questionAId, table.questionBId),
  ]
);

export const userOverrides = sqliteTable(
  "user_overrides",
  {
    id: text("id").primaryKey(),
    subjectId: text("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    action: text("action").notNull(), // merge | split | not_important | restore
    payloadJson: text("payload_json").notNull(),
    undone: integer("undone", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("ix_user_overrides_subject").on(table.subjectId)]
);
