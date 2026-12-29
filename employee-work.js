/**
 * ==============================================================================
 * PCTS v8.1 — Employee Work Performance & Photo Reporting Module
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
    let authListenerBound = false;
    let lastAuthFetchKey = '';
    let initialized = false;
    let loadingPromise = null;
    let customStaff = [];
    let allReports = [];
    let deletedReportIds = new Set();

    // Modal attachment staging state (existing saved attachments + newly queued files)
    let modalExistingAtts = [];
    let modalQueuedFiles = []; // [{ id, file, previewUrl, isImage, name }]

    const CURRENT_YEAR_BE = String(new Date().getFullYear() + 543);

    const state = {
        selectedYear: CURRENT_YEAR_BE,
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
                    auth: { persistSession: true }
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

    async function uploadQueuedAttachments(queuedList, workDate, opts = {}) {
        const uploaded = [];
        uploaded._failedCount = 0;
        uploaded._authFailed = false;
        uploaded._lastError = '';
        if (!Array.isArray(queuedList) || !queuedList.length) return uploaded;
        const sb = initSupabase();
        if (!sb || !sb.storage) return uploaded;

        // Pre-verify Supabase Auth session so expired mobile JWT refreshes cleanly instead of firing doomed 400/401 requests
        let hasCloudSession = true;
        if (typeof window.ensureCloudAuthSession === 'function') {
            const sessCheck = await window.ensureCloudAuthSession();
            hasCloudSession = Boolean(sessCheck.hasSession);
        } else if (sb.auth && typeof sb.auth.getSession === 'function') {
            try {
                const { data } = await sb.auth.getSession();
                hasCloudSession = Boolean(data?.session);
            } catch (_) { }
        }
        if (!hasCloudSession) {
            uploaded._failedCount = queuedList.length;
            uploaded._authFailed = true;
            uploaded._lastError = 'เซสชันเข้าสู่ระบบ Cloud หมดอายุหรือยังไม่ได้เข้าสู่ระบบ';
            if (!opts.suppressWarningToast) {
                notify(`อัปโหลดไฟล์แนบไม่สำเร็จ ${queuedList.length} ไฟล์ (เซสชันเข้าสู่ระบบ Cloud หมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง)`, 'warning');
            }
            return uploaded;
        }

        const { yearBe } = getDateYearBeAndQuarter(workDate);
        const UPLOAD_TIMEOUT_MS = 15000;
        let failedCount = 0;

        for (let i = 0; i < queuedList.length; i++) {
            const item = queuedList[i];
            const f = item?.file;
            if (!f) continue;

            const prepared = await compressImageFileIfNeeded(f);
            const rawExt = prepared.ext || (f.name.includes('.') ? '.' + f.name.split('.').pop() : '.jpg');
            const safeExt = rawExt.toLowerCase().replace(/[^.a-z0-9]/g, '') || '.jpg';
            const storagePath = `employee-work/${yearBe}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}${safeExt}`;

            let timerId = null;
            try {
                // Use upsert: false because storagePath is globally unique and project-images enforces INSERT-only RLS policy
                const uploadPromise = sb.storage.from(STORAGE_BUCKET).upload(storagePath, prepared.blob, {
                    contentType: prepared.contentType || 'application/octet-stream',
                    upsert: false
                });
                const timeoutPromise = new Promise((_, reject) => {
                    timerId = setTimeout(() => reject(new Error('Upload timeout (15s)')), UPLOAD_TIMEOUT_MS);
                });
                const { error } = await Promise.race([uploadPromise, timeoutPromise]);
                if (timerId) clearTimeout(timerId);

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
                } else {
                    failedCount++;
                    const errMsg = error.message || String(error);
                    uploaded._lastError = errMsg;
                    if (/row-level security|unauthorized|jwt|403|401/i.test(errMsg)) {
                        uploaded._authFailed = true;
                    }
                    console.warn('[EmployeeWork] Upload attachment error:', errMsg);
                }
            } catch (err) {
                if (timerId) clearTimeout(timerId);
                failedCount++;
                uploaded._lastError = err?.message || String(err);
                console.warn('[EmployeeWork] Upload attachment warning:', uploaded._lastError);
            }
        }

        uploaded._failedCount = failedCount;
        if (failedCount > 0 && !opts.suppressWarningToast) {
            const reasonTxt = uploaded._authFailed
                ? 'เซสชันเข้าสู่ระบบ Cloud หมดอายุหรือไม่มีสิทธิ์อัปโหลด กรุณาเข้าสู่ระบบใหม่'
                : 'สัญญาณขัดข้องหรือเกิน 15 วินาที';
            notify(`อัปโหลดไฟล์แนบไม่สำเร็จ ${failedCount} ไฟล์ (${reasonTxt})`, 'warning');
        }
        return uploaded;
    }

    // --------------------------------------------------------------------------
    // Employee Directory Management (PERF: memoized normalization + O(1) indexed cache)
    // --------------------------------------------------------------------------
    const _normPersonNameCache = new Map();
    let _empDirCacheKey = '';
    let _empDirCache = null;

    function normalizePersonName(name) {
        const key = String(name || '');
        if (!key) return '';
        let cached = _normPersonNameCache.get(key);
        if (cached !== undefined) return cached;
        cached = key
            .replace(/\(.*?\)/g, '')
            .replace(/^(นาย|นางสาว|นาง|น\.ส\.|ว่าที่\s*ร\.ต\.|ดร\.)\s*/g, '')
            .replace(/\s+/g, '')
            .toLowerCase();
        if (_normPersonNameCache.size > 4000) _normPersonNameCache.clear();
        _normPersonNameCache.set(key, cached);
        return cached;
    }

    function _getEmployeesDirectoryBundle() {
        const csLen = customStaff.length;
        const repLen = allReports.length;
        const cacheKey = `${csLen}|${csLen ? (customStaff[csLen - 1]?.id || '') : ''}|${repLen}|${repLen ? (allReports[0]?.id || '') : ''}|${repLen ? (allReports[repLen - 1]?.id || '') : ''}`;
        if (_empDirCache && _empDirCacheKey === cacheKey) {
            return _empDirCache;
        }

        const list = CORE_EMPLOYEES.map(e => ({ ...e }));
        const byId = new Map();
        const byCode = new Map();
        const byEmail = new Map();
        const byNormName = new Map();

        const indexEntry = (e) => {
            if (!e) return;
            if (e.id) byId.set(String(e.id), e);
            if (e.supabaseId) byId.set(String(e.supabaseId), e);
            if (e.empCode) byCode.set(String(e.empCode), e);
            if (Array.isArray(e.legacyIds)) {
                for (let i = 0; i < e.legacyIds.length; i++) {
                    if (e.legacyIds[i]) byId.set(String(e.legacyIds[i]), e);
                }
            }
            if (Array.isArray(e.emails)) {
                for (let i = 0; i < e.emails.length; i++) {
                    const em = String(e.emails[i] || '').toLowerCase();
                    if (em) {
                        byEmail.set(em, e);
                        if (!byId.has(em)) byId.set(em, e);
                    }
                }
            }
            const nn = normalizePersonName(e.name);
            if (nn) {
                e._normName = nn;
                if (!byNormName.has(nn)) byNormName.set(nn, e);
            }
        };

        for (let i = 0; i < list.length; i++) indexEntry(list[i]);

        for (let i = 0; i < csLen; i++) {
            const cs = customStaff[i];
            if (!cs || !cs.id) continue;
            const csNorm = normalizePersonName(cs.name);
            const exists = byId.get(String(cs.id)) ||
                (cs.empCode ? byCode.get(String(cs.empCode)) : null) ||
                (csNorm ? byNormName.get(csNorm) : null);
            if (exists) {
                if (cs.empCode && !exists.empCode) exists.empCode = cs.empCode;
                if (cs.position) exists.position = cs.position;
                if (cs.roleTitle) exists.roleTitle = cs.roleTitle;
                indexEntry(exists);
            } else {
                const entry = {
                    id: cs.id,
                    supabaseId: cs.supabaseId || cs.id,
                    empCode: cs.empCode || '',
                    name: cs.name || 'พนักงาน กฟภ.',
                    position: cs.position || 'ผจส.กรย.(ก3)',
                    roleTitle: cs.roleTitle || 'พนักงานสังกัด ผจส.กรย.(ก3)',
                    initials: cs.initials || makeInitials(cs.name),
                    emails: Array.isArray(cs.emails) ? cs.emails : (cs.email ? [cs.email] : []),
                    isCustom: true
                };
                list.push(entry);
                indexEntry(entry);
            }
        }

        // Auto-discover any reporter present in allReports so Admin always sees every employee's card
        for (let i = 0; i < repLen; i++) {
            const r = allReports[i];
            if (!r) continue;
            const notesStr = String(r.notes || '');
            if (!notesStr.includes('[EMP_')) continue;
            const mCode = notesStr.match(/\[EMP_CODE:([^\]]*)\]/);
            const mName = notesStr.match(/\[EMP_NAME:([^\]]+)\]/);
            const code = mCode && mCode[1] ? mCode[1].trim() : '';
            const name = mName && mName[1] ? mName[1].trim() : '';
            const rawEmpId = String(r.employee_id || '').trim();
            if (!code && !name) continue;
            const normN = name ? normalizePersonName(name) : '';
            const found = (rawEmpId ? byId.get(rawEmpId) : null) ||
                (code ? byCode.get(code) : null) ||
                (normN ? byNormName.get(normN) : null);
            if (!found && name) {
                const newId = rawEmpId || (code ? `emp_${code}` : `emp_${normN}`);
                const entry = {
                    id: newId,
                    supabaseId: newId,
                    empCode: code,
                    name,
                    position: 'ผจส.กรย.(ก3)',
                    roleTitle: 'พนักงานสังกัด ผจส.กรย.(ก3)',
                    initials: makeInitials(name),
                    emails: [],
                    isCustom: true
                };
                list.push(entry);
                indexEntry(entry);
            }
        }

        _empDirCacheKey = cacheKey;
        _empDirCache = { list, byId, byCode, byEmail, byNormName };
        return _empDirCache;
    }

    function getEmployeesDirectory() {
        return _getEmployeesDirectoryBundle().list.map(e => ({ ...e }));
    }

    function makeInitials(name) {
        const clean = String(name || '').replace(/^(นาย|นางสาว|นาง|น\.ส\.)\s*/, '').trim();
        if (!clean) return 'กฟ';
        const parts = clean.split(/\s+/);
        if (parts.length >= 2) return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
        return clean.slice(0, 2).toUpperCase();
    }

    function resolveEmployee(rawIdOrObj, notesHint = '') {
        if (!rawIdOrObj && !notesHint) return null;
        const { list: dir, byId, byCode, byEmail, byNormName } = _getEmployeesDirectoryBundle();

        const rawId = typeof rawIdOrObj === 'string' ? rawIdOrObj.trim() : String(rawIdOrObj?.id || rawIdOrObj?.employee_id || '').trim();
        if (rawId) {
            const direct = byId.get(rawId) || byCode.get(rawId) || byEmail.get(rawId.toLowerCase());
            if (direct) return direct;
        }

        if (notesHint && String(notesHint).includes('[EMP_')) {
            const mCode = String(notesHint).match(/\[EMP_CODE:([^\]]+)\]/);
            if (mCode && mCode[1]) {
                const byC = byCode.get(mCode[1].trim());
                if (byC) return byC;
            }
            const mName = String(notesHint).match(/\[EMP_NAME:([^\]]+)\]/);
            if (mName && mName[1]) {
                const normTarget = normalizePersonName(mName[1]);
                const byN = byNormName.get(normTarget);
                if (byN) return byN;
            }
        }

        if (typeof rawIdOrObj === 'object' && rawIdOrObj) {
            const code = String(rawIdOrObj.empId || rawIdOrObj.employee_id || '').trim();
            const email = String(rawIdOrObj.email || '').trim().toLowerCase();
            const normName = normalizePersonName(rawIdOrObj.name || '');

            if (code) {
                const byC = byCode.get(code);
                if (byC) return byC;
            }
            if (email) {
                const byEm = byEmail.get(email);
                if (byEm) return byEm;
            }
            if (normName && normName.length >= 3) {
                const exact = byNormName.get(normName);
                if (exact) return exact;
                for (let i = 0; i < dir.length; i++) {
                    const en = dir[i]._normName || normalizePersonName(dir[i].name);
                    if (en && (en.includes(normName) || normName.includes(en))) return dir[i];
                }
            }
        }

        return null;
    }

    function getCurrentLoggedEmployee() {
        const info = (typeof window.getCurrentUserInfo === 'function') ? (window.getCurrentUserInfo() || {}) : {};
        const code = String(info.employee_id || window.currentUserEmpId || '').trim();
        const email = String(info.email || window.currentUserEmail || '').trim().toLowerCase();
        const rawName = String(info.name || window.currentUserName || '').replace(/\s*\(.*?\)\s*$/, '').trim();
        const pos = String(info.position || window.currentUserPosition || 'ผจส.กรย.(ก3)').trim();

        const matched = resolveEmployee({
            empId: code,
            email: email,
            name: rawName
        });
        if (matched) return matched;

        // Admin fallback
        if (isAdminRole()) return CORE_EMPLOYEES[0];

        // Editor not yet in CORE_EMPLOYEES/customStaff: return dedicated personal identity (never fallback to Admin!)
        const slug = code || (email ? email.split('@')[0].replace(/[^a-z0-9]/gi, '_') : 'self');
        const displayName = (rawName && !/Editor|Viewer|ผู้ตรวจงาน/i.test(rawName))
            ? rawName
            : (email ? `พนักงาน (${email.split('@')[0]})` : 'พนักงานผู้ปฏิบัติงาน');
        return {
            id: `emp_${slug}`,
            supabaseId: `emp_${slug}`,
            empCode: code,
            name: displayName,
            position: pos || 'ผจส.กรย.(ก3)',
            roleTitle: pos || 'ผู้ควบคุมงาน (Editor)',
            initials: makeInitials(displayName),
            emails: email ? [email] : [],
            isCustom: true
        };
    }

    function isApprovedWork(r) {
        return (r?.status || 'approved') === 'approved';
    }

    function isReportOwnedBy(r, emp) {
        if (!r || !emp) return false;
        const resolved = resolveEmployee(r.employee_id, r.notes);
        if (resolved && resolved.id === emp.id) return true;
        if (String(r.employee_id || '') === String(emp.id)) return true;
        if (emp.empCode && String(r.notes || '').includes(`[EMP_CODE:${emp.empCode}]`)) return true;
        return false;
    }

    function isReportVisibleToCurrentUser(r) {
        if (!canAccessEmpWork()) return false;
        if (isAdminRole()) return true;
        return isReportOwnedBy(r, getCurrentLoggedEmployee());
    }

    function canModifyReport(r) {
        if (!canAccessEmpWork() || !r) return false;
        if (isAdminRole()) return true;
        return isReportOwnedBy(r, getCurrentLoggedEmployee());
    }

    function getVisibleEmployeesDirectory() {
        if (isAdminRole()) return getEmployeesDirectory();
        return [getCurrentLoggedEmployee()];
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
        const fallbackYear = String(new Date().getFullYear() + 543);
        if (!dateStr) return { yearBe: fallbackYear, quarter: 'Q1' };
        const iso = (typeof window.parseDateToISO === 'function' ? window.parseDateToISO(dateStr) : '') || String(dateStr);
        const parts = String(iso).split('-');
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) || 1;
        if (isNaN(y)) return { yearBe: fallbackYear, quarter: 'Q1' };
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
        if (!sb) return { cloudSaved: false, error: 'no_client' };
        if (typeof window.ensureCloudAuthSession === 'function') {
            const authRes = await window.ensureCloudAuthSession();
            if (!authRes.hasSession) {
                return { cloudSaved: false, authFailed: true, error: 'เซสชันเข้าสู่ระบบ Cloud หมดอายุ' };
            }
        }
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
            const { error } = await sb.from(getMainTableName()).upsert({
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
            if (error) {
                console.warn('[EmployeeWork] Persist meta row RLS/error:', error.message || error);
                return { cloudSaved: false, error: error.message || String(error) };
            }
            return { cloudSaved: true };
        } catch (err) {
            console.warn('[EmployeeWork] Persist meta row warning:', err);
            return { cloudSaved: false, error: err?.message || String(err) };
        }
    }

    async function persistReportShard(shardId) {
        saveToLocalCache();
        const sb = initSupabase();
        if (!sb || !shardId) return { cloudSaved: false, error: 'no_client' };
        if (typeof window.ensureCloudAuthSession === 'function') {
            const authRes = await window.ensureCloudAuthSession();
            if (!authRes.hasSession) {
                return {
                    cloudSaved: false,
                    authFailed: true,
                    error: 'เซสชันเข้าสู่ระบบ Cloud หมดอายุหรือยังไม่ได้เข้าสู่ระบบ กรุณากดเข้าสู่ระบบใหม่อีกครั้ง'
                };
            }
        }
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

            const { error } = await sb.from(getMainTableName()).upsert({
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
            if (error) {
                const msg = (typeof window.formatCloudSaveErrorThai === 'function')
                    ? window.formatCloudSaveErrorThai(error)
                    : (error.message || String(error));
                console.warn('[EmployeeWork] Persist shard error:', error.message || error);
                return { cloudSaved: false, error: msg };
            }
            return { cloudSaved: true };
        } catch (err) {
            const msg = (typeof window.formatCloudSaveErrorThai === 'function')
                ? window.formatCloudSaveErrorThai(err)
                : (err?.message || String(err));
            console.warn('[EmployeeWork] Persist shard warning:', err);
            return { cloudSaved: false, error: msg };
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

    function getCurrentAuthSignature() {
        const role = String(window.currentRole || window.authenticatedRole || 'viewer').toLowerCase();
        const email = String(window.currentUserEmail || window.currentUser?.email || '').toLowerCase();
        const uid = String(window.currentUser?.id || '');
        const hasSess = Boolean(window._pctsHasSupabaseSession);
        return `${role}|${uid}|${email}|${hasSess ? '1' : '0'}`;
    }

    function makeDeterministicSyncId(str) {
        let h = 2166136261;
        const s = String(str || '');
        for (let i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return 'pcts_auto_drv_' + (h >>> 0).toString(36);
    }

    // Non-destructively hydrate any field inspection reports from live window.projects gallery not yet present in allReports
    let _lastHydrateSig = '';
    function hydrateDerivedReportsFromLiveProjects() {
        const projs = Array.isArray(window.projects) ? window.projects : [];
        if (!projs.length) return 0;

        // Fast signature skip when neither live galleries nor report list changed
        let totalGal = 0;
        for (let i = 0; i < projs.length; i++) {
            const g = projs[i]?.gallery;
            if (Array.isArray(g)) totalGal += g.length;
        }
        const sig = `${projs.length}:${totalGal}:${allReports.length}:${customStaff.length}:${deletedReportIds.size}`;
        if (sig === _lastHydrateSig) return 0;

        // Pre-index existing reports once in O(R) instead of scanning inside inner loop O(G * R^2)
        const existingIds = new Set();
        const existingSyncTags = new Set();
        const manualByEmpDate = new Map();
        for (let i = 0; i < allReports.length; i++) {
            const r = allReports[i];
            if (!r) continue;
            if (r.id) existingIds.add(r.id);
            const notesStr = String(r.notes || '');
            const mSync = notesStr.match(/\[PCTS_SYNC:[^\]]+\]/);
            if (mSync) existingSyncTags.add(mSync[0]);
            const rEmp = resolveEmployee(r.employee_id, notesStr);
            const rDate = String(r.work_date || '').slice(0, 10);
            if (rEmp && rDate) {
                const mdKey = `${rEmp.id}|${rDate}`;
                let arr = manualByEmpDate.get(mdKey);
                if (!arr) { arr = []; manualByEmpDate.set(mdKey, arr); }
                arr.push(String((r.title || '') + ' ' + (r.location || '')));
            }
        }

        const toAdd = [];

        for (const p of projs) {
            const gal = Array.isArray(p?.gallery) ? p.gallery : [];
            if (!gal.length) continue;
            const groups = new Map();

            for (let gi = 0; gi < gal.length; gi++) {
                const g = gal[gi];
                if (!g || !g.date) continue;
                let empId = g.uploaderEmpId || '';
                let empName = g.uploaderName || '';
                const rawDesc = String(g.desc || '');
                let cleanDesc = rawDesc.trim();
                if (cleanDesc.includes('ผู้ตรวจ:')) {
                    const m = cleanDesc.match(/\[\s*ผู้ตรวจ:\s*([^|\]]*?)(?:\|\s*รหัส:\s*([^|\]]*?))?(?:\|\s*ตำแหน่ง:\s*([^\]]*?))?\]\s*$/);
                    if (m) {
                        cleanDesc = cleanDesc.slice(0, m.index).trim();
                        empName = empName || (m[1] || '').trim();
                        empId = empId || (m[2] || '').trim();
                    }
                }
                const emp = resolveEmployee({ empId, name: empName }, rawDesc);
                if (!emp) continue;

                const gKey = `${emp.id}|${g.date}|${p.id}|${g.taskId || g.taskName || 'general'}`;
                let bucket = groups.get(gKey);
                if (!bucket) {
                    bucket = {
                        emp,
                        date: String(g.date).slice(0, 10),
                        taskName: g.taskName || 'งานก่อสร้าง',
                        descs: new Set(),
                        atts: []
                    };
                    groups.set(gKey, bucket);
                }
                if (cleanDesc) bucket.descs.add(cleanDesc);
                const rawUrl = String(g.url || '');
                if (rawUrl && (rawUrl.startsWith('http') || rawUrl.startsWith('data:image/') || rawUrl.startsWith('assets/'))) {
                    bucket.atts.push({
                        id: 'att_' + bucket.atts.length,
                        url: rawUrl,
                        name: `ภาพหน้างาน_${bucket.date}_${bucket.atts.length + 1}.jpg`,
                        type: 'image/jpeg',
                        fileCategory: 'image'
                    });
                }
            }

            const normProj = String(p.name || '').replace(/สถานีไฟฟ้า|\(ชั่วคราว\)|\s+/g, '');
            const normProjPrefix = normProj ? normProj.slice(0, 6) : '';

            for (const [gKey, b] of groups.entries()) {
                const detId = makeDeterministicSyncId(gKey);
                if (deletedReportIds.has(detId) || existingIds.has(detId)) continue;
                const syncTag = `[PCTS_SYNC:${gKey}]`;
                if (existingSyncTags.has(syncTag)) continue;

                if (normProjPrefix) {
                    const existingTexts = manualByEmpDate.get(`${b.emp.id}|${b.date}`);
                    if (existingTexts && existingTexts.some(txt => txt.includes(normProjPrefix))) continue;
                }

                const isoStamp = `${b.date}T09:00:00.000Z`;
                existingIds.add(detId);
                existingSyncTags.add(syncTag);
                toAdd.push({
                    id: detId,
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
                    approved_at: isoStamp,
                    created_at: isoStamp,
                    updated_at: isoStamp
                });
            }
        }

        if (toAdd.length > 0) {
            allReports.push(...toAdd);
        }
        _lastHydrateSig = `${projs.length}:${totalGal}:${allReports.length}:${customStaff.length}:${deletedReportIds.size}`;
        return toAdd.length;
    }

    function bindAuthSessionListener() {
        if (authListenerBound) return;
        const sb = initSupabase();
        if (!sb || !sb.auth || typeof sb.auth.onAuthStateChange !== 'function') return;
        authListenerBound = true;
        try {
            sb.auth.onAuthStateChange((event, session) => {
                if (session && (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED')) {
                    setTimeout(() => {
                        if (canAccessEmpWork()) {
                            fetchCloudData(true);
                        }
                    }, 180);
                }
            });
        } catch (_) { }
    }

    async function fetchCloudData(force = false) {
        const curSig = getCurrentAuthSignature();
        if (loadingPromise && !force) return loadingPromise;
        if (!force && lastAuthFetchKey === curSig && allReports.length > 0) {
            hydrateDerivedReportsFromLiveProjects();
            updateSidebarBadge();
            return Promise.resolve();
        }
        const activeRun = (async () => {
            loadFromLocalCache();
            hydrateDerivedReportsFromLiveProjects();
            const sb = initSupabase();
            if (!sb) {
                updateSyncBadge(false);
                updateSidebarBadge();
                return;
            }
            bindAuthSessionListener();
            setupRealtimeSubscription();
            try {
                const { data: rows, error } = await sb
                    .from(getMainTableName())
                    .select('id, data, updated_at')
                    .like('id', 'empw_%');

                if (!error && Array.isArray(rows)) {
                    lastAuthFetchKey = getCurrentAuthSignature();
                }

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

                    if (loadedReports.length > 0) {
                        allReports = loadedReports;
                    }
                    hydrateDerivedReportsFromLiveProjects();
                    saveToLocalCache();
                } else {
                    hydrateDerivedReportsFromLiveProjects();
                }

                updateSyncBadge(!error);
            } catch (err) {
                console.warn('[EmployeeWork] Fetch unified cloud error:', err);
                hydrateDerivedReportsFromLiveProjects();
                updateSyncBadge(false);
            } finally {
                if (loadingPromise === activeRun) {
                    loadingPromise = null;
                }
                updateSidebarBadge();
                if (el('employee-work-view')?.classList.contains('active')) {
                    renderAll();
                }
            }
        })();
        loadingPromise = activeRun;
        return activeRun;
    }

    function updateSyncBadge(online) {
        const pill = el('empwSyncText');
        if (!pill) return;
        const visible = allReports.filter(isReportVisibleToCurrentUser);
        const approvedList = visible.filter(isApprovedWork);
        const pendingCnt = visible.filter(r => r.status === 'pending').length;
        const totPhotos = approvedList.reduce((acc, r) => acc + countPhotosInReport(r), 0);
        const pendingSuffix = pendingCnt > 0 ? ` • รออนุมัติ ${pendingCnt}` : '';
        pill.textContent = online
            ? `${isAdminRole() ? 'Supabase หลัก' : 'ผลงานของฉัน'} (${approvedList.length} ผลงาน • ${totPhotos} รูป${pendingSuffix})`
            : `โหมดออฟไลน์ (${approvedList.length} ผลงาน${pendingSuffix})`;
    }

    function updateSidebarBadge() {
        const badge = el('badgeEmpWorkCount');
        const pendingBadge = el('badgeEmpWorkPending');
        const mobileDot = el('mobileEmpWorkPendingDot');
        const yr = state.selectedYear;

        if (badge) {
            const visibleApproved = allReports.filter(r => isReportVisibleToCurrentUser(r) && isApprovedWork(r));
            const count = (yr && yr !== 'all')
                ? visibleApproved.filter(r => getDateYearBeAndQuarter(r.work_date).yearBe === yr).length
                : visibleApproved.length;
            const displayCount = canAccessEmpWork() ? String(count) : '🔒';
            badge.textContent = displayCount;
            const quickEmpBadge = el('quickModBadgeEmpWork');
            if (quickEmpBadge) quickEmpBadge.textContent = displayCount;
        }

        // Separate Amber Pending-Approval / Red Rejected Badge on Sidebar & Mobile Nav
        if (!canAccessEmpWork()) {
            if (pendingBadge) pendingBadge.style.display = 'none';
            if (mobileDot) mobileDot.style.display = 'none';
            return;
        }

        if (isAdminRole()) {
            const pendingAll = allReports.filter(r => r.status === 'pending').length;
            if (pendingBadge) {
                if (pendingAll > 0) {
                    pendingBadge.textContent = `รอ ${pendingAll}`;
                    pendingBadge.className = 'sidebar-pending-badge';
                    pendingBadge.title = `มีรายงานผลงานรออนุมัติ ${pendingAll} รายการ (คลิกเพื่อตรวจสอบและอนุมัติทันที)`;
                    pendingBadge.style.display = 'inline-flex';
                } else {
                    pendingBadge.style.display = 'none';
                }
            }
            if (mobileDot) {
                if (pendingAll > 0) {
                    mobileDot.textContent = pendingAll > 99 ? '99+' : String(pendingAll);
                    mobileDot.style.display = 'inline-flex';
                } else {
                    mobileDot.style.display = 'none';
                }
            }
        } else {
            const myReports = allReports.filter(isReportVisibleToCurrentUser);
            const myRejected = myReports.filter(r => r.status === 'rejected').length;
            const myPending = myReports.filter(r => r.status === 'pending').length;
            if (pendingBadge) {
                if (myRejected > 0) {
                    pendingBadge.textContent = `แก้ไข ${myRejected}`;
                    pendingBadge.className = 'sidebar-pending-badge is-rejected';
                    pendingBadge.title = `มีรายการส่งกลับให้แก้ไข ${myRejected} รายการ`;
                    pendingBadge.style.display = 'inline-flex';
                } else if (myPending > 0) {
                    pendingBadge.textContent = `รอ ${myPending}`;
                    pendingBadge.className = 'sidebar-pending-badge';
                    pendingBadge.title = `รอ Admin อนุมัติ ${myPending} รายการ`;
                    pendingBadge.style.display = 'inline-flex';
                } else {
                    pendingBadge.style.display = 'none';
                }
            }
            if (mobileDot) {
                if (myRejected > 0) {
                    mobileDot.textContent = String(myRejected);
                    mobileDot.style.display = 'inline-flex';
                } else {
                    mobileDot.style.display = 'none';
                }
            }
        }
    }

    // --------------------------------------------------------------------------
    // Filtering & Aggregation
    // --------------------------------------------------------------------------
    function getScopedReports() {
        return allReports.filter(r => {
            if (!isReportVisibleToCurrentUser(r)) return false;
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
        const isAdmin = isAdminRole();
        const dir = getVisibleEmployeesDirectory();
        const me = getCurrentLoggedEmployee();

        const filterSel = el('empwFilterEmployee');
        if (filterSel) {
            if (isAdmin) {
                filterSel.style.display = '';
                const prev = state.filterEmp;
                filterSel.innerHTML = `<option value="all">พนักงานทั้งหมด (${dir.length} ท่าน)</option>` +
                    dir.map(e => `<option value="${esc(e.id)}">${esc(e.name)}${e.empCode ? ' (' + esc(e.empCode) + ')' : ''}</option>`).join('');
                filterSel.value = dir.some(e => e.id === prev) ? prev : 'all';
            } else {
                state.filterEmp = me.id;
                filterSel.innerHTML = `<option value="${esc(me.id)}">${esc(me.name)}${me.empCode ? ' (' + esc(me.empCode) + ')' : ''}</option>`;
                filterSel.value = me.id;
                filterSel.style.display = 'none';
            }
        }

        const formEmpSel = el('empwFormEmployee');
        if (formEmpSel) {
            const curVal = formEmpSel.value;
            formEmpSel.innerHTML = dir.map(e =>
                `<option value="${esc(e.id)}">${esc(e.name)} — ${esc(e.position)}${e.empCode ? ' (รหัส ' + esc(e.empCode) + ')' : ''}</option>`
            ).join('');
            if (isAdmin) {
                formEmpSel.disabled = false;
                if (curVal && dir.some(e => e.id === curVal)) formEmpSel.value = curVal;
            } else {
                formEmpSel.value = me.id;
                formEmpSel.disabled = true;
            }
        }
    }

    function populateYearOptions() {
        const sel = el('empwYearSelect');
        if (!sel) return;
        const curYearNum = new Date().getFullYear() + 543;
        const curYearStr = String(curYearNum);
        const nextYearStr = String(curYearNum + 1);
        const years = new Set([nextYearStr, curYearStr, '2570', '2569', '2568']);
        allReports.forEach(r => {
            if (r.work_date) years.add(getDateYearBeAndQuarter(r.work_date).yearBe);
        });
        const sorted = Array.from(years).sort((a, b) => Number(b) - Number(a));
        sel.innerHTML = sorted.map(y => {
            const tags = [];
            if (y === curYearStr) tags.push('ปีปัจจุบัน');
            else if (y === nextYearStr) tags.push('ปีถัดไป');
            if (y === '2569') tags.push('ข้อมูลฐาน');
            const tag = tags.length ? ` (${tags.join(' • ')})` : '';
            return `<option value="${y}">ปี ${y}${tag}</option>`;
        }).join('') + `<option value="all">ทุกปี พ.ศ. (ทั้งหมด)</option>`;
        sel.value = (state.selectedYear === 'all' || years.has(state.selectedYear)) ? state.selectedYear : curYearStr;
    }

    function renderApprovalBanner(scopedAll) {
        const banner = el('empwApprovalBanner');
        if (!banner) return;
        const isAdmin = isAdminRole();
        const pendingList = scopedAll.filter(r => r.status === 'pending');
        const rejectedList = scopedAll.filter(r => r.status === 'rejected');

        if (isAdmin) {
            if (pendingList.length === 0) {
                const allVisibleApproved = allReports.filter(r => isReportVisibleToCurrentUser(r) && isApprovedWork(r));
                if (scopedAll.length === 0 && state.selectedYear !== 'all' && allVisibleApproved.length > 0) {
                    banner.className = 'empw-approval-banner is-editor-info';
                    banner.style.display = 'flex';
                    banner.innerHTML = `
                        <div class="empw-approval-banner-left">
                            <div class="empw-approval-banner-icon"><i class="fa-solid fa-calendar-check"></i></div>
                            <div>
                                <div style="font-weight:700;">ยังไม่มีรายการบันทึกผลงานในปี พ.ศ. ${esc(state.selectedYear)}</div>
                                <div style="font-size:11.5px;color:var(--text-secondary);">พบข้อมูลผลงานที่อนุมัติแล้วในระบบทั้งหมด <strong>${allVisibleApproved.length} รายการ</strong> ในปี พ.ศ. อื่น</div>
                            </div>
                        </div>
                        <div class="empw-approval-banner-actions">
                            <button type="button" class="empw-btn empw-btn-purple empw-btn-xs" onclick="window.EmployeeWork.setYear('all', false)">
                                <i class="fa-solid fa-layer-group"></i> แสดงทุกปี พ.ศ. (${allVisibleApproved.length})
                            </button>
                            <button type="button" class="empw-btn empw-btn-outline empw-btn-xs" onclick="window.EmployeeWork.setYear('2569', false)">
                                ดูปี 2569
                            </button>
                        </div>
                    `;
                    return;
                }
                banner.style.display = 'none';
                banner.innerHTML = '';
                return;
            }
            banner.className = 'empw-approval-banner';
            banner.style.display = 'flex';
            banner.innerHTML = `
                <div class="empw-approval-banner-left">
                    <div class="empw-approval-banner-icon"><i class="fa-solid fa-bell"></i></div>
                    <div>
                        <div style="font-weight:700;">มีรายงานผลงานพนักงานรอการอนุมัติ ${pendingList.length} รายการ</div>
                        <div style="font-size:11.5px;color:var(--text-secondary);">รายการที่รออนุมัติจะยังไม่ถูกนับรวมเป็นผลงานจนกว่า Admin จะกดอนุมัติ</div>
                    </div>
                </div>
                <div class="empw-approval-banner-actions">
                    <button type="button" class="empw-btn empw-btn-outline empw-btn-xs" onclick="window.EmployeeWork.filterByStatus('pending')">
                        <i class="fa-solid fa-magnifying-glass"></i> ตรวจสอบรายการรออนุมัติ
                    </button>
                    <button type="button" class="empw-btn empw-btn-xs" style="background:#059669;color:#ffffff;border:none;" onclick="window.EmployeeWork.approveAllPending()">
                        <i class="fa-solid fa-check-double"></i> อนุมัติทั้งหมด (${pendingList.length})
                    </button>
                </div>
            `;
        } else {
            if (pendingList.length === 0 && rejectedList.length === 0) {
                const myAllApproved = allReports.filter(r => isReportVisibleToCurrentUser(r) && isApprovedWork(r));
                if (scopedAll.length === 0 && state.selectedYear !== 'all' && myAllApproved.length > 0) {
                    banner.className = 'empw-approval-banner is-editor-info';
                    banner.style.display = 'flex';
                    banner.innerHTML = `
                        <div class="empw-approval-banner-left">
                            <div class="empw-approval-banner-icon"><i class="fa-solid fa-calendar-check"></i></div>
                            <div>
                                <div style="font-weight:700;">ยังไม่มีรายการผลงานของคุณในปี พ.ศ. ${esc(state.selectedYear)}</div>
                                <div style="font-size:11.5px;color:var(--text-secondary);">คุณมีผลงานที่อนุมัติแล้วสะสม <strong>${myAllApproved.length} รายการ</strong> ในปี พ.ศ. อื่น</div>
                            </div>
                        </div>
                        <div class="empw-approval-banner-actions">
                            <button type="button" class="empw-btn empw-btn-purple empw-btn-xs" onclick="window.EmployeeWork.setYear('all', false)">
                                <i class="fa-solid fa-layer-group"></i> ดูผลงานทุกปี (${myAllApproved.length})
                            </button>
                            <button type="button" class="empw-btn empw-btn-outline empw-btn-xs" onclick="window.EmployeeWork.setYear('2569', false)">
                                ดูปี 2569
                            </button>
                        </div>
                    `;
                    return;
                }
                banner.style.display = 'none';
                banner.innerHTML = '';
                return;
            }
            banner.className = 'empw-approval-banner is-editor-info';
            banner.style.display = 'flex';
            const msgParts = [];
            if (pendingList.length > 0) msgParts.push(`รอ Admin อนุมัติ <strong>${pendingList.length} รายการ</strong>`);
            if (rejectedList.length > 0) msgParts.push(`<span style="color:#dc2626;">ส่งกลับให้แก้ไข <strong>${rejectedList.length} รายการ</strong></span>`);
            const targetFilter = rejectedList.length > 0 ? 'rejected' : 'pending';
            banner.innerHTML = `
                <div class="empw-approval-banner-left">
                    <div class="empw-approval-banner-icon"><i class="fa-solid fa-user-clock"></i></div>
                    <div>
                        <div>สถานะรายงานของคุณ: ${msgParts.join(' • ')}</div>
                        <div style="font-size:11.5px;color:var(--text-secondary);">รายการที่รายงานแล้วจะต้องผ่านการอนุมัติจาก Admin ก่อน จึงจะนับรวมในการ์ดผลงานของคุณ</div>
                    </div>
                </div>
                <div class="empw-approval-banner-actions">
                    <button type="button" class="empw-btn empw-btn-outline empw-btn-xs" onclick="window.EmployeeWork.filterByStatus('${targetFilter}')">
                        <i class="fa-solid fa-list-check"></i> ดูรายการของฉัน
                    </button>
                </div>
            `;
        }
    }

    function renderKPIsAndBadges() {
        const scopedAll = getScopedReports();
        // Official work performance counts ONLY approved items!
        const approved = scopedAll.filter(isApprovedWork);
        const pendingCnt = scopedAll.filter(r => r.status === 'pending').length;
        const isAdmin = isAdminRole();

        const total = approved.length;
        const photoTotal = approved.reduce((acc, r) => acc + countPhotosInReport(r), 0);
        const autoCnt = approved.filter(isAutoSyncedReport).length;

        const cTrans = approved.filter(r => normalizeCategoryValue(r.category) === 'transmission_line').length;
        const cSub = approved.filter(r => normalizeCategoryValue(r.category) === 'substation').length;
        const cPermit = approved.filter(r => normalizeCategoryValue(r.category) === 'permit').length;
        const cMeet = approved.filter(r => normalizeCategoryValue(r.category) === 'meeting').length;
        const cOther = approved.filter(r => normalizeCategoryValue(r.category) === 'other').length;

        const transPct = total > 0 ? Math.round((cTrans / total) * 100) : 0;
        const subPct = total > 0 ? Math.round((cSub / total) * 100) : 0;

        if (el('empwKpiTotalLabel')) {
            el('empwKpiTotalLabel').textContent = isAdmin ? 'ผลงานที่อนุมัติแล้ว (ทั้งแผนก)' : 'ผลงานของฉัน (อนุมัติแล้ว)';
        }
        if (el('empwKpiTotal')) el('empwKpiTotal').textContent = `${total} รายการ`;
        if (el('empwKpiTotalSub')) {
            const pendTxt = pendingCnt > 0 ? `⏳ รออนุมัติ ${pendingCnt} รายการ • ` : '';
            const staffTxt = isAdmin ? ` • พนักงาน ${getVisibleEmployeesDirectory().length} ท่าน` : '';
            const autoTxt = autoCnt > 0 ? ` • ซิงค์ PCTS ${autoCnt}` : '';
            el('empwKpiTotalSub').textContent = `${pendTxt}รูปภาพแนบ ${photoTotal} รูป${staffTxt}${autoTxt}`;
        }

        if (el('empwKpiField')) el('empwKpiField').textContent = `${cTrans} รายการ`;
        if (el('empwKpiFieldSub')) el('empwKpiFieldSub').textContent = `คิดเป็น ${transPct}% ของผลงานที่อนุมัติ`;

        if (el('empwKpiSubstation')) el('empwKpiSubstation').textContent = `${cSub} รายการ`;
        if (el('empwKpiSubstationSub')) el('empwKpiSubstationSub').textContent = `คิดเป็น ${subPct}% ของผลงานที่อนุมัติ`;

        if (el('empwKpiSupport')) el('empwKpiSupport').textContent = `${cPermit + cMeet + cOther} รายการ`;
        if (el('empwKpiSupportSub')) el('empwKpiSupportSub').textContent = `ขออนุญาต ${cPermit} | ประชุม ${cMeet} | อื่นๆ ${cOther}`;

        if (el('empwTabCountLogs')) el('empwTabCountLogs').textContent = scopedAll.length;
        renderApprovalBanner(scopedAll);
        updateSidebarBadge();
    }

    function renderSummaryTab() {
        const isAdmin = isAdminRole();
        const dir = getVisibleEmployeesDirectory();
        const scopedAll = getScopedReports();

        // Toggle Admin-only toolbar & update section headings for Editor vs Admin
        if (el('empwAdminSummaryTools')) {
            el('empwAdminSummaryTools').style.display = isAdmin ? 'flex' : 'none';
        }
        if (el('empwCardsSectionTitle')) {
            el('empwCardsSectionTitle').innerHTML = isAdmin
                ? `<i class="fa-solid fa-users" style="color: #742c81;"></i> การ์ดสรุปผลงานพนักงานสังกัด ผจส.กรย.(ก3)`
                : `<i class="fa-solid fa-id-card-clip" style="color: #742c81;"></i> การ์ดผลงานของคุณ (แสดงเฉพาะข้อมูลของคุณ • นับเฉพาะที่ Admin อนุมัติแล้ว)`;
        }
        if (el('empwSummaryTableTitle')) {
            el('empwSummaryTableTitle').innerHTML = isAdmin
                ? `<i class="fa-solid fa-table" style="color: #742c81;"></i> ส่วนที่ 1: ตารางสรุปภาพรวมผลการปฏิบัติงานที่อนุมัติแล้ว (Executive Summary)`
                : `<i class="fa-solid fa-table" style="color: #742c81;"></i> สรุปผลงานตามประเภทงานของคุณ`;
        }

        const statsByEmp = dir.map((emp, idx) => {
            const mineAll = scopedAll.filter(r => isReportOwnedBy(r, emp));
            const mineApproved = mineAll.filter(isApprovedWork);
            const pending = mineAll.filter(r => r.status === 'pending').length;
            const rejected = mineAll.filter(r => r.status === 'rejected').length;

            const trans = mineApproved.filter(r => normalizeCategoryValue(r.category) === 'transmission_line').length;
            const sub = mineApproved.filter(r => normalizeCategoryValue(r.category) === 'substation').length;
            const permit = mineApproved.filter(r => normalizeCategoryValue(r.category) === 'permit').length;
            const meeting = mineApproved.filter(r => normalizeCategoryValue(r.category) === 'meeting').length;
            const other = mineApproved.length - (trans + sub + permit + meeting);
            const photos = mineApproved.reduce((acc, r) => acc + countPhotosInReport(r), 0);

            return {
                idx: idx + 1,
                emp,
                total: mineApproved.length,
                pending,
                rejected,
                trans,
                sub,
                permit,
                meeting,
                other,
                photos
            };
        });

        // 1. Staff visual cards (Editor sees ONLY their own card; Admin sees all)
        const cardsBox = el('empwStaffCardsGrid');
        if (cardsBox) {
            cardsBox.classList.toggle('single-self-card', !isAdmin);
            cardsBox.innerHTML = statsByEmp.map(s => {
                const photoBadge = s.photos > 0
                    ? `<span class="empw-badge empw-badge-approved"><i class="fa-solid fa-camera"></i> รูปภาพ ${s.photos} ภาพ</span>`
                    : `<span style="color:var(--text-secondary);font-size:11px;"><i class="fa-regular fa-image"></i> ยังไม่มีรูปภาพในผลงานอนุมัติ</span>`;
                const pendingPill = s.pending > 0
                    ? `<button type="button" class="empw-badge empw-badge-pending" style="border:none;cursor:pointer;" onclick="window.EmployeeWork.viewEmployeePending('${esc(s.emp.id)}')" title="คลิกเพื่อดูรายการรออนุมัติ"><i class="fa-solid fa-hourglass-half"></i> รออนุมัติ ${s.pending}</button>`
                    : '';
                const rejectedPill = s.rejected > 0
                    ? `<button type="button" class="empw-badge empw-badge-rejected" style="border:none;cursor:pointer;" onclick="window.EmployeeWork.viewEmployeeRejected('${esc(s.emp.id)}')" title="คลิกเพื่อดูรายการส่งกลับแก้ไข"><i class="fa-solid fa-rotate-left"></i> แก้ไข ${s.rejected}</button>`
                    : '';
                return `
                    <div class="empw-staff-card">
                        <div class="empw-staff-top">
                            <div class="empw-avatar">${esc(s.emp.initials)}</div>
                            <div class="empw-staff-meta">
                                <div class="empw-staff-name">${esc(s.emp.name)}</div>
                                <div class="empw-staff-pos">${esc(s.emp.position)}${s.emp.empCode ? ` • รหัส ${esc(s.emp.empCode)}` : ''}</div>
                            </div>
                            <div class="empw-staff-total" title="นับเฉพาะรายการที่ Admin อนุมัติแล้ว">
                                <strong>${s.total}</strong>
                                <small>ผลงานอนุมัติ</small>
                            </div>
                        </div>
                        <div class="empw-cat-chips">
                            <span class="empw-cat-chip">สายส่ง: <strong>${s.trans}</strong></span>
                            <span class="empw-cat-chip">สถานี: <strong>${s.sub}</strong></span>
                            <span class="empw-cat-chip">ขออนุญาต: <strong>${s.permit}</strong></span>
                            <span class="empw-cat-chip">ประชุม: <strong>${s.meeting}</strong></span>
                            <span class="empw-cat-chip">อื่นๆ: <strong>${s.other}</strong></span>
                        </div>
                        ${(pendingPill || rejectedPill) ? `<div style="display:flex;gap:6px;flex-wrap:wrap;">${pendingPill}${rejectedPill}</div>` : ''}
                        <div class="empw-staff-ftr">
                            ${photoBadge}
                            <div style="display:inline-flex;gap:5px;">
                                <button type="button" class="empw-btn empw-btn-outline empw-btn-xs" onclick="window.EmployeeWork.viewEmployeeLogs('${esc(s.emp.id)}')">
                                    <i class="fa-solid fa-images"></i> ดูรายการทั้งหมด
                                </button>
                                <button type="button" class="empw-btn empw-btn-purple empw-btn-xs" onclick="window.EmployeeWork.printReport('${esc(s.emp.id)}')" title="พิมพ์รายงานสรุปผลงานที่อนุมัติแล้ว">
                                    <i class="fa-solid fa-print"></i> พิมพ์
                                </button>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        }

        // 2. Executive Summary Table
        const tbody = el('empwExecSummaryBody');
        if (tbody) {
            let sumTotal = 0, sumTrans = 0, sumSub = 0, sumPermit = 0, sumMeet = 0, sumOther = 0, sumPending = 0, sumPhotos = 0;
            const rowsHtml = statsByEmp.map(s => {
                sumTotal += s.total;
                sumTrans += s.trans;
                sumSub += s.sub;
                sumPermit += s.permit;
                sumMeet += s.meeting;
                sumOther += s.other;
                sumPending += s.pending;
                sumPhotos += s.photos;

                const pendingCell = s.pending > 0
                    ? `<button type="button" class="empw-badge empw-badge-pending" style="border:none;cursor:pointer;" onclick="window.EmployeeWork.viewEmployeePending('${esc(s.emp.id)}')">${s.pending} รายการ</button>`
                    : '-';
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
                        <td class="num-center">${pendingCell}</td>
                        <td class="num-center">${photoCell}</td>
                        <td class="num-center" style="white-space:nowrap;">
                            <button type="button" class="empw-btn empw-btn-outline empw-btn-xs" onclick="window.EmployeeWork.openAddWorkModal('${esc(s.emp.id)}')">
                                <i class="fa-solid fa-camera"></i> รายงานผลงาน
                            </button>
                            <button type="button" class="empw-btn empw-btn-purple empw-btn-xs" onclick="window.EmployeeWork.printReport('${esc(s.emp.id)}')">
                                <i class="fa-solid fa-print"></i> พิมพ์
                            </button>
                        </td>
                    </tr>
                `;
            }).join('');

            const totalRow = isAdmin ? `
                <tr style="background:rgba(116,44,129,0.07);font-weight:700;">
                    <td colspan="3" style="text-align:right;">รวมทั้งสิ้น (${dir.length} ท่าน):</td>
                    <td class="num-center" style="color:#742c81;font-size:14px;">${sumTotal}</td>
                    <td class="num-center">${sumTrans}</td>
                    <td class="num-center">${sumSub}</td>
                    <td class="num-center">${sumPermit}</td>
                    <td class="num-center">${sumMeet}</td>
                    <td class="num-center">${sumOther}</td>
                    <td class="num-center" style="color:#d97706;">${sumPending > 0 ? sumPending : '-'}</td>
                    <td class="num-center" style="color:#059669;">${sumPhotos} รูป</td>
                    <td></td>
                </tr>
            ` : '';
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
            const rejectNoteHtml = (st === 'rejected' && r.reject_reason)
                ? `<div style="margin-top:5px;padding:5px 8px;border-radius:7px;background:rgba(239,68,68,0.1);color:#b91c1c;font-size:11.5px;"><i class="fa-solid fa-comment-dots"></i> <strong>เหตุผลส่งกลับแก้ไข:</strong> ${esc(r.reject_reason)}</div>`
                : '';

            const isAdmin = isAdminRole();
            const canMod = canModifyReport(r);
            const approveBtn = (isAdmin && st !== 'approved')
                ? `<button type="button" class="empw-btn empw-btn-xs" style="background:#dcfce7;color:#166534;border-color:#86efac;" onclick="window.EmployeeWork.approveReport('${esc(r.id)}')" title="อนุมัติให้นับเป็นผลงาน"><i class="fa-solid fa-check"></i> อนุมัติ</button>`
                : '';
            const rejectBtn = (isAdmin && st === 'pending')
                ? `<button type="button" class="empw-btn empw-btn-outline empw-btn-xs" style="color:#d97706;border-color:#fcd34d;" onclick="window.EmployeeWork.rejectReport('${esc(r.id)}')" title="ส่งกลับให้พนักงานแก้ไขเพิ่มเติม"><i class="fa-solid fa-rotate-left"></i></button>`
                : '';
            const editBtn = canMod
                ? `<button type="button" class="empw-btn empw-btn-outline empw-btn-xs" onclick="window.EmployeeWork.openEditWorkModal('${esc(r.id)}')" title="แก้ไข / เพิ่มรูปภาพ"><i class="fa-solid fa-pen"></i></button>`
                : '';
            const delBtn = canMod
                ? `<button type="button" class="empw-btn empw-btn-outline empw-btn-xs" style="color:#dc2626;" onclick="window.EmployeeWork.deleteReport('${esc(r.id)}')" title="ลบ"><i class="fa-solid fa-trash-can"></i></button>`
                : '';

            return `
                <tr class="empw-log-row status-row-${esc(st)}">
                    <td class="num-center empw-td-idx" data-label="ลำดับ">${i + 1}</td>
                    <td class="empw-td-date" data-label="วันที่ปฏิบัติงาน" style="white-space:nowrap;">
                        <span class="empw-badge empw-badge-q">${quarter}</span>
                        <div class="empw-date-val" style="font-weight:600;margin-top:3px;">${formatThaiShortDate(r.work_date)}</div>
                    </td>
                    <td class="empw-td-emp" data-label="ผู้ปฏิบัติงาน" style="white-space:nowrap;">
                        <strong>${esc(empName)}</strong>
                        ${emp && emp.position ? `<div style="font-size:11px;color:var(--text-secondary);">${esc(emp.position)}</div>` : ''}
                    </td>
                    <td class="empw-td-title" data-label="ชื่องาน / ภารกิจ" style="min-width:190px;">
                        <div style="font-weight:700;">${esc(r.title || '-')}</div>
                        ${autoTagHtml}
                    </td>
                    <td class="empw-td-cat" data-label="ประเภทงาน"><span class="empw-badge ${cat.badgeClass}">${esc(cat.shortLabel)}</span></td>
                    <td class="empw-td-loc" data-label="สถานที่" style="min-width:130px;">${esc(r.location || '-')}</td>
                    <td class="empw-td-detail" data-label="รายละเอียด" style="min-width:250px;max-width:390px;white-space:pre-wrap;word-break:break-word;font-size:12px;">${esc(detailText || '-')}${rejectNoteHtml}${photosHtml}${docsHtml}</td>
                    <td class="num-center empw-td-status" data-label="สถานะ">${statusBadge}</td>
                    <td class="num-center empw-td-actions" data-label="จัดการ" style="white-space:nowrap;">
                        ${approveBtn}
                        ${rejectBtn}
                        ${editBtn}
                        ${delBtn}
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
        if (state.activeTab === 'logs') {
            renderDirectoryTab();
            state._dirtyLogs = false;
            state._dirtySummary = true;
        } else {
            renderSummaryTab();
            state._dirtySummary = false;
            state._dirtyLogs = true;
        }
    }

    // --------------------------------------------------------------------------
    // Modal Photo / File Staging & Preview
    // --------------------------------------------------------------------------
    function revokePreviewUrl(url) {
        if (url && typeof url === 'string' && url.startsWith('blob:') && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
            try { URL.revokeObjectURL(url); } catch (_) { }
        }
    }

    function clearQueuedModalFiles() {
        if (Array.isArray(modalQueuedFiles)) {
            modalQueuedFiles.forEach(q => {
                if (q && q.previewUrl) revokePreviewUrl(q.previewUrl);
            });
        }
        modalQueuedFiles = [];
    }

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
                if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
                    entry.previewUrl = URL.createObjectURL(file);
                } else {
                    const reader = new FileReader();
                    reader.onload = e => {
                        entry.previewUrl = e.target?.result || '';
                        renderModalPhotoPreviewGrid();
                    };
                    reader.readAsDataURL(file);
                }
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
        const target = modalQueuedFiles.find(x => x.id === qId);
        if (target && target.previewUrl) revokePreviewUrl(target.previewUrl);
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
    function syncModalRoleFields() {
        const isAdmin = isAdminRole();
        if (el('empwFormStatusField')) {
            el('empwFormStatusField').style.display = isAdmin ? '' : 'none';
        }
        if (el('empwEditorApprovalNotice')) {
            el('empwEditorApprovalNotice').style.display = isAdmin ? 'none' : 'flex';
        }
    }

    function openAddWorkModal(preselectEmpId = null) {
        if (!canAccessEmpWork()) return;
        populateEmployeeDropdowns();
        syncModalRoleFields();

        modalExistingAtts = [];
        clearQueuedModalFiles();
        renderModalPhotoPreviewGrid();

        el('empwEditId').value = '';
        if (el('empwFormAssignmentId')) el('empwFormAssignmentId').value = '';
        el('empwWorkModalTitle').innerHTML = `<i class="fa-solid fa-camera"></i> บันทึกผลการปฏิบัติงานและรูปภาพ`;

        const isAdmin = isAdminRole();
        const targetEmp = (isAdmin && preselectEmpId)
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
        if (el('empwFormStatus')) el('empwFormStatus').value = isAdmin ? 'approved' : 'pending';
        if (el('empwFormAttachments')) el('empwFormAttachments').value = '';
        if (el('empwCameraInput')) el('empwCameraInput').value = '';

        if (window.PCTSDraftManager && typeof window.PCTSDraftManager.restoreEmpwDraft === 'function') {
            window.PCTSDraftManager.restoreEmpwDraft();
        }

        el('empwWorkModal')?.classList.add('show');
        const mBody = document.querySelector('#empwWorkForm .empw-modal-body');
        if (mBody) mBody.scrollTop = 0;
    }

    function openEditWorkModal(reportId) {
        if (!canAccessEmpWork()) return;
        const r = allReports.find(x => x.id === reportId);
        if (!r) return;
        if (!canModifyReport(r)) {
            notify('คุณสามารถแก้ไขได้เฉพาะรายการผลงานของตัวเองเท่านั้น', 'warning');
            return;
        }
        populateEmployeeDropdowns();
        syncModalRoleFields();

        modalExistingAtts = Array.isArray(r.attachments) ? r.attachments.map(a => ({ ...a })) : [];
        clearQueuedModalFiles();
        renderModalPhotoPreviewGrid();

        el('empwEditId').value = r.id;
        if (el('empwFormAssignmentId')) el('empwFormAssignmentId').value = '';
        el('empwWorkModalTitle').innerHTML = `<i class="fa-solid fa-pen-to-square"></i> แก้ไขผลการปฏิบัติงาน / รูปภาพประกอบ`;

        const isAdmin = isAdminRole();
        const emp = isAdmin ? (resolveEmployee(r.employee_id, r.notes) || getCurrentLoggedEmployee()) : getCurrentLoggedEmployee();
        if (emp && el('empwFormEmployee')) el('empwFormEmployee').value = emp.id;
        if (el('empwFormDate')) el('empwFormDate').value = (r.work_date || '').slice(0, 10);
        if (el('empwFormCategory')) el('empwFormCategory').value = normalizeCategoryValue(r.category);
        if (el('empwFormTitle')) el('empwFormTitle').value = r.title || '';
        if (el('empwFormLocation')) el('empwFormLocation').value = r.location || '';
        if (el('empwFormDescription')) el('empwFormDescription').value = r.description || '';
        if (el('empwFormVehicle')) el('empwFormVehicle').value = cleanDisplayNotes(r.notes);
        if (el('empwFormStatus')) el('empwFormStatus').value = isAdmin ? (r.status || 'approved') : 'pending';
        if (el('empwFormAttachments')) el('empwFormAttachments').value = '';
        if (el('empwCameraInput')) el('empwCameraInput').value = '';

        if (window.PCTSDraftManager && typeof window.PCTSDraftManager.hideEmpwBanner === 'function') {
            window.PCTSDraftManager.hideEmpwBanner();
        }

        el('empwWorkModal')?.classList.add('show');
        const mBody = document.querySelector('#empwWorkForm .empw-modal-body');
        if (mBody) mBody.scrollTop = 0;
    }

    async function saveWorkFromModal(e) {
        if (e) e.preventDefault();
        if (!canAccessEmpWork()) return;

        const isAdmin = isAdminRole();
        const editId = el('empwEditId')?.value.trim();
        const existing = editId ? allReports.find(x => x.id === editId) : null;
        if (existing && !canModifyReport(existing)) {
            notify('ไม่อนุญาตให้แก้ไขรายการผลงานของพนักงานท่านอื่น', 'error');
            return;
        }

        const empIdSel = el('empwFormEmployee')?.value;
        const workDate = el('empwFormDate')?.value;
        const category = normalizeCategoryValue(el('empwFormCategory')?.value || 'other');
        const title = el('empwFormTitle')?.value.trim();
        const location = el('empwFormLocation')?.value.trim() || '-';
        const description = el('empwFormDescription')?.value.trim();
        const extraNotes = el('empwFormVehicle')?.value.trim() || '';
        // Editor submissions MUST require Admin approval first ('pending') before counting as work performance
        const status = isAdmin ? (el('empwFormStatus')?.value || 'approved') : 'pending';

        if (!workDate || !title) {
            notify('กรุณาระบุวันที่ปฏิบัติงาน และชื่องาน/ภารกิจ', 'warning');
            return;
        }

        const submitBtn = document.querySelector('#empwWorkForm button[type="submit"]');
        const hdrSubmitBtn = document.querySelector('button[type="submit"][form="empwWorkForm"]');
        const origBtnHtml = submitBtn ? submitBtn.innerHTML : '';
        const origHdrHtml = hdrSubmitBtn ? hdrSubmitBtn.innerHTML : '';
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = modalQueuedFiles.length > 0
                ? `<i class="fa-solid fa-spinner fa-spin"></i> กำลังอัปโหลดรูป (${modalQueuedFiles.length} ไฟล์)...`
                : `<i class="fa-solid fa-spinner fa-spin"></i> กำลังบันทึก...`;
        }
        if (hdrSubmitBtn) {
            hdrSubmitBtn.disabled = true;
            hdrSubmitBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> บันทึก...`;
        }

        try {
            let emp = isAdmin
                ? (resolveEmployee(empIdSel) || getCurrentLoggedEmployee())
                : getCurrentLoggedEmployee();

            // Ensure non-core Editor identity is persisted to customStaff so Admin sees their card immediately
            if (emp && emp.isCustom && !customStaff.some(cs => cs.id === emp.id || (emp.empCode && cs.empCode === emp.empCode))) {
                customStaff.push({
                    id: emp.id,
                    supabaseId: emp.supabaseId || emp.id,
                    empCode: emp.empCode || '',
                    name: emp.name,
                    position: emp.position || 'ผจส.กรย.(ก3)',
                    roleTitle: emp.roleTitle || emp.position || 'ผจส.กรย.(ก3)',
                    initials: emp.initials || makeInitials(emp.name),
                    emails: emp.emails || [],
                    isCustom: true
                });
                await persistMetaRow();
            }

            const dbEmpId = emp.id;
            const metaTags = `[EMP_CODE:${emp.empCode || ''}][EMP_NAME:${emp.name}]`;
            const nowIso = new Date().toISOString();

            const preservedSyncTag = (existing && /\[PCTS_SYNC:[^\]]+\]/.test(String(existing.notes || '')))
                ? (String(existing.notes).match(/\[PCTS_SYNC:[^\]]+\]/)?.[0] || '')
                : '';

            const newUploadedAtts = modalQueuedFiles.length > 0
                ? await uploadQueuedAttachments(modalQueuedFiles, workDate, { suppressWarningToast: true })
                : [];
            const attFailedCount = Number(newUploadedAtts._failedCount || 0);
            const attAuthFailed = Boolean(newUploadedAtts._authFailed);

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
                reject_reason: status === 'rejected' ? (existing?.reject_reason || '') : null,
                attachments: [...modalExistingAtts, ...newUploadedAtts],
                approved_by: status === 'approved' ? CORE_EMPLOYEES[0].id : null,
                approved_at: status === 'approved' ? nowIso : null,
                updated_at: nowIso
            };
            if (!existing) payload.created_at = nowIso;

            const oldShard = existing
                ? buildShardId(existing.work_date, (resolveEmployee(existing.employee_id, existing.notes)?.id || existing.employee_id))
                : null;
            const saveRes = await upsertReportRecord(payload);
            const newShard = buildShardId(payload.work_date, dbEmpId);
            if (oldShard && oldShard !== newShard) {
                await persistReportShard(oldShard);
            }

            const { yearBe } = getDateYearBeAndQuarter(workDate);
            if (state.selectedYear !== 'all' && state.selectedYear !== yearBe) {
                state.selectedYear = yearBe;
            }

            clearQueuedModalFiles();
            if (!editId && window.PCTSDraftManager && typeof window.PCTSDraftManager.clearEmpwDraft === 'function') {
                window.PCTSDraftManager.clearEmpwDraft(false);
            }
            el('empwWorkModal')?.classList.remove('show');
            renderAll();
            const cloudOk = Boolean(saveRes && saveRes.cloudSaved);
            updateSyncBadge(cloudOk);

            if (!cloudOk) {
                const reasonTxt = saveRes?.error || 'กรุณาตรวจสอบการเข้าสู่ระบบหรืออินเทอร์เน็ต';
                notify(`⚠️ บันทึกผลงานไว้ในเครื่องแล้ว แต่ซิงค์ Cloud ไม่สำเร็จ: ${reasonTxt}`, 'warning');
            } else if (attFailedCount > 0) {
                const reasonTxt = attAuthFailed
                    ? 'ไม่มีสิทธิ์อัปโหลดหรือเซสชันหมดอายุ'
                    : 'สัญญาณขัดข้องหรือเกิน 15 วินาที';
                notify(`บันทึกข้อมูลผลงานแล้ว แต่อัปโหลดรูป/ไฟล์แนบไม่สำเร็จ ${attFailedCount} ไฟล์ (${reasonTxt})`, 'warning');
            } else if (!isAdmin) {
                notify(editId
                    ? 'อัปเดตรายงานและส่งให้ Admin ตรวจสอบอนุมัติเรียบร้อยแล้ว'
                    : 'ส่งรายงานผลงานเรียบร้อยแล้ว (รอ Admin อนุมัติก่อนนับเป็นผลงาน)');
            } else {
                notify(editId ? 'แก้ไขข้อมูลผลงานและรูปภาพเรียบร้อยแล้ว' : `บันทึกผลงานของ "${emp.name}" เรียบร้อยแล้ว`);
            }

            if (cloudOk && window.PEALineNotifier && typeof window.PEALineNotifier.notifyEmployeeWorkReport === 'function') {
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
            if (hdrSubmitBtn) {
                hdrSubmitBtn.disabled = false;
                hdrSubmitBtn.innerHTML = origHdrHtml;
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
        const persistRes = await persistReportShard(shardId);
        updateSidebarBadge();
        return persistRes;
    }

    async function approveReport(reportId) {
        if (!isAdminRole()) {
            notify('เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถอนุมัติผลงานได้', 'warning');
            return;
        }
        const r = allReports.find(x => x.id === reportId);
        if (!r) return;
        const nowIso = new Date().toISOString();
        r.status = 'approved';
        r.reject_reason = null;
        r.approved_by = getCurrentLoggedEmployee().id;
        r.approved_at = nowIso;
        r.updated_at = nowIso;
        await upsertReportRecord(r);
        renderAll();
        updateSyncBadge(true);
        notify('อนุมัติรายการผลงานเรียบร้อยแล้ว (นับรวมเป็นผลงานทันที)');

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

    async function rejectReport(reportId) {
        if (!isAdminRole()) return;
        const r = allReports.find(x => x.id === reportId);
        if (!r) return;
        const reason = prompt(`ระบุเหตุผลหรือข้อเสนอแนะในการส่งกลับให้แก้ไขสำหรับ:\n"${r.title}"`, r.reject_reason || '');
        if (reason === null) return;
        r.status = 'rejected';
        r.reject_reason = reason.trim() || 'โปรดตรวจสอบและเพิ่มเติมรายละเอียด';
        r.approved_at = null;
        r.updated_at = new Date().toISOString();
        await upsertReportRecord(r);
        renderAll();
        updateSyncBadge(true);
        notify('ส่งกลับรายการให้พนักงานแก้ไขเพิ่มเติมแล้ว', 'warning');

        if (window.PEALineNotifier && typeof window.PEALineNotifier.notifyEmployeeWorkReport === 'function') {
            const rEmp = resolveEmployee(r.employee_id, r.notes);
            window.PEALineNotifier.notifyEmployeeWorkReport(r, {
                action: 'reject',
                reason: r.reject_reason,
                employeeName: rEmp ? rEmp.name : 'พนักงาน ผจส.กรย.(ก3)',
                employeeCode: rEmp ? (rEmp.empCode || '') : '',
                categoryLabel: getCategoryMeta(r.category).label
            });
        }
    }

    async function approveAllPending() {
        if (!isAdminRole()) return;
        const pendingList = getScopedReports().filter(r => r.status === 'pending');
        if (!pendingList.length) {
            notify('ไม่มีรายการรออนุมัติในช่วงเวลาที่เลือก', 'warning');
            return;
        }
        if (!confirm(`ยืนยันอนุมัติรายการผลงานที่รออนุมัติทั้งหมด ${pendingList.length} รายการ เพื่อให้นับเป็นผลงานอย่างเป็นทางการใช่หรือไม่?`)) return;

        const nowIso = new Date().toISOString();
        const adminId = getCurrentLoggedEmployee().id;
        const touchedShards = new Set();
        pendingList.forEach(r => {
            r.status = 'approved';
            r.reject_reason = null;
            r.approved_by = adminId;
            r.approved_at = nowIso;
            r.updated_at = nowIso;
            const emp = resolveEmployee(r.employee_id, r.notes);
            if (emp) r.employee_id = emp.id;
            touchedShards.add(buildShardId(r.work_date, r.employee_id));
        });

        await Promise.all(Array.from(touchedShards).map(sh => persistReportShard(sh)));
        renderAll();
        updateSyncBadge(true);
        notify(`อนุมัติผลงานเรียบร้อยแล้วทั้งสิ้น ${pendingList.length} รายการ`);
    }

    async function deleteReport(reportId) {
        if (!canAccessEmpWork()) return;
        const r = allReports.find(x => x.id === reportId);
        if (!r) return;
        if (!canModifyReport(r)) {
            notify('คุณสามารถลบได้เฉพาะรายการผลงานของตัวเองเท่านั้น', 'error');
            return;
        }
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

    // Staff modal (Admin only)
    function openAddStaffModal() {
        if (!isAdminRole()) {
            notify('เฉพาะ Admin เท่านั้นที่สามารถเพิ่มรายชื่อพนักงานได้', 'warning');
            return;
        }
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
                const autoStatus = isAdminRole() ? 'approved' : 'pending';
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
                    status: autoStatus,
                    attachments: newAtts,
                    approved_by: autoStatus === 'approved' ? CORE_EMPLOYEES[0].id : null,
                    approved_at: autoStatus === 'approved' ? nowIso : null,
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
        if (!isAdminRole()) return;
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
        if (!file || !isAdminRole()) return;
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
                    'สถานะ': isApprovedWork(r) ? 'อนุมัติแล้ว (นับเป็นผลงาน)' : (r.status === 'rejected' ? 'ส่งกลับแก้ไข' : 'รออนุมัติ')
                };
            });

            const wb = window.XLSX.utils.book_new();
            const ws = window.XLSX.utils.json_to_sheet(rows.length ? rows : [{ 'หมายเหตุ': 'ไม่มีข้อมูล' }]);
            ws['!cols'] = [{ wch: 7 }, { wch: 9 }, { wch: 8 }, { wch: 14 }, { wch: 12 }, { wch: 24 }, { wch: 18 }, { wch: 38 }, { wch: 30 }, { wch: 24 }, { wch: 48 }, { wch: 15 }, { wch: 28 }, { wch: 24 }];
            window.XLSX.utils.book_append_sheet(wb, ws, 'ผลงานพนักงาน');
            const suffix = isAdminRole() ? 'ผจส' : (getCurrentLoggedEmployee().empCode || 'ของฉัน');
            window.XLSX.writeFile(wb, `รายงานผลการปฏิบัติงานพนักงาน_${suffix}_${state.selectedYear}.xlsx`);
            notify('ส่งออกไฟล์ Excel ผลงานพนักงานเรียบร้อยแล้ว');
        } catch (err) {
            notify('ส่งออก Excel ไม่สำเร็จ: ' + (err.message || err), 'error');
        }
    }

    // Official PEA A4 Print Report (Prints ONLY Approved Official Works + Scoped to Viewer Role!)
    function printReport(singleEmpId = null) {
        if (!canAccessEmpWork()) return;
        const isAdmin = isAdminRole();
        const dir = getVisibleEmployeesDirectory();
        const targetEmployees = (isAdmin && singleEmpId)
            ? dir.filter(e => e.id === singleEmpId)
            : (isAdmin && state.filterEmp !== 'all' ? dir.filter(e => e.id === state.filterEmp) : dir);
        if (!targetEmployees.length) return;

        // Official Work Performance Report counts ONLY Admin-approved items!
        const scoped = getScopedReports().filter(isApprovedWork);
        if (scoped.length === 0) {
            notify('ยังไม่มีรายการผลงานที่ได้รับการอนุมัติจาก Admin ในช่วงเวลานี้สำหรับพิมพ์รายงาน', 'warning');
            return;
        }
        const curUser = getCurrentLoggedEmployee();
        const todayThai = typeof window.formatDateBE === 'function'
            ? window.formatDateBE(new Date())
            : formatThaiShortDate(new Date().toISOString().slice(0, 10));
        const periodLabel = state.selectedYear === 'all'
            ? 'รวมทุกปี พ.ศ.'
            : `ประจำปี พ.ศ. ${state.selectedYear} (${state.selectedQuarter === 'all' ? 'ไตรมาส 1, ไตรมาส 2, ไตรมาส 3, ไตรมาส 4' : state.selectedQuarter})`;

        const empBlocks = targetEmployees.map((emp, idx) => {
            const logs = scoped
                .filter(r => isReportOwnedBy(r, emp))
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

        const individualSectionsHtml = empBlocks.map((b, blockIdx) => {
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
                <div class="indiv-block ${blockIdx > 0 ? 'indiv-page-break' : ''}">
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
                                <th style="width:34px;">ลำดับ</th>
                                <th style="width:94px;">วันที่ / ไตรมาส</th>
                                <th style="width:155px;">ชื่องาน / ภารกิจ</th>
                                <th style="width:105px;">ประเภทงาน</th>
                                <th style="width:96px;">สถานที่ปฏิบัติงาน</th>
                                <th>รายละเอียดและภาพถ่ายผลการปฏิบัติงาน</th>
                                <th style="width:62px;">สถานะ</th>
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
                    @page { size: A4 portrait; margin: 11mm 11mm 13mm 11mm; }
                    * { box-sizing: border-box; }
                    body { font-family: 'Sarabun', sans-serif; color: #1e293b; margin: 0; font-size: 10.5px; line-height: 1.48; font-variant-numeric: tabular-nums; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                    .pbar { position: fixed; top: 0; left: 0; right: 0; background: linear-gradient(135deg, #742c81, #531b5e); color: #fff; padding: 10px 20px; display: flex; justify-content: space-between; align-items: center; z-index: 999; box-shadow: 0 4px 14px rgba(15,23,42,0.22); }
                    .pbar button { border: none; border-radius: 7px; padding: 6px 14px; font-family: 'Prompt', sans-serif; font-weight: 600; cursor: pointer; margin-left: 6px; font-size: 12px; }
                    .wrap { max-width: 820px; margin: 0 auto; background: #fff; }
                    .hdr { display: flex; align-items: center; gap: 14px; border-bottom: 3px solid #742c81; padding-bottom: 10px; margin-bottom: 12px; }
                    .logo { width: 46px; height: 46px; border-radius: 10px; background: linear-gradient(135deg, #742c81, #4c1d57); color: #fbbf24; display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 800; flex-shrink: 0; }
                    .hdr h1 { font-family: 'Prompt', sans-serif; font-size: 15.5px; margin: 2px 0; color: #0f172a; line-height: 1.3; }
                    .hdr .org { font-size: 11px; color: #742c81; font-weight: 700; }
                    .period-pill { display: inline-block; border: 1px solid #a855f7; background: #faf5ff; color: #6b21a8; border-radius: 999px; padding: 2px 10px; font-size: 10px; font-weight: 700; margin-top: 3px; }
                    .meta-strip { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 7px 12px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; font-size: 10px; }
                    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; page-break-inside: avoid; break-inside: avoid; }
                    .kpi { border: 1px solid #cbd5e1; border-top: 3px solid #742c81; border-radius: 8px; padding: 8px 10px; text-align: center; background: #fcfaff; }
                    .kpi strong { display: block; font-family: 'Prompt', sans-serif; font-size: 16px; color: #742c81; margin: 2px 0; }
                    .sec-title { font-family: 'Prompt', sans-serif; font-size: 12.5px; font-weight: 700; color: #742c81; margin: 14px 0 8px 0; padding-bottom: 5px; border-bottom: 2px solid #742c81; page-break-after: avoid; break-after: avoid; }
                    .sec2-start { page-break-before: always; break-before: page; }
                    .ptbl { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 9.8px; }
                    .ptbl thead { display: table-header-group; }
                    .ptbl th, .ptbl td { border: 1px solid #cbd5e1; padding: 5.5px 6px; vertical-align: top; word-break: break-word; }
                    .ptbl th { background: #742c81; color: #ffffff; font-family: 'Prompt', sans-serif; font-weight: 600; text-align: center; font-size: 9.6px; }
                    .ptbl tbody tr:nth-child(even) { background: #f8fafc; }
                    .ptbl tr { page-break-inside: avoid; break-inside: avoid; }
                    .c { text-align: center; }
                    .indiv-block { margin-bottom: 14px; }
                    .indiv-block.indiv-page-break { page-break-before: always; break-before: page; }
                    .indiv-hdr { background: #f5f3ff; border: 1px solid #c4b5fd; border-left: 4px solid #742c81; border-radius: 7px; padding: 8px 12px; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; page-break-inside: avoid; break-inside: avoid; page-break-after: avoid; break-after: avoid; }
                    .qpill { background: #ede9fe; color: #6b21a8; padding: 1px 5px; border-radius: 4px; font-weight: 700; font-size: 9px; }
                    .okpill { background: #dcfce7; color: #166534; padding: 1.5px 6px; border-radius: 999px; font-weight: 700; font-size: 9px; white-space: nowrap; }
                    .p-photos { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 5px; align-items: center; }
                    .p-photos img { width: 54px; height: 54px; object-fit: cover; border-radius: 5px; border: 1px solid #cbd5e1; }
                    .p-more { font-size: 9px; font-weight: 700; color: #742c81; background: #f3e8ff; padding: 2px 6px; border-radius: 4px; }
                    .p-docs { font-size: 9px; color: #6b21a8; margin-top: 4px; }
                    .sigs { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 22px; page-break-inside: avoid; break-inside: avoid; text-align: center; }
                    .sig-box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 14px 12px 12px; background: #fff; display: flex; flex-direction: column; justify-content: space-between; min-height: 145px; }
                    .report-ftr { margin-top: 16px; padding-top: 7px; border-top: 1px solid #cbd5e1; display: flex; justify-content: space-between; font-size: 9px; color: #64748b; page-break-inside: avoid; break-inside: avoid; }
                    @media screen { body { background: #e2e8f0; padding: 62px 16px 32px 16px; } .wrap { padding: 26px 28px; border-radius: 10px; box-shadow: 0 10px 28px rgba(15,23,42,0.12); } }
                    @media print { .pbar { display: none !important; } body { background: #fff; padding: 0; } .wrap { max-width: 100%; padding: 0; box-shadow: none; } }
                </style>
            </head>
            <body>
                <div class="pbar">
                    <strong style="font-family:'Prompt',sans-serif;">รายงานสรุปผลการดำเนินงานการปฏิบัติงานของพนักงาน (${esc(periodLabel)})</strong>
                    <div>
                        <button style="background:#f59e0b;color:#1e1e2d;" onclick="window.print()">พิมพ์ (Print)</button>
                        <button style="background:rgba(255,255,255,0.2);color:#fff;border:1px solid rgba(255,255,255,0.35);" onclick="window.close()">ปิดหน้าต่าง</button>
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
                            <tr style="background:#f1f5f9;font-weight:700;">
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

                    <div class="sec2-start">
                        <div class="sec-title" style="margin-top:0;">ส่วนที่ 2: รายละเอียดผลการดำเนินงานแยกรายบุคคล (Individual Employee Work Performance)</div>
                        ${individualSectionsHtml}
                    </div>

                    <div class="sigs">
                        <div class="sig-box">
                            <div style="font-family:'Prompt',sans-serif;font-weight:600;color:#742c81;">ผู้จัดทำและรวบรวมรายงาน</div>
                            <div>
                                <div style="margin-top:34px;color:#94a3b8;">............................................................</div>
                                <div>(<strong>${esc(empBlocks.length === 1 ? empBlocks[0].emp.name : curUser.name)}</strong>)</div>
                                <div style="font-size:9.8px;color:#64748b;">${esc(empBlocks.length === 1 ? empBlocks[0].emp.position : curUser.position)}</div>
                                <div style="margin-top:6px;font-size:9.5px;color:#64748b;">วันที่ ......... / .................... / พ.ศ. ............</div>
                            </div>
                        </div>
                        <div class="sig-box">
                            <div style="font-family:'Prompt',sans-serif;font-weight:600;color:#742c81;">ผู้ตรวจสอบและรับรองผลการปฏิบัติงาน</div>
                            <div>
                                <div style="margin-top:34px;color:#94a3b8;">............................................................</div>
                                <div>(<strong>นายภูวดล สุขสงวน</strong>)</div>
                                <div style="font-size:9.8px;color:#64748b;">หัวหน้าแผนกจัดการงานก่อสร้างระบบส่งและสถานีไฟฟ้า (ผจส.กรย.(ก3))</div>
                                <div style="margin-top:6px;font-size:9.5px;color:#64748b;">วันที่ ......... / .................... / พ.ศ. ............</div>
                            </div>
                        </div>
                    </div>

                    <div class="report-ftr">
                        <span>แผนกจัดการงานก่อสร้างระบบส่งและสถานีไฟฟ้า (ผจส.กรย.(ก3)) กฟก.3 • ระบบ PCTS</span>
                        <span>ออกรายงานเมื่อวันที่ ${todayThai}</span>
                    </div>
                </div>
                <script>
                    (function() {
                        var imgs = Array.prototype.slice.call(document.images || []);
                        var waitImgs = Promise.all(imgs.map(function(im) {
                            if (im.complete && im.naturalWidth > 0) return Promise.resolve();
                            return new Promise(function(res) { im.onload = res; im.onerror = res; setTimeout(res, 3500); });
                        }));
                        var waitFonts = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
                        Promise.all([waitImgs, waitFonts]).then(function() {
                            setTimeout(function() { window.print(); }, 250);
                        });
                    })();
                <\/script>
            </body>
            </html>`;

        if (typeof window.openPctsPrintDocument === 'function') {
            window.openPctsPrintDocument(printHtml, `รายงานสรุปผลงานพนักงาน (${periodLabel})`);
        } else {
            const win = window.open('', '_blank', 'width=1080,height=860');
            if (win) {
                win.document.open();
                win.document.write(printHtml);
                win.document.close();
            }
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
        if (tabName === 'logs' && state._dirtyLogs) {
            state._dirtyLogs = false;
            renderDirectoryTab();
        } else if (tabName === 'summary' && state._dirtySummary) {
            state._dirtySummary = false;
            renderSummaryTab();
        }
    }

    function setQuarter(qVal) {
        state.selectedQuarter = qVal || 'all';
        document.querySelectorAll('#employee-work-view .empw-q-pill').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.quarter === state.selectedQuarter);
        });
        renderAll();
    }

    function setYear(yearVal, syncOther = true) {
        state.selectedYear = yearVal || String(new Date().getFullYear() + 543);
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
        state.filterEmp = isAdminRole() ? (empId || 'all') : getCurrentLoggedEmployee().id;
        state.filterStatus = 'all';
        if (el('empwFilterEmployee')) el('empwFilterEmployee').value = state.filterEmp;
        if (el('empwFilterStatus')) el('empwFilterStatus').value = 'all';
        switchTab('logs');
        renderDirectoryTab();
    }

    function viewEmployeePending(empId) {
        state.filterEmp = isAdminRole() ? (empId || 'all') : getCurrentLoggedEmployee().id;
        state.filterStatus = 'pending';
        if (el('empwFilterEmployee')) el('empwFilterEmployee').value = state.filterEmp;
        if (el('empwFilterStatus')) el('empwFilterStatus').value = 'pending';
        switchTab('logs');
        renderDirectoryTab();
    }

    function viewEmployeeRejected(empId) {
        state.filterEmp = isAdminRole() ? (empId || 'all') : getCurrentLoggedEmployee().id;
        state.filterStatus = 'rejected';
        if (el('empwFilterEmployee')) el('empwFilterEmployee').value = state.filterEmp;
        if (el('empwFilterStatus')) el('empwFilterStatus').value = 'rejected';
        switchTab('logs');
        renderDirectoryTab();
    }

    function filterByStatus(statusVal) {
        state.filterStatus = statusVal || 'all';
        if (!isAdminRole()) {
            state.filterEmp = getCurrentLoggedEmployee().id;
        }
        if (el('empwFilterStatus')) el('empwFilterStatus').value = state.filterStatus;
        switchTab('logs');
        renderDirectoryTab();
    }

    async function openPendingDirect() {
        if (!canAccessEmpWork()) return;
        if (typeof window.switchToViewSection === 'function') {
            window.switchToViewSection('employee-work-view');
        }
        await fetchCloudData(false);
        if (isAdminRole()) {
            state.selectedYear = 'all';
            state.filterEmp = 'all';
            state.filterStatus = 'pending';
        } else {
            const myRej = allReports.filter(r => isReportVisibleToCurrentUser(r) && r.status === 'rejected').length;
            state.filterEmp = getCurrentLoggedEmployee().id;
            state.filterStatus = myRej > 0 ? 'rejected' : 'pending';
        }
        renderAll();
        if (el('empwFilterStatus')) el('empwFilterStatus').value = state.filterStatus;
        switchTab('logs');
        renderDirectoryTab();
    }

    async function openRlsSetupModal() {
        if (!isAdminRole()) return;
        let modal = document.getElementById('empwRlsSetupModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'empwRlsSetupModal';
            modal.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.62);backdrop-filter:blur(4px);z-index:10060;display:none;align-items:center;justify-content:center;padding:16px;';
            modal.innerHTML = `
                <div style="background:var(--card-bg,#ffffff);color:var(--text-main,#0f172a);width:100%;max-width:680px;border-radius:18px;box-shadow:0 24px 50px rgba(15,23,42,0.35);border:1px solid rgba(116,44,129,0.3);overflow:hidden;font-family:'Prompt','Sarabun',sans-serif;">
                    <div style="background:linear-gradient(135deg,#4A1554,#742C81);color:#fff;padding:15px 20px;display:flex;align-items:center;justify-content:space-between;">
                        <div style="display:flex;align-items:center;gap:10px;">
                            <i class="fa-solid fa-shield-halved" style="font-size:21px;color:#FDE68A;"></i>
                            <div>
                                <div style="font-size:15px;font-weight:700;">ความปลอดภัยระดับฐานข้อมูล (Supabase RLS สำหรับปี 2570)</div>
                                <div style="font-size:11.5px;opacity:0.9;">บังคับสิทธิ์ที่ PostgreSQL โดยตรง: Editor อ่าน/เขียนได้เฉพาะของตัวเอง และบังคับสถานะรออนุมัติเสมอ</div>
                            </div>
                        </div>
                        <button type="button" id="empwRlsCloseBtn" style="background:rgba(255,255,255,0.2);border:none;color:#fff;width:30px;height:30px;border-radius:50%;cursor:pointer;font-size:15px;">&times;</button>
                    </div>
                    <div style="padding:16px 20px;max-height:78vh;overflow-y:auto;">
                        <div style="background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.28);border-radius:12px;padding:12px 14px;margin-bottom:12px;font-size:12.5px;line-height:1.6;">
                            <strong>สิ่งที่สคริปต์ RLS นี้ปกป้องที่ระดับฐานข้อมูล Supabase:</strong>
                            <ul style="margin:6px 0 0 18px;padding:0;">
                                <li><strong>หน้าแดชบอร์ดผู้บริหาร (Viewer):</strong> ยังคงเข้าดูภาพรวมโครงการได้โดยไม่ต้องล็อกอิน แต่ถูกบล็อกการดึงข้อมูลผลงานพนักงาน 100%</li>
                                <li><strong>Editor:</strong> อ่านและบันทึกได้เฉพาะแถว Shard ของรหัสพนักงานตัวเองเท่านั้น และ Trigger ของ PostgreSQL จะบังคับสถานะเป็น <code>pending (รออนุมัติ)</code> อัตโนมัติ</li>
                                <li><strong>Admin:</strong> อ่าน แก้ไข และอนุมัติผลงานได้ทุกคนตามปกติ</li>
                            </ul>
                        </div>
                        <div style="font-size:12px;color:var(--text-secondary,#475569);margin-bottom:8px;">
                            <i class="fa-solid fa-circle-info" style="color:#742C81;"></i> คัดลอกคำสั่ง SQL ด้านล่างไปวางในเมนู <strong>Supabase Dashboard &rarr; SQL Editor &rarr; Run</strong> (ไฟล์ต้นฉบับ: <code>supabase/rls_employee_work_2570.sql</code>)
                        </div>
                        <textarea id="empwRlsSqlTextarea" readonly style="width:100%;height:240px;box-sizing:border-box;font-family:Consolas,monospace;font-size:11.5px;padding:10px 12px;border-radius:10px;border:1px solid var(--border-color,#cbd5e1);background:#0f172a;color:#e2e8f0;resize:vertical;">กำลังโหลดไฟล์ SQL...</textarea>
                        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;">
                            <button type="button" id="empwRlsCancelBtn" class="empw-btn empw-btn-outline">ปิด</button>
                            <button type="button" id="empwRlsCopyBtn" class="empw-btn empw-btn-purple"><i class="fa-regular fa-copy"></i> คัดลอกคำสั่ง SQL ทั้งหมด</button>
                        </div>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
            const closeFn = () => { modal.style.display = 'none'; };
            modal.addEventListener('click', (e) => { if (e.target === modal) closeFn(); });
            modal.querySelector('#empwRlsCloseBtn').addEventListener('click', closeFn);
            modal.querySelector('#empwRlsCancelBtn').addEventListener('click', closeFn);
            modal.querySelector('#empwRlsCopyBtn').addEventListener('click', async () => {
                const ta = modal.querySelector('#empwRlsSqlTextarea');
                try {
                    await navigator.clipboard.writeText(ta.value);
                    notify('คัดลอกคำสั่ง SQL สำหรับตั้งค่า Supabase RLS เรียบร้อยแล้ว');
                } catch (_) {
                    ta.select();
                    document.execCommand('copy');
                    notify('คัดลอกคำสั่ง SQL เรียบร้อยแล้ว');
                }
            });
        }
        modal.style.display = 'flex';
        const ta = modal.querySelector('#empwRlsSqlTextarea');
        try {
            const res = await fetch('./supabase/rls_employee_work_2570.sql', { cache: 'no-cache' });
            if (res.ok) {
                ta.value = await res.text();
            } else {
                ta.value = '-- กรุณาเปิดไฟล์ supabase/rls_employee_work_2570.sql ในโฟลเดอร์โปรเจกต์';
            }
        } catch (_) {
            ta.value = '-- กรุณาเปิดไฟล์ supabase/rls_employee_work_2570.sql ในโฟลเดอร์โปรเจกต์';
        }
    }

    function onRoleChanged() {
        updateSidebarBadge();
        if (!canAccessEmpWork()) return;
        if (!isAdminRole()) {
            state.filterEmp = getCurrentLoggedEmployee().id;
        } else if (state.filterEmp && !getEmployeesDirectory().some(e => e.id === state.filterEmp)) {
            state.filterEmp = 'all';
        }
        hydrateDerivedReportsFromLiveProjects();
        const sigChanged = (lastAuthFetchKey !== getCurrentAuthSignature());
        if (sigChanged || allReports.length === 0) {
            fetchCloudData(true);
        } else {
            updateSyncBadge(true);
        }
        if (el('employee-work-view')?.classList.contains('active')) {
            renderAll();
        }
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

        let empwSearchRaf = null;
        el('empwSearchInput')?.addEventListener('input', (e) => {
            state.searchQuery = e.target.value || '';
            if (empwSearchRaf) cancelAnimationFrame(empwSearchRaf);
            empwSearchRaf = requestAnimationFrame(() => { empwSearchRaf = null; renderDirectoryTab(); });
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
                if (e.target === bd) {
                    if (bd.id === 'empwWorkModal') clearQueuedModalFiles();
                    bd.classList.remove('show');
                }
            });
        });
    }

    function closeWorkOrStaffModal(id) {
        if (id === 'empwWorkModal') {
            clearQueuedModalFiles();
        }
        el(id)?.classList.remove('show');
    }

    async function onActivate() {
        if (!canAccessEmpWork()) {
            if (typeof window.promptLoginForProtectedModule === 'function') {
                window.promptLoginForProtectedModule('employee-work-view', 'บันทึกและรายงานผลงานพนักงาน');
            } else if (typeof window.switchToViewSection === 'function') {
                window.switchToViewSection('psctm-dashboard-view');
            }
            return;
        }
        bindEvents();
        hydrateDerivedReportsFromLiveProjects();
        renderAll();
        const needFresh = (lastAuthFetchKey !== getCurrentAuthSignature()) || allReports.length === 0;
        if (needFresh) {
            await fetchCloudData(true);
            renderAll();
        } else {
            fetchCloudData(false);
        }
    }

    function init() {
        bindEvents();
        bindAuthSessionListener();
        loadFromLocalCache();
        hydrateDerivedReportsFromLiveProjects();
        if (canAccessEmpWork() && el('employee-work-view')?.classList.contains('active')) {
            renderAll();
        }
        updateSidebarBadge();
        fetchCloudData(false);
        window.addEventListener('pcts-projects-loaded', () => {
            const added = hydrateDerivedReportsFromLiveProjects();
            if (added > 0) {
                updateSidebarBadge();
                updateSyncBadge(true);
                if (el('employee-work-view')?.classList.contains('active') && canAccessEmpWork()) {
                    renderAll();
                }
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        setTimeout(init, 80);
    }

    window.EmployeeWork = {
        init,
        onActivate,
        onRoleChanged,
        canAccess: canAccessEmpWork,
        refresh: () => fetchCloudData(true),
        switchTab,
        setQuarter,
        setYear,
        viewEmployeeLogs,
        viewEmployeePending,
        viewEmployeeRejected,
        filterByStatus,
        openPendingDirect,
        openRlsSetupModal,
        openAddWorkModal,
        openEditWorkModal,
        openAddStaffModal,
        previewPhoto: openLightboxSafe,
        removeExistingAtt: removeExistingModalAtt,
        removeQueuedFile: removeQueuedModalFile,
        approveReport,
        approveAllPending,
        rejectReport,
        deleteReport,
        recordActivityFromSystem,
        syncFromPctsProjectLogs,
        exportExcel,
        printReport: (empId = null) => printReport(empId),
        closeModal: closeWorkOrStaffModal
    };
})();
