CREATE TABLE `rag_chunks` (
	`id` text PRIMARY KEY NOT NULL,
	`source_file` text NOT NULL,
	`source_type` text NOT NULL,
	`chunk_index` integer NOT NULL,
	`page_range` text,
	`topic` text,
	`content` text NOT NULL,
	`embedding` F32_BLOB(768) NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `rag_chunks_source_idx` ON `rag_chunks` (`source_file`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `rag_chunks_vec_idx` ON `rag_chunks` (libsql_vector_idx(`embedding`));