-- ==============================================================================
-- PCTS v8.40 — Unified Database Consolidation: CLSD SAP Closing (`clsd_projects`)
-- Moves CLSD ZPSR018 closing projects into the primary PCTS Supabase project
-- (maefwoecoortrvgbpmyp.supabase.co) with unified Auth + RLS + Realtime.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.clsd_projects (
  id TEXT PRIMARY KEY,
  wbs TEXT,
  name TEXT,
  target_month TEXT,
  target_year_be INTEGER,
  target_month_num INTEGER,
  custom_status TEXT,
  status_text TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_clsd_projects_updated_at
  ON public.clsd_projects (updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_clsd_projects_wbs
  ON public.clsd_projects (wbs);

ALTER TABLE public.clsd_projects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "clsd_projects_select_public" ON public.clsd_projects;
CREATE POLICY "clsd_projects_select_public"
  ON public.clsd_projects
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "clsd_projects_insert_editor_admin" ON public.clsd_projects;
CREATE POLICY "clsd_projects_insert_editor_admin"
  ON public.clsd_projects
  FOR INSERT
  TO authenticated
  WITH CHECK (public.get_current_user_role() IN ('admin', 'editor'));

DROP POLICY IF EXISTS "clsd_projects_update_editor_admin" ON public.clsd_projects;
CREATE POLICY "clsd_projects_update_editor_admin"
  ON public.clsd_projects
  FOR UPDATE
  TO authenticated
  USING (public.get_current_user_role() IN ('admin', 'editor'))
  WITH CHECK (public.get_current_user_role() IN ('admin', 'editor'));

DROP POLICY IF EXISTS "clsd_projects_delete_editor_admin" ON public.clsd_projects;
CREATE POLICY "clsd_projects_delete_editor_admin"
  ON public.clsd_projects
  FOR DELETE
  TO authenticated
  USING (public.get_current_user_role() IN ('admin', 'editor'));

-- Add to supabase_realtime publication idempotently
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'clsd_projects'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.clsd_projects;
  END IF;
END $$;
