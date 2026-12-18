CREATE TABLE `groceryCatalog` (
	`revision` integer PRIMARY KEY NOT NULL,
	`at` text NOT NULL,
	`action` text NOT NULL,
	`snapshot` text NOT NULL,
	`requestId` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `groceryCatalog_requestId_unique` ON `groceryCatalog` (`requestId`);