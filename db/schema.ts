import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  username: text("username").notNull(),
  passwordHash: text("password_hash").notNull(),
  passwordSalt: text("password_salt").notNull(),
  displayName: text("display_name").notNull(),
  cpf:text("cpf"),
  birthDate:text("birth_date"),
  contact:text("contact"),
  role: text("role").notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  mustChangePassword: integer("must_change_password", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
}, (table) => [
  uniqueIndex("idx_users_username_unique").on(table.username),
  index("idx_users_role_active").on(table.role, table.active),
]);

export const userSessions = sqliteTable("user_sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: text("expires_at").notNull(),
  createdAt: text("created_at").notNull(),
  lastSeenAt: text("last_seen_at").notNull(),
}, (table) => [
  index("idx_user_sessions_user").on(table.userId),
  index("idx_user_sessions_expires").on(table.expiresAt),
]);

export const contracts = sqliteTable("contracts", {
  preArchiveStatus: text("pre_archive_status", { enum: ["draft", "active", "ended"] }),
  legalData: text("legal_data"),
  id: text("id").primaryKey(),
  partyType: text("party_type", { enum: ["company", "person"] }).notNull(),
  legalName: text("legal_name").notNull(),
  tradeName: text("trade_name"),
  document: text("document").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  cep: text("cep").notNull(),
  street: text("street").notNull(),
  streetNumber: text("street_number").notNull(),
  complement: text("complement"),
  neighborhood: text("neighborhood").notNull(),
  city: text("city").notNull(),
  state: text("state").notNull(),
  country: text("country").notNull().default("Brasil"),
  latitude: real("latitude"),
  longitude: real("longitude"),
  placeId: text("place_id"),
  contractType: text("contract_type").notNull(),
  title: text("title").notNull(),
  object: text("object").notNull(),
  startDate: text("start_date").notNull(),
  endDate: text("end_date").notNull(),
  monthlyValueCents: integer("monthly_value_cents").notNull(),
  paymentTerms: text("payment_terms").notNull(),
  collectionFrequency: text("collection_frequency").notNull(),
  containerType: text("container_type", { enum: ["Baldinho", "Baldão"] }).notNull().default("Baldão"),
  drumQuantity: integer("drum_quantity").notNull(),
  responsible: text("responsible").notNull(),
  notes: text("notes"),
  status: text("status", { enum: ["draft", "active", "ended", "archived"] }).notNull().default("draft"),
  archivedAt: text("archived_at"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
}, (table) => [
  index("idx_contracts_status_end_date").on(table.status, table.endDate),
  index("idx_contracts_legal_name").on(table.legalName),
  index("idx_contracts_document").on(table.document),
]);

export const contractEvents = sqliteTable("contract_events", {
  id: text("id").primaryKey(),
  contractId: text("contract_id").notNull().references(() => contracts.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  description: text("description").notNull(),
  actor: text("actor").notNull(),
  createdAt: text("created_at").notNull(),
}, (table) => [
  index("idx_contract_events_contract_created").on(table.contractId, table.createdAt),
]);

export const operationCollections = sqliteTable("operation_collections", {
  id: integer("id").primaryKey(),
  payload: text("payload").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const operationRoutes = sqliteTable("operation_routes", {
  id: integer("id").primaryKey(),
  payload: text("payload").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const routeClosures = sqliteTable("route_closures", {
  id: text("id").primaryKey(),
  routeName: text("route_name").notNull(),
  collectionDate: text("collection_date").notNull(),
  note: text("note").notNull(),
  closedBy: text("closed_by").notNull(),
  closedAt: text("closed_at").notNull(),
});

export const userPermissions = sqliteTable("user_permissions", {
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  permission: text("permission").notNull(),
}, (table) => [uniqueIndex("idx_user_permission_unique").on(table.userId, table.permission)]);

// Sem vínculo em cascata: a trilha sobrevive à remoção do contrato e do usuário.
export const auditEvents = sqliteTable("audit_events", {
  id: text("id").primaryKey(),
  action: text("action").notNull(),
  detail: text("detail").notNull(),
  category: text("category").notNull(),
  actor: text("actor").notNull(),
  actorId: text("actor_id").notNull(),
  contractId: text("contract_id"),
  createdAt: text("created_at").notNull(),
}, (table) => [index("idx_audit_events_created").on(table.createdAt)]);

export const profiles=sqliteTable("profiles",{name:text("name").primaryKey(),description:text("description").notNull().default(""),grants:text("grants").notNull()});

export const systemSettings=sqliteTable('system_settings',{id:text('id').primaryKey(),payload:text('payload').notNull(),updatedAt:text('updated_at').notNull()});


// Identificação da leira, leituras e revolvimentos separados para não
// sobrescrever históricos quando dois operadores trabalham ao mesmo tempo.
export const piles = sqliteTable("piles", {
  id: integer("id").primaryKey(),
  name: text("name").notNull().default(""),
  createdAt: text("created_at").notNull(),
});
export const pileMeasurements = sqliteTable("pile_measurements", {
  id: text("id").primaryKey(),
  pileId: integer("pile_id").notNull().references(() => piles.id, {onDelete:"cascade"}),
  temperature: real("temperature").notNull(),
  humidity: real("humidity").notNull(),
  observation: text("observation").notNull().default(""),
  recordedBy: text("recorded_by").notNull(),
  recordedAt: text("recorded_at").notNull(),
}, t=>[index("idx_pile_measurement_time").on(t.pileId,t.recordedAt)]);
export const pileTurns = sqliteTable("pile_turns", {
  id: text("id").primaryKey(),
  pileId: integer("pile_id").notNull().references(() => piles.id, {onDelete:"cascade"}),
  recordedBy: text("recorded_by").notNull(),
  recordedAt: text("recorded_at").notNull(),
},t=>[index("idx_pile_turn_time").on(t.pileId,t.recordedAt)]);
export const yardRule = sqliteTable("yard_rule", {
  id: integer("id").primaryKey(),
  threshold: real("threshold").notNull(),
  margin: real("margin").notNull(),
  updatedAt: text("updated_at").notNull(),
});
export const contractFiles = sqliteTable("contract_files", {
  id: text("id").primaryKey(),
  contractId: text("contract_id").notNull().references(() => contracts.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["original", "signed"] }).notNull(),
  filename: text("filename").notNull(),
  mime: text("mime").notNull(),
  createdAt: text("created_at").notNull(),
}, (t) => [index("contract_files_lookup").on(t.contractId,t.kind,t.createdAt)]);
