/**
 * ==============================================================================
 * PCTS VER 5.0 — Employee Work Performance & Photo Reporting Module
 * Module: employee-work.js
 * ==============================================================================
 * - Strictly visible to & operable by Admin & Editor roles ONLY (hidden from Viewer).
 * - Unified on the primary PCTS Supabase database & Storage (`project-images` bucket
 *   on maefwoecoortrvgbpmyp.supabase.co — same DB & Storage as field photo uploads!).
 * - All works are grouped cleanly by the 5 standard PEA Work Categories
 *   (no separate Assigned Tasks tracking — all works fold directly into categories).
 * - Displays migrated 2569 photos & newly uploaded photos as clickable thumbnails
 *   (with fullscreen Lightbox preview + embedded thumbnails in A4 Print Reports).
 * - Supports Camera + Multi-Photo upload with client-side image compression,
 *   plus automatic work performance recording from PCTS field reports, Punch List,
 *   and CLSD SAP updates!
 */

(function () {
    'use strict';

    const CACHE_REPORTS_KEY = 'pcts_empw_reports_cache_v3';
    const CACHE_STAFF_KEY = 'pcts_empw_custom_staff_v3';
    const META_ROW_ID = 'empw_meta_v1';
    const SHARD_PREFIX = 'empw_rep_';
    const STORAGE_BUCKET = 'project-images';

    // Core Department Staff Directory (ผจส.กรย.(ก3))
    const CORE_EMPLOYEES = [
        {
            id: 'emp1',
            supabaseId: '308f7b8f-c485-4b48-ba95-0ba2864692e8',
            empCode: '500744',
            name: 'นายภูวดล สุขสงวน',
            position: 'หผ.จส.กรย.(ก3)',
            roleTitle: 'หัวหน้าแผนก (Admin)',
            initials: 'ภว',
            emails: ['puwadol0527@gmail.com', 'puwadol.suk@gmail.com', 'puwadol.suk@pea.co.th']
        },
        {
            id: 'emp_ekkachai',
            supabaseId: 'b1700b1b-f262-4bfd-b20d-c8b5752ab7f7',
            empCode: '496800',
            name: 'นายเอกชัย หมอยาดี',
            position: 'ชผ.จส.กรย.(ก3)',
            roleTitle: 'ช่างผู้ชำนาญการ (ชผ.)',
            initials: 'อข',
            emails: ['ekachai.mor@pea.co.th', 'ekkachai.mho@pea.co.th']
        },
        {
            id: 'emp_jiraphon',
            supabaseId: '7a3a00eb-abc4-4617-90ab-cc0f09a739f2',
            empCode: '515883',
            name: 'นายจีราพล บุตรนอก',
            position: 'วศก.จส.กรย.(ก3)',
            roleTitle: 'วิศวกร',
            initials: 'จร',
            emails: ['jeerapol20@gmail.com', 'jeerapol.bud@pea.co.th', 'jiraphon.but@pea.co.th']
        },
        {
            id: 'emp_watchara',
            supabaseId: '0c0c420d-2f89-4ce6-860d-248768ac6881',
            empCode: '504539',
            name: 'นายวัชระ เวทีภิรมย์',
            position: 'พชง.7 จส.กรย.(ก3)',
            roleTitle: 'พนักงานช่าง ระดับ 7',
            initials: 'วร',
            emails: ['notwatchara29@gmail.com', 'watchara.wet@pea.co.th']
        },
        {
            id: 'emp_jakkaphan',
            supabaseId: '1da7ef80-d56d-4c6c-a4ce-c2fbae3600ba',
            empCode: '504952',
            name: 'นายจักรพันธ์ นรเหรียญ',
            position: 'พชง.6 จส.กรย.(ก3)',
            roleTitle: 'พนักงานช่าง ระดับ 6',
            initials: 'จพ',
            emails: ['bangkamclub@gmail.com', 'jakkaphan.nor@pea.co.th']
        },
        {
            id: 'emp_palakorn',
            supabaseId: 'c2a4e81c-28f0-442f-956f-d659e5224d73',
            legacyIds: ['emp_palakorn_c3grid'],
            empCode: '515672',
            name: 'นายพลากร จงอมรสิริเกษม',
            position: 'พชง.3 จส.กรย.(ก3)',
            roleTitle: 'พนักงานช่าง ระดับ 3',
            initials: 'พก',
            emails: ['parakhon42@gmail.com', 'palakorn.jon@pea.co.th', 'palakorn.c3grid@pea.co.th']
        }
    ];

    const EXCLUDED_IDS = new Set(['emp2', 'emp3', 'emp4', 'emp5', 'emp6', 'emp7']);

    const WORK_CATEGORIES = [
        { value: 'transmission_line', shortLabel: 'สายส่ง 115 kV', label: 'งานก่อสร้างระบบสายส่ง 115 kV (OH/UG)', badgeClass: 'empw-cat-trans', icon: 'fa-tower-broadcast' },
        { value: 'substation', shortLabel: 'สถานีไฟฟ้า', label: 'งานก่อสร้างสถานีไฟฟ้า (ถาวร/ชั่วคราว)', badgeClass: 'empw-cat-sub', icon: 'fa-bolt' },
        { value: 'permit', shortLabel: 'ขออนุญาต', label: 'งานขออนุญาตก่อสร้าง (สายส่ง/สถานี)', badgeClass: 'empw-cat-permit', icon: 'fa-file-signature' },
        { value: 'meeting', shortLabel: 'ประชุม/อบรม', label: 'ประชุม/อบรม', badgeClass: 'empw-cat-meeting', icon: 'fa-users' },
        { value: 'other', shortLabel: 'อื่นๆ', label: 'อื่นๆ', badgeClass: 'empw-cat-other', icon: 'fa-thumbtack' }
    ];

    let empwSb = null;
    let empwRealtimeCh = null;
    let initialized = false;
    let loadingPromise = null;
    let customStaff = [];
    let allReports = [];
    let deletedReportIds = new Set();

    // Modal attachment staging state (existing saved attachments + newly queued files)
    let modalExistingAtts = [];
    let modalQueuedFiles = []; // [{ id, file, previewUrl, isImage, name }]

    const state = {
        selectedYear: '2569',
        selectedQuarter: 'all',
        activeTab: 'summary',
        filterEmp: 'all',
        filterCat: 'all',
        filterOrigin: 'all',
        filterStatus: 'all',
        searchQuery: ''
    };

    function el(id) {
        return document.getElementById(id);
    }

    function esc(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function canAccessEmpWork() {
        const role = String(window.currentRole || window.authenticatedRole || 'viewer').toLowerCase();
        return role === 'admin' || role === 'editor';
    }

    function isAdminRole() {
        const role = String(window.currentRole || window.authenticatedRole || 'viewer').toLowerCase();
        return role === 'admin';
    }

    function notify(msg, type = 'success') {
        if (typeof window.Toastify === 'function') {
            window.Toastify({
                text: msg,
                duration: 3200,
                close: true,
                gravity: 'top',
                position: 'right',
                style: {
                    background: type === 'error'
                        ? 'linear-gradient(135deg, #ef4444, #b91c1c)'
                        : (type === 'warning' ? 'linear-gradient(135deg, #f59e0b, #d97706)' : 'linear-gradient(135deg, #10b981, #059669)'),
                    borderRadius: '10px',
                    fontFamily: "'Prompt', 'Sarabun', sans-serif",
                    fontSize: '13px'
                }
            }).showToast();
        } else {
            alert(msg);
        }
    }

    // Unified PCTS Supabase Client (same database & project-images Storage bucket as field photo uploads)
    function getMainTableName() {
        return (window.SUPABASE_CONFIG && window.SUPABASE_CONFIG.tableName) || 'dashboard_data';
    }

    function initSupabase() {
        if (window.db && typeof window.db.from === 'function') {
            return window.db;
        }
        if (empwSb) return empwSb;
        const cfg = window.SUPABASE_CONFIG;
        if (window.supabase && typeof window.supabase.createClient === 'function' && cfg && cfg.url && cfg.anonKey) {
            try {
                empwSb = window.supabase.createClient(cfg.url, cfg.anonKey, {
                    auth: { persistSession: false }
                });
            } catch (err) {
                console.warn('[EmployeeWork] Main Supabase client init error:', err);
            }
        }
        return empwSb;
    }

    function buildShardId(workDate, canonicalEmpId) {
        const { yearBe } = getDateYearBeAndQuarter(workDate);
        const safeEmp = String(canonicalEmpId || 'emp1').replace(/[^a-zA-Z0-9_-]/g, '_');
        return `${SHARD_PREFIX}${yearBe}_${safeEmp}`;
    }

    function isImageAttachment(att) {
        if (!att) return false;
        if (att.fileCategory === 'image') return true;
        const t = String(att.type || '').toLowerCase();
        if (t.startsWith('image/')) return true;
        const u = String(att.url || '').toLowerCase().split('?')[0];
        const n = String(att.name || '').toLowerCase();
        return /\.(jpe?g|png|webp|gif|bmp)$/i.test(u) || /\.(jpe?g|png|webp|gif|bmp)$/i.test(n);
    }

    function countPhotosInReport(r) {
        if (!r || !Array.isArray(r.attachments)) return 0;
        return r.attachments.filter(a => a && a.url && isImageAttachment(a)).length;
    }

    // Compress large mobile camera images to crisp max 1280px JPEG before uploading to project-images
    async function compressImageFileIfNeeded(file) {
        const isImg = (file.type && file.type.startsWith('image/')) || /\.(jpe?g|png|webp|bmp)$/i.test(file.name || '');
        if (!isImg || file.size < 280 * 1024) return { blob: file, contentType: file.type || 'image/jpeg', ext: null };
        try {
            const dataUrl = await new Promise((res) => {
                const reader = new FileReader();
                reader.onload = e => res(e.target?.result || '');
                reader.onerror = () => res('');
                reader.readAsDataURL(file);
            });
            if (!dataUrl) return { blob: file, contentType: file.type || 'image/jpeg', ext: null };
            const img = await new Promise((res) => {
                const im = new Image();
                im.onload = () => res(im);
                im.onerror = () => res(null);
                im.src = dataUrl;
            });
            if (!img) return { blob: file, contentType: file.type || 'image/jpeg', ext: null };

            const MAX_DIM = 1280;
            let w = img.width || 1000;
            let h = img.height || 750;
            if (w > h && w > MAX_DIM) { h = Math.round((h * MAX_DIM) / w); w = MAX_DIM; }
            else if (h >= w && h > MAX_DIM) { w = Math.round((w * MAX_DIM) / h); h = MAX_DIM; }

            const cvs = document.createElement('canvas');
            cvs.width = w;
            cvs.height = h;
            const ctx = cvs.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);

            const blob = await new Promise(res => cvs.toBlob(res, 'image/jpeg', 0.8));
            if (blob && blob.size > 0) {
                return { blob, contentType: 'image/jpeg', ext: '.jpg' };
            }
        } catch (_) { }
        return { blob: file, contentType: file.type || 'image/jpeg', ext: null };
    }

    async function uploadQueuedAttachments(queuedList, workDate) {
        if (!Array.isArray(queuedList) || !queuedList.length) return [];
        const sb = initSupabase();
        if (!sb || !sb.storage) return [];
        const { yearBe } = getDateYearBeAndQuarter(workDate);
        const uploaded = [];

        for (let i = 0; i < queuedList.length; i++) {
            const item = queuedList[i];
            const f = item?.file;
            if (!f) continue;

            const prepared = await compressImageFileIfNeeded(f);
            const rawExt = prepared.ext || (f.name.includes('.') ? '.' + f.name.split('.').pop() : '.jpg');
            const safeExt = rawExt.toLowerCase().replace(/[^.a-z0-9]/g, '') || '.jpg';
            const storagePath = `employee-work/${yearBe}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}${safeExt}`;

            try {
                const { error } = await sb.storage.from(STORAGE_BUCKET).upload(storagePath, prepared.blob, {
                    contentType: prepared.contentType || 'application/octet-stream',
                    upsert: true
                });
                if (!error) {
                    const { data: pub } = sb.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
                    if (pub && pub.publicUrl) {
                        const isImg = (prepared.contentType || '').startsWith('image/') || item.isImage;
                        uploaded.push({
                            id: `att_${Date.now()}_${i}`,
                            url: pub.publicUrl,
                            name: f.name,
                            size: prepared.blob.size || f.size || 0,
                            type: prepared.contentType || f.type || 'application/octet-stream',
                            storagePath,
                            fileCategory: isImg ? 'image' : 'document',
                            uploadedAt: new Date().toISOString()
                        });
                    }
                }
            } catch (err) {
                console.warn('[EmployeeWork] Upload attachment warning:', err);
            }
        }
        return uploaded;
    }

    // --------------------------------------------------------------------------
    // Employee Directory Management
    // --------------------------------------------------------------------------
    function getEmployeesDirectory() {
        const list = CORE_EMPLOYEES.map(e => ({ ...e }));
        customStaff.forEach(cs => {
            if (!cs || !cs.id) return;
            const exists = list.find(x =>
                x.id === cs.id ||
                (cs.empCode && x.empCode === cs.empCode) ||
                normalizePersonName(x.name) === normalizePersonName(cs.name)
            );
            if (exists) {
                if (cs.empCode && !exists.empCode) exists.empCode = cs.empCode;
                if (cs.position) exists.position = cs.position;
                if (cs.roleTitle) exists.roleTitle = cs.roleTitle;
            } else {
                list.push({
                    id: cs.id,
                    supabaseId: cs.supabaseId || cs.id,
                    empCode: cs.empCode || '',
                    name: cs.name || 'พนักงาน กฟภ.',
                    position: cs.position || 'ผจส.กรย.(ก3)',
                    roleTitle: cs.roleTitle || 'พนักงานสังกัด ผจส.กรย.(ก3)',
                    initials: cs.initials || makeInitials(cs.name),
                    emails: Array.isArray(cs.emails) ? cs.emails : (cs.email ? [cs.email] : []),
                    isCustom: true
                });
            }
        });
        return list;
    }

    function normalizePersonName(name) {
        return String(name || '')
            .replace(/\(.*?\)/g, '')
            .replace(/^(นาย|นางสาว|นาง|น\.ส\.|ว่าที่\s*ร\.ต\.|ดร\.)\s*/g, '')
            .replace(/\s+/g, '')
            .toLowerCase();
    }

    function makeInitials(name) {
        const clean = String(name || '').replace(/^(นาย|นางสาว|นาง|น\.ส\.)\s*/, '').trim();
        if (!clean) return 'กฟ';
        const parts = clean.split(/\s+/);
        if (parts.length >= 2) return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
        return clean.slice(0, 2).toUpperCase();
    }

    function resolveEmployee(rawIdOrObj, notesHint = '') {
        const dir = getEmployeesDirectory();
        if (!rawIdOrObj && !notesHint) return null;

        const rawId = typeof rawIdOrObj === 'string' ? rawIdOrObj.trim() : String(rawIdOrObj?.id || rawIdOrObj?.employee_id || '').trim();
        if (rawId) {
            const direct = dir.find(e =>
                e.id === rawId ||
                e.supabaseId === rawId ||
                e.empCode === rawId ||
                (Array.isArray(e.legacyIds) && e.legacyIds.includes(rawId)) ||
                (Array.isArray(e.emails) && e.emails.some(em => em.toLowerCase() === rawId.toLowerCase()))
            );
            if (direct) return direct;
        }

        if (notesHint) {
            const mCode = String(notesHint).match(/\[EMP_CODE:([^\]]+)\]/);
            if (mCode && mCode[1]) {
                const byCode = dir.find(e => e.empCode === mCode[1].trim());
                if (byCode) return byCode;
            }
            const mName = String(notesHint).match(/\[EMP_NAME:([^\]]+)\]/);
            if (mName && mName[1]) {
                const normTarget = normalizePersonName(mName[1]);
                const byName = dir.find(e => normalizePersonName(e.name) === normTarget);
                if (byName) return byName;
            }
        }

        if (typeof rawIdOrObj === 'object' && rawIdOrObj) {
            const code = String(rawIdOrObj.empId || rawIdOrObj.employee_id || '').trim();
            const email = String(rawIdOrObj.email || '').trim().toLowerCase();
            const normName = normalizePersonName(rawIdOrObj.name || '');

            if (code) {
                const byCode = dir.find(e => e.empCode === code);
                if (byCode) return byCode;
            }
            if (email) {
                const byEmail = dir.find(e => Array.isArray(e.emails) && e.emails.some(em => em.toLowerCase() === email));
                if (byEmail) return byEmail;
            }
            if (normName && normName.length >= 3) {
                const byName = dir.find(e => {
                    const en = normalizePersonName(e.name);
                    return en === normName || en.includes(normName) || normName.includes(en);
                });
                if (byName) return byName;
            }
        }

        return null;
    }

    function getCurrentLoggedEmployee() {
        const info = (typeof window.getCurrentUserInfo === 'function') ? window.getCurrentUserInfo() : {};
        const matched = resolveEmployee({
            empId: info.employee_id || window.currentUserEmpId || '',
            email: info.email || window.currentUserEmail || '',
            name: info.name || window.currentUserName || ''
        });
        return matched || CORE_EMPLOYEES[0];
    }

    async function resolveOrRegisterReporter(reporter) {
        const existing = resolveEmployee(reporter);
        if (existing) return existing;

        const cleanName = String(reporter?.name || '').replace(/\s*\(.*?\)\s*$/, '').trim();
        const code = String(reporter?.empId || reporter?.employee_id || '').trim();
        const email = String(reporter?.email || '').trim().toLowerCase();
        const pos = String(reporter?.position || 'ผจส.กรย.(ก3)').trim();

        if (!cleanName || /ผู้ตรวจงาน|วิศวกรควบคุมงาน|Admin|Editor|Viewer/i.test(cleanName)) {
            return getCurrentLoggedEmployee();
        }

        const newId = code ? `emp_${code}` : `emp_${Date.now().toString(36)}`;
        const newEmp = {
            id: newId,
            supabaseId: newId,
            empCode: code,
            name: cleanName,
            position: pos,
            roleTitle: pos,
            initials: makeInitials(cleanName),
            emails: email ? [email] : [],
            isCustom: true
        };
        customStaff.push(newEmp);
        await persistMetaRow();
        return newEmp;
    }

    function normalizeCategoryValue(catVal) {
        if (catVal === 'construction') return 'transmission_line';
        if (WORK_CATEGORIES.some(c => c.value === catVal)) return catVal;
        return 'other';
    }

    function getCategoryMeta(catVal) {
        const norm = normalizeCategoryValue(catVal);
        return WORK_CATEGORIES.find(c => c.value === norm) || WORK_CATEGORIES[4];
    }

    function getDateYearBeAndQuarter(dateStr) {
        if (!dateStr) return { yearBe: '2569', quarter: 'Q1' };
        const iso = (typeof window.parseDateToISO === 'function' ? window.parseDateToISO(dateStr) : '') || String(dateStr);
        const parts = String(iso).split('-');
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) || 1;
        if (isNaN(y)) return { yearBe: '2569', quarter: 'Q1' };
        const yearBe = String(y > 2400 ? y : (y + 543));
        const quarter = m <= 3 ? 'Q1' : (m <= 6 ? 'Q2' : (m <= 9 ? 'Q3' : 'Q4'));
        return { yearBe, quarter };
    }

    function formatThaiShortDate(dateStr) {
        if (!dateStr) return '-';
        if (typeof window.formatDateBE === 'function') {
            return window.formatDateBE(dateStr, '-');
        }
        const parts = String(dateStr).slice(0, 10).split('-');
        if (parts.length < 3) return dateStr;
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10);
        const d = parseInt(parts[2], 10);
        if (isNaN(y) || isNaN(m) || isNaN(d)) return dateStr;
        const yearBe = y > 2400 ? y : (y + 543);
        return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${yearBe}`;
    }

    function getSortableIsoDate(dateStr) {
        if (!dateStr) return '';
        if (typeof window.parseDateToISO === 'function') {
            const iso = window.parseDateToISO(dateStr);
            if (iso) return iso;
        }
        return String(dateStr).slice(0, 10);
    }

    function cleanDisplayNotes(notes) {
        return String(notes || '')
            .replace(/\[EMP_CODE:[^\]]+\]/g, '')
            .replace(/\[EMP_NAME:[^\]]+\]/g, '')
            .replace(/\[PCTS_SYNC:[^\]]+\]/g, '')
            .replace(/รายงานอ้างอิงจากงานมอบหมาย:[^\[]*/g, '')
            .trim();
    }

    function isAutoSyncedReport(r) {
        return /\[PCTS_SYNC:/.test(String(r?.notes || '')) || String(r?.id || '').startsWith('pcts_auto_');
    }

    // --------------------------------------------------------------------------
    // Unified Main Supabase Cloud Persistence
    // --------------------------------------------------------------------------
    function loadFromLocalCache() {
        try {
            const cStaff = JSON.parse(localStorage.getItem(CACHE_STAFF_KEY) || '[]');
            if (Array.isArray(cStaff)) customStaff = cStaff;
        } catch (_) { }
        try {
            const cRep = JSON.parse(localStorage.getItem(CACHE_REPORTS_KEY) || '[]');
            if (Array.isArray(cRep) && cRep.length > 0) allReports = cRep;
        } catch (_) { }
    }

    function saveToLocalCache() {
        try { localStorage.setItem(CACHE_STAFF_KEY, JSON.stringify(customStaff)); } catch (_) { }
        try { localStorage.setItem(CACHE_REPORTS_KEY, JSON.stringify(allReports)); } catch (_) { }
    }

    async function persistMetaRow() {
        saveToLocalCache();
        const sb = initSupabase();
        if (!sb) return;
        try {
            const { data: remRow } = await sb.from(getMainTableName()).select('data').eq('id', META_ROW_ID).maybeSingle();
            const remData = (remRow && remRow.data && typeof remRow.data === 'object') ? remRow.data : {};

            const mergedDelRep = new Set([...(remData.deletedReportIds || []), ...Array.from(deletedReportIds)]);
            deletedReportIds = mergedDelRep;

            const staffById = new Map();
            (remData.customStaff || []).forEach(s => { if (s && s.id) staffById.set(s.id, s); });
            customStaff.forEach(s => { if (s && s.id) staffById.set(s.id, s); });
            customStaff = Array.from(staffById.values());

            const nowMs = Date.now();
            const nowText = typeof window.formatDateTimeBE === 'function'
                ? window.formatDateTimeBE(new Date(), '-', true)
                : new Date().toLocaleString('th-TH');
            await sb.from(getMainTableName()).upsert({
                id: META_ROW_ID,
                file_name: `${META_ROW_ID}.json`,
                last_updated: nowText,
                saved_at: nowMs,
                saved_at_text: nowText,
                uploaded_by: getCurrentLoggedEmployee().name,
                data: {
                    version: 3,
                    customStaff,
                    assignments: [],
                    deletedReportIds: Array.from(deletedReportIds)
                }
            });
            saveToLocalCache();
        } catch (err) {
            console.warn('[EmployeeWork] Persist meta row warning:', err);
        }
    }

    async function persistReportShard(shardId) {
        saveToLocalCache();
        const sb = initSupabase();
        if (!sb || !shardId) return;
        try {
            const localShardReports = allReports.filter(r => {
                const emp = resolveEmployee(r.employee_id, r.notes);
                const canonId = emp ? emp.id : String(r.employee_id || 'emp1');
                return buildShardId(r.work_date, canonId) === shardId && !deletedReportIds.has(r.id);
            });

            const { data: remRow } = await sb.from(getMainTableName()).select('data').eq('id', shardId).maybeSingle();
            const remList = (remRow && remRow.data && Array.isArray(remRow.data.reports)) ? remRow.data.reports : [];

            const byId = new Map();
            remList.forEach(r => {
                if (r && r.id && !deletedReportIds.has(r.id)) {
                    r.category = normalizeCategoryValue(r.category);
                    r.assignment_id = null;
                    byId.set(r.id, r);
                }
            });
            localShardReports.forEach(r => {
                if (r && r.id && !deletedReportIds.has(r.id)) {
                    r.category = normalizeCategoryValue(r.category);
                    r.assignment_id = null;
                    byId.set(r.id, r);
                }
            });

            const mergedShard = Array.from(byId.values()).sort((a, b) => getSortableIsoDate(a.work_date).localeCompare(getSortableIsoDate(b.work_date)));
            const nowMs = Date.now();
            const nowText = typeof window.formatDateTimeBE === 'function'
                ? window.formatDateTimeBE(new Date(), '-', true)
                : new Date().toLocaleString('th-TH');

            await sb.from(getMainTableName()).upsert({
                id: shardId,
                file_name: `${shardId}.json`,
                last_updated: nowText,
                saved_at: nowMs,
                saved_at_text: nowText,
                uploaded_by: getCurrentLoggedEmployee().name,
                data: {
                    shardId,
                    reports: mergedShard
                }
            });
        } catch (err) {
            console.warn('[EmployeeWork] Persist shard warning:', err);
        }
    }

    function setupRealtimeSubscription() {
        if (empwRealtimeCh) return;
        const sb = initSupabase();
        if (!sb || typeof sb.channel !== 'function') return;
        try {
            empwRealtimeCh = sb
                .channel('pcts_empw_unified_v3')
                .on(
                    'postgres_changes',
                    { event: '*', schema: 'public', table: getMainTableName() },
                    (payload) => {
                        const rowId = payload?.new?.id || payload?.old?.id || '';
                        if (String(rowId).startsWith('empw_')) {
                            fetchCloudData(true);
                        }
                    }
                )
                .subscribe();
        } catch (_) { }
    }

    async function fetchCloudData(force = false) {
        if (loadingPromise && !force) return loadingPromise;
        loadingPromise = (async () => {
            loadFromLocalCache();
            const sb = initSupabase();
            if (!sb) {
                updateSyncBadge(false);
                updateSidebarBadge();
                return;
            }
            setupRealtimeSubscription();
            try {
                const { data: rows, error } = await sb
                    .from(getMainTableName())
                    .select('id, data, updated_at')
                    .like('id', 'empw_%');

                if (!error && Array.isArray(rows) && rows.length > 0) {
                    const metaRow = rows.find(r => r.id === META_ROW_ID);
                    if (metaRow && metaRow.data) {
                        const md = metaRow.data;
                        deletedReportIds = new Set(Array.isArray(md.deletedReportIds) ? md.deletedReportIds : []);
                        if (Array.isArray(md.customStaff)) {
                            md.customStaff.forEach(rs => {
                                if (rs && rs.id && !customStaff.some(cs => cs.id === rs.id)) customStaff.push(rs);
                            });
                        }
                    }

                    const loadedReports = [];
                    const seenIds = new Set();
                    rows.forEach(row => {
                        if (!String(row.id || '').startsWith(SHARD_PREFIX)) return;
                        const repArr = (row.data && Array.isArray(row.data.reports)) ? row.data.reports : [];
                        repArr.forEach(r => {
                            if (!r || !r.id || seenIds.has(r.id) || deletedReportIds.has(r.id)) return;
                            if (EXCLUDED_IDS.has(String(r.employee_id || ''))) return;
                            r.category = normalizeCategoryValue(r.category);
                            r.assignment_id = null;
                            seenIds.add(r.id);
                            loadedReports.push(r);
                        });
                    });

                    allReports = loadedReports;
                    saveToLocalCache();
                }

                updateSyncBadge(!error);
            } catch (err) {
                console.warn('[EmployeeWork] Fetch unified cloud error:', err);
                updateSyncBadge(false);
            } finally {
                updateSidebarBadge();
                if (el('employee-work-view')?.classList.contains('active')) {
                    renderAll();
                }
            }
        })();
        return loadingPromise;
    }

    function updateSyncBadge(online) {
        const pill = el('empwSyncText');
        if (!pill) return;
        const totPhotos = allReports.reduce((acc, r) => acc + countPhotosInReport(r), 0);
        pill.textContent = online
            ? `Supabase หลัก (${allReports.length} งาน • ${totPhotos} รูป)`
            : `โหมดออฟไลน์ (${allReports.length} งาน)`;
    }

    function updateSidebarBadge() {
        const badge = el('badgeEmpWorkCount');
        if (!badge) return;
        const yr = state.selectedYear;
        const count = (yr && yr !== 'all')
            ? allReports.filter(r => getDateYearBeAndQuarter(r.work_date).yearBe === yr).length
            : allReports.length;
        badge.textContent = count;
    }

    // --------------------------------------------------------------------------
    // Filtering & Aggregation
    // --------------------------------------------------------------------------
    function getScopedReports() {
        return allReports.filter(r => {
            const { yearBe, quarter } = getDateYearBeAndQuarter(r.work_date);
            if (state.selectedYear !== 'all' && yearBe !== state.selectedYear) return false;
            if (state.selectedQuarter !== 'all' && quarter !== state.selectedQuarter) return false;
            return true;
        });
    }

    function getFilteredDirectoryReports() {
        const base = getScopedReports();
        const q = state.searchQuery.trim().toLowerCase();

        return base.filter(r => {
            const emp = resolveEmployee(r.employee_id, r.notes);
            const empCanonicalId = emp ? emp.id : String(r.employee_id || '');
            const catNorm = normalizeCategoryValue(r.category);

            if (state.filterEmp !== 'all' && empCanonicalId !== state.filterEmp) return false;
            if (state.filterCat !== 'all' && catNorm !== state.filterCat) return false;
            if (state.filterStatus !== 'all' && (r.status || 'approved') !== state.filterStatus) return false;

            if (state.filterOrigin === 'has_photos' && countPhotosInReport(r) === 0) return false;
            if (state.filterOrigin === 'auto' && !isAutoSyncedReport(r)) return false;

            if (q) {
                const hay = [
                    r.title, r.description, r.location, cleanDisplayNotes(r.notes),
                    emp ? emp.name : '', emp ? emp.empCode : ''
                ].join(' ').toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        }).sort((a, b) => getSortableIsoDate(a.work_date).localeCompare(getSortableIsoDate(b.work_date)));
    }

    // --------------------------------------------------------------------------
    // Rendering
    // --------------------------------------------------------------------------
    function populateEmployeeDropdowns() {
        const dir = getEmployeesDirectory();
        const filterSel = el('empwFilterEmployee');
        if (filterSel) {
            const prev = state.filterEmp;
            filterSel.innerHTML = `<option value="all">พนักงานทั้งหมด (${dir.length} ท่าน)</option>` +
                dir.map(e => `<option value="${esc(e.id)}">${esc(e.name)}${e.empCode ? ' (' + esc(e.empCode) + ')' : ''}</option>`).join('');
            filterSel.value = dir.some(e => e.id === prev) ? prev : 'all';
        }

        const formEmpSel = el('empwFormEmployee');
        if (formEmpSel) {
            const curVal = formEmpSel.value;
            formEmpSel.innerHTML = dir.map(e =>
                `<option value="${esc(e.id)}">${esc(e.name)} — ${esc(e.position)}${e.empCode ? ' (รหัส ' + esc(e.empCode) + ')' : ''}</option>`
            ).join('');
            if (curVal && dir.some(e => e.id === curVal)) formEmpSel.value = curVal;
        }
    }

    function populateYearOptions() {
        const sel = el('empwYearSelect');
        if (!sel) return;
        const years = new Set(['2570', '2569', '2568']);
        allReports.forEach(r => {
            if (r.work_date) years.add(getDateYearBeAndQuarter(r.work_date).yearBe);
        });
        const sorted = Array.from(years).sort((a, b) => Number(b) - Number(a));
        sel.innerHTML = sorted.map(y => {
            const tag = y === '2570' ? ' (ใช้งานจริง)' : (y === '2569' ? ' (ข้อมูลฐาน)' : '');
            return `<option value="${y}">ปี ${y}${tag}</option>`;
        }).join('') + `<option value="all">ทุกปี พ.ศ. (ทั้งหมด)</option>`;
        sel.value = (state.selectedYear === 'all' || years.has(state.selectedYear)) ? state.selectedYear : '2569';
    }

    function renderKPIsAndBadges() {
        const scoped = getScopedReports();
        const total = scoped.length;
        const photoTotal = scoped.reduce((acc, r) => acc + countPhotosInReport(r), 0);
        const autoCnt = scoped.filter(isAutoSyncedReport).length;

        const cTrans = scoped.filter(r => normalizeCategoryValue(r.category) === 'transmission_line').length;
        const cSub = scoped.filter(r => normalizeCategoryValue(r.category) === 'substation').length;
        const cPermit = scoped.filter(r => normalizeCategoryValue(r.category) === 'permit').length;
        const cMeet = scoped.filter(r => normalizeCategoryValue(r.category) === 'meeting').length;
        const cOther = scoped.filter(r => normalizeCategoryValue(r.category) === 'other').length;

        const transPct = total > 0 ? Math.round((cTrans / total) * 100) : 0;
        const subPct = total > 0 ? Math.round((cSub / total) * 100) : 0;

        if (el('empwKpiTotal')) el('empwKpiTotal').textContent = `${total} รายการ`;
        if (el('empwKpiTotalSub')) {
            el('empwKpiTotalSub').textContent = `รูปภาพแนบ ${photoTotal} รูป • พนักงาน ${getEmployeesDirectory().length} ท่าน${autoCnt > 0 ? ` • ซิงค์ PCTS ${autoCnt}` : ''}`;
        }

        if (el('empwKpiField')) el('empwKpiField').textContent = `${cTrans} รายการ`;
        if (el('empwKpiFieldSub')) el('empwKpiFieldSub').textContent = `คิดเป็น ${transPct}% ของผลงานทั้งหมด`;

        if (el('empwKpiSubstation')) el('empwKpiSubstation').textContent = `${cSub} รายการ`;
        if (el('empwKpiSubstationSub')) el('empwKpiSubstationSub').textContent = `คิดเป็น ${subPct}% ของผลงานทั้งหมด`;

        if (el('empwKpiSupport')) el('empwKpiSupport').textContent = `${cPermit + cMeet + cOther} รายการ`;
        if (el('empwKpiSupportSub')) el('empwKpiSupportSub').textContent = `ขออนุญาต ${cPermit} | ประชุม ${cMeet} | อื่นๆ ${cOther}`;

        if (el('empwTabCountLogs')) el('empwTabCountLogs').textContent = total;
        updateSidebarBadge();
    }

    function renderSummaryTab() {
        const dir = getEmployeesDirectory();
        const scoped = getScopedReports();

        const statsByEmp = dir.map((emp, idx) => {
            const mine = scoped.filter(r => {
                const resolved = resolveEmployee(r.employee_id, r.notes);
                return resolved && resolved.id === emp.id;
            });

            const trans = mine.filter(r => normalizeCategoryValue(r.category) === 'transmission_line').length;
            const sub = mine.filter(r => normalizeCategoryValue(r.category) === 'substation').length;
            const permit = mine.filter(r => normalizeCategoryValue(r.category) === 'permit').length;
            const meeting = mine.filter(r => normalizeCategoryValue(r.category) === 'meeting').length;
            const other = mine.length - (trans + sub + permit + meeting);
            const photos = mine.reduce((acc, r) => acc + countPhotosInReport(r), 0);

            return {
                idx: idx + 1,
                emp,
                total: mine.length,
                trans,
                sub,
                permit,
                meeting,
                other,
                photos
            };
        });

        // 1. Staff visual cards
        const cardsBox = el('empwStaffCardsGrid');
        if (cardsBox) {
            cardsBox.innerHTML = statsByEmp.map(s => {
                const photoBadge = s.photos > 0
                    ? `<span class="empw-badge empw-badge-approved"><i class="fa-solid fa-camera"></i> รูปภาพ ${s.photos} ภาพ</span>`
                    : `<span style="color:var(--text-secondary);font-size:11px;"><i class="fa-regular fa-image"></i> ยังไม่มีรูปภาพแนบ</span>`;
                return `
                    <div class="empw-staff-card">
                        <div class="empw-staff-top">
                            <div class="empw-avatar">${esc(s.emp.initials)}</div>
                            <div class="empw-staff-meta">
                                <div class="empw-staff-name">${esc(s.emp.name)}</div>
                                <div class="empw-staff-pos">${esc(s.emp.position)}${s.emp.empCode ? ` • รหัส ${esc(s.emp.empCode)}` : ''}</div>
                            </div>
                            <div class="empw-staff-total">
                                <strong>${s.total}</strong>
                                <small>รายการ</small>
                            </div>
                        </div>
                        <div class="empw-cat-chips">
                            <span class="empw-cat-chip">สายส่ง: <strong>${s.trans}</strong></span>
                            <span class="empw-cat-chip">สถานี: <strong>${s.sub}</strong></span>
                            <span class="empw-cat-chip">ขออนุญาต: <strong>${s.permit}</strong></span>
                            <span class="empw-cat-chip">ประชุม: <strong>${s.meeting}</strong></span>
                            <span class="empw-cat-chip">อื่นๆ: <strong>${s.other}</strong></span>
                        </div>
                        <div class="empw-staff-ftr">
                            ${photoBadge}
                            <div style="display:inline-flex;gap:5px;">
                                <button type="button" class="empw-btn empw-btn-outline empw-btn-xs" onclick="window.EmployeeWork.viewEmployeeLogs('${esc(s.emp.id)}')">
                                    <i class="fa-solid fa-images"></i> ดูผลงาน/รูป
                                </button>
                                <button type="button" class="empw-btn empw-btn-purple empw-btn-xs" onclick="window.EmployeeWork.printReport('${esc(s.emp.id)}')" title="พิมพ์รายงานสรุปผลงานรายบุคคล">
                                    <i class="fa-solid fa-print"></i> พิมพ์
                                </button>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        }

        // 2. Executive Summary Table (Grouped purely by the 5 Work Categories + Attached Photos)
        const tbody = el('empwExecSummaryBody');
        if (tbody) {
            let sumTotal = 0, sumTrans = 0, sumSub = 0, sumPermit = 0, sumMeet = 0, sumOther = 0, sumPhotos = 0;
            const rowsHtml = statsByEmp.map(s => {
                sumTotal += s.total;
                sumTrans += s.trans;
                sumSub += s.sub;
                sumPermit += s.permit;
                sumMeet += s.meeting;
                sumOther += s.other;
                sumPhotos += s.photos;

                const photoCell = s.photos > 0
                    ? `<span class="empw-badge empw-badge-approved"><i class="fa-solid fa-image"></i> ${s.photos}</span>`
                    : '-';

                return `
                    <tr>
                        <td class="num-center">${s.idx}</td>
                        <td>
                            <strong>${esc(s.emp.name)}</strong>
                            ${s.emp.empCode ? `<div style="font-size:11px;color:var(--text-secondary);">รหัสพนักงาน: ${esc(s.emp.empCode)}</div>` : ''}
                        </td>
                        <td>${esc(s.emp.position)} • ${esc(s.emp.roleTitle)}</td>
                        <td class="num-center"><strong style="color:#742c81;font-size:13.5px;">${s.total}</strong></td>
                        <td class="num-center">${s.trans}</td>
                        <td class="num-center">${s.sub}</td>
                        <td class="num-center">${s.permit}</td>
                        <td class="num-center">${s.meeting}</td>
                        <td class="num-center">${s.other}</td>
                        <td class="num-center">${photoCell}</td>
                        <td class="num-center" style="white-space:nowrap;">
                            <button type="button" class="empw-btn empw-btn-outline empw-btn-xs" onclick="window.EmployeeWork.openAddWorkModal('${esc(s.emp.id)}')">
                                <i class="fa-solid fa-camera"></i> เพิ่มงาน/รูป
                            </button>
                            <button type="button" class="empw-btn empw-btn-purple empw-btn-xs" onclick="window.EmployeeWork.printReport('${esc(s.emp.id)}')">
                                <i class="fa-solid fa-print"></i> พิมพ์
                            </button>
                        </td>
                    </tr>
                `;
            }).join('');

            const totalRow = `
                <tr style="background:rgba(116,44,129,0.07);font-weight:700;">
                    <td colspan="3" style="text-align:right;">รวมทั้งสิ้น (${dir.length} ท่าน):</td>
                    <td class="num-center" style="color:#742c81;font-size:14px;">${sumTotal}</td>
                    <td class="num-center">${sumTrans}</td>
                    <td class="num-center">${sumSub}</td>
                    <td class="num-center">${sumPermit}</td>
                    <td class="num-center">${sumMeet}</td>
                    <td class="num-center">${sumOther}</td>
                    <td class="num-center" style="color:#059669;">${sumPhotos} รูป</td>
                    <td></td>
                </tr>
            `;
            tbody.innerHTML = rowsHtml + totalRow;
        }
    }

    function openLightboxSafe(url) {
        if (!url) return;
        if (typeof window.openImageModal === 'function') {
            window.openImageModal(url);
        } else {
            window.open(url, '_blank', 'noopener');
        }
    }

    function renderDirectoryTab() {
        const tbody = el('empwLogsTableBody');
        const countEl = el('empwLogsFilteredCount');
        if (!tbody) return;

        const filtered = getFilteredDirectoryReports();
        const photoSum = filtered.reduce((acc, r) => acc + countPhotosInReport(r), 0);
        if (countEl) countEl.textContent = `${filtered.length} รายการ • ${photoSum} รูป`;

        if (filtered.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="9" style="text-align:center;padding:34px 16px;color:var(--text-secondary);">
                        <i class="fa-regular fa-folder-open" style="font-size:28px;margin-bottom:8px;display:block;opacity:0.5;"></i>
                        ไม่พบรายการผลการปฏิบัติงานตามตัวกรองที่เลือก
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = filtered.map((r, i) => {
            const emp = resolveEmployee(r.employee_id, r.notes);
            const empName = emp ? emp.name : 'พนักงาน ผจส.';
            const { quarter } = getDateYearBeAndQuarter(r.work_date);
            const cat = getCategoryMeta(r.category);
            const isAuto = isAutoSyncedReport(r);
            const autoTagHtml = isAuto
                ? `<div style="margin-top:4px;"><span class="empw-badge empw-badge-auto" title="ซิงค์อัตโนมัติจากการรายงานปฏิบัติงานในระบบ PCTS"><i class="fa-solid fa-bolt"></i> ซิงค์อัตโนมัติ PCTS</span></div>`
                : '';

            const st = r.status || 'approved';
            const statusBadge = st === 'approved'
                ? `<span class="empw-badge empw-badge-approved">อนุมัติแล้ว</span>`
                : (st === 'rejected'
                    ? `<span class="empw-badge empw-badge-rejected">ตีกลับ</span>`
                    : `<span class="empw-badge empw-badge-pending">รออนุมัติ</span>`);

            const atts = Array.isArray(r.attachments) ? r.attachments.filter(a => a && a.url) : [];
            const imgAtts = atts.filter(isImageAttachment);
            const docAtts = atts.filter(a => !isImageAttachment(a));

            const photosHtml = imgAtts.length > 0
                ? `<div class="empw-photo-strip">${imgAtts.slice(0, 6).map(img => {
                    const safeUrl = esc(img.url).replace(/'/g, "\\'");
                    return `<button type="button" class="empw-photo-thumb-btn" onclick="window.EmployeeWork.previewPhoto('${safeUrl}')" title="คลิกดูรูปขยาย (${esc(img.name || 'รูปภาพผลงาน')})"><img src="${esc(img.url)}" alt="${esc(img.name || 'photo')}" loading="lazy" onerror="this.src='mascot.jpg'"></button>`;
                }).join('')}${imgAtts.length > 6 ? `<span class="empw-photo-more-badge" onclick="window.EmployeeWork.openEditWorkModal('${esc(r.id)}')" style="cursor:pointer;" title="คลิกเพื่อดูรูปทั้งหมด">+${imgAtts.length - 6} รูป</span>` : ''}</div>`
                : '';

            const docsHtml = docAtts.length > 0
                ? `<div class="empw-att-list">${docAtts.map(d =>
                    `<a href="${esc(d.url)}" target="_blank" rel="noopener" class="empw-att-link" title="${esc(d.name || 'เอกสารแนบ')}"><i class="fa-solid fa-file-pdf"></i> ${esc(d.name || 'เอกสารแนบ')}</a>`
                ).join('')}</div>`
                : '';

            const cleanNotes = cleanDisplayNotes(r.notes);
            const detailText = [r.description || '', cleanNotes ? `(${cleanNotes})` : ''].filter(Boolean).join('\n');

            const approveBtn = (isAdminRole() && st !== 'approved')
                ? `<button type="button" class="empw-btn empw-btn-xs" style="background:#dcfce7;color:#166534;" onclick="window.EmployeeWork.approveReport('${esc(r.id)}')" title="อนุมัติผลงาน"><i class="fa-solid fa-check"></i></button>`
                : '';

            return `
                <tr>
                    <td class="num-center">${i + 1}</td>
                    <td style="white-space:nowrap;">
                        <span class="empw-badge empw-badge-q">${quarter}</span>
                        <div style="font-weight:600;margin-top:3px;">${formatThaiShortDate(r.work_date)}</div>
                    </td>
                    <td style="white-space:nowrap;">
                        <strong>${esc(empName)}</strong>
                        ${emp && emp.position ? `<div style="font-size:11px;color:var(--text-secondary);">${esc(emp.position)}</div>` : ''}
                    </td>
                    <td style="min-width:190px;">
                        <div style="font-weight:700;">${esc(r.title || '-')}</div>
                        ${autoTagHtml}
                    </td>
                    <td><span class="empw-badge ${cat.badgeClass}">${esc(cat.shortLabel)}</span></td>
                    <td style="min-width:130px;">${esc(r.location || '-')}</td>
                    <td style="min-width:250px;max-width:390px;white-space:pre-wrap;word-break:break-word;font-size:12px;">${esc(detailText || '-')}${photosHtml}${docsHtml}</td>
                    <td class="num-center">${statusBadge}</td>
                    <td class="num-center" style="white-space:nowrap;">
                        ${approveBtn}
                        <button type="button" class="empw-btn empw-btn-outline empw-btn-xs" onclick="window.EmployeeWork.openEditWorkModal('${esc(r.id)}')" title="แก้ไข / เพิ่มรูปภาพ"><i class="fa-solid fa-pen"></i></button>
                        <button type="button" class="empw-btn empw-btn-outline empw-btn-xs" style="color:#dc2626;" onclick="window.EmployeeWork.deleteReport('${esc(r.id)}')" title="ลบ"><i class="fa-solid fa-trash-can"></i></button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    function renderAll() {
        if (!canAccessEmpWork()) return;
        populateYearOptions();
        populateEmployeeDropdowns();
        renderKPIsAndBadges();
        renderSummaryTab();
        renderDirectoryTab();
    }

    // --------------------------------------------------------------------------
    // Modal Photo / File Staging & Preview
    // --------------------------------------------------------------------------
    function queueFilesForModal(fileList) {
        if (!fileList || !fileList.length) return;
        Array.from(fileList).forEach(file => {
            const isImg = (file.type && file.type.startsWith('image/')) || /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name || '');
            const qId = 'q_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
            const entry = {
                id: qId,
                file,
                name: file.name,
                isImage: isImg,
                previewUrl: ''
            };
            modalQueuedFiles.push(entry);
            if (isImg) {
                const reader = new FileReader();
                reader.onload = e => {
                    entry.previewUrl = e.target?.result || '';
                    renderModalPhotoPreviewGrid();
                };
                reader.readAsDataURL(file);
            }
        });
        renderModalPhotoPreviewGrid();
    }

    function removeExistingModalAtt(idx) {
        if (idx >= 0 && idx < modalExistingAtts.length) {
            modalExistingAtts.splice(idx, 1);
            renderModalPhotoPreviewGrid();
        }
    }

    function removeQueuedModalFile(qId) {
        modalQueuedFiles = modalQueuedFiles.filter(x => x.id !== qId);
        renderModalPhotoPreviewGrid();
    }

    function renderModalPhotoPreviewGrid() {
        const grid = el('empwModalPhotoGrid');
        if (!grid) return;

        const existingHtml = modalExistingAtts.map((a, idx) => {
            if (isImageAttachment(a) && a.url) {
                const safeUrl = esc(a.url).replace(/'/g, "\\'");
                return `
                    <div class="empw-modal-photo-item" title="${esc(a.name || 'รูปภาพเดิม')}">
                        <img src="${esc(a.url)}" alt="photo" onclick="window.EmployeeWork.previewPhoto('${safeUrl}')" style="cursor:zoom-in;" onerror="this.src='mascot.jpg'">
                        <button type="button" class="empw-photo-del-btn" onclick="window.EmployeeWork.removeExistingAtt(${idx})" title="ลบรูปนี้"><i class="fa-solid fa-xmark"></i></button>
                    </div>
                `;
            }
            return `
                <div class="empw-modal-doc-chip" title="${esc(a.name || 'ไฟล์แนบ')}">
                    <i class="fa-solid fa-file-pdf"></i>
                    <span>${esc(a.name || 'ไฟล์แนบ')}</span>
                    <button type="button" class="empw-photo-del-btn" onclick="window.EmployeeWork.removeExistingAtt(${idx})" title="ลบไฟล์นี้"><i class="fa-solid fa-xmark"></i></button>
                </div>
            `;
        }).join('');

        const queuedHtml = modalQueuedFiles.map(q => {
            if (q.isImage) {
                return `
                    <div class="empw-modal-photo-item" title="เตรียมอัปโหลด: ${esc(q.name)}">
                        ${q.previewUrl ? `<img src="${esc(q.previewUrl)}" alt="new">` : `<div style="color:#fff;font-size:10px;display:flex;align-items:center;justify-content:center;height:100%;">กำลังอ่าน...</div>`}
                        <button type="button" class="empw-photo-del-btn" onclick="window.EmployeeWork.removeQueuedFile('${esc(q.id)}')" title="เอาออก"><i class="fa-solid fa-xmark"></i></button>
                    </div>
                `;
            }
            return `
                <div class="empw-modal-doc-chip" title="เตรียมอัปโหลด: ${esc(q.name)}">
                    <i class="fa-solid fa-file-arrow-up"></i>
                    <span>${esc(q.name)}</span>
                    <button type="button" class="empw-photo-del-btn" onclick="window.EmployeeWork.removeQueuedFile('${esc(q.id)}')" title="เอาออก"><i class="fa-solid fa-xmark"></i></button>
                </div>
            `;
        }).join('');

        grid.innerHTML = existingHtml + queuedHtml;
    }

    // --------------------------------------------------------------------------
    // Add / Edit / Delete Work Performance
    // --------------------------------------------------------------------------
    function openAddWorkModal(preselectEmpId = null) {
        if (!canAccessEmpWork()) return;
        populateEmployeeDropdowns();

        modalExistingAtts = [];
        modalQueuedFiles = [];
        renderModalPhotoPreviewGrid();

        el('empwEditId').value = '';
        if (el('empwFormAssignmentId')) el('empwFormAssignmentId').value = '';
        el('empwWorkModalTitle').innerHTML = `<i class="fa-solid fa-camera"></i> บันทึกผลการปฏิบัติงานและรูปภาพ`;

        const targetEmp = preselectEmpId
            ? (resolveEmployee(preselectEmpId) || getCurrentLoggedEmployee())
            : getCurrentLoggedEmployee();
        if (el('empwFormEmployee') && targetEmp) {
            el('empwFormEmployee').value = targetEmp.id;
        }

        const today = new Date().toLocaleDateString('en-CA');
        if (el('empwFormDate')) el('empwFormDate').value = today;
        if (el('empwFormCategory')) el('empwFormCategory').value = 'substation';
        if (el('empwFormTitle')) el('empwFormTitle').value = '';
        if (el('empwFormLocation')) el('empwFormLocation').value = '';
        if (el('empwFormDescription')) el('empwFormDescription').value = '';
        if (el('empwFormVehicle')) el('empwFormVehicle').value = '';
        if (el('empwFormStatus')) el('empwFormStatus').value = 'approved';
        if (el('empwFormAttachments')) el('empwFormAttachments').value = '';
        if (el('empwCameraInput')) el('empwCameraInput').value = '';

        el('empwWorkModal')?.classList.add('show');
    }

    function openEditWorkModal(reportId) {
        if (!canAccessEmpWork()) return;
        const r = allReports.find(x => x.id === reportId);
        if (!r) return;
        populateEmployeeDropdowns();

        modalExistingAtts = Array.isArray(r.attachments) ? r.attachments.map(a => ({ ...a })) : [];
        modalQueuedFiles = [];
        renderModalPhotoPreviewGrid();

        el('empwEditId').value = r.id;
        if (el('empwFormAssignmentId')) el('empwFormAssignmentId').value = '';
        el('empwWorkModalTitle').innerHTML = `<i class="fa-solid fa-pen-to-square"></i> แก้ไขผลการปฏิบัติงาน / รูปภาพประกอบ`;

        const emp = resolveEmployee(r.employee_id, r.notes);
        if (emp && el('empwFormEmployee')) el('empwFormEmployee').value = emp.id;
        if (el('empwFormDate')) el('empwFormDate').value = (r.work_date || '').slice(0, 10);
        if (el('empwFormCategory')) el('empwFormCategory').value = normalizeCategoryValue(r.category);
        if (el('empwFormTitle')) el('empwFormTitle').value = r.title || '';
        if (el('empwFormLocation')) el('empwFormLocation').value = r.location || '';
        if (el('empwFormDescription')) el('empwFormDescription').value = r.description || '';
        if (el('empwFormVehicle')) el('empwFormVehicle').value = cleanDisplayNotes(r.notes);
        if (el('empwFormStatus')) el('empwFormStatus').value = r.status || 'approved';
        if (el('empwFormAttachments')) el('empwFormAttachments').value = '';
        if (el('empwCameraInput')) el('empwCameraInput').value = '';

        el('empwWorkModal')?.classList.add('show');
    }

    async function saveWorkFromModal(e) {
        if (e) e.preventDefault();
        if (!canAccessEmpWork()) return;

        const editId = el('empwEditId')?.value.trim();
        const empIdSel = el('empwFormEmployee')?.value;
        const workDate = el('empwFormDate')?.value;
        const category = normalizeCategoryValue(el('empwFormCategory')?.value || 'other');
        const title = el('empwFormTitle')?.value.trim();
        const location = el('empwFormLocation')?.value.trim() || '-';
        const description = el('empwFormDescription')?.value.trim();
        const extraNotes = el('empwFormVehicle')?.value.trim() || '';
        const status = el('empwFormStatus')?.value || 'approved';

        if (!workDate || !title) {
            notify('กรุณาระบุวันที่ปฏิบัติงาน และชื่องาน/ภารกิจ', 'warning');
            return;
        }

        const submitBtn = document.querySelector('#empwWorkForm button[type="submit"]');
        const origBtnHtml = submitBtn ? submitBtn.innerHTML : '';
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = modalQueuedFiles.length > 0
                ? `<i class="fa-solid fa-spinner fa-spin"></i> กำลังอัปโหลดรูป (${modalQueuedFiles.length} ไฟล์)...`
                : `<i class="fa-solid fa-spinner fa-spin"></i> กำลังบันทึก...`;
        }

        try {
            const emp = resolveEmployee(empIdSel) || getCurrentLoggedEmployee();
            const dbEmpId = emp.id;
            const metaTags = `[EMP_CODE:${emp.empCode || ''}][EMP_NAME:${emp.name}]`;
            const nowIso = new Date().toISOString();

            const existing = editId ? allReports.find(x => x.id === editId) : null;
            const preservedSyncTag = (existing && /\[PCTS_SYNC:[^\]]+\]/.test(String(existing.notes || '')))
                ? (String(existing.notes).match(/\[PCTS_SYNC:[^\]]+\]/)?.[0] || '')
                : '';

            const newUploadedAtts = modalQueuedFiles.length > 0
                ? await uploadQueuedAttachments(modalQueuedFiles, workDate)
                : [];

            const payload = {
                id: editId || ('pcts_rep_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
                employee_id: dbEmpId,
                assignment_id: null,
                title,
                description: description || title,
                work_date: workDate,
                category,
                location,
                notes: [extraNotes, metaTags, preservedSyncTag].filter(Boolean).join(' '),
                status,
                attachments: [...modalExistingAtts, ...newUploadedAtts],
                approved_by: status === 'approved' ? CORE_EMPLOYEES[0].id : null,
                approved_at: status === 'approved' ? nowIso : null,
                updated_at: nowIso
            };
            if (!existing) payload.created_at = nowIso;

            const oldShard = existing
                ? buildShardId(existing.work_date, (resolveEmployee(existing.employee_id, existing.notes)?.id || existing.employee_id))
                : null;
            await upsertReportRecord(payload);
            const newShard = buildShardId(payload.work_date, dbEmpId);
            if (oldShard && oldShard !== newShard) {
                await persistReportShard(oldShard);
            }

            const { yearBe } = getDateYearBeAndQuarter(workDate);
            if (state.selectedYear !== 'all' && state.selectedYear !== yearBe) {
                state.selectedYear = yearBe;
            }

            modalQueuedFiles = [];
            el('empwWorkModal')?.classList.remove('show');
            renderAll();
            updateSyncBadge(true);
            notify(editId ? 'แก้ไขข้อมูลผลงานและรูปภาพเรียบร้อยแล้ว' : `บันทึกผลงานของ "${emp.name}" เรียบร้อยแล้ว`);

            if (window.PEALineNotifier && typeof window.PEALineNotifier.notifyEmployeeWorkReport === 'function') {
                window.PEALineNotifier.notifyEmployeeWorkReport(payload, {
                    action: editId ? 'update' : 'create',
                    employeeName: emp.name,
                    employeeCode: emp.empCode || '',
                    categoryLabel: getCategoryMeta(payload.category).label
                });
            }
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = origBtnHtml;
            }
        }
    }

    async function upsertReportRecord(record) {
        const emp = resolveEmployee(record.employee_id, record.notes);
        if (emp) record.employee_id = emp.id;
        record.category = normalizeCategoryValue(record.category);
        record.assignment_id = null;
        deletedReportIds.delete(record.id);

        const idx = allReports.findIndex(x => x.id === record.id);
        if (idx !== -1) allReports[idx] = { ...allReports[idx], ...record };
        else allReports.push(record);

        const shardId = buildShardId(record.work_date, record.employee_id);
        await persistReportShard(shardId);
        updateSidebarBadge();
    }

    async function approveReport(reportId) {
        if (!isAdminRole()) return;
        const r = allReports.find(x => x.id === reportId);
        if (!r) return;
        r.status = 'approved';
        r.approved_at = new Date().toISOString();
        await upsertReportRecord(r);
        renderAll();
        notify('อนุมัติรายการผลงานเรียบร้อยแล้ว');

        if (window.PEALineNotifier && typeof window.PEALineNotifier.notifyEmployeeWorkReport === 'function') {
            const rEmp = resolveEmployee(r.employee_id, r.notes);
            window.PEALineNotifier.notifyEmployeeWorkReport(r, {
                action: 'approve',
                employeeName: rEmp ? rEmp.name : 'พนักงาน ผจส.กรย.(ก3)',
                employeeCode: rEmp ? (rEmp.empCode || '') : '',
                categoryLabel: getCategoryMeta(r.category).label
            });
        }
    }

    async function deleteReport(reportId) {
        if (!canAccessEmpWork()) return;
        const r = allReports.find(x => x.id === reportId);
        if (!r) return;
        if (!confirm(`ต้องการลบรายการผลงาน "${r.title}" ใช่หรือไม่?`)) return;

        const emp = resolveEmployee(r.employee_id, r.notes);
        const shardId = buildShardId(r.work_date, emp ? emp.id : r.employee_id);
        deletedReportIds.add(reportId);
        allReports = allReports.filter(x => x.id !== reportId);

        await Promise.all([
            persistMetaRow(),
            persistReportShard(shardId)
        ]);
        renderAll();
        updateSyncBadge(true);
        notify('ลบรายการผลงานเรียบร้อยแล้ว');
    }

    // Staff modal
    function openAddStaffModal() {
        if (!canAccessEmpWork()) return;
        if (el('empwStaffName')) el('empwStaffName').value = '';
        if (el('empwStaffCode')) el('empwStaffCode').value = '';
        if (el('empwStaffPos')) el('empwStaffPos').value = 'วศก.จส.กรย.(ก3)';
        if (el('empwStaffEmail')) el('empwStaffEmail').value = '';
        el('empwStaffModal')?.classList.add('show');
    }

    async function saveStaffFromModal(e) {
        if (e) e.preventDefault();
        const name = el('empwStaffName')?.value.trim();
        const empCode = el('empwStaffCode')?.value.trim();
        const position = el('empwStaffPos')?.value.trim() || 'ผจส.กรย.(ก3)';
        const email = el('empwStaffEmail')?.value.trim().toLowerCase();

        if (!name) {
            notify('กรุณาระบุชื่อ-นามสกุลพนักงาน', 'warning');
            return;
        }

        const newId = empCode ? `emp_${empCode}` : `emp_${Date.now().toString(36)}`;
        customStaff.push({
            id: newId,
            supabaseId: newId,
            empCode,
            name,
            position,
            roleTitle: position,
            initials: makeInitials(name),
            emails: email ? [email] : [],
            isCustom: true
        });
        await persistMetaRow();
        el('empwStaffModal')?.classList.remove('show');
        renderAll();
        notify(`เพิ่มรายชื่อ "${name}" เข้าสู่ระบบผลงานพนักงานเรียบร้อยแล้ว`);
    }

    // --------------------------------------------------------------------------
    // AUTOMATIC CROSS-MODULE HOOK: Record Employee Work & Photos from PCTS!
    // --------------------------------------------------------------------------
    function inferWorkCategoryFromText(text, workTypeHint = '') {
        const combined = `${workTypeHint} ${text || ''}`;
        if (/ขออนุญาต|กรมทางหลวง|แขวงทางหลวง|เทศบาล|อบต\.|คลองส่งน้ำ|ป่าไม้/i.test(combined)) return 'permit';
        if (/สายส่ง|115\s*kV|115\s*เควี|tap\s*line|cut\s*&\s*turn|เสาสายส่ง|พาดสาย/i.test(combined) && !/สถานีไฟฟ้า|สฟฟ\.|สฟ\./i.test(workTypeHint)) {
            return 'transmission_line';
        }
        if (/สถานีไฟฟ้า|สฟฟ\.|สฟ\.|หม้อแปลง|switchgear|cscs|ฐานรากอุปกรณ์/i.test(combined)) return 'substation';
        if (/ประชุม|อบรม|สัมมนา/i.test(combined)) return 'meeting';
        return 'other';
    }

    async function recordActivityFromSystem(activity) {
        try {
            if (!activity) return;
            await fetchCloudData(false);

            const curInfo = (typeof window.getCurrentUserInfo === 'function') ? window.getCurrentUserInfo() : {};
            const reporter = {
                empId: activity.empId || curInfo.employee_id || window.currentUserEmpId || '',
                name: activity.reporterName || curInfo.name || window.currentUserName || '',
                position: activity.reporterPosition || curInfo.position || window.currentUserPosition || '',
                email: activity.email || curInfo.email || window.currentUserEmail || ''
            };

            const emp = await resolveOrRegisterReporter(reporter);
            if (!emp) return;

            const workDate = (activity.workDate || new Date().toLocaleDateString('en-CA')).slice(0, 10);
            const category = normalizeCategoryValue(
                activity.category || inferWorkCategoryFromText(`${activity.projectName || ''} ${activity.taskName || ''} ${activity.title || ''}`, activity.workType || '')
            );
            const syncKey = activity.syncKey || `${emp.id}_${workDate}_${activity.source || 'pcts'}_${activity.projectId || ''}_${activity.taskId || activity.title || ''}`;
            const syncTag = `[PCTS_SYNC:${syncKey}]`;
            const metaTags = `[EMP_CODE:${emp.empCode || ''}][EMP_NAME:${emp.name}]`;
            const nowIso = new Date().toISOString();

            const existing = allReports.find(r => String(r.notes || '').includes(syncTag));
            const newAtts = Array.isArray(activity.attachments) ? activity.attachments : [];

            if (existing) {
                existing.title = activity.title || existing.title;
                existing.description = activity.description || existing.description;
                existing.location = activity.location || existing.location;
                existing.category = category;
                if (newAtts.length > 0) {
                    const seenUrls = new Set((existing.attachments || []).map(a => a.url));
                    const mergedAtts = [...(existing.attachments || [])];
                    newAtts.forEach(a => {
                        if (a && a.url && !seenUrls.has(a.url)) {
                            seenUrls.add(a.url);
                            mergedAtts.push(a);
                        }
                    });
                    existing.attachments = mergedAtts;
                }
                existing.updated_at = nowIso;
                await upsertReportRecord(existing);
            } else {
                const record = {
                    id: 'pcts_auto_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
                    employee_id: emp.id,
                    assignment_id: null,
                    title: activity.title || 'รายงานผลการปฏิบัติงานจากระบบ PCTS',
                    description: activity.description || activity.title || '-',
                    work_date: workDate,
                    category,
                    location: activity.location || activity.projectName || 'กฟก.3',
                    notes: `ซิงค์อัตโนมัติจากการรายงานปฏิบัติงานในระบบ PCTS ${metaTags} ${syncTag}`,
                    status: 'approved',
                    attachments: newAtts,
                    approved_by: CORE_EMPLOYEES[0].id,
                    approved_at: nowIso,
                    created_at: nowIso,
                    updated_at: nowIso
                };
                await upsertReportRecord(record);
            }

            if (el('employee-work-view')?.classList.contains('active')) {
                renderAll();
            }
        } catch (err) {
            console.warn('[EmployeeWork] Auto-record hook warning:', err);
        }
    }

    async function syncFromPctsProjectLogs() {
        if (!canAccessEmpWork()) return;
        await fetchCloudData(false);
        const projs = Array.isArray(window.projects) ? window.projects : [];
        let added = 0;

        for (const p of projs) {
            const gal = Array.isArray(p.gallery) ? p.gallery : [];
            const groups = new Map();
            gal.forEach(g => {
                if (!g || !g.date) return;
                let empId = g.uploaderEmpId || '';
                let empName = g.uploaderName || '';
                let cleanDesc = String(g.desc || '').trim();
                const m = cleanDesc.match(/\[\s*ผู้ตรวจ:\s*([^|\]]*?)(?:\|\s*รหัส:\s*([^|\]]*?))?(?:\|\s*ตำแหน่ง:\s*([^\]]*?))?\]\s*$/);
                if (m) {
                    cleanDesc = cleanDesc.slice(0, m.index).trim();
                    empName = empName || (m[1] || '').trim();
                    empId = empId || (m[2] || '').trim();
                }
                const emp = resolveEmployee({ empId, name: empName });
                if (!emp) return;

                const gKey = `${emp.id}|${g.date}|${p.id}|${g.taskId || g.taskName || 'general'}`;
                if (!groups.has(gKey)) {
                    groups.set(gKey, {
                        emp,
                        date: g.date,
                        taskName: g.taskName || 'งานก่อสร้าง',
                        descs: new Set(),
                        atts: []
                    });
                }
                const bucket = groups.get(gKey);
                if (cleanDesc) bucket.descs.add(cleanDesc);
                if (g.url && String(g.url).startsWith('http')) {
                    bucket.atts.push({
                        id: 'att_' + bucket.atts.length,
                        url: g.url,
                        name: `ภาพหน้างาน_${g.date}_${bucket.atts.length + 1}.jpg`,
                        type: 'image/jpeg',
                        fileCategory: 'image'
                    });
                }
            });

            for (const [gKey, b] of groups.entries()) {
                const syncTag = `[PCTS_SYNC:${gKey}]`;
                if (allReports.some(r => String(r.notes || '').includes(syncTag))) continue;

                const normProj = String(p.name || '').replace(/สถานีไฟฟ้า|\(ชั่วคราว\)|\s+/g, '');
                const alreadyManual = allReports.some(r => {
                    const rEmp = resolveEmployee(r.employee_id, r.notes);
                    return rEmp && rEmp.id === b.emp.id && r.work_date === b.date && normProj && String(r.title + ' ' + r.location).includes(normProj.slice(0, 6));
                });
                if (alreadyManual) continue;

                const nowIso = new Date().toISOString();
                await upsertReportRecord({
                    id: 'pcts_auto_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
                    employee_id: b.emp.id,
                    assignment_id: null,
                    title: `ควบคุมและรายงานความก้าวหน้า ${p.name} (${b.taskName})`,
                    description: Array.from(b.descs).join(' / ') || `รายงานความก้าวหน้างาน ${b.taskName}`,
                    work_date: b.date,
                    category: inferWorkCategoryFromText(`${p.name} ${b.taskName}`, p.workType || ''),
                    location: p.name,
                    notes: `ซิงค์จากรายงานความก้าวหน้าโครงการ PCTS [EMP_CODE:${b.emp.empCode || ''}][EMP_NAME:${b.emp.name}] ${syncTag}`,
                    status: 'approved',
                    attachments: b.atts,
                    approved_by: CORE_EMPLOYEES[0].id,
                    approved_at: nowIso,
                    created_at: nowIso,
                    updated_at: nowIso
                });
                added++;
            }
        }

        renderAll();
        updateSyncBadge(true);
        notify(added > 0
            ? `ซิงค์ผลงานและรูปภาพจากโครงการเพิ่ม ${added} รายการเรียบร้อยแล้ว`
            : 'ข้อมูลผลงานและรูปภาพซิงค์ครบถ้วนเป็นปัจจุบันอยู่แล้ว');
    }

    // --------------------------------------------------------------------------
    // Import Excel & Export Excel + Official PEA Print Report (with Photo Previews!)
    // --------------------------------------------------------------------------
    async function handleImportFile(file) {
        if (!file || !canAccessEmpWork()) return;
        const ext = (file.name.split('.').pop() || '').toLowerCase();

        if (ext === 'pdf') {
            notify('แนะนำให้นำเข้าเป็นไฟล์ Excel (.xlsx / .csv) หรือส่งไฟล์ PDF ในแชทเพื่อให้ระบบแปลงเข้าฐานข้อมูลหลักให้ทันทีครับ', 'warning');
            return;
        }

        try {
            if (typeof window.ensureXLSX === 'function') await window.ensureXLSX();
            const buf = await file.arrayBuffer();
            const wb = window.XLSX.read(buf, { type: 'array' });
            const ws = wb.Sheets[wb.SheetNames[0]];
            const rows = window.XLSX.utils.sheet_to_json(ws, { defval: '' });
            if (!rows.length) {
                notify('ไม่พบข้อมูลในไฟล์ Excel ที่เลือก', 'warning');
                return;
            }

            let importedCount = 0;
            for (const row of rows) {
                const title = String(row['ชื่องาน / ภารกิจ'] || row['ชื่องาน'] || row['ภารกิจ'] || row['title'] || '').trim();
                const rawDate = row['วันที่'] ?? row['วันที่ (วว/ดด/ปปปป)'] ?? row['วันที่ปฏิบัติงาน'] ?? row['work_date'] ?? '';
                if (!title || rawDate === '' || rawDate === null || rawDate === undefined) continue;

                let isoDate = (typeof window.parseDateToISO === 'function' ? window.parseDateToISO(rawDate) : '') || String(rawDate).trim().slice(0, 10);
                const mBe = isoDate.match(/^(25\d{2})-(\d{2}-\d{2})$/);
                if (mBe) isoDate = `${parseInt(mBe[1], 10) - 543}-${mBe[2]}`;

                const empName = String(row['ผู้ปฏิบัติงาน'] || row['ชื่อ - นามสกุล'] || row['พนักงาน'] || '').trim();
                const empCode = String(row['รหัสพนักงาน'] || '').trim();
                const emp = await resolveOrRegisterReporter({ empId: empCode, name: empName });

                const catRaw = String(row['ประเภทงาน'] || row['หมวดงาน'] || '').trim();
                const cat = /สายส่ง/i.test(catRaw) ? 'transmission_line'
                    : (/สถานี/i.test(catRaw) ? 'substation'
                        : (/อนุญาต/i.test(catRaw) ? 'permit'
                            : (/ประชุม|อบรม/i.test(catRaw) ? 'meeting' : inferWorkCategoryFromText(title))));

                const loc = String(row['สถานที่ปฏิบัติงาน'] || row['สถานที่'] || '-').trim();
                const desc = String(row['รายละเอียดผลการปฏิบัติงาน'] || row['รายละเอียด'] || title).trim();
                const nowIso = new Date().toISOString();

                await upsertReportRecord({
                    id: 'pcts_imp_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
                    employee_id: emp.id,
                    assignment_id: null,
                    title,
                    description: desc,
                    work_date: isoDate,
                    category: cat,
                    location: loc,
                    notes: `[EMP_CODE:${emp.empCode || ''}][EMP_NAME:${emp.name}]`,
                    status: 'approved',
                    attachments: [],
                    approved_by: CORE_EMPLOYEES[0].id,
                    approved_at: nowIso,
                    created_at: nowIso,
                    updated_at: nowIso
                });
                importedCount++;
            }

            renderAll();
            updateSyncBadge(true);
            notify(`นำเข้าข้อมูลผลงานสำเร็จ ${importedCount} รายการ`);
        } catch (err) {
            console.error('[EmployeeWork] Excel import error:', err);
            notify('เกิดข้อผิดพลาดในการนำเข้าไฟล์: ' + (err.message || err), 'error');
        }
    }

    async function exportExcel() {
        if (!canAccessEmpWork()) return;
        try {
            if (typeof window.ensureXLSX === 'function') await window.ensureXLSX();
            const list = getFilteredDirectoryReports();
            const rows = list.map((r, i) => {
                const emp = resolveEmployee(r.employee_id, r.notes);
                const { yearBe, quarter } = getDateYearBeAndQuarter(r.work_date);
                const cat = getCategoryMeta(r.category);
                const photoCnt = countPhotosInReport(r);
                return {
                    'ลำดับ': i + 1,
                    'ปี พ.ศ.': yearBe,
                    'ไตรมาส': quarter,
                    'วันที่': formatThaiShortDate(r.work_date),
                    'รหัสพนักงาน': emp?.empCode || '',
                    'ผู้ปฏิบัติงาน': emp?.name || '',
                    'ตำแหน่ง': emp?.position || '',
                    'ชื่องาน / ภารกิจ': r.title || '',
                    'ประเภทงาน': cat.label,
                    'สถานที่ปฏิบัติงาน': r.location || '',
                    'รายละเอียดผลการปฏิบัติงาน': r.description || '',
                    'จำนวนรูปภาพแนบ': photoCnt,
                    'หมายเหตุ': cleanDisplayNotes(r.notes),
                    'สถานะ': (r.status || 'approved') === 'approved' ? 'อนุมัติแล้ว' : 'รออนุมัติ'
                };
            });

            const wb = window.XLSX.utils.book_new();
            const ws = window.XLSX.utils.json_to_sheet(rows.length ? rows : [{ 'หมายเหตุ': 'ไม่มีข้อมูล' }]);
            ws['!cols'] = [{ wch: 7 }, { wch: 9 }, { wch: 8 }, { wch: 14 }, { wch: 12 }, { wch: 24 }, { wch: 18 }, { wch: 38 }, { wch: 30 }, { wch: 24 }, { wch: 48 }, { wch: 15 }, { wch: 28 }, { wch: 14 }];
            window.XLSX.utils.book_append_sheet(wb, ws, 'ผลงานพนักงาน');
            window.XLSX.writeFile(wb, `รายงานผลการปฏิบัติงานพนักงาน_ผจส_${state.selectedYear}.xlsx`);
            notify('ส่งออกไฟล์ Excel ผลงานพนักงานเรียบร้อยแล้ว');
        } catch (err) {
            notify('ส่งออก Excel ไม่สำเร็จ: ' + (err.message || err), 'error');
        }
    }

    // Official PEA A4 Print Report (Grouped by 5 Work Categories + Embedded Field Photo Thumbnails!)
    function printReport(singleEmpId = null) {
        if (!canAccessEmpWork()) return;
        const dir = getEmployeesDirectory();
        const targetEmployees = singleEmpId
            ? dir.filter(e => e.id === singleEmpId)
            : (state.filterEmp !== 'all' ? dir.filter(e => e.id === state.filterEmp) : dir);
        if (!targetEmployees.length) return;

        const scoped = getScopedReports();
        const curUser = getCurrentLoggedEmployee();
        const todayThai = typeof window.formatDateBE === 'function'
            ? window.formatDateBE(new Date())
            : formatThaiShortDate(new Date().toISOString().slice(0, 10));
        const periodLabel = state.selectedYear === 'all'
            ? 'รวมทุกปี พ.ศ.'
            : `ประจำปี พ.ศ. ${state.selectedYear} (${state.selectedQuarter === 'all' ? 'ไตรมาส 1, ไตรมาส 2, ไตรมาส 3, ไตรมาส 4' : state.selectedQuarter})`;

        const empBlocks = targetEmployees.map((emp, idx) => {
            const logs = scoped
                .filter(r => {
                    const res = resolveEmployee(r.employee_id, r.notes);
                    return res && res.id === emp.id;
                })
                .sort((a, b) => getSortableIsoDate(a.work_date).localeCompare(getSortableIsoDate(b.work_date)));
            const photos = logs.reduce((acc, r) => acc + countPhotosInReport(r), 0);
            return {
                idx: idx + 1,
                emp,
                logs,
                photos,
                trans: logs.filter(r => normalizeCategoryValue(r.category) === 'transmission_line').length,
                sub: logs.filter(r => normalizeCategoryValue(r.category) === 'substation').length,
                permit: logs.filter(r => normalizeCategoryValue(r.category) === 'permit').length,
                meeting: logs.filter(r => normalizeCategoryValue(r.category) === 'meeting').length,
                other: logs.filter(r => normalizeCategoryValue(r.category) === 'other').length
            };
        });

        const totLogs = empBlocks.reduce((s, b) => s + b.logs.length, 0);
        const totTrans = empBlocks.reduce((s, b) => s + b.trans, 0);
        const totSub = empBlocks.reduce((s, b) => s + b.sub, 0);
        const totPermit = empBlocks.reduce((s, b) => s + b.permit, 0);
        const totMeet = empBlocks.reduce((s, b) => s + b.meeting, 0);
        const totOther = empBlocks.reduce((s, b) => s + b.other, 0);
        const totPhotos = empBlocks.reduce((s, b) => s + b.photos, 0);

        const execRowsHtml = empBlocks.map(b => `
            <tr>
                <td class="c">${b.idx}</td>
                <td><strong>${esc(b.emp.name)}</strong></td>
                <td>${esc(b.emp.position)} • ${esc(b.emp.roleTitle)}</td>
                <td class="c"><strong style="color:#742c81;">${b.logs.length}</strong></td>
                <td class="c">${b.trans}</td>
                <td class="c">${b.sub}</td>
                <td class="c">${b.permit}</td>
                <td class="c">${b.meeting}</td>
                <td class="c">${b.other}</td>
                <td class="c">${b.photos > 0 ? `${b.photos} รูป` : '-'}</td>
            </tr>
        `).join('');

        const individualSectionsHtml = empBlocks.map(b => {
            const logRows = b.logs.map((r, i) => {
                const { quarter } = getDateYearBeAndQuarter(r.work_date);
                const cat = getCategoryMeta(r.category);
                const atts = Array.isArray(r.attachments) ? r.attachments.filter(a => a && a.url) : [];
                const imgAtts = atts.filter(isImageAttachment);
                const docAtts = atts.filter(a => !isImageAttachment(a));

                const printPhotosHtml = imgAtts.length > 0
                    ? `<div class="p-photos">${imgAtts.slice(0, 4).map(im => `<img src="${esc(im.url)}" alt="photo">`).join('')}${imgAtts.length > 4 ? `<span class="p-more">+${imgAtts.length - 4} รูป</span>` : ''}</div>`
                    : '';
                const printDocsHtml = docAtts.length > 0
                    ? `<div class="p-docs">แนบเอกสาร: ${docAtts.map(d => esc(d.name || 'ไฟล์แนบ')).join(', ')}</div>`
                    : '';

                return `
                    <tr>
                        <td class="c">${i + 1}</td>
                        <td style="white-space:nowrap;"><span class="qpill">${quarter}</span> ${formatThaiShortDate(r.work_date)}</td>
                        <td><strong>${esc(r.title || '-')}</strong></td>
                        <td class="c">${esc(cat.label)}</td>
                        <td>${esc(r.location || '-')}</td>
                        <td style="white-space:pre-wrap;">${esc(r.description || '-')}${printPhotosHtml}${printDocsHtml}</td>
                        <td class="c"><span class="okpill">${(r.status || 'approved') === 'approved' ? 'อนุมัติแล้ว' : 'รออนุมัติ'}</span></td>
                    </tr>
                `;
            }).join('') || `<tr><td colspan="7" class="c" style="padding:18px;color:#64748b;">ไม่มีรายการผลการปฏิบัติงานในช่วงเวลาที่เลือก</td></tr>`;

            return `
                <div class="indiv-block">
                    <div class="indiv-hdr">
                        <div>
                            <strong>${b.idx}. ${esc(b.emp.name)}</strong>
                            <div style="font-size:10.5px;color:#475569;">${esc(b.emp.position)} • ${esc(b.emp.roleTitle)} • แผนกจัดการงานก่อสร้างระบบส่งและสถานีไฟฟ้า (ผจส.กรย.(ก3))</div>
                        </div>
                        <div style="font-weight:700;color:#742c81;">ผลงานรวม: ${b.logs.length} รายการ (สายส่ง ${b.trans} | สถานี ${b.sub} | ขออนุญาต ${b.permit} | ประชุม ${b.meeting} | อื่นๆ ${b.other}${b.photos ? ` | รูปภาพ ${b.photos} รูป` : ''})</div>
                    </div>
                    <table class="ptbl">
                        <thead>
                            <tr>
                                <th style="width:36px;">ลำดับ</th>
                                <th style="width:98px;">วันที่ / ไตรมาส</th>
                                <th style="width:175px;">ชื่องาน / ภารกิจ</th>
                                <th style="width:125px;">ประเภทงาน</th>
                                <th style="width:110px;">สถานที่ปฏิบัติงาน</th>
                                <th>รายละเอียดและภาพถ่ายผลการปฏิบัติงาน</th>
                                <th style="width:64px;">สถานะ</th>
                            </tr>
                        </thead>
                        <tbody>${logRows}</tbody>
                    </table>
                </div>
            `;
        }).join('');

        const printHtml = `<!DOCTYPE html>
            <html lang="th">
            <head>
                <meta charset="UTF-8">
                <title>รายงานสรุปผลการดำเนินงานการปฏิบัติงานของพนักงาน_${esc(periodLabel)}</title>
                <link href="https://fonts.googleapis.com/css2?family=Prompt:wght@500;600;700&family=Sarabun:wght@400;500;600;700&display=swap" rel="stylesheet">
                <style>
                    @page { size: A4 portrait; margin: 10mm 10mm 12mm 10mm; }
                    * { box-sizing: border-box; }
                    body { font-family: 'Sarabun', sans-serif; color: #1e293b; margin: 0; font-size: 10.5px; line-height: 1.42; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                    .pbar { position: fixed; top: 0; left: 0; right: 0; background: #742c81; color: #fff; padding: 10px 20px; display: flex; justify-content: space-between; align-items: center; z-index: 999; }
                    .pbar button { border: none; border-radius: 6px; padding: 6px 14px; font-family: 'Prompt', sans-serif; font-weight: 600; cursor: pointer; margin-left: 6px; }
                    .wrap { max-width: 820px; margin: 0 auto; background: #fff; }
                    .hdr { display: flex; align-items: center; gap: 14px; border-bottom: 3px solid #742c81; padding-bottom: 10px; margin-bottom: 12px; }
                    .logo { width: 46px; height: 46px; border-radius: 10px; background: #5b1f69; color: #fbbf24; display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 800; }
                    .hdr h1 { font-family: 'Prompt', sans-serif; font-size: 15px; margin: 2px 0; color: #0f172a; }
                    .hdr .org { font-size: 11px; color: #742c81; font-weight: 700; }
                    .period-pill { display: inline-block; border: 1px solid #a855f7; background: #faf5ff; color: #6b21a8; border-radius: 999px; padding: 2px 10px; font-size: 10px; font-weight: 700; margin-top: 3px; }
                    .meta-strip { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 7px 12px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; font-size: 10px; }
                    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; }
                    .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px; text-align: center; background: #fcfaff; }
                    .kpi strong { display: block; font-family: 'Prompt', sans-serif; font-size: 16px; color: #742c81; }
                    .sec-title { font-family: 'Prompt', sans-serif; font-size: 12.5px; font-weight: 700; color: #1e293b; margin: 14px 0 8px 0; padding-bottom: 4px; border-bottom: 2px solid #742c81; }
                    .ptbl { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 10px; }
                    .ptbl th, .ptbl td { border: 1px solid #94a3b8; padding: 5px 6px; vertical-align: top; word-break: break-word; }
                    .ptbl th { background: #f1f5f9; font-weight: 700; text-align: center; }
                    .ptbl tr { page-break-inside: avoid; break-inside: avoid; }
                    .c { text-align: center; }
                    .indiv-block { page-break-before: always; break-before: page; }
                    .indiv-hdr { background: #f5f3ff; border: 1px solid #c4b5fd; border-radius: 8px; padding: 8px 12px; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
                    .qpill { background: #ede9fe; color: #6b21a8; padding: 1px 5px; border-radius: 4px; font-weight: 700; font-size: 9px; }
                    .okpill { background: #dcfce7; color: #166534; padding: 1.5px 6px; border-radius: 999px; font-weight: 700; font-size: 9px; white-space: nowrap; }
                    .p-photos { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 5px; align-items: center; }
                    .p-photos img { width: 54px; height: 54px; object-fit: cover; border-radius: 5px; border: 1px solid #cbd5e1; }
                    .p-more { font-size: 9px; font-weight: 700; color: #742c81; background: #f3e8ff; padding: 2px 6px; border-radius: 4px; }
                    .p-docs { font-size: 9px; color: #6b21a8; margin-top: 4px; }
                    .sigs { display: grid; grid-template-columns: 1fr 1fr; gap: 30px; margin-top: 28px; page-break-inside: avoid; break-inside: avoid; text-align: center; }
                    @media screen { body { background: #e2e8f0; padding: 62px 16px 32px 16px; } .wrap { padding: 24px; border-radius: 8px; box-shadow: 0 8px 24px rgba(0,0,0,0.12); } }
                    @media print { .pbar { display: none !important; } body { background: #fff; padding: 0; } .wrap { max-width: 100%; } }
                </style>
            </head>
            <body>
                <div class="pbar">
                    <strong>รายงานสรุปผลการดำเนินงานการปฏิบัติงานของพนักงาน (${esc(periodLabel)})</strong>
                    <div>
                        <button style="background:#fff;color:#742c81;" onclick="window.print()">พิมพ์ (Print)</button>
                        <button style="background:rgba(255,255,255,0.2);color:#fff;" onclick="window.close()">ปิดหน้าต่าง</button>
                    </div>
                </div>
                <div class="wrap">
                    <div class="hdr">
                        <div class="logo">⚡</div>
                        <div>
                            <div class="org">การไฟฟ้าส่วนภูมิภาค (PROVINCIAL ELECTRICITY AUTHORITY)</div>
                            <div style="font-size:10px;color:#475569;">ฝ่ายวิศวกรรมและบริการ • กองก่อสร้างระบบไฟฟ้าและงานโยธา (กรย.) • แผนกจัดการงานก่อสร้างระบบส่งและสถานีไฟฟ้า (ผจส.) กฟก.3 จ.นครปฐม</div>
                            <h1>รายงานสรุปผลการดำเนินงานการปฏิบัติงานของพนักงาน</h1>
                            <span class="period-pill">${esc(periodLabel)}</span>
                        </div>
                    </div>
                    <div class="meta-strip">
                        <span>วันที่ออกรายงาน: <strong>${todayThai}</strong></span>
                        <span>ผู้จัดพิมพ์รายงาน: <strong>${esc(curUser.name)} (${esc(curUser.position)})</strong></span>
                        <span>จำนวนพนักงานในรายงาน: <strong>${empBlocks.length} ท่าน</strong> (ภาพถ่ายประกอบรวม ${totPhotos} รูป)</span>
                    </div>
                    <div class="kpis">
                        <div class="kpi"><span>ผลงานทั้งหมด</span><strong>${totLogs} รายการ</strong><small>รูปภาพประกอบ ${totPhotos} รูป</small></div>
                        <div class="kpi"><span>งานสายส่ง 115 kV</span><strong style="color:#0284c7;">${totTrans} รายการ</strong><small>ระบบสายส่ง (OH/UG)</small></div>
                        <div class="kpi"><span>งานสถานีไฟฟ้า</span><strong style="color:#059669;">${totSub} รายการ</strong><small>ถาวร / ชั่วคราว</small></div>
                        <div class="kpi"><span>ขออนุญาต / ประชุม / อื่นๆ</span><strong style="color:#d97706;">${totPermit + totMeet + totOther} รายการ</strong><small>อนุญาต ${totPermit} | ประชุม ${totMeet} | อื่นๆ ${totOther}</small></div>
                    </div>

                    <div class="sec-title">ส่วนที่ 1: ตารางสรุปภาพรวมผลการปฏิบัติงานตามประเภทงาน (Executive Summary)</div>
                    <table class="ptbl">
                        <thead>
                            <tr>
                                <th style="width:36px;">ลำดับ</th>
                                <th>ชื่อ - นามสกุล</th>
                                <th>ตำแหน่ง / สังกัด</th>
                                <th>รวมผลงาน</th>
                                <th>สายส่ง 115 kV</th>
                                <th>สถานีไฟฟ้า</th>
                                <th>ขออนุญาต</th>
                                <th>ประชุม/อบรม</th>
                                <th>อื่นๆ</th>
                                <th>รูปภาพแนบ</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${execRowsHtml}
                            <tr style="background:#f8fafc;font-weight:700;">
                                <td colspan="3" style="text-align:right;">รวมทั้งสิ้น:</td>
                                <td class="c">${totLogs}</td>
                                <td class="c">${totTrans}</td>
                                <td class="c">${totSub}</td>
                                <td class="c">${totPermit}</td>
                                <td class="c">${totMeet}</td>
                                <td class="c">${totOther}</td>
                                <td class="c">${totPhotos} รูป</td>
                            </tr>
                        </tbody>
                    </table>

                    <div class="sec-title">ส่วนที่ 2: รายละเอียดผลการดำเนินงานแยกรายบุคคล (Individual Employee Work Performance)</div>
                    ${individualSectionsHtml}

                    <div class="sigs">
                        <div>
                            <div>ผู้จัดทำและรวบรวมรายงาน</div>
                            <div style="margin-top:38px;">............................................................</div>
                            <div>(<strong>${esc(empBlocks.length === 1 ? empBlocks[0].emp.name : curUser.name)}</strong>)</div>
                            <div>${esc(empBlocks.length === 1 ? empBlocks[0].emp.position : curUser.position)}</div>
                            <div style="margin-top:4px;">วันที่ ......... / .................... / พ.ศ. ............</div>
                        </div>
                        <div>
                            <div>ผู้ตรวจสอบและรับรองผลการปฏิบัติงาน</div>
                            <div style="margin-top:38px;">............................................................</div>
                            <div>(<strong>นายภูวดล สุขสงวน</strong>)</div>
                            <div>หัวหน้าแผนกจัดการงานก่อสร้างระบบส่งและสถานีไฟฟ้า (ผจส.กรย.(ก3))</div>
                            <div style="margin-top:4px;">วันที่ ......... / .................... / พ.ศ. ............</div>
                        </div>
                    </div>
                </div>
                <script>
                    (function() {
                        var imgs = Array.prototype.slice.call(document.images || []);
                        Promise.all(imgs.map(function(im) {
                            if (im.complete && im.naturalWidth > 0) return Promise.resolve();
                            return new Promise(function(res) { im.onload = res; im.onerror = res; setTimeout(res, 3500); });
                        })).then(function() {
                            setTimeout(function() { window.print(); }, 250);
                        });
                    })();
                <\/script>
            </body>
            </html>`;

        const win = window.open('', '_blank', 'width=1080,height=860');
        if (win) {
            win.document.open();
            win.document.write(printHtml);
            win.document.close();
        }
    }

    // --------------------------------------------------------------------------
    // Navigation & Event Binding
    // --------------------------------------------------------------------------
    function switchTab(tabName) {
        state.activeTab = tabName;
        document.querySelectorAll('#employee-work-view .empw-tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.empwTab === tabName);
        });
        document.querySelectorAll('#employee-work-view .empw-panel').forEach(p => {
            p.classList.toggle('active', p.id === `empw-panel-${tabName}`);
        });
    }

    function setQuarter(qVal) {
        state.selectedQuarter = qVal || 'all';
        document.querySelectorAll('#employee-work-view .empw-q-pill').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.quarter === state.selectedQuarter);
        });
        renderAll();
    }

    function setYear(yearVal, syncOther = true) {
        state.selectedYear = yearVal || '2569';
        const sel = el('empwYearSelect');
        if (sel && sel.value !== state.selectedYear) {
            populateYearOptions();
            sel.value = state.selectedYear;
        }
        updateSidebarBadge();
        if (el('employee-work-view')?.classList.contains('active')) {
            renderAll();
        }
        if (syncOther && typeof window.onPsctmYearChange === 'function') {
            window.onPsctmYearChange(state.selectedYear, true);
        }
    }

    function viewEmployeeLogs(empId) {
        state.filterEmp = empId || 'all';
        if (el('empwFilterEmployee')) el('empwFilterEmployee').value = state.filterEmp;
        switchTab('logs');
        renderDirectoryTab();
    }

    function bindEvents() {
        if (initialized || !el('employee-work-view')) return;
        initialized = true;

        el('empwWorkForm')?.addEventListener('submit', saveWorkFromModal);
        el('empwStaffForm')?.addEventListener('submit', saveStaffFromModal);

        el('empwCameraInput')?.addEventListener('change', (e) => {
            if (e.target.files && e.target.files.length) queueFilesForModal(e.target.files);
            e.target.value = '';
        });
        el('empwFormAttachments')?.addEventListener('change', (e) => {
            if (e.target.files && e.target.files.length) queueFilesForModal(e.target.files);
            e.target.value = '';
        });

        el('empwSearchInput')?.addEventListener('input', (e) => {
            state.searchQuery = e.target.value || '';
            renderDirectoryTab();
        });
        el('empwFilterEmployee')?.addEventListener('change', (e) => {
            state.filterEmp = e.target.value || 'all';
            renderDirectoryTab();
        });
        el('empwFilterCategory')?.addEventListener('change', (e) => {
            state.filterCat = e.target.value || 'all';
            renderDirectoryTab();
        });
        el('empwFilterOrigin')?.addEventListener('change', (e) => {
            state.filterOrigin = e.target.value || 'all';
            renderDirectoryTab();
        });
        el('empwFilterStatus')?.addEventListener('change', (e) => {
            state.filterStatus = e.target.value || 'all';
            renderDirectoryTab();
        });
        el('empwImportFileInput')?.addEventListener('change', (e) => {
            const f = e.target.files && e.target.files[0];
            if (f) handleImportFile(f);
            e.target.value = '';
        });

        document.querySelectorAll('.empw-modal-backdrop').forEach(bd => {
            bd.addEventListener('click', (e) => {
                if (e.target === bd) bd.classList.remove('show');
            });
        });
    }

    async function onActivate() {
        if (!canAccessEmpWork()) {
            if (typeof window.switchToViewSection === 'function') {
                window.switchToViewSection('psctm-dashboard-view');
            }
            return;
        }
        bindEvents();
        await fetchCloudData(false);
        renderAll();
    }

    function init() {
        bindEvents();
        fetchCloudData(false);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        setTimeout(init, 80);
    }

    window.EmployeeWork = {
        init,
        onActivate,
        canAccess: canAccessEmpWork,
        refresh: () => fetchCloudData(true),
        switchTab,
        setQuarter,
        setYear,
        viewEmployeeLogs,
        openAddWorkModal,
        openEditWorkModal,
        openAddStaffModal,
        previewPhoto: openLightboxSafe,
        removeExistingAtt: removeExistingModalAtt,
        removeQueuedFile: removeQueuedModalFile,
        approveReport,
        deleteReport,
        recordActivityFromSystem,
        syncFromPctsProjectLogs,
        exportExcel,
        printReport: (empId = null) => printReport(empId),
        closeModal: (id) => el(id)?.classList.remove('show')
    };
})();
