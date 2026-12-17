-- Enforce unique project names across all clients, ignoring case and extra whitespace.
CREATE UNIQUE INDEX "Project_normalized_name_key"
ON "Project" (lower(regexp_replace(btrim("name"), '\s+', ' ', 'g')));
