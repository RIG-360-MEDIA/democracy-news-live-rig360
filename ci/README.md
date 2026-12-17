# CI fixtures

`reader-schema.sql` holds the structure of the production reader DB (Neon): tables, indexes and functions only. It has no rows, roles or grants. CI loads it into a throwaway Postgres before `next build`, because the build pre-renders the ISR front page and sitemap. Those then render against empty tables.

Refresh it after a reader-DB schema change. Run this with libpq ≥ 18:

    pg_dump "$READER_DB_URL" --schema-only --no-owner --no-privileges --no-comments \
      -n auth -n editorial -n rigwire -n analytics -n public \
      | grep -vE '^\\(restrict|unrestrict)|^SET transaction_timeout|^SELECT pg_catalog.set_config|^-- Dumped|^--$|^$' \
      | sed 's/^CREATE SCHEMA public;/CREATE SCHEMA IF NOT EXISTS public;/' > ci/reader-schema.sql
