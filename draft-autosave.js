/**
 * ============================================================================
 * PCTS v8.3 — Field Form Auto-Save Draft Engine (window.PCTSDraftManager)
 * ============================================================================
 * ป้องกันข้อมูลที่พิมพ์ค้างไว้สูญหายบนมือถือและคอมพิวเตอร์ เมื่อสลับแอปไปถ่ายรูป
 * สัญญาณอินเทอร์เน็ตหลุด หรือเผลอรีเฟรชหน้าเว็บ สำหรับ:
 *   1. ฟอร์มรายงานความก้าวหน้างานก่อสร้าง (#editorForm)
 *   2. ฟอร์มบันทึกผลงานพนักงาน (#empwWorkForm - เฉพาะตอนสร้างรายการใหม่)
 */
(function () {
    'use strict';

    const EDITOR_DRAFT_PREFIX = 'pcts_draft_editor_v1_';
    const EMPW_DRAFT_PREFIX = 'pcts_draft_empw_v1_';

    let editorTimer = null;
    let empwTimer = null;
    let isRestoringEditor = false;
    let isRestoringEmpw = false;

    function getUserScopeKey() {
        try {
            const info = (typeof window.getCurrentUserInfo === 'function') ? (window.getCurrentUserInfo() || {}) : {};
            const raw = info.employee_id || info.email || window.currentUserEmpId || window.currentUserEmail || 'default';
            return String(raw).toLowerCase().replace(/[^a-z0-9_-]/g, '_');
        } catch (_) {
            return 'default';
        }
    }

    function fmtTimeHHMM(ts) {
        const d = ts ? new Date(ts) : new Date();
        if (isNaN(d.getTime())) return '';
        return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} น.`;
    }

    function ensureStatusBanner(containerEl, bannerId, onClearClick) {
        if (!containerEl) return null;
        let bar = document.getElementById(bannerId);
        if (!bar) {
            bar = document.createElement('div');
            bar.id = bannerId;
            bar.className = 'pcts-draft-status-bar';
            bar.style.display = 'none';
            bar.innerHTML = `
                <div class="pcts-draft-status-left">
                    <i class="fa-solid fa-cloud-arrow-up"></i>
                    <span class="pcts-draft-text">บันทึกร่างอัตโนมัติแล้ว</span>
                </div>
                <button type="button" class="pcts-draft-clear-btn" title="ล้างข้อมูลร่างที่จำไว้">ล้างร่าง</button>
            `;
            containerEl.insertBefore(bar, containerEl.firstChild);
            bar.querySelector('.pcts-draft-clear-btn')?.addEventListener('click', (e) => {
                e.preventDefault();
                if (typeof onClearClick === 'function') onClearClick();
            });
        }
        return bar;
    }

    function setBannerState(bannerId, visible, messageHtml) {
        const bar = document.getElementById(bannerId);
        if (!bar) return;
        if (!visible) {
            bar.style.display = 'none';
            return;
        }
        const txt = bar.querySelector('.pcts-draft-text');
        if (txt) txt.innerHTML = messageHtml;
        bar.style.display = 'flex';
    }

    /* =========================================================================
     * 1. Construction Progress Form (#editorForm) Auto-Save & Restore
     * ========================================================================= */
    function getEditorKey() {
        return EDITOR_DRAFT_PREFIX + getUserScopeKey();
    }

    function saveEditorDraftNow() {
        if (isRestoringEditor) return;
        const form = document.getElementById('editorForm');
        if (!form) return;

        const projectId = document.getElementById('editorProjectSelect')?.value || '';
        const taskId = document.getElementById('editorTaskSelect')?.value || '';
        const reportDate = document.getElementById('reportDate')?.value || '';
        const actual = document.getElementById('taskActualInput')?.value || '';
        const desc = document.getElementById('editorTaskDesc')?.value || '';

        // Save only when user has typed notes, % progress, or chosen a task
        const hasMeaningfulContent = Boolean(desc.trim() || actual.trim() || taskId);
        if (!hasMeaningfulContent) {
            return;
        }

        const payload = {
            projectId,
            taskId,
            reportDate,
            actual,
            desc,
            savedAt: Date.now()
        };

        try {
            localStorage.setItem(getEditorKey(), JSON.stringify(payload));
            ensureStatusBanner(form, 'editorDraftStatusBar', () => clearEditorDraft(true));
            setBannerState('editorDraftStatusBar', true, `บันทึกร่างอัตโนมัติแล้ว (${fmtTimeHHMM(payload.savedAt)})`);
        } catch (_) { }
    }

    function scheduleEditorSave() {
        if (isRestoringEditor) return;
        clearTimeout(editorTimer);
        editorTimer = setTimeout(saveEditorDraftNow, 320);
    }

    function restoreEditorDraft() {
        const form = document.getElementById('editorForm');
        if (!form) return false;

        let draft = null;
        try {
            const raw = localStorage.getItem(getEditorKey());
            if (raw) draft = JSON.parse(raw);
        } catch (_) { }
        if (!draft || (!draft.desc && !draft.actual && !draft.taskId)) return false;

        const projSel = document.getElementById('editorProjectSelect');
        const taskSel = document.getElementById('editorTaskSelect');
        const dateInp = document.getElementById('reportDate');
        const actualInp = document.getElementById('taskActualInput');
        const descInp = document.getElementById('editorTaskDesc');

        // Wait until project options are populated
        if (projSel && draft.projectId && projSel.options.length <= 1) {
            return false;
        }

        isRestoringEditor = true;
        try {
            if (projSel && draft.projectId && Array.from(projSel.options).some(o => o.value === String(draft.projectId))) {
                projSel.value = String(draft.projectId);
                projSel.dispatchEvent(new Event('change'));
            }
            if (taskSel && draft.taskId && Array.from(taskSel.options).some(o => o.value === String(draft.taskId))) {
                taskSel.value = String(draft.taskId);
                taskSel.dispatchEvent(new Event('change'));
            }
            if (dateInp && draft.reportDate) {
                dateInp.value = draft.reportDate;
            }
            if (actualInp && draft.actual !== undefined && draft.actual !== '') {
                actualInp.value = draft.actual;
                actualInp.dispatchEvent(new Event('input'));
            }
            if (descInp && draft.desc) {
                descInp.value = draft.desc;
            }

            ensureStatusBanner(form, 'editorDraftStatusBar', () => clearEditorDraft(true));
            setBannerState('editorDraftStatusBar', true, `กู้คืนร่างที่พิมพ์ค้างไว้เมื่อ ${fmtTimeHHMM(draft.savedAt)}`);
            return true;
        } finally {
            isRestoringEditor = false;
        }
    }

    function clearEditorDraft(resetFields = false) {
        clearTimeout(editorTimer);
        try {
            localStorage.removeItem(getEditorKey());
        } catch (_) { }
        setBannerState('editorDraftStatusBar', false, '');

        if (resetFields) {
            const actualInp = document.getElementById('taskActualInput');
            const descInp = document.getElementById('editorTaskDesc');
            if (actualInp) {
                actualInp.value = '';
                actualInp.dispatchEvent(new Event('input'));
            }
            if (descInp) descInp.value = '';
        }
    }

    /* =========================================================================
     * 2. Employee Work Performance Modal (#empwWorkForm) Auto-Save & Restore
     * ========================================================================= */
    function getEmpwKey() {
        return EMPW_DRAFT_PREFIX + getUserScopeKey();
    }

    function saveEmpwDraftNow() {
        if (isRestoringEmpw) return;
        // Only auto-save drafts for NEW work reports, never overwrite when editing an existing saved record
        const editId = document.getElementById('empwEditId')?.value?.trim();
        if (editId) return;

        const formBody = document.querySelector('#empwWorkForm .empw-modal-body');
        if (!formBody) return;

        const workDate = document.getElementById('empwFormDate')?.value || '';
        const category = document.getElementById('empwFormCategory')?.value || 'substation';
        const title = document.getElementById('empwFormTitle')?.value || '';
        const location = document.getElementById('empwFormLocation')?.value || '';
        const vehicle = document.getElementById('empwFormVehicle')?.value || '';
        const description = document.getElementById('empwFormDescription')?.value || '';

        if (!title.trim() && !location.trim() && !vehicle.trim() && !description.trim()) {
            return;
        }

        const payload = {
            workDate,
            category,
            title,
            location,
            vehicle,
            description,
            savedAt: Date.now()
        };

        try {
            localStorage.setItem(getEmpwKey(), JSON.stringify(payload));
            ensureStatusBanner(formBody, 'empwDraftStatusBar', () => clearEmpwDraft(true));
            setBannerState('empwDraftStatusBar', true, `บันทึกร่างอัตโนมัติแล้ว (${fmtTimeHHMM(payload.savedAt)})`);
        } catch (_) { }
    }

    function scheduleEmpwSave() {
        if (isRestoringEmpw) return;
        const editId = document.getElementById('empwEditId')?.value?.trim();
        if (editId) return;
        clearTimeout(empwTimer);
        empwTimer = setTimeout(saveEmpwDraftNow, 300);
    }

    function restoreEmpwDraft() {
        const editId = document.getElementById('empwEditId')?.value?.trim();
        if (editId) {
            setBannerState('empwDraftStatusBar', false, '');
            return false;
        }
        const formBody = document.querySelector('#empwWorkForm .empw-modal-body');
        if (!formBody) return false;

        let draft = null;
        try {
            const raw = localStorage.getItem(getEmpwKey());
            if (raw) draft = JSON.parse(raw);
        } catch (_) { }

        if (!draft || (!draft.title && !draft.description && !draft.location && !draft.vehicle)) {
            setBannerState('empwDraftStatusBar', false, '');
            return false;
        }

        isRestoringEmpw = true;
        try {
            if (draft.workDate && document.getElementById('empwFormDate')) {
                document.getElementById('empwFormDate').value = draft.workDate;
            }
            if (draft.category && document.getElementById('empwFormCategory')) {
                document.getElementById('empwFormCategory').value = draft.category;
            }
            if (draft.title && document.getElementById('empwFormTitle')) {
                document.getElementById('empwFormTitle').value = draft.title;
            }
            if (draft.location && document.getElementById('empwFormLocation')) {
                document.getElementById('empwFormLocation').value = draft.location;
            }
            if (draft.vehicle && document.getElementById('empwFormVehicle')) {
                document.getElementById('empwFormVehicle').value = draft.vehicle;
            }
            if (draft.description && document.getElementById('empwFormDescription')) {
                document.getElementById('empwFormDescription').value = draft.description;
            }

            ensureStatusBanner(formBody, 'empwDraftStatusBar', () => clearEmpwDraft(true));
            setBannerState('empwDraftStatusBar', true, `กู้คืนร่างที่พิมพ์ค้างไว้เมื่อ ${fmtTimeHHMM(draft.savedAt)}`);
            return true;
        } finally {
            isRestoringEmpw = false;
        }
    }

    function clearEmpwDraft(resetFields = false) {
        clearTimeout(empwTimer);
        try {
            localStorage.removeItem(getEmpwKey());
        } catch (_) { }
        setBannerState('empwDraftStatusBar', false, '');

        if (resetFields) {
            ['empwFormTitle', 'empwFormLocation', 'empwFormVehicle', 'empwFormDescription'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.value = '';
            });
        }
    }

    function bindDraftListeners() {
        const editorFields = ['editorProjectSelect', 'editorTaskSelect', 'reportDate', 'taskActualInput', 'editorTaskDesc'];
        editorFields.forEach(id => {
            const el = document.getElementById(id);
            if (el && !el._draftBound) {
                el._draftBound = true;
                el.addEventListener('input', scheduleEditorSave);
                el.addEventListener('change', scheduleEditorSave);
            }
        });

        const empwFields = ['empwFormDate', 'empwFormCategory', 'empwFormTitle', 'empwFormLocation', 'empwFormVehicle', 'empwFormDescription'];
        empwFields.forEach(id => {
            const el = document.getElementById(id);
            if (el && !el._draftBound) {
                el._draftBound = true;
                el.addEventListener('input', scheduleEmpwSave);
                el.addEventListener('change', scheduleEmpwSave);
            }
        });

        // Flush immediately when mobile browser backgrounds (e.g. opening Camera or switching apps)
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') {
                if (document.getElementById('editor-view')?.classList.contains('active')) {
                    saveEditorDraftNow();
                }
                if (document.getElementById('empwWorkModal')?.classList.contains('show')) {
                    saveEmpwDraftNow();
                }
            }
        });
        window.addEventListener('pagehide', () => {
            if (document.getElementById('editor-view')?.classList.contains('active')) {
                saveEditorDraftNow();
            }
            if (document.getElementById('empwWorkModal')?.classList.contains('show')) {
                saveEmpwDraftNow();
            }
        });

        // Attempt restore on #editorForm once projects finish loading
        let tries = 0;
        const tryRestoreTimer = setInterval(() => {
            tries++;
            if (restoreEditorDraft() || tries >= 12) {
                clearInterval(tryRestoreTimer);
            }
        }, 700);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bindDraftListeners);
    } else {
        setTimeout(bindDraftListeners, 100);
    }

    window.PCTSDraftManager = {
        saveEditorDraftNow,
        restoreEditorDraft,
        clearEditorDraft,
        saveEmpwDraftNow,
        restoreEmpwDraft,
        clearEmpwDraft,
        hideEmpwBanner: () => setBannerState('empwDraftStatusBar', false, '')
    };
})();
