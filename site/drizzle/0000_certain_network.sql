CREATE TABLE `archives` (
	`sourceId` text PRIMARY KEY NOT NULL,
	`format` integer NOT NULL,
	`sourceRevision` text NOT NULL,
	`destinationRevision` integer,
	`raw` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `revisions` (
	`seq` integer PRIMARY KEY NOT NULL,
	`recipeId` text NOT NULL,
	`revision` integer NOT NULL,
	`actor` text NOT NULL,
	`requestId` text NOT NULL,
	`hash` text NOT NULL,
	`operation` text NOT NULL,
	`at` text NOT NULL,
	`snapshot` text NOT NULL,
	`receipt` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `recipe_version` ON `revisions` (`recipeId`,`revision`);--> statement-breakpoint
CREATE UNIQUE INDEX `request_key` ON `revisions` (`actor`,`requestId`);