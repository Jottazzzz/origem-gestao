CREATE TABLE `audit_events` (
	`id` text PRIMARY KEY NOT NULL,
	`action` text NOT NULL,
	`detail` text NOT NULL,
	`category` text NOT NULL,
	`actor` text NOT NULL,
	`actor_id` text NOT NULL,
	`contract_id` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_audit_events_created` ON `audit_events` (`created_at`);--> statement-breakpoint
CREATE TABLE `contract_events` (
	`id` text PRIMARY KEY NOT NULL,
	`contract_id` text NOT NULL,
	`type` text NOT NULL,
	`description` text NOT NULL,
	`actor` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`contract_id`) REFERENCES `contracts`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_contract_events_contract_created` ON `contract_events` (`contract_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `contracts` (
	`pre_archive_status` text,
	`legal_data` text,
	`id` text PRIMARY KEY NOT NULL,
	`party_type` text NOT NULL,
	`legal_name` text NOT NULL,
	`trade_name` text,
	`document` text NOT NULL,
	`email` text NOT NULL,
	`phone` text NOT NULL,
	`cep` text NOT NULL,
	`street` text NOT NULL,
	`street_number` text NOT NULL,
	`complement` text,
	`neighborhood` text NOT NULL,
	`city` text NOT NULL,
	`state` text NOT NULL,
	`country` text DEFAULT 'Brasil' NOT NULL,
	`latitude` real,
	`longitude` real,
	`place_id` text,
	`contract_type` text NOT NULL,
	`title` text NOT NULL,
	`object` text NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text NOT NULL,
	`monthly_value_cents` integer NOT NULL,
	`payment_terms` text NOT NULL,
	`collection_frequency` text NOT NULL,
	`container_type` text DEFAULT 'Baldão' NOT NULL,
	`drum_quantity` integer NOT NULL,
	`responsible` text NOT NULL,
	`notes` text,
	`status` text DEFAULT 'draft' NOT NULL,
	`archived_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_contracts_status_end_date` ON `contracts` (`status`,`end_date`);--> statement-breakpoint
CREATE INDEX `idx_contracts_legal_name` ON `contracts` (`legal_name`);--> statement-breakpoint
CREATE INDEX `idx_contracts_document` ON `contracts` (`document`);--> statement-breakpoint
CREATE TABLE `operation_collections` (
	`id` integer PRIMARY KEY NOT NULL,
	`payload` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `operation_routes` (
	`id` integer PRIMARY KEY NOT NULL,
	`payload` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `pile_measurements` (
	`id` text PRIMARY KEY NOT NULL,
	`pile_id` integer NOT NULL,
	`temperature` real NOT NULL,
	`humidity` real NOT NULL,
	`observation` text DEFAULT '' NOT NULL,
	`recorded_by` text NOT NULL,
	`recorded_at` text NOT NULL,
	FOREIGN KEY (`pile_id`) REFERENCES `piles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_pile_measurement_time` ON `pile_measurements` (`pile_id`,`recorded_at`);--> statement-breakpoint
CREATE TABLE `pile_turns` (
	`id` text PRIMARY KEY NOT NULL,
	`pile_id` integer NOT NULL,
	`recorded_by` text NOT NULL,
	`recorded_at` text NOT NULL,
	FOREIGN KEY (`pile_id`) REFERENCES `piles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_pile_turn_time` ON `pile_turns` (`pile_id`,`recorded_at`);--> statement-breakpoint
CREATE TABLE `piles` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `profiles` (
	`name` text PRIMARY KEY NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`grants` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `route_closures` (
	`id` text PRIMARY KEY NOT NULL,
	`route_name` text NOT NULL,
	`collection_date` text NOT NULL,
	`note` text NOT NULL,
	`closed_by` text NOT NULL,
	`closed_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `system_settings` (
	`id` text PRIMARY KEY NOT NULL,
	`payload` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `user_permissions` (
	`user_id` text NOT NULL,
	`permission` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_user_permission_unique` ON `user_permissions` (`user_id`,`permission`);--> statement-breakpoint
CREATE TABLE `user_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`expires_at` text NOT NULL,
	`created_at` text NOT NULL,
	`last_seen_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_user_sessions_user` ON `user_sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `idx_user_sessions_expires` ON `user_sessions` (`expires_at`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`password_hash` text NOT NULL,
	`password_salt` text NOT NULL,
	`display_name` text NOT NULL,
	`cpf` text,
	`birth_date` text,
	`contact` text,
	`role` text NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`must_change_password` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_users_username_unique` ON `users` (`username`);--> statement-breakpoint
CREATE INDEX `idx_users_role_active` ON `users` (`role`,`active`);--> statement-breakpoint
CREATE TABLE `yard_rule` (
	`id` integer PRIMARY KEY NOT NULL,
	`threshold` real NOT NULL,
	`margin` real NOT NULL,
	`updated_at` text NOT NULL
);

--> statement-breakpoint
INSERT INTO profiles(name, grants, description) VALUES ('Suporte', '["alertas.reconhecer","alertas.ver","auditoria.ver","clientes.excluir_permanente","coletas.criar","coletas.editar","coletas.excluir","coletas.historico","coletas.ver","configuracoes.criar_perfil","configuracoes.criar_usuario","configuracoes.permissoes","configuracoes.usuarios","configuracoes.ver","contratos.arquivar","contratos.criar","contratos.documento","contratos.editar","contratos.historico","contratos.indicadores","contratos.restaurar","contratos.status","contratos.ver","dashboard.ver","leiras.criar","leiras.excluir","leiras.historico","leiras.medir","leiras.regra","leiras.revolver","leiras.ver","pesagens.baixar","pesagens.corrigir","pesagens.ver","configuracoes.editar_usuario","configuracoes.vincular_perfil","configuracoes.editar_perfil","configuracoes.excluir_perfil","configuracoes.contratada","configuracoes.ambientais","configuracoes.alertas","configuracoes.motivos"]', '');
--> statement-breakpoint
INSERT INTO profiles(name, grants, description) VALUES ('Administrador', '["alertas.reconhecer","alertas.ver","auditoria.ver","clientes.excluir_permanente","coletas.criar","coletas.editar","coletas.excluir","coletas.historico","coletas.ver","configuracoes.permissoes","configuracoes.usuarios","configuracoes.ver","contratos.arquivar","contratos.criar","contratos.documento","contratos.editar","contratos.historico","contratos.indicadores","contratos.restaurar","contratos.status","contratos.ver","dashboard.ver","leiras.criar","leiras.excluir","leiras.historico","leiras.medir","leiras.regra","leiras.revolver","leiras.ver","pesagens.baixar","pesagens.corrigir","pesagens.ver","configuracoes.editar_usuario","configuracoes.vincular_perfil","configuracoes.editar_perfil","configuracoes.excluir_perfil","configuracoes.criar_usuario","configuracoes.contratada","configuracoes.ambientais","configuracoes.alertas","configuracoes.motivos"]', '');
--> statement-breakpoint
INSERT INTO profiles(name, grants, description) VALUES ('Motorista', '["coletas.ver"]', '');
--> statement-breakpoint
INSERT INTO profiles(name, grants, description) VALUES ('Gestor', '["alertas.ver","coletas.criar","coletas.editar","coletas.ver","contratos.ver","dashboard.ver","leiras.historico","leiras.medir","leiras.ver","pesagens.baixar","pesagens.ver"]', '');
