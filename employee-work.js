/**
 * ==============================================================================
 * PCTS VER 5.0 — Employee Work Performance & Assigned Tasks Module
 * Module: employee-work.js
 * ==============================================================================
 * - Strictly visible to & operable by Admin & Editor roles ONLY (hidden from Viewer).
 * - Connects live to PEA ผจส.กรย.(ก3) Work Performance Supabase Cloud (416+ 2569
 *   baseline records & assigned tasks across department staff, ready for 2570 rollout)
 *   with local cache fallback.
 * - Automatically records/updates employee work performance whenever staff report
 *   construction progress (#editorForm), Punch List inspections, or CLSD SAP updates!
 * - Supports manual entry/edit, PDF/Excel import, Excel export, and Official 3-Part
 *   PEA A4 Print Report (matching the standard executive & individual report format).
 */

(function () {
    'use strict';

    const EMPW_SUPABASE_CONFIG = {
        url: 'https://lwxnhbkagrmkcmpbaczy.supabase.co',
        anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx3eG5oYmthZ3Jta2NtcGJhY3p5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAyOTU5NDEsImV4cCI6MjEwNTg3MTk0MX0.u2DnXF1k57HX_QDG6Jq7sOtMjhG8T3CyBhUKtbOzvks'
    };

    const CACHE_REPORTS_KEY = 'pcts_empw_reports_cache_v1';
    const CACHE_ASSIGN_KEY = 'pcts_empw_assignments_cache_v1';
    const CACHE_STAFF_KEY = 'pcts_empw_custom_staff_v1';
    const SYS_STAFF_ROW_ID = '__sys_pcts_employees__';
    const SYS_TOMBSTONES_ID = '__sys_tombstones__';

    // Core Department Staff Directory (ผจส.กรย.(ก3)) mapped across legacy IDs, Supabase Auth UUIDs, and PCTS Employee Codes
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
    let initialized = false;
    let loadingPromise = null;
    let customStaff = [];
    let allReports = [];
    let allAssignments = [];
    let tombstones = {};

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

    // Read real anon key from Work_Performance or use direct Supabase REST/SDK
    function initSupabase() {
        if (empwSb) return empwSb;
        if (window.supabase && typeof window.supabase.createClient === 'function') {
            try {
                empwSb = window.supabase.createClient(EMPW_SUPABASE_CONFIG.url, EMPW_SUPABASE_CONFIG.anonKey, {
                    auth: { persistSession: false }
                });
            } catch (err) {
                console.warn('[EmployeeWork] Supabase client init error:', err);
            }
        }
        return empwSb;
    }

    // Employee Directory Management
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
        if (parts.length >= 2) {
            return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
        }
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

        // Check embedded tag in notes e.g. [EMP_CODE:500744] or [EMP_NAME:...]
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

        // Do not create bogus placeholder staff for generic role labels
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
        await persistCustomStaff();
        return newEmp;
    }

    function getCategoryMeta(catVal) {
        return WORK_CATEGORIES.find(c => c.value === catVal) || WORK_CATEGORIES[4];
    }

    function getDateYearBeAndQuarter(dateStr) {
        if (!dateStr) return { yearBe: '2569', quarter: 'Q1' };
        const parts = String(dateStr).split('-');
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) || 1;
        if (isNaN(y)) return { yearBe: '2569', quarter: 'Q1' };
        const yearBe = String(y > 2400 ? y : (y + 543));
        const quarter = m <= 3 ? 'Q1' : (m <= 6 ? 'Q2' : (m <= 9 ? 'Q3' : 'Q4'));
        return { yearBe, quarter };
    }

    // Normalize DB work_date (Notice imported 2569 baseline records store CE 2026-MM-DD -> BE 2569)
    function formatThaiShortDate(dateStr) {
        if (!dateStr) return '-';
        const parts = String(dateStr).slice(0, 10).split('-');
        if (parts.length < 3) return dateStr;
        let y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10);
        const d = parseInt(parts[2], 10);
        if (isNaN(y) || isNaN(m) || isNaN(d)) return dateStr;
        const yearBe = y > 2400 ? y : (y + 543);
        const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
        return `${d} ${months[m - 1] || ''} ${yearBe}`;
    }

    function cleanDisplayNotes(notes) {
        return String(notes || '')
            .replace(/\[EMP_CODE:[^\]]+\]/g, '')
            .replace(/\[EMP_NAME:[^\]]+\]/g, '')
            .replace(/\[PCTS_SYNC:[^\]]+\]/g, '')
            .trim();
    }

    function isAutoSyncedReport(r) {
        return /\[PCTS_SYNC:/.test(String(r?.notes || '')) || String(r?.id || '').startsWith('pcts_auto_');
    }

    // --------------------------------------------------------------------------
    // Cloud Sync (Supabase REST / JS SDK + LocalStorage Cache)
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
        try {
            const cAsg = JSON.parse(localStorage.getItem(CACHE_ASSIGN_KEY) || '[]');
            if (Array.isArray(cAsg) && cAsg.length > 0) allAssignments = cAsg;
        } catch (_) { }
    }

    function saveToLocalCache() {
        try { localStorage.setItem(CACHE_STAFF_KEY, JSON.stringify(customStaff)); } catch (_) { }
        try { localStorage.setItem(CACHE_REPORTS_KEY, JSON.stringify(allReports)); } catch (_) { }
        try { localStorage.setItem(CACHE_ASSIGN_KEY, JSON.stringify(allAssignments)); } catch (_) { }
    }

    async function persistCustomStaff() {
        saveToLocalCache();
        const sb = initSupabase();
        if (!sb) return;
        try {
            await sb.from('assignments').upsert({
                id: SYS_STAFF_ROW_ID,
                assigned_to: 'SYSTEM',
                assigned_by: 'SYSTEM',
                title: 'PCTS Custom Employees Registry',
                description: JSON.stringify(customStaff),
                category: 'other',
                priority: 'low',
                status: 'completed',
                updated_at: new Date().toISOString()
            });
        } catch (err) {
            console.warn('[EmployeeWork] Persist custom staff warning:', err);
        }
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
            try {
                const [repRes, asgRes] = await Promise.all([
                    sb.from('reports').select('*').order('work_date', { ascending: true }),
                    sb.from('assignments').select('*').order('due_date', { ascending: true })
                ]);

                if (!asgRes.error && Array.isArray(asgRes.data)) {
                    const tombRow = asgRes.data.find(a => a.id === SYS_TOMBSTONES_ID);
                    if (tombRow && tombRow.description) {
                        try { tombstones = JSON.parse(tombRow.description) || {}; } catch (_) { tombstones = {}; }
                    }
                    const staffRow = asgRes.data.find(a => a.id === SYS_STAFF_ROW_ID);
                    if (staffRow && staffRow.description) {
                        try {
                            const remoteStaff = JSON.parse(staffRow.description);
                            if (Array.isArray(remoteStaff)) {
                                remoteStaff.forEach(rs => {
                                    if (!customStaff.some(cs => cs.id === rs.id)) customStaff.push(rs);
                                });
                            }
                        } catch (_) { }
                    }
                    allAssignments = asgRes.data.filter(a =>
                        a.id !== SYS_TOMBSTONES_ID &&
                        a.id !== SYS_STAFF_ROW_ID &&
                        !String(a.id || '').startsWith('__sys_') &&
                        String(a.assigned_to || '').toUpperCase() !== 'SYSTEM' &&
                        !tombstones[a.id]
                    );
                }

                if (!repRes.error && Array.isArray(repRes.data)) {
                    allReports = repRes.data.filter(r =>
                        r && r.id &&
                        !EXCLUDED_IDS.has(String(r.employee_id || '')) &&
                        !tombstones[r.id]
                    );
                }

                saveToLocalCache();
                updateSyncBadge(!repRes.error);
            } catch (err) {
                console.warn('[EmployeeWork] Fetch cloud error:', err);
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
        pill.textContent = online
            ? `Supabase Sync (${allReports.length} ผลงาน)`
            : `โหมดออฟไลน์ (${allReports.length} ผลงาน)`;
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

            if (state.filterEmp !== 'all' && empCanonicalId !== state.filterEmp) return false;
            if (state.filterCat !== 'all' && r.category !== state.filterCat) return false;
            if (state.filterStatus !== 'all' && (r.status || 'approved') !== state.filterStatus) return false;

            if (state.filterOrigin === 'assigned' && !r.assignment_id) return false;
            if (state.filterOrigin === 'auto' && !isAutoSyncedReport(r)) return false;
            if (state.filterOrigin === 'general' && (r.assignment_id || isAutoSyncedReport(r))) return false;

            if (q) {
                const hay = [
                    r.title, r.description, r.location, cleanDisplayNotes(r.notes),
                    emp ? emp.name : '', emp ? emp.empCode : ''
                ].join(' ').toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        }).sort((a, b) => String(b.work_date || '').localeCompare(String(a.work_date || '')));
    }

    function getScopedAssignments() {
        return allAssignments.filter(a => {
            if (!a.due_date) return true;
            const { yearBe, quarter } = getDateYearBeAndQuarter(a.due_date);
            if (state.selectedYear !== 'all' && yearBe !== state.selectedYear) return false;
            if (state.selectedQuarter !== 'all' && quarter !== state.selectedQuarter) return false;
            return true;
        });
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

        const asgEmpSel = el('empwAssignToSelect');
        if (asgEmpSel) {
            const curVal = asgEmpSel.value;
            asgEmpSel.innerHTML = dir.map(e =>
                `<option value="${esc(e.id)}">${esc(e.name)} (${esc(e.position)})</option>`
            ).join('');
            if (curVal && dir.some(e => e.id === curVal)) asgEmpSel.value = curVal;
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
        const asgs = getScopedAssignments();
        const approvedCnt = scoped.filter(r => (r.status || 'approved') === 'approved').length;
        const pendingCnt = scoped.filter(r => r.status === 'pending' || r.status === 'draft').length;
        const autoCnt = scoped.filter(isAutoSyncedReport).length;

        const cTrans = scoped.filter(r => r.category === 'transmission_line').length;
        const cSub = scoped.filter(r => r.category === 'substation').length;
        const cPermit = scoped.filter(r => r.category === 'permit').length;
        const cMeet = scoped.filter(r => r.category === 'meeting').length;
        const cOther = scoped.filter(r => !['transmission_line', 'substation', 'permit', 'meeting'].includes(r.category)).length;

        const asgDone = asgs.filter(a => a.status === 'completed').length;
        const asgPct = asgs.length > 0 ? Math.round((asgDone / asgs.length) * 100) : 100;

        if (el('empwKpiTotal')) el('empwKpiTotal').textContent = `${scoped.length} รายการ`;
        if (el('empwKpiTotalSub')) el('empwKpiTotalSub').textContent = `อนุมัติแล้ว ${approvedCnt}${pendingCnt > 0 ? ` • รอตรวจ ${pendingCnt}` : ''}${autoCnt > 0 ? ` • ซิงค์ PCTS ${autoCnt}` : ''}`;

        if (el('empwKpiField')) el('empwKpiField').textContent = `${cTrans + cSub} รายการ`;
        if (el('empwKpiFieldSub')) el('empwKpiFieldSub').textContent = `สายส่ง 115 kV ${cTrans} | สถานีไฟฟ้า ${cSub}`;

        if (el('empwKpiSupport')) el('empwKpiSupport').textContent = `${cPermit + cMeet + cOther} รายการ`;
        if (el('empwKpiSupportSub')) el('empwKpiSupportSub').textContent = `ขออนุญาต ${cPermit} | ประชุม ${cMeet} | อื่นๆ ${cOther}`;

        if (el('empwKpiAssign')) el('empwKpiAssign').textContent = `${asgDone} / ${asgs.length} งาน`;
        if (el('empwKpiAssignSub')) el('empwKpiAssignSub').textContent = `อัตราสำเร็จ ${asgPct}% • พนักงาน ${getEmployeesDirectory().length} ท่าน`;

        if (el('empwTabCountLogs')) el('empwTabCountLogs').textContent = scoped.length;
        if (el('empwTabCountAssign')) el('empwTabCountAssign').textContent = asgs.length;
        updateSidebarBadge();
    }

    function renderSummaryTab() {
        const dir = getEmployeesDirectory();
        const scoped = getScopedReports();
        const asgs = getScopedAssignments();

        const statsByEmp = dir.map((emp, idx) => {
            const mine = scoped.filter(r => {
                const resolved = resolveEmployee(r.employee_id, r.notes);
                return resolved && resolved.id === emp.id;
            });
            const myAsgs = asgs.filter(a => {
                const resolved = resolveEmployee(a.assigned_to);
                return resolved && resolved.id === emp.id;
            });
            const myAsgDone = myAsgs.filter(a => a.status === 'completed').length;

            const trans = mine.filter(r => r.category === 'transmission_line').length;
            const sub = mine.filter(r => r.category === 'substation').length;
            const permit = mine.filter(r => r.category === 'permit').length;
            const meeting = mine.filter(r => r.category === 'meeting').length;
            const other = mine.length - (trans + sub + permit + meeting);

            return {
                idx: idx + 1,
                emp,
                total: mine.length,
                trans,
                sub,
                permit,
                meeting,
                other,
                asgDone: myAsgDone,
                asgTotal: myAsgs.length
            };
        });

        // 1. Staff visual cards
        const cardsBox = el('empwStaffCardsGrid');
        if (cardsBox) {
            cardsBox.innerHTML = statsByEmp.map(s => {
                const asgLabel = s.asgTotal > 0
                    ? `<span class="empw-badge ${s.asgDone === s.asgTotal ? 'empw-badge-approved' : 'empw-badge-pending'}">งานมอบหมาย ${s.asgDone}/${s.asgTotal}</span>`
                    : `<span style="color:var(--text-secondary);">ไม่มีงานมอบหมายค้าง</span>`;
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
                            ${asgLabel}
                            <div style="display:inline-flex;gap:5px;">
                                <button type="button" class="empw-btn empw-btn-outline empw-btn-xs" onclick="window.EmployeeWork.viewEmployeeLogs('${esc(s.emp.id)}')">
                                    <i class="fa-solid fa-list-ul"></i> ดูรายการ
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

        // 2. Executive Summary Table (matching Section 1 of official PEA report)
        const tbody = el('empwExecSummaryBody');
        if (tbody) {
            let sumTotal = 0, sumTrans = 0, sumSub = 0, sumPermit = 0, sumMeet = 0, sumOther = 0, sumAsgDone = 0, sumAsgTot = 0;
            const rowsHtml = statsByEmp.map(s => {
                sumTotal += s.total;
                sumTrans += s.trans;
                sumSub += s.sub;
                sumPermit += s.permit;
                sumMeet += s.meeting;
                sumOther += s.other;
                sumAsgDone += s.asgDone;
                sumAsgTot += s.asgTotal;

                const asgCell = s.asgTotal > 0
                    ? `<strong style="color:${s.asgDone === s.asgTotal ? '#059669' : '#d97706'};">${s.asgDone}/${s.asgTotal}</strong>`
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
                        <td class="num-center">${asgCell}</td>
                        <td class="num-center">
                            <button type="button" class="empw-btn empw-btn-outline empw-btn-xs" onclick="window.EmployeeWork.openAddWorkModal(null, '${esc(s.emp.id)}')">
                                <i class="fa-solid fa-plus"></i> เพิ่มงาน
                            </button>
                            <button type="button" class="empw-btn empw-btn-purple empw-btn-xs" onclick="window.EmployeeWork.printReport('${esc(s.emp.id)}')">
                                <i class="fa-solid fa-print"></i> พิมพ์
                            </button>
                        </td>
                    </tr>
                `;
            }).join('');

            const pctAll = sumAsgTot > 0 ? Math.round((sumAsgDone / sumAsgTot) * 100) : 100;
            const totalRow = `
                <tr style="background:rgba(116,44,129,0.07);font-weight:700;">
                    <td colspan="3" style="text-align:right;">รวมทั้งสิ้น (${dir.length} ท่าน):</td>
                    <td class="num-center" style="color:#742c81;font-size:14px;">${sumTotal}</td>
                    <td class="num-center">${sumTrans}</td>
                    <td class="num-center">${sumSub}</td>
                    <td class="num-center">${sumPermit}</td>
                    <td class="num-center">${sumMeet}</td>
                    <td class="num-center">${sumOther}</td>
                    <td class="num-center" style="color:#059669;">${sumAsgDone}/${sumAsgTot} (${pctAll}%)</td>
                    <td></td>
                </tr>
            `;
            tbody.innerHTML = rowsHtml + totalRow;
        }
    }

    function renderDirectoryTab() {
        const tbody = el('empwLogsTableBody');
        const countEl = el('empwLogsFilteredCount');
        if (!tbody) return;

        const filtered = getFilteredDirectoryReports();
        if (countEl) countEl.textContent = `พบ ${filtered.length} รายการ`;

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
            const originBadge = isAuto
                ? `<span class="empw-badge empw-badge-auto" title="ซิงค์อัตโนมัติจากการรายงานปฏิบัติงานในระบบ PCTS"><i class="fa-solid fa-bolt"></i> ซิงค์ PCTS</span>`
                : (r.assignment_id
                    ? `<span class="empw-badge empw-badge-assigned"><i class="fa-solid fa-bullseye"></i> มอบหมาย</span>`
                    : `<span class="empw-badge empw-badge-general">ทั่วไป</span>`);

            const st = r.status || 'approved';
            const statusBadge = st === 'approved'
                ? `<span class="empw-badge empw-badge-approved">อนุมัติแล้ว</span>`
                : (st === 'rejected'
                    ? `<span class="empw-badge empw-badge-rejected">ตีกลับ</span>`
                    : `<span class="empw-badge empw-badge-pending">รออนุมัติ</span>`);

            const atts = Array.isArray(r.attachments) ? r.attachments : [];
            const attHtml = atts.length > 0
                ? `<div class="empw-att-list">${atts.slice(0, 4).map(a => {
                    const nm = a.name || 'ไฟล์แนบ';
                    const url = a.url || '#';
                    return url && url.startsWith('http')
                        ? `<a href="${esc(url)}" target="_blank" rel="noopener" class="empw-att-link" title="${esc(nm)}"><i class="fa-solid fa-paperclip"></i> ${esc(nm)}</a>`
                        : `<span class="empw-att-link"><i class="fa-solid fa-paperclip"></i> ${esc(nm)}</span>`;
                }).join('')}${atts.length > 4 ? `<span class="empw-att-link">+${atts.length - 4} ไฟล์</span>` : ''}</div>`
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
                        ${originBadge}
                    </td>
                    <td><span class="empw-badge ${cat.badgeClass}">${esc(cat.shortLabel)}</span></td>
                    <td style="min-width:130px;">${esc(r.location || '-')}</td>
                    <td style="min-width:230px;max-width:340px;white-space:pre-wrap;word-break:break-word;font-size:12px;">${esc(detailText || '-')}${attHtml}</td>
                    <td class="num-center">${statusBadge}</td>
                    <td class="num-center" style="white-space:nowrap;">
                        ${approveBtn}
                        <button type="button" class="empw-btn empw-btn-outline empw-btn-xs" onclick="window.EmployeeWork.openEditWorkModal('${esc(r.id)}')" title="แก้ไข"><i class="fa-solid fa-pen"></i></button>
                        <button type="button" class="empw-btn empw-btn-outline empw-btn-xs" style="color:#dc2626;" onclick="window.EmployeeWork.deleteReport('${esc(r.id)}')" title="ลบ"><i class="fa-solid fa-trash-can"></i></button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    function renderAssignmentsTab() {
        const tbody = el('empwAssignTableBody');
        if (!tbody) return;

        const asgs = getScopedAssignments();
        if (asgs.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:30px;color:var(--text-secondary);">ไม่มีรายการงานที่ได้รับมอบหมายในช่วงเวลาที่เลือก</td></tr>`;
            return;
        }

        const todayIso = new Date().toISOString().slice(0, 10);
        tbody.innerHTML = asgs.map((a, idx) => {
            const toEmp = resolveEmployee(a.assigned_to);
            const byEmp = resolveEmployee(a.assigned_by);
            const isOverdue = a.due_date && a.due_date < todayIso && a.status !== 'completed';
            const prioLabel = a.priority === 'high'
                ? `<span class="empw-badge empw-badge-rejected">สูง</span>`
                : (a.priority === 'low' ? `<span class="empw-badge empw-badge-general">ต่ำ</span>` : `<span class="empw-badge empw-badge-pending">ปานกลาง</span>`);
            const stBadge = a.status === 'completed'
                ? `<span class="empw-badge empw-badge-approved">เสร็จแล้ว</span>`
                : (a.status === 'in_progress'
                    ? `<span class="empw-badge empw-badge-assigned">กำลังดำเนินการ</span>`
                    : `<span class="empw-badge empw-badge-general">ยังไม่เริ่ม</span>`);

            return `
                <tr>
                    <td class="num-center">${idx + 1}</td>
                    <td style="white-space:nowrap;">
                        <strong>${formatThaiShortDate(a.due_date)}</strong>
                        ${isOverdue ? `<div style="color:#dc2626;font-size:10.5px;font-weight:700;"><i class="fa-solid fa-triangle-exclamation"></i> เกินกำหนด</div>` : ''}
                    </td>
                    <td><strong>${esc(a.title || '-')}</strong></td>
                    <td>${esc(toEmp ? toEmp.name : a.assigned_to)}</td>
                    <td>${esc(byEmp ? byEmp.name : 'หัวหน้าแผนก')}</td>
                    <td class="num-center">${prioLabel}</td>
                    <td class="num-center">${stBadge}</td>
                    <td class="num-center" style="white-space:nowrap;">
                        <button type="button" class="empw-btn empw-btn-purple empw-btn-xs" onclick="window.EmployeeWork.openReportForAssignment('${esc(a.id)}')">
                            <i class="fa-solid fa-file-pen"></i> ส่งรายงานผล
                        </button>
                        <button type="button" class="empw-btn empw-btn-outline empw-btn-xs" onclick="window.EmployeeWork.toggleAssignmentComplete('${esc(a.id)}')" title="สลับสถานะเสร็จสิ้น">
                            <i class="fa-solid fa-check"></i>
                        </button>
                        <button type="button" class="empw-btn empw-btn-outline empw-btn-xs" style="color:#dc2626;" onclick="window.EmployeeWork.deleteAssignment('${esc(a.id)}')" title="ลบงานมอบหมาย">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>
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
        renderAssignmentsTab();
    }

    // --------------------------------------------------------------------------
    // Add / Edit / Delete Work Performance & Assignments
    // --------------------------------------------------------------------------
    function openAddWorkModal(assignmentId = null, preselectEmpId = null) {
        if (!canAccessEmpWork()) return;
        populateEmployeeDropdowns();

        el('empwEditId').value = '';
        el('empwFormAssignmentId').value = assignmentId || '';
        el('empwWorkModalTitle').innerHTML = `<i class="fa-solid fa-circle-plus"></i> บันทึกผลการปฏิบัติงานพนักงาน`;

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

        if (assignmentId) {
            const asg = allAssignments.find(a => a.id === assignmentId);
            if (asg) {
                const asgEmp = resolveEmployee(asg.assigned_to);
                if (asgEmp && el('empwFormEmployee')) el('empwFormEmployee').value = asgEmp.id;
                if (el('empwFormTitle')) el('empwFormTitle').value = asg.title || '';
                if (el('empwFormCategory') && asg.category) el('empwFormCategory').value = asg.category;
            }
        }

        el('empwWorkModal')?.classList.add('show');
    }

    function openEditWorkModal(reportId) {
        if (!canAccessEmpWork()) return;
        const r = allReports.find(x => x.id === reportId);
        if (!r) return;
        populateEmployeeDropdowns();

        el('empwEditId').value = r.id;
        el('empwFormAssignmentId').value = r.assignment_id || '';
        el('empwWorkModalTitle').innerHTML = `<i class="fa-solid fa-pen-to-square"></i> แก้ไขผลการปฏิบัติงาน`;

        const emp = resolveEmployee(r.employee_id, r.notes);
        if (emp && el('empwFormEmployee')) el('empwFormEmployee').value = emp.id;
        if (el('empwFormDate')) el('empwFormDate').value = (r.work_date || '').slice(0, 10);
        if (el('empwFormCategory')) el('empwFormCategory').value = r.category || 'other';
        if (el('empwFormTitle')) el('empwFormTitle').value = r.title || '';
        if (el('empwFormLocation')) el('empwFormLocation').value = r.location || '';
        if (el('empwFormDescription')) el('empwFormDescription').value = r.description || '';
        if (el('empwFormVehicle')) el('empwFormVehicle').value = cleanDisplayNotes(r.notes);
        if (el('empwFormStatus')) el('empwFormStatus').value = r.status || 'approved';

        el('empwWorkModal')?.classList.add('show');
    }

    async function saveWorkFromModal(e) {
        if (e) e.preventDefault();
        if (!canAccessEmpWork()) return;

        const editId = el('empwEditId')?.value.trim();
        const empIdSel = el('empwFormEmployee')?.value;
        const workDate = el('empwFormDate')?.value;
        const category = el('empwFormCategory')?.value || 'other';
        const title = el('empwFormTitle')?.value.trim();
        const location = el('empwFormLocation')?.value.trim() || '-';
        const description = el('empwFormDescription')?.value.trim();
        const extraNotes = el('empwFormVehicle')?.value.trim() || '';
        const status = el('empwFormStatus')?.value || 'approved';
        const assignmentId = el('empwFormAssignmentId')?.value.trim() || null;

        if (!workDate || !title) {
            notify('กรุณาระบุวันที่ปฏิบัติงาน และชื่องาน/ภารกิจ', 'warning');
            return;
        }

        const emp = resolveEmployee(empIdSel) || getCurrentLoggedEmployee();
        const dbEmpId = emp.supabaseId || emp.id;
        const metaTags = `[EMP_CODE:${emp.empCode || ''}][EMP_NAME:${emp.name}]`;
        const nowIso = new Date().toISOString();

        const existing = editId ? allReports.find(x => x.id === editId) : null;
        const preservedSyncTag = (existing && /\[PCTS_SYNC:[^\]]+\]/.test(String(existing.notes || '')))
            ? (String(existing.notes).match(/\[PCTS_SYNC:[^\]]+\]/)?.[0] || '')
            : '';

        const payload = {
            id: editId || ('pcts_rep_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
            employee_id: existing ? existing.employee_id : dbEmpId,
            assignment_id: assignmentId,
            title,
            description: description || title,
            work_date: workDate,
            category,
            location,
            notes: [extraNotes, metaTags, preservedSyncTag].filter(Boolean).join(' '),
            status,
            attachments: existing?.attachments || [],
            approved_by: status === 'approved' ? (CORE_EMPLOYEES[0].supabaseId) : null,
            approved_at: status === 'approved' ? nowIso : null,
            updated_at: nowIso
        };
        if (!existing) payload.created_at = nowIso;

        await upsertReportRecord(payload);

        // If linked to an assignment, mark assignment completed
        if (assignmentId) {
            const asg = allAssignments.find(a => a.id === assignmentId);
            if (asg) {
                asg.status = 'completed';
                asg.report_id = payload.id;
                asg.updated_at = nowIso;
                await upsertAssignmentRecord(asg);
            }
        }

        // Auto-switch view year to the saved entry's BE year so user sees it immediately
        const { yearBe } = getDateYearBeAndQuarter(workDate);
        if (state.selectedYear !== 'all' && state.selectedYear !== yearBe) {
            state.selectedYear = yearBe;
        }

        el('empwWorkModal')?.classList.remove('show');
        renderAll();
        notify(editId ? 'แก้ไขข้อมูลผลงานเรียบร้อยแล้ว' : `บันทึกผลงานของ "${emp.name}" เรียบร้อยแล้ว`);
    }

    async function upsertReportRecord(record) {
        const idx = allReports.findIndex(x => x.id === record.id);
        if (idx !== -1) allReports[idx] = { ...allReports[idx], ...record };
        else allReports.push(record);
        saveToLocalCache();

        const sb = initSupabase();
        if (sb) {
            const { error } = await sb.from('reports').upsert(record);
            if (error) console.warn('[EmployeeWork] Supabase report upsert note:', error);
        }
        updateSidebarBadge();
    }

    async function upsertAssignmentRecord(record) {
        const idx = allAssignments.findIndex(x => x.id === record.id);
        if (idx !== -1) allAssignments[idx] = { ...allAssignments[idx], ...record };
        else allAssignments.push(record);
        saveToLocalCache();

        const sb = initSupabase();
        if (sb) {
            const { error } = await sb.from('assignments').upsert(record);
            if (error) console.warn('[EmployeeWork] Supabase assignment upsert note:', error);
        }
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
    }

    async function deleteReport(reportId) {
        if (!canAccessEmpWork()) return;
        const r = allReports.find(x => x.id === reportId);
        if (!r) return;
        if (!confirm(`ต้องการลบรายการผลงาน "${r.title}" ใช่หรือไม่?`)) return;

        allReports = allReports.filter(x => x.id !== reportId);
        saveToLocalCache();
        const sb = initSupabase();
        if (sb) {
            try { await sb.from('reports').delete().eq('id', reportId); } catch (_) { }
        }
        renderAll();
        notify('ลบรายการผลงานเรียบร้อยแล้ว');
    }

    // Staff modal (add new staff for 2569 / 2570)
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
        await persistCustomStaff();
        el('empwStaffModal')?.classList.remove('show');
        renderAll();
        notify(`เพิ่มรายชื่อ "${name}" เข้าสู่ระบบผลงานพนักงานเรียบร้อยแล้ว`);
    }

    // Assignment Modal
    function openAssignModal() {
        if (!canAccessEmpWork()) return;
        populateEmployeeDropdowns();
        if (el('empwAssignTitle')) el('empwAssignTitle').value = '';
        if (el('empwAssignDueDate')) el('empwAssignDueDate').value = new Date().toLocaleDateString('en-CA');
        if (el('empwAssignCategory')) el('empwAssignCategory').value = 'transmission_line';
        if (el('empwAssignPriority')) el('empwAssignPriority').value = 'high';
        el('empwAssignModal')?.classList.add('show');
    }

    async function saveAssignmentFromModal(e) {
        if (e) e.preventDefault();
        const empId = el('empwAssignToSelect')?.value;
        const title = el('empwAssignTitle')?.value.trim();
        const dueDate = el('empwAssignDueDate')?.value || null;
        const category = el('empwAssignCategory')?.value || 'transmission_line';
        const priority = el('empwAssignPriority')?.value || 'medium';

        if (!title) {
            notify('กรุณาระบุชื่องานที่มอบหมาย', 'warning');
            return;
        }
        const toEmp = resolveEmployee(empId) || CORE_EMPLOYEES[0];
        const byEmp = getCurrentLoggedEmployee();
        const nowIso = new Date().toISOString();

        const record = {
            id: 'pcts_asg_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            assigned_to: toEmp.supabaseId || toEmp.id,
            assigned_by: byEmp.supabaseId || byEmp.id,
            title,
            description: '',
            category,
            due_date: dueDate,
            priority,
            status: 'in_progress',
            report_id: null,
            created_at: nowIso,
            updated_at: nowIso
        };
        await upsertAssignmentRecord(record);
        el('empwAssignModal')?.classList.remove('show');
        renderAll();
        notify(`มอบหมายงานให้ "${toEmp.name}" เรียบร้อยแล้ว`);
    }

    async function toggleAssignmentComplete(asgId) {
        const a = allAssignments.find(x => x.id === asgId);
        if (!a) return;
        a.status = a.status === 'completed' ? 'in_progress' : 'completed';
        a.updated_at = new Date().toISOString();
        await upsertAssignmentRecord(a);
        renderAll();
    }

    async function deleteAssignment(asgId) {
        const a = allAssignments.find(x => x.id === asgId);
        if (!a) return;
        if (!confirm(`ต้องการลบงานมอบหมาย "${a.title}" ใช่หรือไม่?`)) return;
        allAssignments = allAssignments.filter(x => x.id !== asgId);
        saveToLocalCache();
        const sb = initSupabase();
        if (sb) {
            try { await sb.from('assignments').delete().eq('id', asgId); } catch (_) { }
        }
        renderAll();
        notify('ลบงานมอบหมายเรียบร้อยแล้ว');
    }

    // --------------------------------------------------------------------------
    // AUTOMATIC CROSS-MODULE HOOK: Record Employee Work from PCTS Operations!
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
            const category = activity.category || inferWorkCategoryFromText(`${activity.projectName || ''} ${activity.taskName || ''} ${activity.title || ''}`, activity.workType || '');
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
                    employee_id: emp.supabaseId || emp.id,
                    assignment_id: null,
                    title: activity.title || 'รายงานผลการปฏิบัติงานจากระบบ PCTS',
                    description: activity.description || activity.title || '-',
                    work_date: workDate,
                    category,
                    location: activity.location || activity.projectName || 'กฟก.3',
                    notes: `ซิงค์อัตโนมัติจากการรายงานปฏิบัติงานในระบบ PCTS ${metaTags} ${syncTag}`,
                    status: 'approved',
                    attachments: newAtts,
                    approved_by: CORE_EMPLOYEES[0].supabaseId,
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

    // One-click retroactive sync from existing PCTS project field reports
    async function syncFromPctsProjectLogs() {
        if (!canAccessEmpWork()) return;
        await fetchCloudData(false);
        const projs = Array.isArray(window.projects) ? window.projects : [];
        let added = 0;

        for (const p of projs) {
            const gal = Array.isArray(p.gallery) ? p.gallery : [];
            // Group gallery items by (date + taskId + uploader)
            const groups = new Map();
            gal.forEach(g => {
                if (!g || !g.date) return;
                let empId = g.uploaderEmpId || '';
                let empName = g.uploaderName || '';
                let empPos = g.uploaderPosition || '';
                let cleanDesc = String(g.desc || '').trim();
                const m = cleanDesc.match(/\[\s*ผู้ตรวจ:\s*([^|\]]*?)(?:\|\s*รหัส:\s*([^|\]]*?))?(?:\|\s*ตำแหน่ง:\s*([^\]]*?))?\]\s*$/);
                if (m) {
                    cleanDesc = cleanDesc.slice(0, m.index).trim();
                    empName = empName || (m[1] || '').trim();
                    empId = empId || (m[2] || '').trim();
                    empPos = empPos || (m[3] || '').trim();
                }
                const emp = resolveEmployee({ empId, name: empName });
                if (!emp) return;

                const gKey = `${emp.id}|${g.date}|${p.id}|${g.taskId || g.taskName || 'general'}`;
                if (!groups.has(gKey)) {
                    groups.set(gKey, {
                        emp,
                        date: g.date,
                        taskId: g.taskId || '',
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

                // Also avoid duplicating if employee already has a report on that exact date mentioning the same station
                const normProj = String(p.name || '').replace(/สถานีไฟฟ้า|\(ชั่วคราว\)|\s+/g, '');
                const alreadyManual = allReports.some(r => {
                    const rEmp = resolveEmployee(r.employee_id, r.notes);
                    return rEmp && rEmp.id === b.emp.id && r.work_date === b.date && normProj && String(r.title + ' ' + r.location).includes(normProj.slice(0, 6));
                });
                if (alreadyManual) continue;

                const nowIso = new Date().toISOString();
                await upsertReportRecord({
                    id: 'pcts_auto_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
                    employee_id: b.emp.supabaseId || b.emp.id,
                    assignment_id: null,
                    title: `ควบคุมและรายงานความก้าวหน้า ${p.name} (${b.taskName})`,
                    description: Array.from(b.descs).join(' / ') || `รายงานความก้าวหน้างาน ${b.taskName}`,
                    work_date: b.date,
                    category: inferWorkCategoryFromText(`${p.name} ${b.taskName}`, p.workType || ''),
                    location: p.name,
                    notes: `ซิงค์จากรายงานความก้าวหน้าโครงการ PCTS [EMP_CODE:${b.emp.empCode || ''}][EMP_NAME:${b.emp.name}] ${syncTag}`,
                    status: 'approved',
                    attachments: b.atts,
                    approved_by: CORE_EMPLOYEES[0].supabaseId,
                    approved_at: nowIso,
                    created_at: nowIso,
                    updated_at: nowIso
                });
                added++;
            }
        }

        renderAll();
        notify(added > 0
            ? `ซิงค์ผลงานจากการรายงานในโครงการเพิ่ม ${added} รายการเรียบร้อยแล้ว`
            : 'ข้อมูลผลงานซิงค์ครบถ้วนเป็นปัจจุบันอยู่แล้ว');
    }

    // --------------------------------------------------------------------------
    // Import Excel/CSV/PDF & Export Excel + Official PEA 3-Part Print Report
    // --------------------------------------------------------------------------
    async function handleImportFile(file) {
        if (!file || !canAccessEmpWork()) return;
        const ext = (file.name.split('.').pop() || '').toLowerCase();

        if (ext === 'pdf') {
            try {
                if (typeof window.ensurePdfJs === 'function') await window.ensurePdfJs();
                const buf = await file.arrayBuffer();
                const pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
                let extractedText = '';
                for (let pNo = 1; pNo <= Math.min(pdf.numPages, 5); pNo++) {
                    const pg = await pdf.getPage(pNo);
                    const tc = await pg.getTextContent();
                    extractedText += tc.items.map(it => it.str).join(' ');
                }
                if (extractedText.trim().length < 30) {
                    notify('ไฟล์ PDF นี้เป็นไฟล์ภาพสแกน (ไม่มีชั้นข้อความ) แนะนำให้นำเข้าเป็นไฟล์ Excel (.xlsx) หรือส่งไฟล์ PDF ในแชทเพื่อให้ระบบแปลงเข้าฐานข้อมูลให้ทันทีครับ', 'warning');
                    return;
                }
                notify('อ่านข้อความจาก PDF สำเร็จ กรุณาตรวจสอบหรือใช้ไฟล์ Excel มาตรฐานเพื่อนำเข้าหลายรายการพร้อมกัน', 'warning');
            } catch (err) {
                notify('ไม่สามารถอ่านไฟล์ PDF ได้: ' + (err.message || err), 'error');
            }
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
                const rawDate = String(row['วันที่'] || row['วันที่ปฏิบัติงาน'] || row['work_date'] || '').trim();
                if (!title || !rawDate) continue;

                let isoDate = rawDate.slice(0, 10);
                // Convert BE YYYY-MM-DD (e.g. 2569-04-10) to CE 2026-04-10 for DB consistency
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
                    employee_id: emp.supabaseId || emp.id,
                    assignment_id: null,
                    title,
                    description: desc,
                    work_date: isoDate,
                    category: cat,
                    location: loc,
                    notes: `[EMP_CODE:${emp.empCode || ''}][EMP_NAME:${emp.name}]`,
                    status: 'approved',
                    attachments: [],
                    approved_by: CORE_EMPLOYEES[0].supabaseId,
                    approved_at: nowIso,
                    created_at: nowIso,
                    updated_at: nowIso
                });
                importedCount++;
            }

            renderAll();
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
                return {
                    'ลำดับ': i + 1,
                    'ปี พ.ศ.': yearBe,
                    'ไตรมาส': quarter,
                    'วันที่': r.work_date || '',
                    'วันที่ (ไทย)': formatThaiShortDate(r.work_date),
                    'รหัสพนักงาน': emp?.empCode || '',
                    'ผู้ปฏิบัติงาน': emp?.name || '',
                    'ตำแหน่ง': emp?.position || '',
                    'ชื่องาน / ภารกิจ': r.title || '',
                    'ที่มาของงาน': isAutoSyncedReport(r) ? 'ซิงค์อัตโนมัติ PCTS' : (r.assignment_id ? 'งานมอบหมาย' : 'ทั่วไป'),
                    'ประเภทงาน': cat.label,
                    'สถานที่ปฏิบัติงาน': r.location || '',
                    'รายละเอียดผลการปฏิบัติงาน': r.description || '',
                    'หมายเหตุ': cleanDisplayNotes(r.notes),
                    'สถานะ': (r.status || 'approved') === 'approved' ? 'อนุมัติแล้ว' : 'รออนุมัติ'
                };
            });

            const wb = window.XLSX.utils.book_new();
            const ws = window.XLSX.utils.json_to_sheet(rows.length ? rows : [{ 'หมายเหตุ': 'ไม่มีข้อมูล' }]);
            ws['!cols'] = [{ wch: 7 }, { wch: 9 }, { wch: 8 }, { wch: 12 }, { wch: 15 }, { wch: 12 }, { wch: 24 }, { wch: 18 }, { wch: 38 }, { wch: 18 }, { wch: 30 }, { wch: 24 }, { wch: 48 }, { wch: 28 }, { wch: 14 }];
            window.XLSX.utils.book_append_sheet(wb, ws, 'ผลงานพนักงาน');
            window.XLSX.writeFile(wb, `รายงานผลการปฏิบัติงานพนักงาน_ผจส_${state.selectedYear}.xlsx`);
            notify('ส่งออกไฟล์ Excel ผลงานพนักงานเรียบร้อยแล้ว');
        } catch (err) {
            notify('ส่งออก Excel ไม่สำเร็จ: ' + (err.message || err), 'error');
        }
    }

    // Official 3-Part PEA A4 Print Report (Executive Summary + Individual Performance + Assigned Tasks)
    function printReport(singleEmpId = null) {
        if (!canAccessEmpWork()) return;
        const dir = getEmployeesDirectory();
        const targetEmployees = singleEmpId
            ? dir.filter(e => e.id === singleEmpId)
            : (state.filterEmp !== 'all' ? dir.filter(e => e.id === state.filterEmp) : dir);
        if (!targetEmployees.length) return;

        const scoped = getScopedReports();
        const asgs = getScopedAssignments();
        const curUser = getCurrentLoggedEmployee();
        const todayThai = new Date().toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' });
        const periodLabel = state.selectedYear === 'all'
            ? 'รวมทุกปี พ.ศ.'
            : `ประจำปี พ.ศ. ${state.selectedYear} (${state.selectedQuarter === 'all' ? 'ไตรมาส 1, ไตรมาส 2, ไตรมาส 3, ไตรมาส 4' : state.selectedQuarter})`;

        const empBlocks = targetEmployees.map((emp, idx) => {
            const logs = scoped
                .filter(r => {
                    const res = resolveEmployee(r.employee_id, r.notes);
                    return res && res.id === emp.id;
                })
                .sort((a, b) => String(a.work_date || '').localeCompare(String(b.work_date || '')));
            const myAsgs = asgs.filter(a => {
                const res = resolveEmployee(a.assigned_to);
                return res && res.id === emp.id;
            });
            return {
                idx: idx + 1,
                emp,
                logs,
                myAsgs,
                asgDone: myAsgs.filter(a => a.status === 'completed').length,
                trans: logs.filter(r => r.category === 'transmission_line').length,
                sub: logs.filter(r => r.category === 'substation').length,
                permit: logs.filter(r => r.category === 'permit').length,
                meeting: logs.filter(r => r.category === 'meeting').length,
                other: logs.filter(r => !['transmission_line', 'substation', 'permit', 'meeting'].includes(r.category)).length
            };
        });

        const totLogs = empBlocks.reduce((s, b) => s + b.logs.length, 0);
        const totTrans = empBlocks.reduce((s, b) => s + b.trans, 0);
        const totSub = empBlocks.reduce((s, b) => s + b.sub, 0);
        const totPermit = empBlocks.reduce((s, b) => s + b.permit, 0);
        const totMeet = empBlocks.reduce((s, b) => s + b.meeting, 0);
        const totOther = empBlocks.reduce((s, b) => s + b.other, 0);
        const totAsgAll = empBlocks.reduce((s, b) => s + b.myAsgs.length, 0);
        const totAsgDone = empBlocks.reduce((s, b) => s + b.asgDone, 0);
        const totAsgPct = totAsgAll > 0 ? Math.round((totAsgDone / totAsgAll) * 100) : 100;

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
                <td class="c">${b.myAsgs.length > 0 ? `${b.asgDone}/${b.myAsgs.length}` : '-'}</td>
            </tr>
        `).join('');

        const individualSectionsHtml = empBlocks.map(b => {
            const logRows = b.logs.map((r, i) => {
                const { quarter } = getDateYearBeAndQuarter(r.work_date);
                const cat = getCategoryMeta(r.category);
                const originTxt = isAutoSyncedReport(r) ? 'ซิงค์ PCTS' : (r.assignment_id ? 'มอบหมาย' : 'ทั่วไป');
                return `
                    <tr>
                        <td class="c">${i + 1}</td>
                        <td style="white-space:nowrap;"><span class="qpill">${quarter}</span> ${formatThaiShortDate(r.work_date)}</td>
                        <td><strong>${esc(r.title || '-')}</strong></td>
                        <td class="c">${originTxt}</td>
                        <td class="c">${esc(cat.label)}</td>
                        <td>${esc(r.location || '-')}</td>
                        <td style="white-space:pre-wrap;">${esc(r.description || '-')}</td>
                        <td class="c"><span class="okpill">${(r.status || 'approved') === 'approved' ? 'อนุมัติแล้ว' : 'รออนุมัติ'}</span></td>
                    </tr>
                `;
            }).join('') || `<tr><td colspan="8" class="c" style="padding:18px;color:#64748b;">ไม่มีรายการผลการปฏิบัติงานในช่วงเวลาที่เลือก</td></tr>`;

            return `
                <div class="indiv-block">
                    <div class="indiv-hdr">
                        <div>
                            <strong>${b.idx}. ${esc(b.emp.name)}</strong>
                            <div style="font-size:10.5px;color:#475569;">${esc(b.emp.position)} • ${esc(b.emp.roleTitle)} • แผนกจัดการงานก่อสร้างระบบส่งและสถานีไฟฟ้า (ผจส.กรย.(ก3))</div>
                        </div>
                        <div style="font-weight:700;color:#742c81;">ผลงานรวม: ${b.logs.length} รายการ (สายส่ง ${b.trans} | สถานี ${b.sub} | ขออนุญาต ${b.permit} | ประชุม ${b.meeting} | อื่นๆ ${b.other})</div>
                    </div>
                    <table class="ptbl">
                        <thead>
                            <tr>
                                <th style="width:36px;">ลำดับ</th>
                                <th style="width:98px;">วันที่ / ไตรมาส</th>
                                <th style="width:170px;">ชื่องาน / ภารกิจ</th>
                                <th style="width:62px;">ที่มา</th>
                                <th style="width:118px;">ประเภทงาน</th>
                                <th style="width:105px;">สถานที่ปฏิบัติงาน</th>
                                <th>รายละเอียดผลการปฏิบัติงาน</th>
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
                        <span>จำนวนพนักงานในรายงาน: <strong>${empBlocks.length} ท่าน</strong></span>
                    </div>
                    <div class="kpis">
                        <div class="kpi"><span>ผลงานทั้งหมด</span><strong>${totLogs} รายการ</strong><small>ทุกประเภทงานที่บันทึก</small></div>
                        <div class="kpi"><span>งานมอบหมายสำเร็จ</span><strong style="color:#059669;">${totAsgDone}/${totAsgAll} งาน</strong><small>อัตราสำเร็จ ${totAsgPct}%</small></div>
                        <div class="kpi"><span>สายส่ง + สถานีไฟฟ้า</span><strong style="color:#0284c7;">${totTrans + totSub} รายการ</strong><small>สายส่ง ${totTrans} | สถานี ${totSub}</small></div>
                        <div class="kpi"><span>พนักงานในรายงาน</span><strong style="color:#d97706;">${empBlocks.length} ท่าน</strong><small>สังกัด ผจส.กรย.(ก3)</small></div>
                    </div>

                    <div class="sec-title">ส่วนที่ 1: ตารางสรุปภาพรวมผลการปฏิบัติงาน (Executive Summary)</div>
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
                                <th>งานมอบหมาย</th>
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
                                <td class="c">${totAsgDone}/${totAsgAll} (${totAsgPct}%)</td>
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
                    window.addEventListener('load', function() { setTimeout(function() { window.print(); }, 300); });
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
        el('empwAssignForm')?.addEventListener('submit', saveAssignmentFromModal);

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
        openAssignModal,
        openReportForAssignment: (asgId) => openAddWorkModal(asgId, null),
        approveReport,
        deleteReport,
        toggleAssignmentComplete,
        deleteAssignment,
        recordActivityFromSystem,
        syncFromPctsProjectLogs,
        exportExcel,
        printReport: (empId = null) => printReport(empId),
        closeModal: (id) => el(id)?.classList.remove('show')
    };
})();
