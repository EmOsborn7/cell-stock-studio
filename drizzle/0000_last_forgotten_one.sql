CREATE TABLE `inventory_revisions` (
	`revision` integer PRIMARY KEY NOT NULL,
	`payload` text NOT NULL,
	`actor_id` text NOT NULL,
	`actor_name` text NOT NULL,
	`created_at` text NOT NULL
);
