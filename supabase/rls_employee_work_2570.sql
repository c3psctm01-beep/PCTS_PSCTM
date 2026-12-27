-- ==============================================================================
-- PCTS v8.3 — Row Level Security (RLS) & Approval Enforcement for Year 2570
-- แผนกจัดการงานก่อสร้างระบบส่งและสถานีไฟฟ้า (ผจส.กรย.(ก3)) กฟก.3
-- ==============================================================================
-- วิธีใช้งาน:
--   1. ตรวจสอบให้พนักงานทุกคนที่จะใช้งานปี 2570 มีบัญชีใน Authentication > Users
--      และมีแถวข้อมูลในตาราง public.user_roles (ระบุ email, employee_id, role = 'editor' หรือ 'admin')
--   2. คัดลอกคำสั่ง SQL ทั้งหมดนี้ไปวางใน Supabase Dashboard > SQL Editor แล้วกด RUN
-- ==============================================================================

-- 1. ฟังก์ชันตรวจสอบบทบาทผู้ใช้ปัจจุบันจากตาราง public.user_roles
CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS TEXT AS $$
DECLARE
  v_role TEXT;
  v_email TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN 'viewer';
  END IF;

  v_email := LOWER(COALESCE(auth.jwt() ->> 'email', ''));

  SELECT LOWER(role) INTO v_role
  FROM public.user_roles
  WHERE id = auth.uid()
     OR (v_email <> '' AND LOWER(email) = v_email)
  ORDER BY CASE WHEN LOWER(role) = 'admin' THEN 1 WHEN LOWER(role) = 'editor' THEN 2 ELSE 3 END
  LIMIT 1;

  RETURN COALESCE(v_role, 'viewer');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. ฟังก์ชันคืนรหัส Shard มาตรฐานของพนักงานที่ล็อกอินอยู่ (เช่น emp1, emp_watchara, emp_495353)
CREATE OR REPLACE FUNCTION public.get_current_user_canonical_emp_id()
RETURNS TEXT AS $$
DECLARE
  v_emp_code TEXT;
  v_email TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN '';
  END IF;

  v_email := LOWER(COALESCE(auth.jwt() ->> 'email', ''));

  SELECT TRIM(COALESCE(employee_id, '')) INTO v_emp_code
  FROM public.user_roles
  WHERE id = auth.uid()
     OR (v_email <> '' AND LOWER(email) = v_email)
  LIMIT 1;

  -- แมปเข้ากับ Canonical ID ของพนักงานหลักทั้ง 6 ท่าน และพนักงานเพิ่มเติม
  IF v_emp_code = '500744' OR v_email IN ('puwadol0527@gmail.com', 'puwadol.suk@gmail.com', 'puwadol.suk@pea.co.th') THEN
    RETURN 'emp1';
  ELSIF v_emp_code = '496800' OR v_email IN ('ekachai.mor@pea.co.th', 'ekkachai.mho@pea.co.th') THEN
    RETURN 'emp_ekkachai';
  ELSIF v_emp_code = '515883' OR v_email IN ('jeerapol20@gmail.com', 'jeerapol.bud@pea.co.th', 'jiraphon.but@pea.co.th') THEN
    RETURN 'emp_jiraphon';
  ELSIF v_emp_code = '504539' OR v_email IN ('notwatchara29@gmail.com', 'watchara.wet@pea.co.th') THEN
    RETURN 'emp_watchara';
  ELSIF v_emp_code = '504952' OR v_email IN ('bangkamclub@gmail.com', 'jakkaphan.nor@pea.co.th') THEN
    RETURN 'emp_jakkaphan';
  ELSIF v_emp_code = '515672' OR v_email IN ('parakhon42@gmail.com', 'palakorn.jon@pea.co.th', 'palakorn.c3grid@pea.co.th') THEN
    RETURN 'emp_palakorn';
  ELSIF v_emp_code <> '' THEN
    RETURN 'emp_' || REGEXP_REPLACE(v_emp_code, '[^a-zA-Z0-9_-]', '_', 'g');
  ELSIF v_email <> '' THEN
    RETURN 'emp_' || REGEXP_REPLACE(SPLIT_PART(v_email, '@', 1), '[^a-zA-Z0-9_-]', '_', 'g');
  END IF;

  RETURN '';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. ฟังก์ชันตรวจสอบสิทธิ์เข้าถึงแถว Shard ผลงานพนักงาน (empw_rep_<ปี>_<รหัสพนักงาน>)
CREATE OR REPLACE FUNCTION public.can_access_empw_shard(p_row_id TEXT)
RETURNS BOOLEAN AS $$
DECLARE
  v_role TEXT;
  v_my_emp TEXT;
BEGIN
  v_role := public.get_current_user_role();
  IF v_role = 'admin' THEN
    RETURN TRUE;
  END IF;

  IF v_role <> 'editor' THEN
    RETURN FALSE;
  END IF;

  v_my_emp := public.get_current_user_canonical_emp_id();
  IF v_my_emp = '' THEN
    RETURN FALSE;
  END IF;

  -- ตรงกับ empw_rep_<ปีพ.ศ.>_<v_my_emp> เท่านั้น
  RETURN p_row_id ~ ('^empw_rep_[0-9]{4}_' || v_my_emp || '$');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. ตั้งค่า Row Level Security (RLS) บนตาราง public.dashboard_data
ALTER TABLE public.dashboard_data ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all read dashboard_data" ON public.dashboard_data;
DROP POLICY IF EXISTS "Allow all insert_update dashboard_data" ON public.dashboard_data;
DROP POLICY IF EXISTS "pcts_read_dashboard_and_scoped_empw" ON public.dashboard_data;
DROP POLICY IF EXISTS "pcts_insert_dashboard_and_scoped_empw" ON public.dashboard_data;
DROP POLICY IF EXISTS "pcts_update_dashboard_and_scoped_empw" ON public.dashboard_data;
DROP POLICY IF EXISTS "pcts_delete_admin_only" ON public.dashboard_data;

-- 4.1 นโยบาย SELECT:
--   - แถวแดชบอร์ดทั่วไป (เช่น 'latest'): อ่านได้ทุกคน (รวมถึงผู้บริหาร/Viewer ที่ไม่ล็อกอิน)
--   - แถว 'empw_meta_v1' และ 'pcts_line_config_v1': เฉพาะ Admin และ Editor ที่ล็อกอินแล้ว
--   - แถว 'empw_rep_*': Admin อ่านได้ทุกคน / Editor อ่านได้เฉพาะ Shard ของตัวเองเท่านั้น / Viewer อ่านไม่ได้เลย
CREATE POLICY "pcts_read_dashboard_and_scoped_empw"
ON public.dashboard_data FOR SELECT
USING (
  CASE
    WHEN id LIKE 'empw_rep_%' THEN public.can_access_empw_shard(id)
    WHEN id IN ('empw_meta_v1', 'pcts_line_config_v1', 'pcts_audit_log_v1') THEN public.get_current_user_role() IN ('admin', 'editor')
    ELSE TRUE
  END
);

-- 4.2 นโยบาย INSERT:
CREATE POLICY "pcts_insert_dashboard_and_scoped_empw"
ON public.dashboard_data FOR INSERT
TO authenticated
WITH CHECK (
  CASE
    WHEN id LIKE 'empw_rep_%' THEN public.can_access_empw_shard(id)
    WHEN id IN ('empw_meta_v1', 'pcts_line_config_v1', 'pcts_audit_log_v1', 'latest') THEN public.get_current_user_role() IN ('admin', 'editor')
    ELSE public.get_current_user_role() = 'admin'
  END
);

-- 4.3 นโยบาย UPDATE:
CREATE POLICY "pcts_update_dashboard_and_scoped_empw"
ON public.dashboard_data FOR UPDATE
TO authenticated
USING (
  CASE
    WHEN id LIKE 'empw_rep_%' THEN public.can_access_empw_shard(id)
    WHEN id IN ('empw_meta_v1', 'pcts_line_config_v1', 'pcts_audit_log_v1', 'latest') THEN public.get_current_user_role() IN ('admin', 'editor')
    ELSE public.get_current_user_role() = 'admin'
  END
)
WITH CHECK (
  CASE
    WHEN id LIKE 'empw_rep_%' THEN public.can_access_empw_shard(id)
    WHEN id IN ('empw_meta_v1', 'pcts_line_config_v1', 'pcts_audit_log_v1', 'latest') THEN public.get_current_user_role() IN ('admin', 'editor')
    ELSE public.get_current_user_role() = 'admin'
  END
);

-- 4.4 นโยบาย DELETE: เฉพาะ Admin เท่านั้น
CREATE POLICY "pcts_delete_admin_only"
ON public.dashboard_data FOR DELETE
TO authenticated
USING (public.get_current_user_role() = 'admin');

-- 5. Trigger บังคับระดับ Database: หากผู้บันทึกเป็น Editor รายการที่เพิ่มใหม่หรือแก้ไขเนื้อหาจะต้องเป็น 'pending' (รออนุมัติ) เสมอ
CREATE OR REPLACE FUNCTION public.enforce_empw_editor_pending_fn()
RETURNS TRIGGER AS $$
DECLARE
  v_role TEXT;
  v_old_reports JSONB := '[]'::jsonb;
  v_new_reports JSONB := '[]'::jsonb;
  v_result_reports JSONB := '[]'::jsonb;
  v_item JSONB;
  v_old_item JSONB;
BEGIN
  IF NEW.id NOT LIKE 'empw_rep_%' THEN
    RETURN NEW;
  END IF;

  v_role := public.get_current_user_role();
  IF v_role = 'admin' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.data ? 'reports' THEN
    v_old_reports := OLD.data -> 'reports';
  END IF;

  IF NEW.data ? 'reports' AND jsonb_typeof(NEW.data -> 'reports') = 'array' THEN
    v_new_reports := NEW.data -> 'reports';
    FOR v_item IN SELECT * FROM jsonb_array_elements(v_new_reports)
    LOOP
      SELECT elem INTO v_old_item
      FROM jsonb_array_elements(v_old_reports) AS elem
      WHERE (elem ->> 'id') = (v_item ->> 'id')
      LIMIT 1;

      -- หากเป็นรายการใหม่ หรือมีการแก้ไขเนื้อหาจากเดิมที่เคยอนุมัติ ให้บังคับสถานะกลับเป็น 'pending' รอ Admin อนุมัติ
      IF v_old_item IS NULL THEN
        v_item := jsonb_set(v_item, '{status}', '"pending"', true);
      ELSIF (v_old_item ->> 'status') = 'approved' AND (
            COALESCE(v_old_item ->> 'title', '') <> COALESCE(v_item ->> 'title', '') OR
            COALESCE(v_old_item ->> 'description', '') <> COALESCE(v_item ->> 'description', '') OR
            COALESCE(v_old_item ->> 'work_date', '') <> COALESCE(v_item ->> 'work_date', '') OR
            COALESCE(v_old_item ->> 'category', '') <> COALESCE(v_item ->> 'category', '') OR
            COALESCE(v_old_item -> 'attachments', '[]'::jsonb) <> COALESCE(v_item -> 'attachments', '[]'::jsonb)
      ) THEN
        v_item := jsonb_set(v_item, '{status}', '"pending"', true);
      ELSE
        -- ป้องกัน Editor เปลี่ยน status จาก pending/rejected เป็น approved เอง
        v_item := jsonb_set(v_item, '{status}', COALESCE(v_old_item -> 'status', '"pending"'::jsonb), true);
      END IF;

      v_result_reports := v_result_reports || jsonb_build_array(v_item);
    END LOOP;

    NEW.data := jsonb_set(NEW.data, '{reports}', v_result_reports, true);
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_enforce_empw_editor_pending ON public.dashboard_data;
CREATE TRIGGER trg_enforce_empw_editor_pending
BEFORE INSERT OR UPDATE ON public.dashboard_data
FOR EACH ROW EXECUTE FUNCTION public.enforce_empw_editor_pending_fn();

-- 6. ตั้งค่า Row Level Security (RLS) บนตาราง public.user_roles และ public.dashboard_history
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read roles" ON public.user_roles;
DROP POLICY IF EXISTS "Allow public update roles" ON public.user_roles;
DROP POLICY IF EXISTS "Allow update roles for app admin" ON public.user_roles;
DROP POLICY IF EXISTS "Allow public delete roles" ON public.user_roles;
DROP POLICY IF EXISTS "Allow insert for pending roles" ON public.user_roles;
DROP POLICY IF EXISTS "Allow user to read own role" ON public.user_roles;
DROP POLICY IF EXISTS "Users can view own role" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can view all roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can insert roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can update roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can delete roles" ON public.user_roles;
DROP POLICY IF EXISTS "Users can register pending role" ON public.user_roles;

CREATE POLICY "Users can view own role"
ON public.user_roles FOR SELECT
TO authenticated
USING (
  id = auth.uid()
  OR (LOWER(COALESCE(email, '')) <> '' AND LOWER(email) = LOWER(COALESCE(auth.jwt() ->> 'email', '')))
);

CREATE POLICY "Admins can view all roles"
ON public.user_roles FOR SELECT
TO authenticated
USING (public.get_current_user_role() = 'admin');

CREATE POLICY "Admins can insert roles"
ON public.user_roles FOR INSERT
TO authenticated
WITH CHECK (public.get_current_user_role() = 'admin');

CREATE POLICY "Admins can update roles"
ON public.user_roles FOR UPDATE
TO authenticated
USING (public.get_current_user_role() = 'admin')
WITH CHECK (public.get_current_user_role() = 'admin');

CREATE POLICY "Admins can delete roles"
ON public.user_roles FOR DELETE
TO authenticated
USING (public.get_current_user_role() = 'admin');

CREATE POLICY "Users can register pending role"
ON public.user_roles FOR INSERT
TO authenticated
WITH CHECK (
  id = auth.uid() AND LOWER(role) = 'pending'
);

ALTER TABLE public.dashboard_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all read dashboard_history" ON public.dashboard_history;
DROP POLICY IF EXISTS "Allow all insert dashboard_history" ON public.dashboard_history;
DROP POLICY IF EXISTS "pcts_read_dashboard_history" ON public.dashboard_history;
DROP POLICY IF EXISTS "pcts_insert_dashboard_history" ON public.dashboard_history;
DROP POLICY IF EXISTS "pcts_update_dashboard_history" ON public.dashboard_history;
DROP POLICY IF EXISTS "pcts_delete_dashboard_history" ON public.dashboard_history;

CREATE POLICY "pcts_read_dashboard_history"
ON public.dashboard_history FOR SELECT
USING (true);

CREATE POLICY "pcts_insert_dashboard_history"
ON public.dashboard_history FOR INSERT
TO authenticated
WITH CHECK (public.get_current_user_role() IN ('admin', 'editor'));

CREATE POLICY "pcts_update_dashboard_history"
ON public.dashboard_history FOR UPDATE
TO authenticated
USING (public.get_current_user_role() IN ('admin', 'editor'))
WITH CHECK (public.get_current_user_role() IN ('admin', 'editor'));

CREATE POLICY "pcts_delete_dashboard_history"
ON public.dashboard_history FOR DELETE
TO authenticated
USING (public.get_current_user_role() = 'admin');

-- 7. นโยบาย Storage Bucket 'project-images' (อ่านรูปได้ทั่วไป แต่อัปโหลดได้เฉพาะ Admin & Editor ที่ล็อกอิน)
DROP POLICY IF EXISTS "pcts_public_read_project_images" ON storage.objects;
CREATE POLICY "pcts_public_read_project_images"
ON storage.objects FOR SELECT
USING (bucket_id = 'project-images');

DROP POLICY IF EXISTS "pcts_auth_upload_project_images" ON storage.objects;
CREATE POLICY "pcts_auth_upload_project_images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'project-images'
  AND public.get_current_user_role() IN ('admin', 'editor')
);
