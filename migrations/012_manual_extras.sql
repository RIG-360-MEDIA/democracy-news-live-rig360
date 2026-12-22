-- 012: optional extras on a manual story: two more pictures and a pull quote (Create tab). Additive and nullable,
-- so the site version running before this migration keeps working. Run BEFORE deploying the code that reads them.
ALTER TABLE rigwire.manual_stories
  ADD COLUMN IF NOT EXISTS image_url_2 text,
  ADD COLUMN IF NOT EXISTS image_url_3 text,
  ADD COLUMN IF NOT EXISTS pull_quote  text;
