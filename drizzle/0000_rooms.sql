CREATE TABLE `rooms` (
  `code` text PRIMARY KEY NOT NULL,
  `version` integer NOT NULL,
  `expires` integer NOT NULL,
  `payload` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `rooms_expiry` ON `rooms` (`expires`);
