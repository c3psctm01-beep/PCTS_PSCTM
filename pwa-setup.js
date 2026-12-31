/**
 * ==============================================================================
 * PCTS (PEA Construction Tracking System)
 * Module: pwa-setup.js - PWA Registration, Zero-Click Smart Auto-Updater,
 *                        Global Error Shield & WebView Helper
 * ==============================================================================
 */

(function () {
    'use strict';

    let deferredPrompt = null;
    let swHadInitialController = Boolean('serviceWorker' in navigator && navigator.serviceWorker.controller);
    let swRegistration = null;
    let initialSwSignature = null;
    let lastUpdateCheckTs = 0;
    let lastEditableInputTs = 0;
    let pendingAutoUpdate = null;
    let deferredWatcherTimer = null;
    let isReloadingNow = false;
    const pageBootPerfTs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : 0;

    const AUTO_RELOAD_GUARD_KEY = 'pcts_auto_reload_guard';
    const JUST_UPDATED_KEY = 'pcts_just_auto_updated';
    const SAVED_VIEW_STATE_KEY = 'pcts_auto_reload_view';
    const BACKGROUND_CHECK_INTERVAL_MS = 3 * 60 * 1000; // ตรวจอัปเดตอัตโนมัติทุก 3 นาทีเมื่อเปิดหน้าจอค้างไว้

    window.PCTS_APP_VERSION = 'v8.60';

    const PCTS_CHANGELOG_HISTORY = [
        {
            version: 'v8.60',
            date: '31 ธ.ค. 2569',
            tag: 'ล่าสุด',
            highlights: [
                'ระบบรันเลข Build & Service Worker Cache อัตโนมัติบน GitHub Actions ทุกครั้งที่มีการอัปเดตโค้ด',
                'แยกโหลดโมดูลเฉพาะทางแบบ Lazy-Load (PowerPoint, PDF, อ่านแบบ AI, ZIP รูปภาพ) ลดขนาดโหลดแรก ~470 KB เปิดแอปไวขึ้นชัดเจน',
                'คิวเก็บรูปถ่ายภาคสนามออฟไลน์ (Offline Photo Outbox) บันทึกหน้างานอับสัญญาณได้ทันที และซิงค์รูปขึ้น Cloud อัตโนมัติเมื่อมีสัญญาณ',
                'ระบบสำรองฐานข้อมูล Supabase อัตโนมัติรายวัน (Automated Encrypted Cloud Backup) และหน้าต่างสรุปรายการอัปเดตใหม่ (What\'s New)'
            ]
        },
        {
            version: 'v8.59',
            date: '31 ธ.ค. 2569',
            highlights: [
                'ระบบอัปเดตแอปอัตโนมัติ (Zero-Click Auto-Update) ไม่ต้องกดปุ่มรีเฟรชเองทุกครั้ง',
                'Smart Busy Guard ชะลอการรีเฟรชขณะกำลังพิมพ์ฟอร์มหรือเปิดหน้าต่างแก้ไขงาน พร้อมจำหน้าจอเดิมหลังอัปเดต'
            ]
        },
        {
            version: 'v8.58',
            date: '29 ธ.ค. 2569',
            highlights: [
                'แยกสไลด์กราฟ S-Curve ใน PowerPoint (.pptx) รายโครงการตามปีที่เลือก แยกหมวดสายส่ง 115 kV และสถานีไฟฟ้าชัดเจน'
            ]
        },
        {
            version: 'v8.57',
            date: '29 ธ.ค. 2569',
            highlights: [
                'ชุดไอคอนแอปมาตรฐาน กฟภ. เสาคอนกรีตสายส่ง 115 kV (SVG, iOS, Maskable PWA) และมาตรฐานชื่อหน่วยงาน ผจส.กรย.ฝวบ.กฟก.3'
            ]
        },
        {
            version: 'v8.55',
            date: '29 ธ.ค. 2569',
            highlights: [
                'ยกระดับประสิทธิภาพความลื่นไหล 60fps ลดภาระ DOM/CPU ลง 49% ครอบคลุมแดชบอร์ด รายโครงการ CLSD และผลงานพนักงาน'
            ]
        }
    ];

    // Global runtime & unhandled Promise rejection shield: prevents transient network/CDN hiccups from breaking UI state
    window.addEventListener('unhandledrejection', (event) => {
        const reason = event?.reason;
        const msg = String(reason?.message || reason || '');
        if (/AbortError|NetworkError|Failed to fetch|Load failed|ResizeObserver/i.test(msg)) {
            console.warn('[PCTS Stability Shield] Transient async warning suppressed:', msg);
            event.preventDefault();
        }
    });

    window.addEventListener('error', (event) => {
        const msg = String(event?.message || '');
        if (/ResizeObserver loop/i.test(msg)) {
            event.preventDefault();
        }
    });

    // Track active typing in editable controls so background updates never interrupt mid-typing
    function isEditableElement(el) {
        if (!el || el === document.body || el === document.documentElement) return false;
        if (el.isContentEditable) return true;
        const tag = (el.tagName || '').toUpperCase();
        if (tag === 'TEXTAREA') return !el.readOnly && !el.disabled;
        if (tag === 'SELECT') return !el.disabled;
        if (tag === 'INPUT') {
            if (el.readOnly || el.disabled) return false;
            const type = String(el.type || 'text').toLowerCase();
            return !['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'hidden', 'color'].includes(type);
        }
        return false;
    }

    document.addEventListener('input', (e) => {
        if (isEditableElement(e.target)) {
            lastEditableInputTs = Date.now();
        }
    }, { passive: true, capture: true });

    document.addEventListener('keydown', (e) => {
        if (isEditableElement(e.target)) {
            lastEditableInputTs = Date.now();
        }
    }, { passive: true, capture: true });

    function hashStringFNV1a(str) {
        let h = 0x811c9dc5;
        for (let i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 0x01000193);
        }
        return (h >>> 0).toString(16) + ':' + str.length;
    }

    function parseSwVersionAndSignature(swText) {
        const m = String(swText || '').match(/pcts-pea-(v[\d.]+)-cache/i);
        const ver = (m && m[1]) ? m[1] : null;
        const sig = (ver || 'sw') + '#' + hashStringFNV1a(String(swText || ''));
        return { ver, sig };
    }

    function applyAppVersionToUI(verTag) {
        if (!verTag) return;
        window.PCTS_APP_VERSION = verTag;
        document.querySelectorAll('.top-header-badge').forEach((b) => {
            b.textContent = verTag;
            b.title = `PCTS ${verTag} — คลิกเพื่อดูรายการอัปเดตใหม่และตรวจสอบเวอร์ชันล่าสุด`;
            if (!b._pctsChangelogBound) {
                b._pctsChangelogBound = true;
                b.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    window.openPctsChangelogModal();
                });
            }
        });
        document.querySelectorAll('.sidebar-version-tag').forEach((wrap) => {
            wrap.title = `PCTS ${verTag} — คลิกเพื่อดูรายการอัปเดตใหม่และตรวจสอบเวอร์ชันล่าสุด`;
            if (!wrap._pctsChangelogBound) {
                wrap._pctsChangelogBound = true;
                wrap.addEventListener('click', (e) => {
                    e.preventDefault();
                    if (typeof window.toggleSidebar === 'function' && window.innerWidth <= 992) {
                        window.toggleSidebar(false);
                    }
                    window.openPctsChangelogModal();
                });
            }
        });
        document.querySelectorAll('.sidebar-version-tag span').forEach((s) => {
            s.innerHTML = `การไฟฟ้าส่วนภูมิภาค &bull; PCTS ${verTag}`;
        });
        const mobVerEl = document.getElementById('mobileProfileVersionValue');
        if (mobVerEl) mobVerEl.textContent = verTag;
        if (document.title && /PCTS/i.test(document.title)) {
            document.title = `PEA Construction Tracking System (PCTS ${verTag})`;
        }
    }

    function openPctsChangelogModal() {
        let backdrop = document.getElementById('pctsChangelogModal');
        if (!backdrop) {
            backdrop = document.createElement('div');
            backdrop.id = 'pctsChangelogModal';
            backdrop.className = 'pcts-changelog-backdrop';
            backdrop.addEventListener('click', (e) => {
                if (e.target === backdrop) closePctsChangelogModal();
            });
            document.body.appendChild(backdrop);
        }

        const curVer = window.PCTS_APP_VERSION || 'v8.60';
        const isOnline = navigator.onLine !== false;
        const pendingProj = window.PCTSOfflineOutbox?.getPendingProjectCount?.() || 0;
        const pendingPhotos = window.PCTSOfflineOutbox?.getPendingPhotoCount?.() || 0;
        const outboxSummary = (pendingProj > 0 || pendingPhotos > 0)
            ? `รอซิงค์ออฟไลน์: ${pendingProj} โครงการ • ${pendingPhotos} รูปถ่าย`
            : 'ข้อมูลและรูปถ่ายซิงค์เป็นปัจจุบันครบถ้วน';

        const itemsHtml = PCTS_CHANGELOG_HISTORY.map((entry) => {
            const badgeHtml = entry.tag
                ? `<span class="pcts-cl-tag">${entry.tag}</span>`
                : '';
            const bullets = entry.highlights.map((h) => `<li>${h}</li>`).join('');
            return `
                <div class="pcts-cl-item ${entry.tag ? 'is-latest' : ''}">
                    <div class="pcts-cl-item-hdr">
                        <div class="pcts-cl-ver-group">
                            <span class="pcts-cl-ver">${entry.version}</span>
                            ${badgeHtml}
                        </div>
                        <span class="pcts-cl-date">${entry.date}</span>
                    </div>
                    <ul class="pcts-cl-list">${bullets}</ul>
                </div>
            `;
        }).join('');

        backdrop.innerHTML = `
            <div class="pcts-changelog-dialog" role="dialog" aria-modal="true" aria-label="รายการอัปเดตระบบ PCTS">
                <div class="pcts-cl-header">
                    <div class="pcts-cl-title-wrap">
                        <div class="pcts-cl-icon"><i class="fa-solid fa-sparkles"></i></div>
                        <div>
                            <h3>มีอะไรใหม่ในระบบ PCTS (${curVer})</h3>
                            <p>ระบบอัปเดตอัตโนมัติ (Zero-Click Auto-Update) • ผจส.กรย.ฝวบ.กฟก.3</p>
                        </div>
                    </div>
                    <button type="button" class="pcts-cl-close" id="btnClosePctsChangelog" title="ปิดหน้าต่าง">&times;</button>
                </div>
                <div class="pcts-cl-status-bar">
                    <div class="pcts-cl-status-info">
                        <span><i class="fa-solid fa-circle-check" style="color:#10b981;"></i> สถานะ: <strong>${isOnline ? 'ออนไลน์ (อัปเดตอัตโนมัติทำงานอยู่)' : 'ออฟไลน์ (พร้อมทำงานผ่านแคชในเครื่อง)'}</strong></span>
                        <span class="pcts-cl-substatus"><i class="fa-solid fa-cloud-arrow-up"></i> ${outboxSummary}</span>
                    </div>
                    <button type="button" class="pcts-cl-check-btn" id="btnPctsManualCheckUpdate">
                        <i class="fa-solid fa-arrows-rotate"></i>
                        <span>เช็กอัปเดตเดี๋ยวนี้</span>
                    </button>
                </div>
                <div class="pcts-cl-feedback" id="pctsChangelogCheckFeedback" style="display:none;"></div>
                <div class="pcts-cl-body">${itemsHtml}</div>
            </div>
        `;

        backdrop.classList.add('show');

        document.getElementById('btnClosePctsChangelog')?.addEventListener('click', closePctsChangelogModal);
        document.getElementById('btnPctsManualCheckUpdate')?.addEventListener('click', async (ev) => {
            const btn = ev.currentTarget;
            const fb = document.getElementById('pctsChangelogCheckFeedback');
            if (!btn) return;
            if (navigator.onLine === false) {
                if (fb) {
                    fb.style.display = 'block';
                    fb.className = 'pcts-cl-feedback is-warn';
                    fb.textContent = '⚠️ ขณะนี้อุปกรณ์ออฟไลน์อยู่ กรุณาเชื่อมต่ออินเทอร์เน็ตเพื่อตรวจสอบเวอร์ชันล่าสุด';
                }
                return;
            }
            btn.disabled = true;
            btn.innerHTML = `<i class="fa-solid fa-arrows-rotate fa-spin"></i> <span>กำลังตรวจสอบ...</span>`;
            const prevSig = initialSwSignature;
            await checkForAppUpdates(true);
            const latest = await fetchRemoteSwMetadata();
            setTimeout(() => {
                if (isReloadingNow) return;
                btn.disabled = false;
                btn.innerHTML = `<i class="fa-solid fa-arrows-rotate"></i> <span>เช็กอัปเดตเดี๋ยวนี้</span>`;
                if (fb) {
                    fb.style.display = 'block';
                    if (latest.sig && prevSig && latest.sig !== prevSig) {
                        fb.className = 'pcts-cl-feedback is-ok';
                        fb.textContent = `✨ พบเวอร์ชันใหม่ (${latest.ver || 'ล่าสุด'}) กำลังอัปเดตแอปให้อัตโนมัติ...`;
                    } else {
                        fb.className = 'pcts-cl-feedback is-ok';
                        fb.textContent = `✅ คุณกำลังใช้งานระบบเวอร์ชันล่าสุดแล้ว (${latest.ver || window.PCTS_APP_VERSION})`;
                    }
                }
            }, 600);
        });
    }

    function closePctsChangelogModal() {
        const backdrop = document.getElementById('pctsChangelogModal');
        if (backdrop) backdrop.classList.remove('show');
    }

    window.openPctsChangelogModal = openPctsChangelogModal;
    window.closePctsChangelogModal = closePctsChangelogModal;

    // ตรวจสอบว่าผู้ใช้กำลังพิมพ์ฟอร์ม เปิดหน้าต่าง Modal แก้ไขข้อมูล หรือแนบไฟล์ค้างไว้หรือไม่
    function isUserBusyEditingOrSaving() {
        try {
            if (window._pctsInPasswordRecovery) return true;

            // 1. กำลังบันทึกข้อมูลขึ้น Cloud เมื่อไม่เกิน 4 วินาทีที่ผ่านมา
            if (window._pctsLastLocalSave && (Date.now() - window._pctsLastLocalSave.timestamp < 4000)) {
                return true;
            }

            // 2. มีรูปถ่ายแนบค้างอยู่ในคิวฟอร์มรายงานภาคสนาม (ซึ่งไม่ควรรีเฟรชทิ้งก่อนกดส่ง)
            if (Array.isArray(window.mobileReportPhotos) && window.mobileReportPhotos.length > 0) {
                return true;
            }

            // 3. มีไฟล์ที่เลือกค้างไว้ใน <input type="file">
            const fileInputs = document.querySelectorAll('input[type="file"]');
            for (let i = 0; i < fileInputs.length; i++) {
                if (fileInputs[i].files && fileInputs[i].files.length > 0) {
                    return true;
                }
            }

            // 4. มีหน้าต่าง Modal เปิดใช้งานอยู่บนหน้าจอ
            const modals = document.querySelectorAll('.modal, .modal-overlay, [class*="modal-backdrop"], [id$="Modal"]');
            for (let i = 0; i < modals.length; i++) {
                const m = modals[i];
                if (m.id === 'pctsChangelogModal') continue;
                const tag = (m.tagName || '').toUpperCase();
                if (tag === 'BUTTON' || tag === 'A' || tag === 'SPAN' || tag === 'I') continue;
                const st = window.getComputedStyle(m);
                if (st.display !== 'none' && st.visibility !== 'hidden' && st.pointerEvents !== 'none' && parseFloat(st.opacity || '1') > 0.1) {
                    const p = m.parentElement;
                    const pst = p ? window.getComputedStyle(p) : null;
                    if (pst && (pst.display === 'none' || pst.visibility === 'hidden' || pst.pointerEvents === 'none' || parseFloat(pst.opacity || '1') <= 0.1)) {
                        continue;
                    }
                    const rect = m.getBoundingClientRect();
                    if (rect.width > 0 && rect.height > 0) {
                        return true;
                    }
                }
            }

            // 5. ผู้ใช้กำลังโฟกัสและพิมพ์ข้อมูลอยู่ในช่อง Input / Textarea ภายใน 45 วินาทีล่าสุด
            const activeEl = document.activeElement;
            if (isEditableElement(activeEl)) {
                const recentlyTyped = (Date.now() - lastEditableInputTs) < 45000;
                const inEditView = Boolean(
                    activeEl.closest('#editor-view.active') ||
                    activeEl.closest('#admin-view.active') ||
                    activeEl.closest('form')
                );
                if (recentlyTyped || inEditView) {
                    return true;
                }
            }
        } catch (_) { }
        return false;
    }

    // ป้องกันการรีโหลดซ้ำซ้อน (Circuit Breaker)
    function canAutoReloadForTarget(targetKey) {
        if (navigator.onLine === false) return false;
        try {
            const raw = sessionStorage.getItem(AUTO_RELOAD_GUARD_KEY);
            if (raw) {
                const guard = JSON.parse(raw);
                const age = Date.now() - (guard.ts || 0);
                if (age < 12000) return false;
                if (guard.key && targetKey && guard.key === targetKey && age < 90000) {
                    return false;
                }
            }
        } catch (_) { }
        return true;
    }

    // บันทึกหน้าจอ/แท็บปัจจุบันไว้ชั่วคราวเพื่อให้หลังอัปเดตอัตโนมัติกลับมาหน้าเดิมได้ทันทีแบบไร้รอยต่อ
    function captureActiveViewStateBeforeReload() {
        try {
            const activeSec = document.querySelector('.view-section.active');
            const sectionId = activeSec ? activeSec.id : 'psctm-dashboard-view';
            const activeAdminNav = document.querySelector('.sidebar-nav li.active[data-admin-tab]');
            const state = {
                sectionId,
                subtab: window.appState?.activeTab || 'tab-overview',
                projectViewMode: window.currentProjectViewMode || 'cards',
                projectId: (sectionId === 'project-detail-view' && window.currentProjectViewData)
                    ? window.currentProjectViewData.id
                    : null,
                adminTab: activeAdminNav ? activeAdminNav.getAttribute('data-admin-tab') : null,
                scrollY: Math.round(window.scrollY || 0),
                ts: Date.now()
            };
            sessionStorage.setItem(SAVED_VIEW_STATE_KEY, JSON.stringify(state));
        } catch (_) { }
    }

    function restoreActiveViewStateAfterReload() {
        let state = null;
        try {
            const raw = sessionStorage.getItem(SAVED_VIEW_STATE_KEY);
            if (!raw) return;
            sessionStorage.removeItem(SAVED_VIEW_STATE_KEY);
            state = JSON.parse(raw);
        } catch (_) {
            return;
        }
        if (!state || !state.sectionId || (Date.now() - (state.ts || 0) > 30000)) return;

        let attempts = 0;
        const tryRestore = () => {
            attempts++;
            const sec = state.sectionId;

            if (sec === 'psctm-dashboard-view') {
                if (state.subtab && state.subtab !== 'tab-overview' && typeof window.handlePsctmSubtabClick === 'function') {
                    window.handlePsctmSubtabClick(state.subtab);
                }
                if (state.scrollY > 0) setTimeout(() => window.scrollTo(0, state.scrollY), 120);
                return;
            }

            if (sec === 'dashboard-view') {
                if (state.projectViewMode === 'gis' && typeof window.openGisMapView === 'function') {
                    window.openGisMapView();
                } else {
                    document.getElementById('sidebarNavProjects')?.click();
                    if (state.projectViewMode && state.projectViewMode !== 'cards' && typeof window.switchProjectView === 'function') {
                        window.switchProjectView(state.projectViewMode);
                    }
                }
                if (state.scrollY > 0) setTimeout(() => window.scrollTo(0, state.scrollY), 150);
                return;
            }

            if (sec === 'clsd-closing-view') {
                const nav = document.getElementById('sidebarNavClsdClosing');
                if (nav) {
                    nav.click();
                    return;
                }
            }

            if (sec === 'manual-view') {
                const nav = document.querySelector('.sidebar-nav li[data-target="manual-view"]');
                if (nav) {
                    nav.click();
                    return;
                }
            }

            if (sec === 'project-detail-view' && state.projectId !== null && state.projectId !== undefined) {
                if (Array.isArray(window.projects) && window.projects.length > 0 && typeof window.viewProjectDetails === 'function') {
                    window.viewProjectDetails(state.projectId);
                    return;
                }
                if (attempts < 15) setTimeout(tryRestore, 350);
                return;
            }

            if (sec === 'editor-view' || sec === 'employee-work-view' || sec === 'admin-view') {
                const role = String(window.currentRole || window.authenticatedRole || 'viewer').toLowerCase();
                const allowed = (sec === 'admin-view') ? (role === 'admin') : (role === 'admin' || role === 'editor');
                if (!allowed) {
                    if (attempts < 15) setTimeout(tryRestore, 350);
                    return;
                }
                if (sec === 'admin-view' && typeof window.openAdminTab === 'function') {
                    window.openAdminTab(null, state.adminTab || 'adminTabProject');
                    return;
                }
                const nav = document.querySelector(`.sidebar-nav li[data-target="${sec}"]`);
                if (nav) nav.click();
            }
        };

        setTimeout(tryRestore, 220);
    }

    function showUpdateStatusPill(mode, verText, onClickAction) {
        let pill = document.getElementById('pctsSwUpdatePill');
        if (!pill) {
            pill = document.createElement('button');
            pill.type = 'button';
            pill.id = 'pctsSwUpdatePill';
            pill.className = 'pcts-sw-update-pill';
            document.body.appendChild(pill);
        }

        const labelVer = verText ? ` (${verText})` : '';
        pill.classList.remove('is-done', 'is-deferred');

        if (mode === 'updating') {
            pill.style.pointerEvents = 'none';
            pill.innerHTML = `
                <i class="fa-solid fa-arrows-rotate fa-spin"></i>
                <span>กำลังอัปเดตแอปเป็นเวอร์ชันล่าสุด${labelVer}...</span>
            `;
        } else if (mode === 'deferred') {
            pill.classList.add('is-deferred');
            pill.style.pointerEvents = 'auto';
            pill.innerHTML = `
                <i class="fa-solid fa-sparkles"></i>
                <span>มีอัปเดตใหม่${labelVer} — จะอัปเดตอัตโนมัติเมื่อทำรายการเสร็จ</span>
            `;
            pill.onclick = () => {
                if (typeof onClickAction === 'function') onClickAction();
            };
        } else if (mode === 'done') {
            pill.classList.add('is-done');
            pill.style.pointerEvents = 'none';
            pill.innerHTML = `
                <i class="fa-solid fa-circle-check"></i>
                <span>อัปเดตแอปเป็นเวอร์ชันล่าสุด${labelVer} อัตโนมัติแล้ว</span>
            `;
            setTimeout(() => {
                pill.classList.add('is-hiding');
                setTimeout(() => pill.remove(), 380);
            }, 2600);
        }
    }

    function showPostUpdateConfirmationIfAny() {
        try {
            const raw = sessionStorage.getItem(JUST_UPDATED_KEY);
            if (!raw) return;
            sessionStorage.removeItem(JUST_UPDATED_KEY);
            const info = JSON.parse(raw);
            if (info && (Date.now() - (info.ts || 0) < 30000)) {
                showUpdateStatusPill('done', info.ver || window.PCTS_APP_VERSION);
            }
        } catch (_) { }
    }

    function performSeamlessReload(newVer, targetKey) {
        if (isReloadingNow) return;
        isReloadingNow = true;

        if (deferredWatcherTimer) {
            clearInterval(deferredWatcherTimer);
            deferredWatcherTimer = null;
        }
        pendingAutoUpdate = null;

        // บันทึกร่างฟอร์มอัตโนมัติและจำหน้าจอปัจจุบันก่อนรีเฟรช
        if (window.PCTSDraftManager) {
            try { window.PCTSDraftManager.saveEditorDraftNow?.(); } catch (_) { }
            try { window.PCTSDraftManager.saveEmpwDraftNow?.(); } catch (_) { }
        }
        captureActiveViewStateBeforeReload();

        const now = Date.now();
        try {
            sessionStorage.setItem(AUTO_RELOAD_GUARD_KEY, JSON.stringify({
                key: targetKey || newVer || 'auto',
                ver: newVer || '',
                ts: now
            }));
            sessionStorage.setItem(JUST_UPDATED_KEY, JSON.stringify({
                ver: newVer || window.PCTS_APP_VERSION,
                ts: now
            }));
        } catch (_) { }

        showUpdateStatusPill('updating', newVer);

        // หากเพิ่งเปิดแอปขึ้นมาไม่เกิน 4 วินาที ให้รีเฟรชเข้าเวอร์ชันใหม่ทันทีอย่างรวดเร็ว
        const elapsedSinceBoot = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : 5000) - pageBootPerfTs;
        const delayMs = elapsedSinceBoot < 4000 ? 180 : 480;

        setTimeout(() => {
            window.location.reload();
        }, delayMs);
    }

    function startDeferredAutoUpdateWatcher() {
        if (deferredWatcherTimer) return;
        let idleStreak = 0;
        deferredWatcherTimer = setInterval(() => {
            if (!pendingAutoUpdate) {
                clearInterval(deferredWatcherTimer);
                deferredWatcherTimer = null;
                return;
            }
            if (!isUserBusyEditingOrSaving()) {
                idleStreak++;
                // รอให้พ้นจังหวะปิด Modal / บันทึกข้อมูลเสร็จ 1 รอบสั้นๆ แล้วอัปเดตอัตโนมัติทันที
                if (idleStreak >= 2) {
                    const { ver, key } = pendingAutoUpdate;
                    performSeamlessReload(ver, key);
                }
            } else {
                idleStreak = 0;
            }
        }, 900);
    }

    // ฟังก์ชันหลัก: อัปเดตแอปอัตโนมัติโดยไม่ต้องให้ผู้ใช้กดเอง (และเลี่ยงจังหวะกำลังพิมพ์/อัปโหลดรูป)
    function triggerSmartAutoUpdate(newVer, targetKey) {
        const effectiveKey = targetKey || newVer || 'sw-update';
        if (!canAutoReloadForTarget(effectiveKey)) {
            if (newVer) applyAppVersionToUI(newVer);
            return;
        }

        if (!isUserBusyEditingOrSaving()) {
            performSeamlessReload(newVer, effectiveKey);
            return;
        }

        // กรณีผู้ใช้กำลังพิมพ์ฟอร์มหรือเปิด Modal ค้างไว้ ให้รอจนทำรายการเสร็จแล้วอัปเดตให้อัตโนมัติ
        pendingAutoUpdate = { ver: newVer, key: effectiveKey };
        showUpdateStatusPill('deferred', newVer, () => performSeamlessReload(newVer, effectiveKey));
        startDeferredAutoUpdateWatcher();
    }

    // คงชื่อฟังก์ชันเดิมไว้เพื่อความเข้ากันได้ย้อนหลัง แต่เปลี่ยนให้ทำงานแบบอัปเดตอัตโนมัติทันที
    window.showNewVersionReadyPill = function (newVer) {
        triggerSmartAutoUpdate(newVer, newVer);
    };

    async function fetchRemoteSwMetadata() {
        try {
            const res = await fetch('./service-worker.js', { cache: 'no-cache' });
            if (res.ok) {
                const swText = await res.text();
                return parseSwVersionAndSignature(swText);
            }
        } catch (_) { }
        return { ver: null, sig: null };
    }

    async function syncVersionFromServiceWorkerCache(isInitialBoot = false) {
        const remote = await fetchRemoteSwMetadata();
        if (remote.sig && isInitialBoot && initialSwSignature === null) {
            initialSwSignature = remote.sig;
        }
        if (remote.ver) {
            applyAppVersionToUI(remote.ver);
            return remote;
        }
        try {
            if ('caches' in window) {
                const keys = await caches.keys();
                const versions = keys
                    .map((k) => (k.match(/pcts-pea-(v[\d.]+)-cache/i) || [])[1])
                    .filter(Boolean)
                    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
                if (versions[0]) {
                    applyAppVersionToUI(versions[0]);
                    return { ver: versions[0], sig: remote.sig };
                }
            }
        } catch (_) { }
        return { ver: window.PCTS_APP_VERSION, sig: remote.sig };
    }

    function promoteWaitingWorkerIfAny(reg) {
        if (!reg) return;
        if (reg.waiting) {
            try { reg.waiting.postMessage({ type: 'SKIP_WAITING' }); } catch (_) { }
        }
    }

    async function checkForAppUpdates(force = false) {
        if (isReloadingNow || navigator.onLine === false) return;
        const now = Date.now();
        if (!force && (now - lastUpdateCheckTs < 15000)) return;
        lastUpdateCheckTs = now;

        if (swRegistration) {
            promoteWaitingWorkerIfAny(swRegistration);
            try { await swRegistration.update(); } catch (_) { }
            promoteWaitingWorkerIfAny(swRegistration);
        }

        const remote = await fetchRemoteSwMetadata();
        if (!remote.sig) return;

        if (initialSwSignature === null) {
            initialSwSignature = remote.sig;
            if (remote.ver) applyAppVersionToUI(remote.ver);
            return;
        }

        // หากตรวจพบว่าไฟล์ service-worker.js บนเซิร์ฟเวอร์เปลี่ยนไปจากตอนที่เปิดหน้าเว็บ
        if (remote.sig !== initialSwSignature) {
            if (swRegistration && navigator.serviceWorker && navigator.serviceWorker.controller) {
                // ให้โอกาส Service Worker ติดตั้งแคชใหม่และยิง controllerchange ก่อน 3.5 วินาที หากไม่ยิงให้บังคับอัปเดตอัตโนมัติทันที
                setTimeout(() => {
                    if (!isReloadingNow && !pendingAutoUpdate) {
                        triggerSmartAutoUpdate(remote.ver || window.PCTS_APP_VERSION, remote.sig);
                    }
                }, 3500);
            } else {
                triggerSmartAutoUpdate(remote.ver || window.PCTS_APP_VERSION, remote.sig);
            }
        }
    }

    window.PCTSAutoUpdater = {
        checkNow: () => checkForAppUpdates(true),
        triggerUpdate: triggerSmartAutoUpdate,
        isUserBusy: isUserBusyEditingOrSaving
    };

    // ตรวจจับการเปิดลิงก์ภายในแอป LINE / Messenger WebView ซึ่งไม่แชร์เซสชัน Login และบล็อกการดาวน์โหลดไฟล์ PDF/Excel
    function detectInAppBrowserAndPrompt() {
        try {
            const ua = String(navigator.userAgent || '');
            const isLine = /\bLine\//i.test(ua);
            const isFb = /\b(FBAN|FBAV|Instagram)\b/i.test(ua);
            if (!isLine && !isFb) return;
            if (sessionStorage.getItem('pcts_inapp_banner_dismissed') === '1') return;
            if (document.getElementById('pctsInAppBrowserBanner')) return;

            const appLabel = isLine ? 'แอป LINE' : 'แอปโซเชียล';
            const bar = document.createElement('div');
            bar.id = 'pctsInAppBrowserBanner';
            bar.className = 'pcts-inapp-banner';
            bar.innerHTML = `
                <div class="pcts-inapp-banner-text">
                    <i class="fa-solid fa-up-right-from-square"></i>
                    <span>กำลังเปิดผ่าน<strong>${appLabel}</strong> — แนะนำกดเปิดใน <strong>Safari / Chrome</strong> เพื่อล็อกอินค้างไว้และดาวน์โหลดรายงาน PDF/Excel ได้สมบูรณ์</span>
                </div>
                <div class="pcts-inapp-banner-actions">
                    <button type="button" class="pcts-inapp-btn-open" id="btnPctsOpenExternalBrowser">เปิดใน Safari / Chrome</button>
                    <button type="button" class="pcts-inapp-btn-close" id="btnPctsDismissInAppBanner" title="ปิดแถบแนะนำ">&times;</button>
                </div>
            `;

            const mainEl = document.querySelector('.main-content') || document.body;
            const topHdr = document.querySelector('.top-header');
            if (topHdr && topHdr.parentNode === mainEl) {
                topHdr.insertAdjacentElement('afterend', bar);
            } else {
                mainEl.insertBefore(bar, mainEl.firstChild);
            }

            document.getElementById('btnPctsOpenExternalBrowser')?.addEventListener('click', async () => {
                try {
                    const targetUrl = new URL(window.location.href);
                    targetUrl.searchParams.set('openExternalBrowser', '1');
                    if (isLine) {
                        window.location.href = targetUrl.toString();
                        return;
                    }
                    if (navigator.clipboard && navigator.clipboard.writeText) {
                        await navigator.clipboard.writeText(window.location.href);
                        alert('คัดลอกลิงก์เรียบร้อยแล้ว กรุณากดปุ่มเมนูมุมขวาบน แล้วเลือก "เปิดในเบราว์เซอร์" (Open in Safari / Chrome)');
                    }
                } catch (_) { }
            });

            document.getElementById('btnPctsDismissInAppBanner')?.addEventListener('click', () => {
                try { sessionStorage.setItem('pcts_inapp_banner_dismissed', '1'); } catch (_) { }
                bar.remove();
            });
        } catch (_) { }
    }
    window.detectInAppBrowserAndPrompt = detectInAppBrowserAndPrompt;

    function initBootUI() {
        applyAppVersionToUI(window.PCTS_APP_VERSION);
        syncVersionFromServiceWorkerCache(true);
        detectInAppBrowserAndPrompt();
        showPostUpdateConfirmationIfAny();
        restoreActiveViewStateAfterReload();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initBootUI);
    } else {
        initBootUI();
    }

    // ลงทะเบียน Service Worker และเปิดระบบตรวจจับ + อัปเดตแอปอัตโนมัติ (เมื่อโหลดหน้าเว็บ, สลับหน้าจอ, ต่อเน็ตใหม่ และทุก 3 นาที)
    const canUseServiceWorker = 'serviceWorker' in navigator && (
        window.location.protocol === 'https:' ||
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1'
    );

    if (canUseServiceWorker) {
        navigator.serviceWorker.addEventListener('controllerchange', async () => {
            if (!swHadInitialController) {
                swHadInitialController = true;
                const bootMeta = await syncVersionFromServiceWorkerCache(true);
                if (bootMeta.sig) initialSwSignature = bootMeta.sig;
                return;
            }
            const meta = await syncVersionFromServiceWorkerCache(false);
            triggerSmartAutoUpdate(meta.ver || window.PCTS_APP_VERSION, meta.sig || meta.ver);
        });

        window.addEventListener('load', () => {
            navigator.serviceWorker.register('./service-worker.js', { updateViaCache: 'none' })
                .then((reg) => {
                    swRegistration = reg;
                    console.log('[PWA] Service Worker ลงทะเบียนสำเร็จ (Auto-Update Active): Scope คือ', reg.scope);

                    promoteWaitingWorkerIfAny(reg);
                    reg.addEventListener('updatefound', () => {
                        const newWorker = reg.installing;
                        if (!newWorker) return;
                        newWorker.addEventListener('statechange', () => {
                            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                                promoteWaitingWorkerIfAny(reg);
                            }
                        });
                    });

                    reg.update().catch(() => { });
                })
                .catch((err) => {
                    console.warn('[PWA] ลงทะเบียน Service Worker ไม่สำเร็จ:', err);
                });
        });
    }

    // ตรวจเช็กอัปเดตอัตโนมัติเมื่อผู้ใช้ปลุกหน้าจอ / สลับกลับมาที่แอป / อินเทอร์เน็ตกลับมาออนไลน์ / เปิดจอค้างไว้
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
            checkForAppUpdates(false);
        }
    });
    window.addEventListener('focus', () => {
        checkForAppUpdates(false);
    });
    window.addEventListener('online', () => {
        checkForAppUpdates(true);
    });
    setInterval(() => {
        if (document.visibilityState === 'visible') {
            checkForAppUpdates(false);
        }
    }, BACKGROUND_CHECK_INTERVAL_MS);

    // ดักจับ Event ก่อนแสดง Install Prompt ของเบราว์เซอร์
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;

        const pwaBtn = document.getElementById('btnPwaInstall');
        if (pwaBtn) {
            pwaBtn.style.display = 'inline-flex';
        }
    });

    /**
     * สั่งเปิดหน้าต่างติดตั้ง PWA บนอุปกรณ์
     */
    window.installPwaApp = function () {
        if (!deferredPrompt) {
            const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent || '');
            if (isIos) {
                alert('สำหรับ iPhone / iPad: กดปุ่ม "แชร์" (ไอคอนสี่เหลี่ยมมีลูกศรชี้ขึ้น) ใน Safari แล้วเลือก "เพิ่มไปยังหน้าจอโฮม" (Add to Home Screen) เพื่อใช้งานเต็มจอเหมือนแอป');
            } else {
                alert('ระบบพร้อมใช้งานผ่านหน้าจอหลักแล้ว คุณสามารถกดเมนูของเบราว์เซอร์และเลือก "เพิ่มลงในหน้าจอหลัก" (Add to Home Screen)');
            }
            return;
        }

        deferredPrompt.prompt();
        deferredPrompt.userChoice.then((choiceResult) => {
            if (choiceResult.outcome === 'accepted') {
                console.log('[PWA] ผู้ใช้ยอมรับการติดตั้งแอป');
            } else {
                console.log('[PWA] ผู้ใช้ปฏิเสธการติดตั้ง');
            }
            deferredPrompt = null;
            const pwaBtn = document.getElementById('btnPwaInstall');
            if (pwaBtn) pwaBtn.style.display = 'none';
        });
    };

    window.addEventListener('appinstalled', () => {
        console.log('[PWA] ติดตั้งแอป PCTS เรียบร้อยแล้ว');
        deferredPrompt = null;
        const pwaBtn = document.getElementById('btnPwaInstall');
        if (pwaBtn) pwaBtn.style.display = 'none';
    });

})();
