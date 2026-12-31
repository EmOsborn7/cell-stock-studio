import { sqliteTable, integer, text, primaryKey, index, uniqueIndex } from "drizzle-orm/sqlite-core";
export const inventoryRevisions = sqliteTable("inventory_revisions", {
  revision: integer("revision").primaryKey(),
  payload: text("payload").notNull(),
  actorId: text("actor_id").notNull(),
  actorName: text("actor_name").notNull(),
  createdAt: text("created_at").notNull(),
});

export const labs = sqliteTable("labs", {
  id:text("id").primaryKey(), name:text("name").notNull(),
  createdBy:text("created_by").notNull(), createdAt:text("created_at").notNull(),
});
export const labMembers = sqliteTable("lab_members", {
  labId:text("lab_id").notNull().references(()=>labs.id),
  userId:text("user_id").notNull(), email:text("email").notNull(),
  displayName:text("display_name").notNull(), role:text("role").notNull(), joinedAt:text("joined_at").notNull(),
},table=>[primaryKey({columns:[table.labId,table.userId]}),index("members_user_idx").on(table.userId),uniqueIndex("members_lab_email_idx").on(table.labId,table.email)]);
export const labRevisions = sqliteTable("lab_inventory_revisions", {
  labId:text("lab_id").notNull().references(()=>labs.id), revision:integer("revision").notNull(),
  payload:text("payload").notNull(), actorId:text("actor_id").notNull(),actorName:text("actor_name").notNull(),createdAt:text("created_at").notNull(),
},table=>[primaryKey({columns:[table.labId,table.revision]})]);
export const labInvitations = sqliteTable("lab_invitations", {
  id:text("id").primaryKey(),labId:text("lab_id").notNull().references(()=>labs.id),
  email:text("email").notNull(),role:text("role").notNull(),tokenHash:text("token_hash").notNull(),
  status:text("status").notNull(),createdBy:text("created_by").notNull(),createdAt:text("created_at").notNull(),
  expiresAt:text("expires_at").notNull(),acceptedBy:text("accepted_by"),acceptedAt:text("accepted_at"),
},table=>[uniqueIndex("invitations_token_idx").on(table.tokenHash),index("invitations_lab_idx").on(table.labId)]);

export const userProfiles = sqliteTable("user_profiles", {
  userId:text("user_id").primaryKey(), initials:text("initials").notNull(),
});
