import { sqliteTable, integer, text } from "drizzle-orm/sqlite-core";
export const inventoryRevisions = sqliteTable("inventory_revisions", {
  revision: integer("revision").primaryKey(),
  payload: text("payload").notNull(),
  actorId: text("actor_id").notNull(),
  actorName: text("actor_name").notNull(),
  createdAt: text("created_at").notNull(),
});
