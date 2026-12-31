CREATE TABLE `lab_invitations` (
	`id` text PRIMARY KEY NOT NULL,
	`lab_id` text NOT NULL,
	`email` text NOT NULL,
	`role` text NOT NULL,
	`token_hash` text NOT NULL,
	`status` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` text NOT NULL,
	`expires_at` text NOT NULL,
	`accepted_by` text,
	`accepted_at` text,
	FOREIGN KEY (`lab_id`) REFERENCES `labs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invitations_token_idx` ON `lab_invitations` (`token_hash`);--> statement-breakpoint
CREATE INDEX `invitations_lab_idx` ON `lab_invitations` (`lab_id`);--> statement-breakpoint
CREATE TABLE `lab_members` (
	`lab_id` text NOT NULL,
	`user_id` text NOT NULL,
	`email` text NOT NULL,
	`display_name` text NOT NULL,
	`role` text NOT NULL,
	`joined_at` text NOT NULL,
	PRIMARY KEY(`lab_id`, `user_id`),
	FOREIGN KEY (`lab_id`) REFERENCES `labs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `members_user_idx` ON `lab_members` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `members_lab_email_idx` ON `lab_members` (`lab_id`,`email`);--> statement-breakpoint
CREATE TABLE `lab_inventory_revisions` (
	`lab_id` text NOT NULL,
	`revision` integer NOT NULL,
	`payload` text NOT NULL,
	`actor_id` text NOT NULL,
	`actor_name` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`lab_id`, `revision`),
	FOREIGN KEY (`lab_id`) REFERENCES `labs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `labs` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` text NOT NULL
);
