/**
 * ==============================================================================
 * PCTS / PSCTM v8.6 — PEA Smart Grid Spatial Command Center Engine
 * Features:
 *  1. Interactive Cursor Spotlight on Glass Bento Cards (Desktop GPU rAF)
 *  2. Spotlight Command Palette (Ctrl+K / Cmd+K & Header Search Pill)
 *  3. Animated SVG Radial KPI Gauges & Smooth Numeric Roll-Up
 *  4. Live Telemetry Clock & One-Click War-Room TV Presentation Mode
 * ==============================================================================
 */

(function () {
    'use strict';

    const CIRCUMFERENCE = 2 * Math.PI * 25; // r = 25 -> 157.08

    function escHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function getEffectiveRole() {
        return String(window.currentRole || window.authenticatedRole || 'viewer').toLowerCase();
    }

    // ==========================================================================
    // 1. INTERACTIVE CURSOR SPOTLIGHT + SUBTLE 3D MAGNETIC TILT (Desktop GPU rAF)
    // ==========================================================================
    function initCursorSpotlight() {
        if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
            return;
        }
        const allowTilt = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let rafId = null;
        let lastEvent = null;
        let activeTiltCard = null;

        const resetTilt = (card) => {
            if (!card) return;
            card.style.removeProperty('--tilt-x');
            card.style.removeProperty('--tilt-y');
            card.classList.remove('pcts-tilting');
        };

        document.addEventListener('pointermove', (e) => {
            lastEvent = e;
            if (rafId) return;
            rafId = requestAnimationFrame(() => {
                rafId = null;
                if (!lastEvent || !lastEvent.target || typeof lastEvent.target.closest !== 'function') return;
                const card = lastEvent.target.closest(
                    '.kpi-card, #dashboard-view .stat-card, .project-card, .chart-card, .empw-emp-card, .clsd-project-card'
                );
                if (activeTiltCard && activeTiltCard !== card) {
                    resetTilt(activeTiltCard);
                    activeTiltCard = null;
                }
                if (!card) return;
                const rect = card.getBoundingClientRect();
                const x = Math.round(lastEvent.clientX - rect.left);
                const y = Math.round(lastEvent.clientY - rect.top);
                card.style.setProperty('--spot-x', x + 'px');
                card.style.setProperty('--spot-y', y + 'px');

                // Subtle 3D magnetic tilt strictly on compact KPI / Stat cards
                if (allowTilt && (card.classList.contains('kpi-card') || card.classList.contains('stat-card'))) {
                    const nx = ((lastEvent.clientX - rect.left) / Math.max(rect.width, 1)) - 0.5;
                    const ny = ((lastEvent.clientY - rect.top) / Math.max(rect.height, 1)) - 0.5;
                    const rotY = (nx * 4.4).toFixed(2);
                    const rotX = (-ny * 4.4).toFixed(2);
                    card.style.setProperty('--tilt-x', rotX + 'deg');
                    card.style.setProperty('--tilt-y', rotY + 'deg');
                    card.classList.add('pcts-tilting');
                    activeTiltCard = card;
                }
            });
        }, { passive: true });

        document.addEventListener('pointerout', (e) => {
            if (activeTiltCard && (!e.relatedTarget || !activeTiltCard.contains(e.relatedTarget))) {
                resetTilt(activeTiltCard);
                activeTiltCard = null;
            }
        }, { passive: true });
    }

    // ==========================================================================
    // 1B. TACTILE RIPPLE FEEDBACK + READING PROGRESS BAR + BACK-TO-TOP PILL
    // ==========================================================================
    function initTactileRipples() {
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        document.addEventListener('pointerdown', (e) => {
            if (e.button && e.button !== 0) return;
            const target = e.target && e.target.closest
                ? e.target.closest('.btn-primary, .filter-pill, .chart-toggle-btn, .kpi-card.kpi-interactive, .sidebar-nav li')
                : null;
            if (!target) return;
            const rect = target.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) return;
            const size = Math.max(rect.width, rect.height) * 1.45;
            const dot = document.createElement('span');
            dot.className = 'pcts-ripple-wave';
            dot.style.width = size + 'px';
            dot.style.height = size + 'px';
            dot.style.left = (e.clientX - rect.left - size / 2) + 'px';
            dot.style.top = (e.clientY - rect.top - size / 2) + 'px';
            target.classList.add('pcts-ripple-host');
            target.appendChild(dot);
            setTimeout(() => { try { dot.remove(); } catch (_) { } }, 580);
        }, { passive: true });
    }

    function initScrollChrome() {
        // 1. Subtle scroll progress bar at bottom of sticky top header
        let bar = document.getElementById('pctsScrollProgressBar');
        const topHdr = document.querySelector('.top-header');
        if (!bar && topHdr) {
            bar = document.createElement('div');
            bar.id = 'pctsScrollProgressBar';
            bar.className = 'pcts-scroll-progress-bar';
            bar.setAttribute('aria-hidden', 'true');
            topHdr.appendChild(bar);
        }

        // 2. Smooth Floating Back-to-Top pill
        let topBtn = document.getElementById('pctsBackToTopBtn');
        if (!topBtn) {
            topBtn = document.createElement('button');
            topBtn.type = 'button';
            topBtn.id = 'pctsBackToTopBtn';
            topBtn.className = 'pcts-back-to-top';
            topBtn.title = 'เลื่อนกลับด้านบนสุด';
            topBtn.setAttribute('aria-label', 'เลื่อนกลับด้านบนสุด');
            topBtn.innerHTML = '<i class="fa-solid fa-arrow-up"></i>';
            topBtn.addEventListener('click', () => {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            });
            document.body.appendChild(topBtn);
        }

        const updateScrollUI = () => {
            const mainEl = document.querySelector('.main-content');
            const winY = window.scrollY || document.documentElement.scrollTop || 0;
            const mainY = (mainEl && mainEl.scrollTop) ? mainEl.scrollTop : 0;
            const scrollY = Math.max(winY, mainY);
            const maxScroll = Math.max(
                1,
                winY >= mainY
                    ? (document.documentElement.scrollHeight - window.innerHeight)
                    : (mainEl.scrollHeight - mainEl.clientHeight)
            );
            const pct = Math.min(100, Math.max(0, (scrollY / maxScroll) * 100));
            if (bar) {
                bar.style.transform = `scaleX(${(pct / 100).toFixed(4)})`;
                bar.style.opacity = scrollY > 24 ? '1' : '0';
            }
            if (topBtn) {
                topBtn.classList.toggle('is-visible', scrollY > 420);
            }
        };

        topBtn.addEventListener('click', () => {
            const mainEl = document.querySelector('.main-content');
            if (mainEl && mainEl.scrollTop > 0) mainEl.scrollTo({ top: 0, behavior: 'smooth' });
        });

        // PERF: throttle scroll work (layout reads) to one run per animation frame
        let scrollRaf = null;
        const onScroll = () => {
            if (scrollRaf) return;
            scrollRaf = requestAnimationFrame(() => { scrollRaf = null; updateScrollUI(); });
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        const mainScrollEl = document.querySelector('.main-content');
        if (mainScrollEl) mainScrollEl.addEventListener('scroll', onScroll, { passive: true });
        updateScrollUI();
    }

    // ==========================================================================
    // 2. LIVE TELEMETRY CLOCK & WAR-ROOM TV AUTO-CYCLE WALL (?tv=1)
    // ==========================================================================
    const WARROOM_SLIDES = [
        {
            id: 'overview',
            label: 'ภาพรวมแดชบอร์ด',
            icon: 'fa-solid fa-gauge-high',
            activate: () => {
                if (window.switchToViewSection) window.switchToViewSection('psctm-dashboard-view');
                if (window.handlePsctmSubtabClick) window.handlePsctmSubtabClick('tab-overview');
            }
        },
        {
            id: 'transmission',
            label: 'สายส่ง 115 kV',
            icon: 'fa-solid fa-tower-broadcast',
            activate: () => {
                if (window.switchToViewSection) window.switchToViewSection('psctm-dashboard-view');
                if (window.handlePsctmSubtabClick) window.handlePsctmSubtabClick('tab-transmission');
            }
        },
        {
            id: 'substations',
            label: 'สถานีไฟฟ้า',
            icon: 'fa-solid fa-industry',
            activate: () => {
                if (window.switchToViewSection) window.switchToViewSection('psctm-dashboard-view');
                if (window.handlePsctmSubtabClick) window.handlePsctmSubtabClick('tab-substations');
            }
        },
        {
            id: 'permits',
            label: 'งานขออนุญาตก่อสร้าง',
            icon: 'fa-solid fa-file-circle-check',
            activate: () => {
                if (window.switchToViewSection) window.switchToViewSection('psctm-dashboard-view');
                if (window.handlePsctmSubtabClick) window.handlePsctmSubtabClick('tab-permits');
            }
        },
        {
            id: 'clsd',
            label: 'ปิดงานบัญชี SAP (CLSD)',
            icon: 'fa-solid fa-clipboard-check',
            activate: () => {
                if (window.switchToViewSection) window.switchToViewSection('clsd-closing-view');
            }
        }
    ];

    const tvState = {
        active: false,
        autoCycle: false,
        slideIdx: 0,
        intervalSec: 20,
        elapsedMs: 0,
        tickTimer: null,
        lastRefreshMs: 0,
        wakeLock: null
    };

    function tvToast(msg) {
        if (typeof window.Toastify === 'function') {
            window.Toastify({
                text: msg,
                duration: 2800,
                gravity: 'top',
                position: 'right',
                style: {
                    background: 'linear-gradient(135deg,#581c87,#742C81)',
                    borderRadius: '10px',
                    fontFamily: "'Prompt','Sarabun',sans-serif",
                    fontSize: '13px',
                    fontWeight: '600'
                }
            }).showToast();
        }
    }

    async function acquireWakeLock() {
        try {
            if ('wakeLock' in navigator && !tvState.wakeLock && tvState.active && tvState.autoCycle) {
                tvState.wakeLock = await navigator.wakeLock.request('screen');
                tvState.wakeLock.addEventListener('release', () => { tvState.wakeLock = null; });
            }
        } catch (_) { /* ignore on unsupported browsers */ }
    }

    async function releaseWakeLock() {
        try {
            if (tvState.wakeLock) {
                await tvState.wakeLock.release();
                tvState.wakeLock = null;
            }
        } catch (_) { tvState.wakeLock = null; }
    }

    async function silentRefreshTvData() {
        const now = Date.now();
        if (now - tvState.lastRefreshMs < 60000) return;
        tvState.lastRefreshMs = now;
        try {
            if (window.DashboardStorage && typeof window.DashboardStorage.loadLatestData === 'function' && window.appState) {
                const fresh = await window.DashboardStorage.loadLatestData();
                if (fresh && (Array.isArray(fresh.transmissionLines) || Array.isArray(fresh.substationsDetail))) {
                    const prevSaved = window.appState.data?.savedAt || 0;
                    if (!prevSaved || (fresh.savedAt && fresh.savedAt !== prevSaved)) {
                        window.appState.data = fresh;
                        if (window.psctmDashboard && typeof window.psctmDashboard.renderAll === 'function') {
                            window.psctmDashboard.renderAll();
                        }
                    }
                }
            }
        } catch (_) { /* ignore offline tick */ }
    }

    function initLiveTelemetryClock() {
        const updateClock = () => {
            if (document.hidden) return;
            const clockEl = document.getElementById('pctsTelemetryClock');
            if (!clockEl) return;
            const now = new Date();
            const hh = String(now.getHours()).padStart(2, '0');
            const mm = String(now.getMinutes()).padStart(2, '0');
            const ss = String(now.getSeconds()).padStart(2, '0');
            clockEl.textContent = `${hh}:${mm}:${ss} น.`;
        };
        updateClock();
        setInterval(updateClock, 1000);
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) {
                updateClock();
                if (tvState.active && tvState.autoCycle) acquireWakeLock();
            }
        });
    }

    function detectCurrentSlideIndex() {
        const clsdSec = document.getElementById('clsd-closing-view');
        if (clsdSec && clsdSec.classList.contains('active')) return 4;
        const activePanel = document.querySelector('#psctm-dashboard-view .tab-content-panel.active');
        if (!activePanel) return 0;
        if (activePanel.id === 'tab-transmission') return 1;
        if (activePanel.id === 'tab-substations') return 2;
        if (activePanel.id === 'tab-permits') return 3;
        return 0;
    }

    function updateWarRoomHudUI() {
        const hud = document.getElementById('pctsWarRoomHud');
        if (!hud) return;
        const slide = WARROOM_SLIDES[tvState.slideIdx] || WARROOM_SLIDES[0];
        const remainSec = Math.max(0, Math.ceil((tvState.intervalSec * 1000 - tvState.elapsedMs) / 1000));
        const pct = tvState.autoCycle
            ? Math.min(100, Math.max(0, (tvState.elapsedMs / (tvState.intervalSec * 1000)) * 100))
            : 0;

        const titleEl = document.getElementById('wrHudSlideLabel');
        if (titleEl) {
            titleEl.innerHTML = `<i class="${slide.icon}" style="color:#fde047;"></i> <span>${tvState.slideIdx + 1}/${WARROOM_SLIDES.length} ${slide.label}</span>${tvState.autoCycle ? `<span class="wr-hud-countdown">${remainSec} วิ</span>` : ''}`;
        }

        const playBtn = document.getElementById('wrHudAutoToggle');
        if (playBtn) {
            playBtn.classList.toggle('is-playing', tvState.autoCycle);
            playBtn.innerHTML = tvState.autoCycle
                ? '<i class="fa-solid fa-pause"></i> <span>หยุดหมุน</span>'
                : '<i class="fa-solid fa-play"></i> <span>หมุนอัตโนมัติ</span>';
        }

        const sel = document.getElementById('wrHudIntervalSel');
        if (sel && String(sel.value) !== String(tvState.intervalSec)) {
            sel.value = String(tvState.intervalSec);
        }

        const bar = document.getElementById('wrHudProgressBar');
        if (bar) bar.style.width = `${pct.toFixed(1)}%`;

        hud.classList.toggle('is-auto-cycling', tvState.autoCycle);
        hud.querySelectorAll('.wr-hud-dot').forEach((d, i) => {
            d.classList.toggle('active', i === tvState.slideIdx);
        });
    }

    function goToWarRoomSlide(idx, triggeredByAuto = false) {
        const total = WARROOM_SLIDES.length;
        const prevIdx = tvState.slideIdx;
        tvState.slideIdx = ((idx % total) + total) % total;
        tvState.elapsedMs = 0;

        const slide = WARROOM_SLIDES[tvState.slideIdx];
        if (slide && typeof slide.activate === 'function') {
            slide.activate();
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        const mainEl = document.querySelector('.main-content');
        if (mainEl) mainEl.scrollTop = 0;

        // Silently refresh Supabase Cloud data upon completing each full loop
        if (triggeredByAuto && prevIdx === total - 1 && tvState.slideIdx === 0) {
            silentRefreshTvData();
        }

        setTimeout(() => window.dispatchEvent(new Event('resize')), 160);
        updateWarRoomHudUI();
    }

    function stopTvTickTimer() {
        if (tvState.tickTimer) {
            clearInterval(tvState.tickTimer);
            tvState.tickTimer = null;
        }
    }

    function startTvTickTimer() {
        stopTvTickTimer();
        tvState.elapsedMs = 0;
        tvState.tickTimer = setInterval(() => {
            if (!tvState.active || !tvState.autoCycle) return;
            if (document.hidden) return;
            tvState.elapsedMs += 250;
            if (tvState.elapsedMs >= tvState.intervalSec * 1000) {
                goToWarRoomSlide(tvState.slideIdx + 1, true);
            } else {
                updateWarRoomHudUI();
            }
        }, 250);
    }

    function ensureWarRoomExitPill() {
        if (document.getElementById('pctsWarRoomHud')) return;
        const hud = document.createElement('div');
        hud.id = 'pctsWarRoomHud';
        hud.className = 'warroom-hud-dock';
        hud.setAttribute('role', 'region');
        hud.setAttribute('aria-label', 'แถบควบคุมโหมดจอ TV ห้องประชุม');
        hud.innerHTML = `
            <div class="wr-hud-row">
                <span class="wr-hud-live-badge" title="โหมดนำเสนอจอใหญ่ห้องประชุม กฟก.3">
                    <span class="wr-hud-live-dot"></span> TV WALL
                </span>
                <div class="wr-hud-dots">
                    ${WARROOM_SLIDES.map((s, i) => `<button type="button" class="wr-hud-dot ${i === 0 ? 'active' : ''}" data-slide="${i}" title="${i + 1}. ${s.label}"></button>`).join('')}
                </div>
                <div class="wr-hud-slide-label" id="wrHudSlideLabel">1/5 ภาพรวมแดชบอร์ด</div>
                <div class="wr-hud-controls">
                    <button type="button" class="wr-hud-icon-btn" id="wrHudPrevBtn" title="หน้าก่อนหน้า (←)"><i class="fa-solid fa-chevron-left"></i></button>
                    <button type="button" class="wr-hud-auto-btn" id="wrHudAutoToggle" title="เปิด/หยุดการหมุนสลับหน้าอัตโนมัติ (Space)"><i class="fa-solid fa-play"></i> <span>หมุนอัตโนมัติ</span></button>
                    <button type="button" class="wr-hud-icon-btn" id="wrHudNextBtn" title="หน้าถัดไป (→)"><i class="fa-solid fa-chevron-right"></i></button>
                    <select id="wrHudIntervalSel" class="wr-hud-select" title="ตั้งเวลาหมุนสลับต่อหน้า">
                        <option value="15">15 วิ</option>
                        <option value="20" selected>20 วิ</option>
                        <option value="30">30 วิ</option>
                        <option value="45">45 วิ</option>
                        <option value="60">60 วิ</option>
                    </select>
                    <button type="button" class="wr-hud-icon-btn" id="wrHudCopyLinkBtn" title="คัดลอกลิงก์เปิดจอ TV อัตโนมัติ (?tv=1)"><i class="fa-solid fa-link"></i></button>
                    <button type="button" class="wr-hud-exit-btn" id="wrHudExitBtn" title="ออกจากโหมดนำเสนอห้องประชุม (Alt+P)"><i class="fa-solid fa-xmark"></i> <span>ออก</span></button>
                </div>
            </div>
            <div class="wr-hud-progress-track"><div class="wr-hud-progress-bar" id="wrHudProgressBar"></div></div>
        `;
        document.body.appendChild(hud);

        hud.querySelectorAll('.wr-hud-dot').forEach(btn => {
            btn.addEventListener('click', () => {
                goToWarRoomSlide(parseInt(btn.getAttribute('data-slide'), 10) || 0, false);
            });
        });
        hud.querySelector('#wrHudPrevBtn').addEventListener('click', () => goToWarRoomSlide(tvState.slideIdx - 1, false));
        hud.querySelector('#wrHudNextBtn').addEventListener('click', () => goToWarRoomSlide(tvState.slideIdx + 1, false));
        hud.querySelector('#wrHudAutoToggle').addEventListener('click', () => window.PCTSWarRoomTV.toggleAutoCycle());
        hud.querySelector('#wrHudIntervalSel').addEventListener('change', (e) => {
            window.PCTSWarRoomTV.setIntervalSec(parseInt(e.target.value, 10) || 20);
        });
        hud.querySelector('#wrHudCopyLinkBtn').addEventListener('click', () => window.PCTSWarRoomTV.copyTvUrl());
        hud.querySelector('#wrHudExitBtn').addEventListener('click', () => window.toggleWarRoomMode(false));
    }

    window.toggleWarRoomMode = function (forceState, opts = {}) {
        ensureWarRoomExitPill();
        const next = typeof forceState === 'boolean'
            ? forceState
            : !document.body.classList.contains('pcts-warroom-mode');

        tvState.active = next;
        document.body.classList.toggle('pcts-warroom-mode', next);
        const hdrBtn = document.getElementById('warRoomToggleBtn');
        if (hdrBtn) {
            hdrBtn.classList.toggle('is-active', next);
            const txt = hdrBtn.querySelector('.header-btn-text');
            if (txt) txt.textContent = next ? 'ออกนำเสนอ' : 'นำเสนอ';
        }

        if (next) {
            if (typeof opts.intervalSec === 'number' && opts.intervalSec >= 5 && opts.intervalSec <= 300) {
                tvState.intervalSec = Math.round(opts.intervalSec);
            }
            tvState.slideIdx = typeof opts.startSlide === 'number' ? opts.startSlide : detectCurrentSlideIndex();
            tvState.elapsedMs = 0;
            if (opts.autoCycle === true) {
                tvState.autoCycle = true;
                goToWarRoomSlide(tvState.slideIdx, false);
                startTvTickTimer();
                acquireWakeLock();
            } else {
                tvState.autoCycle = false;
                stopTvTickTimer();
            }
            updateWarRoomHudUI();
        } else {
            tvState.autoCycle = false;
            tvState.elapsedMs = 0;
            stopTvTickTimer();
            releaseWakeLock();
            updateWarRoomHudUI();
        }

        // Trigger smooth Chart.js resize after layout expansion
        setTimeout(() => {
            window.dispatchEvent(new Event('resize'));
        }, 280);
    };

    window.PCTSWarRoomTV = {
        getState: () => ({ ...tvState, slidesCount: WARROOM_SLIDES.length, currentSlideId: WARROOM_SLIDES[tvState.slideIdx]?.id }),
        start(intervalSec = 20) {
            window.toggleWarRoomMode(true, { autoCycle: true, intervalSec, startSlide: 0 });
        },
        stop() {
            window.toggleWarRoomMode(false);
        },
        toggleAutoCycle(force) {
            if (!tvState.active) {
                window.toggleWarRoomMode(true, { autoCycle: true, intervalSec: tvState.intervalSec });
                return;
            }
            tvState.autoCycle = typeof force === 'boolean' ? force : !tvState.autoCycle;
            if (tvState.autoCycle) {
                startTvTickTimer();
                acquireWakeLock();
            } else {
                stopTvTickTimer();
                releaseWakeLock();
            }
            updateWarRoomHudUI();
        },
        setIntervalSec(sec) {
            tvState.intervalSec = Math.max(5, Math.min(300, parseInt(sec, 10) || 20));
            tvState.elapsedMs = 0;
            updateWarRoomHudUI();
        },
        nextSlide: () => goToWarRoomSlide(tvState.slideIdx + 1, false),
        prevSlide: () => goToWarRoomSlide(tvState.slideIdx - 1, false),
        goToSlide: (idx) => goToWarRoomSlide(idx, false),
        getTvUrl() {
            const u = new URL(window.location.href);
            u.search = `?tv=1&interval=${tvState.intervalSec}`;
            u.hash = '';
            return u.toString();
        },
        async copyTvUrl() {
            const url = this.getTvUrl();
            try {
                await navigator.clipboard.writeText(url);
                tvToast(`คัดลอกลิงก์จอ TV แล้ว (${url})`);
            } catch (_) {
                tvToast(`ลิงก์จอ TV: ${url}`);
            }
        }
    };

    function checkAutoLaunchTvFromUrl() {
        try {
            const params = new URLSearchParams(window.location.search);
            const tvFlag = (params.get('tv') || params.get('warroom') || '').toLowerCase();
            if (tvFlag !== '1' && tvFlag !== 'true') return;

            const themeParam = (params.get('theme') || '').toLowerCase();
            if (themeParam === 'dark' || themeParam === 'light') {
                document.documentElement.setAttribute('data-theme', themeParam);
                localStorage.setItem('pcts_theme', themeParam);
            }

            const ivSec = Math.max(5, Math.min(300, parseInt(params.get('interval') || '20', 10) || 20));
            const waitStart = Date.now();
            const iv = setInterval(() => {
                const st = window.psctmDashboard && window.psctmDashboard.getState();
                if ((st && st.data && st._rendered) || Date.now() - waitStart > 4000) {
                    clearInterval(iv);
                    window.PCTSWarRoomTV.start(ivSec);
                }
            }, 250);
        } catch (_) { /* ignore */ }
    }

    // ==========================================================================
    // 3. ANIMATED SVG RADIAL GAUGES & SMOOTH KPI NUMBER ROLL-UP
    // ==========================================================================
    function ensureKpiRadialDom() {
        const cards = document.querySelectorAll('#psctm-dashboard-view .kpi-grid .kpi-card');
        cards.forEach((card) => {
            if (card.querySelector('.kpi-visual-stack')) return;
            const iconBox = card.querySelector('.kpi-icon-box');
            if (!iconBox) return;

            const stack = document.createElement('div');
            stack.className = 'kpi-visual-stack';
            stack.innerHTML = `
                <svg class="kpi-radial-svg" viewBox="0 0 58 58" aria-hidden="true">
                    <circle class="kpi-radial-track" cx="29" cy="29" r="25"></circle>
                    <circle class="kpi-radial-progress" cx="29" cy="29" r="25"
                        stroke-dasharray="${CIRCUMFERENCE.toFixed(2)}"
                        stroke-dashoffset="${CIRCUMFERENCE.toFixed(2)}"></circle>
                </svg>
                <span class="kpi-radial-pct-badge">0%</span>
            `;
            iconBox.parentNode.insertBefore(stack, iconBox);
            stack.insertBefore(iconBox, stack.querySelector('.kpi-radial-pct-badge'));
        });
    }

    function setCardRadialPercent(valueElId, pctValue) {
        const valEl = document.getElementById(valueElId);
        if (!valEl) return;
        const card = valEl.closest('.kpi-card');
        if (!card) return;
        const circle = card.querySelector('.kpi-radial-progress');
        const badge = card.querySelector('.kpi-radial-pct-badge');
        const clamped = Math.max(0, Math.min(100, Number(pctValue) || 0));
        if (circle) {
            const offset = CIRCUMFERENCE - (clamped / 100) * CIRCUMFERENCE;
            circle.style.strokeDashoffset = offset.toFixed(2);
        }
        if (badge) {
            badge.textContent = `${Math.round(clamped)}%`;
        }
    }

    function animateElementLeadingNumber(el) {
        if (!el || el.dataset.isAnimating === '1') return;
        const rawText = (el.textContent || '').trim();
        if (!rawText || el.dataset.animRenderedText === rawText) return;

        // Match both simple leading integer ("6 งาน", "5 แห่ง") and ratio KPIs ("9 / 14 งาน", "3 / 4 โครงการ")
        const m = rawText.match(/^(\d+)(\s*(?:\/\s*\d+)?\s+[^\d/]+)$/);
        if (!m) {
            el.dataset.animRenderedText = rawText;
            return;
        }

        const targetNum = parseInt(m[1], 10);
        const suffix = m[2];
        const prevNum = parseInt(el.dataset.lastNum || '0', 10) || 0;
        el.dataset.lastNum = String(targetNum);
        el.dataset.animRenderedText = rawText;

        if (targetNum === prevNum || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
            return;
        }

        el.dataset.isAnimating = '1';
        const duration = 480;
        const startTs = performance.now();

        function step(now) {
            const t = Math.min(1, (now - startTs) / duration);
            const eased = 1 - Math.pow(1 - t, 3);
            const cur = Math.round(prevNum + (targetNum - prevNum) * eased);
            const frameText = `${cur}${suffix}`;
            el.dataset.animRenderedText = frameText;
            el.textContent = frameText;
            if (t < 1) {
                requestAnimationFrame(step);
            } else {
                el.dataset.animRenderedText = rawText;
                el.textContent = rawText;
                el.dataset.isAnimating = '0';
            }
        }
        requestAnimationFrame(step);
    }

    function syncExecutiveKpiGauges() {
        ensureKpiRadialDom();

        // 1. Transmission average %
        const transSub = document.getElementById('kpiTransProgress')?.textContent || '';
        const mTrans = transSub.match(/([\d.]+)\s*%/);
        setCardRadialPercent('kpiTransCount', mTrans ? parseFloat(mTrans[1]) : 0);

        // 2. Substations completed ratio
        const subVal = document.getElementById('kpiSubCount')?.textContent || '';
        const subStatus = document.getElementById('kpiSubStatus')?.textContent || '';
        const mSubTot = subVal.match(/(\d+)/);
        const mSubDone = subStatus.match(/(?:แล้วเสร็จ|เสร็จแล้ว)\s*(\d+)/);
        const subTot = mSubTot ? parseInt(mSubTot[1], 10) : 0;
        const subDone = mSubDone ? parseInt(mSubDone[1], 10) : 0;
        setCardRadialPercent('kpiSubCount', subTot > 0 ? (subDone / subTot) * 100 : 0);

        // 3. Permits approved ratio ("X / Y งาน")
        const permVal = document.getElementById('kpiPermitApproved')?.textContent || '';
        const mPerm = permVal.match(/(\d+)\s*\/\s*(\d+)/);
        const permPct = (mPerm && parseInt(mPerm[2], 10) > 0)
            ? (parseInt(mPerm[1], 10) / parseInt(mPerm[2], 10)) * 100
            : 0;
        setCardRadialPercent('kpiPermitApproved', permPct);

        // 4. CLSD SAP closing ratio ("X / Y โครงการ")
        const clsdVal = document.getElementById('kpiClsdStatus')?.textContent || '';
        const mClsd = clsdVal.match(/(\d+)\s*\/\s*(\d+)/);
        const clsdPct = (mClsd && parseInt(mClsd[2], 10) > 0)
            ? (parseInt(mClsd[1], 10) / parseInt(mClsd[2], 10)) * 100
            : 0;
        setCardRadialPercent('kpiClsdStatus', clsdPct);

        // Smooth count-up on primary integer & ratio KPI nodes
        [
            'kpiTransCount',
            'kpiSubCount',
            'kpiPermitApproved',
            'kpiClsdStatus',
            'statTotalProjects',
            'statActiveProjects',
            'statCompletedProjects'
        ].forEach((id) => animateElementLeadingNumber(document.getElementById(id)));
    }

    function initKpiObserver() {
        syncExecutiveKpiGauges();
        let debounceTimer = null;
        const scheduleSync = () => {
            if (debounceTimer) clearTimeout(debounceTimer);
            debounceTimer = setTimeout(syncExecutiveKpiGauges, 60);
        };

        const targets = [
            'kpiTransCount', 'kpiTransProgress',
            'kpiSubCount', 'kpiSubStatus',
            'kpiPermitApproved', 'kpiClsdStatus',
            'statTotalProjects', 'statActiveProjects', 'statCompletedProjects'
        ].map(id => document.getElementById(id)).filter(Boolean);

        if (typeof MutationObserver === 'function' && targets.length) {
            const obs = new MutationObserver((mutations) => {
                for (const mut of mutations) {
                    const el = mut.target?.nodeType === 3 ? mut.target.parentElement : mut.target;
                    if (el && el.dataset && el.dataset.isAnimating === '1') return;
                }
                scheduleSync();
            });
            targets.forEach(t => obs.observe(t, { childList: true, characterData: true, subtree: true }));
        }
    }

    // ==========================================================================
    // 4. SPOTLIGHT COMMAND PALETTE (Ctrl + K / Quick Search Across Entire App)
    // ==========================================================================
    let cmdSelectedIdx = 0;
    let cmdFilteredActions = [];

    function ensureCommandPaletteDom() {
        let backdrop = document.getElementById('pctsCommandPalette');
        if (backdrop) return backdrop;

        backdrop = document.createElement('div');
        backdrop.id = 'pctsCommandPalette';
        backdrop.className = 'pcts-cmd-backdrop';
        backdrop.setAttribute('role', 'dialog');
        backdrop.setAttribute('aria-modal', 'true');
        backdrop.setAttribute('aria-label', 'ค้นหาด่วนอัจฉริยะ PCTS Command Palette');
        backdrop.innerHTML = `
            <div class="pcts-cmd-dialog" onclick="event.stopPropagation()">
                <div class="pcts-cmd-input-row">
                    <i class="fa-solid fa-magnifying-glass"></i>
                    <input type="search" id="pctsCmdInput" name="pcts_cmd_palette_search" class="pcts-cmd-input"
                        placeholder="ค้นหาโครงการ, สถานีไฟฟ้า, สายส่ง 115 kV, รหัส WBS หรือคำสั่งด่วน..."
                        autocomplete="off" spellcheck="false" data-lpignore="true" data-1p-ignore="true" data-form-type="other">
                    <button type="button" class="pcts-cmd-esc-btn" onclick="window.closePctsCommandPalette()">ESC</button>
                </div>
                <div id="pctsCmdResults" class="pcts-cmd-results"></div>
                <div class="pcts-cmd-footer">
                    <span><i class="fa-solid fa-arrows-up-down"></i> เลือกรายการ &bull; <strong>Enter</strong> เปิดทันที</span>
                    <span>PEA Smart Grid Command &bull; <strong>Ctrl + K</strong></span>
                </div>
            </div>
        `;
        backdrop.addEventListener('click', () => window.closePctsCommandPalette());
        document.body.appendChild(backdrop);

        const input = backdrop.querySelector('#pctsCmdInput');
        input.addEventListener('input', () => {
            cmdSelectedIdx = 0;
            renderCommandResults(input.value);
        });
        input.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                if (cmdFilteredActions.length > 0) {
                    cmdSelectedIdx = (cmdSelectedIdx + 1) % cmdFilteredActions.length;
                    updateCommandActiveHighlight();
                }
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                if (cmdFilteredActions.length > 0) {
                    cmdSelectedIdx = (cmdSelectedIdx - 1 + cmdFilteredActions.length) % cmdFilteredActions.length;
                    updateCommandActiveHighlight();
                }
            } else if (e.key === 'Enter') {
                e.preventDefault();
                const chosen = cmdFilteredActions[cmdSelectedIdx];
                if (chosen && typeof chosen.run === 'function') {
                    window.closePctsCommandPalette();
                    chosen.run();
                }
            } else if (e.key === 'Escape') {
                e.preventDefault();
                window.closePctsCommandPalette();
            }
        });

        return backdrop;
    }

    function collectCommandItems() {
        const role = getEffectiveRole();
        const isEditorOrAdmin = role === 'admin' || role === 'editor';
        const isAdmin = role === 'admin';
        const items = [];

        // Group 1: Quick Navigation & System HUD Commands
        items.push({
            group: 'เมนูด่วน & การควบคุมระบบ',
            icon: 'fa-solid fa-file-powerpoint',
            tone: 'tone-amber',
            title: 'สร้างสไลด์นำเสนอผู้บริหาร (Executive PowerPoint .pptx)',
            sub: 'ส่งออกสไลด์ 16:9 Widescreen พร้อมกราฟความละเอียดสูง แยกรายไตรมาส (Q1–Q4) และรายปี',
            badge: 'PPTX',
            keywords: 'ppt pptx powerpoint slide presentation สไลด์ นำเสนอ ผู้บริหาร ไตรมาส q1 q2 q3 q4',
            run: () => {
                if (window.PCTSExecutivePPTX && typeof window.PCTSExecutivePPTX.openModal === 'function') {
                    window.PCTSExecutivePPTX.openModal();
                }
            }
        });

        items.push({
            group: 'เมนูด่วน & การควบคุมระบบ',
            icon: 'fa-solid fa-gauge-high',
            tone: 'tone-purple',
            title: 'ภาพรวมแดชบอร์ดผู้บริหาร (Executive Overview)',
            sub: 'สรุปสถานะสายส่ง 115 kV สถานีไฟฟ้า งานขออนุญาต และปิดงาน SAP',
            badge: 'Dashboard',
            keywords: 'dashboard overview ภาพรวม ผู้บริหาร แดชบอร์ด',
            run: () => {
                if (window.switchToViewSection) window.switchToViewSection('psctm-dashboard-view');
                if (window.handlePsctmSubtabClick) window.handlePsctmSubtabClick('tab-overview');
            }
        });

        items.push({
            group: 'เมนูด่วน & การควบคุมระบบ',
            icon: 'fa-solid fa-tower-broadcast',
            tone: 'tone-purple',
            title: 'สถานะงานก่อสร้างสายส่ง 115 kV',
            sub: 'กราฟแนวโน้มรายเดือน ระยะทางวงจร-กม. และความก้าวหน้าสายส่ง',
            badge: 'สายส่ง 115 kV',
            keywords: 'transmission line สายส่ง 115 kv วงจร',
            run: () => {
                if (window.switchToViewSection) window.switchToViewSection('psctm-dashboard-view');
                if (window.handlePsctmSubtabClick) window.handlePsctmSubtabClick('tab-transmission');
            }
        });

        items.push({
            group: 'เมนูด่วน & การควบคุมระบบ',
            icon: 'fa-solid fa-industry',
            tone: 'tone-blue',
            title: 'สถานะงานก่อสร้างสถานีไฟฟ้า',
            sub: 'ความก้าวหน้างานก่อสร้างสถานีไฟฟ้าถาวรและชั่วคราว',
            badge: 'สถานีไฟฟ้า',
            keywords: 'substation สถานีไฟฟ้า หม้อแปลง cscs',
            run: () => {
                if (window.switchToViewSection) window.switchToViewSection('psctm-dashboard-view');
                if (window.handlePsctmSubtabClick) window.handlePsctmSubtabClick('tab-substations');
            }
        });

        items.push({
            group: 'เมนูด่วน & การควบคุมระบบ',
            icon: 'fa-solid fa-diagram-project',
            tone: 'tone-purple',
            title: 'รายละเอียดรายโครงการก่อสร้างทั้งหมด',
            sub: 'ดูการ์ดโครงการ แผนที่ GIS ตารางเบิกจ่าย และ Pole Matrix',
            badge: 'รายโครงการ',
            keywords: 'projects รายละเอียด โครงการ แผนที่ gis pole matrix',
            run: () => {
                if (window.switchToViewSection) window.switchToViewSection('dashboard-view');
            }
        });

        items.push({
            group: 'เมนูด่วน & การควบคุมระบบ',
            icon: 'fa-solid fa-clipboard-check',
            tone: 'tone-emerald',
            title: 'สถานะการปิดงานก่อสร้างบัญชี SAP (CLSD ZPSR018)',
            sub: 'ตรวจสอบงบหน้างาน 5 หมวด พัสดุคงเหลือ และจำลองแผนโอนงบ SAP',
            badge: 'CLSD SAP',
            keywords: 'clsd sap zpsr018 ปิดงาน โอนงบ กส.3 wbs',
            run: () => {
                if (window.switchToViewSection) window.switchToViewSection('clsd-closing-view');
            }
        });

        if (isEditorOrAdmin) {
            items.push({
                group: 'เมนูด่วน & การควบคุมระบบ',
                icon: 'fa-solid fa-camera',
                tone: 'tone-amber',
                title: 'บันทึกความก้าวหน้า & อัปโหลดรูปหน้างาน',
                sub: 'รายงาน % ก่อสร้างพร้อมประทับลายน้ำมาตรฐาน กฟภ.',
                badge: 'รายงานหน้างาน',
                keywords: 'report upload photo บันทึก ความก้าวหน้า อัปโหลด รูป ถ่ายภาพ',
                run: () => {
                    if (window.switchToViewSection) window.switchToViewSection('editor-view');
                }
            });

            items.push({
                group: 'เมนูด่วน & การควบคุมระบบ',
                icon: 'fa-solid fa-user-check',
                tone: 'tone-purple',
                title: 'ระบบบันทึกผลงานพนักงาน (Employee Performance)',
                sub: isAdmin ? 'ดูและอนุมัติผลงานพนักงานทุกคนในแผนก' : 'ดูและรายงานผลการปฏิบัติงานของฉัน',
                badge: isAdmin ? 'Admin' : 'ของฉัน',
                keywords: 'employee work performance ผลงาน พนักงาน รายงานผล อนุมัติ',
                run: () => {
                    if (window.switchToViewSection) window.switchToViewSection('employee-work-view');
                }
            });

            items.push({
                group: 'เมนูด่วน & การควบคุมระบบ',
                icon: 'fa-solid fa-bell',
                tone: 'tone-amber',
                title: isAdmin ? 'ตรวจสอบรายการผลงานรออนุมัติ' : 'ดูสถานะผลงานรออนุมัติ / ส่งกลับแก้ไขของฉัน',
                sub: 'เปิดรายการรออนุมัติในระบบบันทึกผลงานพนักงานทันที',
                badge: 'รออนุมัติ',
                keywords: 'pending approval รออนุมัติ อนุมัติ แก้ไข',
                run: () => {
                    if (window.EmployeeWork && typeof window.EmployeeWork.openPendingDirect === 'function') {
                        window.EmployeeWork.openPendingDirect();
                    }
                }
            });

            items.push({
                group: 'เมนูด่วน & การควบคุมระบบ',
                icon: 'fa-solid fa-tower-broadcast',
                tone: 'tone-purple',
                title: 'เพิ่มงานก่อสร้างสายส่ง 115 kV ใหม่ (ผ่านเว็บตรง)',
                sub: 'บันทึกความก้าวหน้า ผลงานรายเดือน และหมายเหตุขึ้น Supabase ทันที',
                badge: 'สายส่ง 115 kV',
                keywords: 'transmission line add สายส่ง เพิ่ม งานก่อสร้าง รายเดือน',
                run: () => {
                    if (window.switchToViewSection) window.switchToViewSection('psctm-dashboard-view');
                    if (window.handlePsctmSubtabClick) window.handlePsctmSubtabClick('tab-transmission');
                    setTimeout(() => { if (window.PCTSConstructionManager) window.PCTSConstructionManager.openTransAddModal(); }, 180);
                }
            });

            items.push({
                group: 'เมนูด่วน & การควบคุมระบบ',
                icon: 'fa-solid fa-industry',
                tone: 'tone-blue',
                title: 'เพิ่มงานก่อสร้างสถานีไฟฟ้าใหม่ (ผ่านเว็บตรง)',
                sub: 'บันทึกสถานะสถานีไฟฟ้า สัญญา WBS และซิงค์เข้าภาพรวม 30 สถานีอัตโนมัติ',
                badge: 'สถานีไฟฟ้า',
                keywords: 'substation add สถานีไฟฟ้า เพิ่ม 30 สถานี wbs',
                run: () => {
                    if (window.switchToViewSection) window.switchToViewSection('psctm-dashboard-view');
                    if (window.handlePsctmSubtabClick) window.handlePsctmSubtabClick('tab-substations');
                    setTimeout(() => { if (window.PCTSConstructionManager) window.PCTSConstructionManager.openSubAddModal(); }, 180);
                }
            });

            items.push({
                group: 'เมนูด่วน & การควบคุมระบบ',
                icon: 'fa-solid fa-file-circle-plus',
                tone: 'tone-amber',
                title: 'เพิ่มรายการงานขออนุญาตก่อสร้างใหม่ (ผ่านเว็บตรง)',
                sub: 'บันทึกสถานะขออนุญาต วันยื่น SLA และแนบไฟล์ PDF ขึ้น Supabase ทันที',
                badge: 'Permits',
                keywords: 'permit sla ขออนุญาต เพิ่ม ใบอนุญาต แนบไฟล์ pdf',
                run: () => {
                    if (window.switchToViewSection) window.switchToViewSection('psctm-dashboard-view');
                    if (window.handlePsctmSubtabClick) window.handlePsctmSubtabClick('tab-permits');
                    setTimeout(() => { if (window.PCTSPermitManager) window.PCTSPermitManager.openAddModal(); }, 180);
                }
            });

            items.push({
                group: 'เมนูด่วน & การควบคุมระบบ',
                icon: 'fa-brands fa-line',
                tone: 'tone-emerald',
                title: 'ส่งสรุปรายงานประจำสัปดาห์เข้ากลุ่ม LINE (Weekly Digest)',
                sub: 'รวบรวมความก้าวหน้าสายส่ง สถานี ขออนุญาต และ SAP CLSD ส่งเข้า LINE',
                badge: 'LINE',
                keywords: 'line weekly digest รายสัปดาห์ สรุป ส่งไลน์ แจ้งเตือน',
                run: () => {
                    if (window.PCTSWeeklyDigest) window.PCTSWeeklyDigest.openModal();
                }
            });

            items.push({
                group: 'เมนูด่วน & การควบคุมระบบ',
                icon: 'fa-solid fa-clock-rotate-left',
                tone: 'tone-purple',
                title: 'ดูประวัติการแก้ไขข้อมูลระบบ (Audit Log)',
                sub: 'ตรวจสอบบันทึกผู้แก้ไข ค่าเดิม → ค่าใหม่ และส่งออกไฟล์ CSV',
                badge: 'Audit Log',
                keywords: 'audit log history timeline ประวัติ การแก้ไข csv',
                run: () => {
                    if (window.PCTSAuditLog) window.PCTSAuditLog.openModal();
                }
            });
        }

        if (isAdmin) {
            items.push({
                group: 'เมนูด่วน & การควบคุมระบบ',
                icon: 'fa-solid fa-shield-halved',
                tone: 'tone-purple',
                title: 'จัดการโครงการและสิทธิ์ผู้ใช้งาน (Admin)',
                sub: 'ตั้งค่าโครงการ แผนงานย่อย และจัดการสิทธิ์ Admin / Editor / Viewer',
                badge: 'Admin Only',
                keywords: 'admin users สิทธิ์ จัดการโครงการ ผู้ดูแลระบบ',
                run: () => {
                    if (window.switchToViewSection) window.switchToViewSection('admin-view');
                }
            });
        }

        items.push({
            group: 'การแสดงผลหน้าจอล้ำสมัย',
            icon: 'fa-solid fa-tv',
            tone: 'tone-amber',
            title: document.body.classList.contains('pcts-warroom-mode')
                ? 'ออกจากโหมดนำเสนอห้องประชุม (Exit Presentation Mode)'
                : 'เปิดโหมดนำเสนอห้องประชุม (War-Room TV Mode)',
            sub: 'ซ่อนแถบข้างและขยายแดชบอร์ดเต็มจอความละเอียดสูงสำหรับห้องประชุม (Alt+P)',
            badge: 'Alt + P',
            keywords: 'tv warroom presentation นำเสนอ ห้องประชุม เต็มจอ โปรเจคเตอร์',
            run: () => window.toggleWarRoomMode()
        });

        items.push({
            group: 'การแสดงผลหน้าจอล้ำสมัย',
            icon: 'fa-solid fa-display',
            tone: 'tone-purple',
            title: 'เปิดโหมดจอ TV ห้องประชุมแบบหมุนสลับอัตโนมัติ (War-Room Auto-Cycle)',
            sub: 'หมุนสลับ 5 หน้า (ภาพรวม → สายส่ง → สถานี → ขออนุญาต → CLSD SAP) ทุก 20 วินาที พร้อมรีเฟรชสด (?tv=1)',
            badge: '?tv=1',
            keywords: 'tv auto cycle wall kiosk หมุนสลับ จอทีวี ห้องประชุม อัตโนมัติ',
            run: () => window.PCTSWarRoomTV.start(20)
        });

        items.push({
            group: 'การแสดงผลหน้าจอล้ำสมัย',
            icon: 'fa-solid fa-link',
            tone: 'tone-blue',
            title: 'คัดลอกลิงก์โหมดจอ TV ห้องประชุม (?tv=1)',
            sub: 'คัดลอก URL สำหรับเปิดหน้าจอ TV ห้องประชุม กฟก.3 ให้หมุนสลับอัตโนมัติทันทีที่เปิด',
            badge: 'Copy URL',
            keywords: 'copy link tv url ลิงก์ จอทีวี ห้องประชุม',
            run: () => window.PCTSWarRoomTV.copyTvUrl()
        });

        items.push({
            group: 'การแสดงผลหน้าจอล้ำสมัย',
            icon: 'fa-solid fa-moon',
            tone: 'tone-purple',
            title: 'สลับโหมดสี กลางวัน / PEA Midnight Neon (Dark Mode)',
            sub: 'เปลี่ยนบรรยากาศหน้าจอเป็นโทนห้องควบคุมระบบไฟฟ้าอัจฉริยะ',
            badge: 'Theme',
            keywords: 'dark mode light theme กลางคืน กลางวัน มืด สว่าง neon',
            run: () => {
                if (typeof window.toggleTheme === 'function') window.toggleTheme();
            }
        });

        // Group 2: Live Construction Projects (window.projects)
        const projList = Array.isArray(window.projects) && window.projects.length
            ? window.projects
            : (Array.isArray(window.defaultProjects) ? window.defaultProjects : []);

        projList.forEach((p) => {
            if (!p || !p.id || !p.name) return;
            const act = Number(p.actual || 0).toFixed(1).replace(/\.0$/, '');
            items.push({
                group: 'โครงการก่อสร้าง (คลิกเพื่อเจาะลึก)',
                icon: 'fa-solid fa-bolt',
                tone: Number(p.actual) >= 100 ? 'tone-emerald' : 'tone-blue',
                title: p.name,
                sub: `${p.workType || 'โครงการก่อสร้าง'} • ผู้ควบคุมงาน: ${p.supervisor || '-'} • สถานะ: ${p.status || '-'}`,
                badge: `ผลจริง ${act}%`,
                keywords: `${p.name} ${p.workType || ''} ${p.contractor || ''} ${p.supervisor || ''} ${p.status || ''}`,
                run: () => {
                    if (typeof window.viewProjectDetails === 'function') {
                        window.viewProjectDetails(p.id);
                    }
                }
            });
        });

        // Group 3: Executive Dashboard Datasets (Transmission 115 kV, Substations, Permits)
        const psctmData = window.appState && window.appState.data ? window.appState.data : null;
        if (psctmData) {
            (psctmData.transmissionLines || []).forEach((tl) => {
                if (!tl || !tl.name) return;
                const prog = Number(tl.displayProgress ?? tl.totalProgress ?? 0).toFixed(1).replace(/\.0$/, '');
                items.push({
                    group: 'สายส่ง 115 kV & สถานีไฟฟ้า (แดชบอร์ดผู้บริหาร)',
                    icon: 'fa-solid fa-tower-broadcast',
                    tone: Number(prog) >= 100 ? 'tone-emerald' : 'tone-purple',
                    title: tl.name,
                    sub: `สายส่ง 115 kV • ${tl.project || 'กฟก.3'} • ระยะทาง ${tl.circuitKm || 0} วงจร-กม.`,
                    badge: `${prog}%`,
                    keywords: `${tl.name} ${tl.project || ''} สายส่ง 115kv`,
                    run: () => {
                        if (window.switchToViewSection) window.switchToViewSection('psctm-dashboard-view');
                        if (window.handlePsctmSubtabClick) window.handlePsctmSubtabClick('tab-transmission');
                    }
                });
            });

            (psctmData.substationsDetail || []).forEach((sb) => {
                const sName = sb && (sb.stationName || sb.name);
                if (!sName) return;
                const prog = Number(sb.displayProgress ?? sb.progress ?? 0).toFixed(1).replace(/\.0$/, '');
                items.push({
                    group: 'สายส่ง 115 kV & สถานีไฟฟ้า (แดชบอร์ดผู้บริหาร)',
                    icon: 'fa-solid fa-industry',
                    tone: Number(prog) >= 100 ? 'tone-emerald' : 'tone-blue',
                    title: sName,
                    sub: `สถานีไฟฟ้า • ${sb.program || '-'} ${sb.wbs ? '• WBS: ' + sb.wbs : ''}`,
                    badge: `${prog}%`,
                    keywords: `${sName} ${sb.program || ''} ${sb.wbs || ''} สถานีไฟฟ้า`,
                    run: () => {
                        if (window.switchToViewSection) window.switchToViewSection('psctm-dashboard-view');
                        if (window.handlePsctmSubtabClick) window.handlePsctmSubtabClick('tab-substations');
                    }
                });
            });

            (psctmData.permits || []).forEach((pm) => {
                if (!pm || !pm.projectName) return;
                items.push({
                    group: 'งานขออนุญาตก่อสร้างพื้นที่',
                    icon: 'fa-solid fa-file-circle-check',
                    tone: 'tone-amber',
                    title: pm.projectName,
                    sub: `หน่วยงานเจ้าของพื้นที่: ${pm.authority || '-'} • ${pm.statusText || '-'}`,
                    badge: 'ขออนุญาต',
                    keywords: `${pm.projectName} ${pm.authority || ''} ${pm.statusText || ''} ขออนุญาต`,
                    run: () => {
                        if (window.switchToViewSection) window.switchToViewSection('psctm-dashboard-view');
                        if (window.handlePsctmSubtabClick) window.handlePsctmSubtabClick('tab-permits');
                    }
                });
            });
        }

        // Group 4: CLSD SAP Projects from Unified Cache / Module
        try {
            const rawClsd = localStorage.getItem('pcts_clsd_sap_projects_cache_v2') || localStorage.getItem('clsd_sap_projects_cache_v2');
            const clsdArr = rawClsd ? JSON.parse(rawClsd) : [];
            if (Array.isArray(clsdArr)) {
                clsdArr.forEach((cp) => {
                    if (!cp || (!cp.id && !cp.wbs)) return;
                    const wbs = cp.wbs || cp.id;
                    items.push({
                        group: 'ทะเบียนปิดงานบัญชี SAP (CLSD)',
                        icon: 'fa-solid fa-file-invoice-dollar',
                        tone: 'tone-emerald',
                        title: `${wbs} — ${cp.name || 'โครงการปิดงาน SAP'}`,
                        sub: `ผู้ควบคุมงาน: ${cp.officer || '-'} • เป้าหมายปิดงาน: ${cp.target_month || '-'}`,
                        badge: cp.custom_status === 'STATUS_5' ? 'CLSD แล้ว' : 'SAP ZPSR018',
                        keywords: `${wbs} ${cp.name || ''} ${cp.officer || ''} sap clsd ปิดงาน`,
                        run: () => {
                            if (window.switchToViewSection) window.switchToViewSection('clsd-closing-view');
                            setTimeout(() => {
                                if (window.CLSDClosing) {
                                    if (typeof window.CLSDClosing.selectProjectById === 'function') {
                                        window.CLSDClosing.selectProjectById(cp.id || wbs);
                                    } else if (typeof window.CLSDClosing.selectProject === 'function') {
                                        window.CLSDClosing.selectProject(cp.id || wbs);
                                    }
                                }
                            }, 90);
                        }
                    });
                });
            }
        } catch (_) { }

        return items;
    }

    function updateCommandActiveHighlight() {
        const container = document.getElementById('pctsCmdResults');
        if (!container) return;
        const btns = container.querySelectorAll('.pcts-cmd-item');
        btns.forEach((b, idx) => {
            const active = idx === cmdSelectedIdx;
            b.classList.toggle('is-selected', active);
            if (active) {
                b.scrollIntoView({ block: 'nearest' });
            }
        });
    }

    function renderCommandResults(queryText) {
        const container = document.getElementById('pctsCmdResults');
        if (!container) return;

        const all = collectCommandItems();
        const q = String(queryText || '').trim().toLowerCase();
        const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

        cmdFilteredActions = tokens.length === 0
            ? all.slice(0, 18)
            : all.filter((item) => {
                const hay = `${item.title} ${item.sub} ${item.keywords} ${item.badge}`.toLowerCase();
                return tokens.every(tk => hay.includes(tk));
            }).slice(0, 25);

        if (cmdFilteredActions.length === 0) {
            container.innerHTML = `
                <div class="pcts-cmd-empty">
                    <i class="fa-solid fa-magnifying-glass" style="font-size:22px;opacity:0.45;margin-bottom:8px;display:block;"></i>
                    ไม่พบรายการที่ตรงกับ <strong>"${escHtml(queryText)}"</strong>
                </div>
            `;
            return;
        }

        if (cmdSelectedIdx >= cmdFilteredActions.length) cmdSelectedIdx = 0;

        let html = '';
        let lastGroup = '';
        cmdFilteredActions.forEach((item, idx) => {
            if (item.group !== lastGroup) {
                lastGroup = item.group;
                html += `<div class="pcts-cmd-group-label">${escHtml(lastGroup)}</div>`;
            }
            html += `
                <button type="button" class="pcts-cmd-item ${idx === cmdSelectedIdx ? 'is-selected' : ''}" data-cmd-idx="${idx}">
                    <span class="pcts-cmd-item-icon ${item.tone || ''}">
                        <i class="${escHtml(item.icon)}"></i>
                    </span>
                    <span class="pcts-cmd-item-body">
                        <div class="pcts-cmd-item-title">${escHtml(item.title)}</div>
                        <div class="pcts-cmd-item-sub">${escHtml(item.sub)}</div>
                    </span>
                    <span class="pcts-cmd-item-badge">${escHtml(item.badge || '')}</span>
                </button>
            `;
        });

        container.innerHTML = html;
        container.querySelectorAll('.pcts-cmd-item').forEach((btn) => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.getAttribute('data-cmd-idx'), 10);
                const chosen = cmdFilteredActions[idx];
                if (chosen && typeof chosen.run === 'function') {
                    window.closePctsCommandPalette();
                    chosen.run();
                }
            });
        });
    }

    window.openPctsCommandPalette = function () {
        const backdrop = ensureCommandPaletteDom();
        cmdSelectedIdx = 0;
        const input = backdrop.querySelector('#pctsCmdInput');
        if (input) input.value = '';
        renderCommandResults('');
        backdrop.classList.add('open');
        setTimeout(() => {
            if (input) input.focus();
        }, 40);
    };

    window.closePctsCommandPalette = function () {
        const backdrop = document.getElementById('pctsCommandPalette');
        if (backdrop) backdrop.classList.remove('open');
    };

    function bindGlobalKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            // Ctrl + K or Cmd + K -> Spotlight Command Palette
            if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
                e.preventDefault();
                const backdrop = document.getElementById('pctsCommandPalette');
                if (backdrop && backdrop.classList.contains('open')) {
                    window.closePctsCommandPalette();
                } else {
                    window.openPctsCommandPalette();
                }
                return;
            }

            // Alt + P -> Toggle War-Room Presentation Mode
            if (e.altKey && (e.key === 'p' || e.key === 'P')) {
                e.preventDefault();
                window.toggleWarRoomMode();
                return;
            }

            // Escape -> Close Command Palette or exit War-Room mode when no modal is open
            if (e.key === 'Escape') {
                const backdrop = document.getElementById('pctsCommandPalette');
                if (backdrop && backdrop.classList.contains('open')) {
                    e.preventDefault();
                    window.closePctsCommandPalette();
                    return;
                }
                const anyModalOpen = document.querySelector('.pcts-pro-backdrop.open, .replay-backdrop.open, .modal-overlay.active, .clsd-modal-backdrop.show');
                if (tvState.active && !anyModalOpen) {
                    e.preventDefault();
                    window.toggleWarRoomMode(false);
                }
                return;
            }

            // War-Room TV Slide Navigation Shortcuts (← / → / Space)
            if (tvState.active) {
                const tag = (e.target && e.target.tagName || '').toLowerCase();
                const inInput = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);
                if (!inInput) {
                    if (e.key === 'ArrowRight') {
                        e.preventDefault();
                        window.PCTSWarRoomTV.nextSlide();
                    } else if (e.key === 'ArrowLeft') {
                        e.preventDefault();
                        window.PCTSWarRoomTV.prevSlide();
                    } else if (e.key === ' ') {
                        e.preventDefault();
                        window.PCTSWarRoomTV.toggleAutoCycle();
                    }
                }
            }
        });
    }

    // ==========================================================================
    // INITIALIZE ALL FUTURISTIC UI SYSTEMS
    // ==========================================================================
    function initFuturisticUI() {
        initCursorSpotlight();
        initTactileRipples();
        initScrollChrome();
        initLiveTelemetryClock();
        initKpiObserver();
        bindGlobalKeyboardShortcuts();
        ensureWarRoomExitPill();
        checkAutoLaunchTvFromUrl();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initFuturisticUI);
    } else {
        initFuturisticUI();
    }
})();
