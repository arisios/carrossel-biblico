CREATE TABLE `bible_books` (
	`id` int AUTO_INCREMENT NOT NULL,
	`version` varchar(10) NOT NULL,
	`abbrev` varchar(10) NOT NULL,
	`name` varchar(100) NOT NULL,
	`testament` enum('old','new') NOT NULL,
	`order` int NOT NULL,
	CONSTRAINT `bible_books_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `bible_verses` (
	`id` int AUTO_INCREMENT NOT NULL,
	`bookId` int NOT NULL,
	`chapter` int NOT NULL,
	`verse` int NOT NULL,
	`text` text NOT NULL,
	CONSTRAINT `bible_verses_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `projects` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`platform` enum('instagram','tiktok','youtube-shorts') NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `projects_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `slide_images` (
	`id` int AUTO_INCREMENT NOT NULL,
	`slideId` int NOT NULL,
	`imageUrl` text NOT NULL,
	`fileKey` text NOT NULL,
	`isActive` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `slide_images_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `slides` (
	`id` int AUTO_INCREMENT NOT NULL,
	`projectId` int NOT NULL,
	`order` int NOT NULL DEFAULT 0,
	`data` json NOT NULL,
	`verseReference` varchar(255),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `slides_id` PRIMARY KEY(`id`)
);
