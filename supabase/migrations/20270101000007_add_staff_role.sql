-- ==============================================================================
-- Migration: 20270101000007_add_staff_role.sql
-- Adds the 'staff' role with limited access to Secretaría (SELECT & UPDATE on
-- public.inscripciones, SELECT on storage bucket 'dnis'), keeping DELETE and
-- configuration/admin tables strictly restricted to 'admin' via public.is_admin().
-- Re-runnable safely (DROP POLICY IF EXISTS / CREATE OR REPLACE FUNCTION).
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. UPDATE public.profiles ROLE CHECK CONSTRAINT & MIGRATE EXISTING STAFF
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'profiles'
      AND c.relkind IN ('r', 'p')
  ) THEN
    ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_role_check CHECK (role IN ('admin', 'staff', 'user'));

    -- Migrate existing staff accounts previously saved as 'user'
    UPDATE public.profiles
    SET role = 'staff', updated_at = now()
    WHERE role = 'user';
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 2. CREATE public.is_staff_or_admin() HELPER (WITHOUT TOUCHING public.is_admin())
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_staff_or_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid() AND role IN ('admin', 'staff')
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_staff_or_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_staff_or_admin() TO authenticated;

-- ------------------------------------------------------------------------------
-- 3. ENSURE EACH USER CAN READ THEIR OWN ROW IN public.profiles
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'profiles'
      AND c.relkind IN ('r', 'p')
  ) THEN
    ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
    CREATE POLICY "profiles_select_own" ON public.profiles
      FOR SELECT TO authenticated
      USING (id = auth.uid());
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 4. RLS POLICIES ON public.inscripciones FOR STAFF (SELECT & UPDATE ONLY)
--    - DELETE remains admin-only via admin_all_inscripciones (public.is_admin())
--    - anon_insert_inscripciones is untouched
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'inscripciones'
      AND c.relkind IN ('r', 'p')
  ) THEN
    ALTER TABLE public.inscripciones ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "staff_select_inscripciones" ON public.inscripciones;
    CREATE POLICY "staff_select_inscripciones" ON public.inscripciones
      FOR SELECT TO authenticated
      USING (public.is_staff_or_admin());

    DROP POLICY IF EXISTS "staff_update_inscripciones" ON public.inscripciones;
    CREATE POLICY "staff_update_inscripciones" ON public.inscripciones
      FOR UPDATE TO authenticated
      USING (public.is_staff_or_admin())
      WITH CHECK (public.is_staff_or_admin());
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 5. STORAGE BUCKET 'dnis': ADD SELECT POLICY FOR STAFF
--    - INSERT / UPDATE / DELETE remain admin-only via dnis_admin_all
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'storage'
      AND c.relname = 'objects'
      AND c.relkind IN ('r', 'p')
  ) THEN
    DROP POLICY IF EXISTS "dnis_staff_select" ON storage.objects;
    CREATE POLICY "dnis_staff_select" ON storage.objects
      FOR SELECT TO authenticated
      USING (bucket_id = 'dnis' AND public.is_staff_or_admin());
  END IF;
END $$;
