-- ==============================================================================
-- PCTS v8.41 — Comprehensive RLS Hardening & Policy Deduplication
-- Target: maefwoecoortrvgbpmyp.supabase.co
-- Tightens system_settings, assignments, reports, storage.objects, and removes
-- duplicate legacy policies on projects.
-- ==============================================================================

-- 1. public.system_settings (Admin/Editor read, Admin-only write)
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Authenticated users can manage system settings" ON public.system_settings;
DROP POLICY IF EXISTS "Authenticated users can view system settings" ON public.system_settings;
DROP POLICY IF EXISTS "pcts_system_settings_select_editor_admin" ON public.system_settings;
DROP POLICY IF EXISTS "pcts_system_settings_write_admin" ON public.system_settings;

CREATE POLICY "pcts_system_settings_select_editor_admin"
  ON public.system_settings
  FOR SELECT
  TO authenticated
  USING (public.get_current_user_role() IN ('admin', 'editor'));

CREATE POLICY "pcts_system_settings_write_admin"
  ON public.system_settings
  FOR ALL
  TO authenticated
  USING (public.get_current_user_role() = 'admin')
  WITH CHECK (public.get_current_user_role() = 'admin');

-- 2. public.assignments (Admin/Editor only)
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all for authenticated on assignments" ON public.assignments;
DROP POLICY IF EXISTS "Authenticated users can view assignments" ON public.assignments;
DROP POLICY IF EXISTS "Authenticated users can insert assignments" ON public.assignments;
DROP POLICY IF EXISTS "Authenticated users can update assignments" ON public.assignments;
DROP POLICY IF EXISTS "Authenticated users can delete assignments" ON public.assignments;
DROP POLICY IF EXISTS "pcts_assignments_editor_admin" ON public.assignments;

CREATE POLICY "pcts_assignments_editor_admin"
  ON public.assignments
  FOR ALL
  TO authenticated
  USING (public.get_current_user_role() IN ('admin', 'editor'))
  WITH CHECK (public.get_current_user_role() IN ('admin', 'editor'));

-- 3. public.reports (Admin/Editor only)
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all for authenticated on reports" ON public.reports;
DROP POLICY IF EXISTS "Authenticated users can view reports" ON public.reports;
DROP POLICY IF EXISTS "Authenticated users can insert reports" ON public.reports;
DROP POLICY IF EXISTS "Authenticated users can update reports" ON public.reports;
DROP POLICY IF EXISTS "Authenticated users can delete reports" ON public.reports;
DROP POLICY IF EXISTS "pcts_reports_editor_admin" ON public.reports;

CREATE POLICY "pcts_reports_editor_admin"
  ON public.reports
  FOR ALL
  TO authenticated
  USING (public.get_current_user_role() IN ('admin', 'editor'))
  WITH CHECK (public.get_current_user_role() IN ('admin', 'editor'));

-- 4. public.projects (Remove 4 duplicate legacy policies; keep clean role-helper set)
DROP POLICY IF EXISTS "Allow public read" ON public.projects;
DROP POLICY IF EXISTS "Allow admin insert" ON public.projects;
DROP POLICY IF EXISTS "Allow admin and editor update" ON public.projects;
DROP POLICY IF EXISTS "Allow admin delete" ON public.projects;

-- 5. storage.objects (Close public anonymous upload hole & enforce Admin/Editor role on both buckets)
DROP POLICY IF EXISTS "Public Uploads" ON storage.objects;
DROP POLICY IF EXISTS "Public Access" ON storage.objects;
DROP POLICY IF EXISTS "Public Read Access for Project Images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload project images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload report attachments" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update report attachments" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete report attachments" ON storage.objects;
DROP POLICY IF EXISTS "pcts_auth_upload_report_attachments" ON storage.objects;
DROP POLICY IF EXISTS "pcts_auth_update_report_attachments" ON storage.objects;
DROP POLICY IF EXISTS "pcts_admin_delete_report_attachments" ON storage.objects;

CREATE POLICY "pcts_auth_upload_report_attachments"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'report-attachments'
    AND public.get_current_user_role() IN ('admin', 'editor')
  );

CREATE POLICY "pcts_auth_update_report_attachments"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'report-attachments'
    AND public.get_current_user_role() IN ('admin', 'editor')
  );

CREATE POLICY "pcts_admin_delete_report_attachments"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'report-attachments'
    AND public.get_current_user_role() = 'admin'
  );
