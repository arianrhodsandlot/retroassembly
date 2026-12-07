CREATE TABLE `achievement_accounts` (
	`handle` text,
	`pending_login` text,
	`token` text,
	`user_id` text PRIMARY KEY NOT NULL,
	`username` text
);
--> statement-breakpoint
CREATE TABLE `achievement_login_limits` (
	`attempts` integer NOT NULL,
	`user_id` text PRIMARY KEY NOT NULL,
	`window` integer NOT NULL
);
