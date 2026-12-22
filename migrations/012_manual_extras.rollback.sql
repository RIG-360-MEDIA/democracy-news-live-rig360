-- Rollback of 012: manual stories lose their extra pictures and pull quote. Roll the code back first.
ALTER TABLE rigwire.manual_stories DROP COLUMN IF EXISTS image_url_2, DROP COLUMN IF EXISTS image_url_3, DROP COLUMN IF EXISTS pull_quote;
