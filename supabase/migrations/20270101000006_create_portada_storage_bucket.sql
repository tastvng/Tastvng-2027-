-- ==============================================================================
-- Create public Storage bucket 'portada' for landing/config/email media assets
-- Application: Tastvng 2027 — Inscripcions de Comparses
-- Migration: 20270101000006_create_portada_storage_bucket.sql
-- ==============================================================================

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'storage'
      AND c.relname = 'buckets'
      AND c.relkind IN ('r', 'p')
  ) THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'portada',
      'portada',
      true,
      5242880, -- 5MB
      ARRAY['image/webp', 'image/png', 'image/jpeg', 'image/gif', 'image/svg+xml']
    )
    ON CONFLICT (id) DO UPDATE SET
      public = true,
      file_size_limit = 5242880,
      allowed_mime_types = ARRAY['image/webp', 'image/png', 'image/jpeg', 'image/gif', 'image/svg+xml'];
  END IF;
END $$;

DO $$
DECLARE
  pol RECORD;
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'storage'
      AND c.relname = 'objects'
      AND c.relkind IN ('r', 'p')
  ) THEN
    FOR pol IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'storage'
        AND tablename = 'objects'
        AND (
          policyname LIKE 'portada_%'
          OR coalesce(qual, '') ILIKE '%''portada''%'
          OR coalesce(with_check, '') ILIKE '%''portada''%'
        )
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects;', pol.policyname);
    END LOOP;

    -- Public read-only access for 'portada' assets
    CREATE POLICY "portada_public_select" ON storage.objects
      FOR SELECT TO public
      USING (bucket_id = 'portada');

    -- Write access restricted exclusively to authenticated administrators
    CREATE POLICY "portada_admin_insert" ON storage.objects
      FOR INSERT TO authenticated
      WITH CHECK (bucket_id = 'portada' AND public.is_admin());

    CREATE POLICY "portada_admin_update" ON storage.objects
      FOR UPDATE TO authenticated
      USING (bucket_id = 'portada' AND public.is_admin())
      WITH CHECK (bucket_id = 'portada' AND public.is_admin());

    CREATE POLICY "portada_admin_delete" ON storage.objects
      FOR DELETE TO authenticated
      USING (bucket_id = 'portada' AND public.is_admin());
  END IF;
END $$;
