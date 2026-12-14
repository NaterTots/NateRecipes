CREATE TABLE `pantry` (
	`revision` integer PRIMARY KEY NOT NULL,
	`items` text NOT NULL,
	`at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `products` (
	`seq` integer NOT NULL,
	`canonical` text NOT NULL,
	`form` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `by_revision` ON `products` (`seq`,`canonical`,`form`);--> statement-breakpoint
CREATE INDEX `by_product` ON `products` (`canonical`,`form`,`seq`);