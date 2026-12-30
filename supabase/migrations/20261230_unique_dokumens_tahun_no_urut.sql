-- Migration: Add UNIQUE constraint on dokumens (tahun, no_urut)
-- Run in Supabase SQL Editor.
--
-- Before adding the constraint, verify there are no duplicate (tahun, no_urut) rows:
-- SELECT tahun, no_urut, COUNT(*)
-- FROM dokumens
-- GROUP BY tahun, no_urut
-- HAVING COUNT(*) > 1;
--
-- If duplicates exist, resolve or renumber them before running the ALTER TABLE below.

ALTER TABLE dokumens
  ADD CONSTRAINT dokumens_tahun_no_urut_unique UNIQUE (tahun, no_urut);
