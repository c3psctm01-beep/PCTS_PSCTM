/**
 * ==============================================================================
 * PCTS (PEA Construction Tracking System)
 * Module: pwa-setup.js - PWA Registration, Update Guard, Global Error Shield & WebView Helper
 * ==============================================================================
 */

(function () {
    'use strict';

    let deferredPrompt = null;
    let swHadInitialController = Boolean('serviceWorker' in navigator && navigator.serviceWorker.controller);
    window.PCTS_APP_VERSION = 'v8.58';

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

    function applyAppVersionToUI(verTag) {
        if (!verTag) return;
        window.PCTS_APP_VERSION = verTag;
        document.querySelectorAll('.top-header-badge').forEach((b) => {
            b.textContent = verTag;
        });
        document.querySelectorAll('.sidebar-version-tag span').forEach((s) => {
            s.innerHTML = `การไฟฟ้าส่วนภูมิภาค &bull; PCTS ${verTag}`;
        });
        if (document.title && /PCTS/i.test(document.title)) {
            document.title = `PEA Construction Tracking System (PCTS ${verTag})`;
        }
    }

    // Show non-intrusive floating pill when a new Service Worker version takes over (never force-reloads mid-typing)
    function showNewVersionReadyPill(newVer) {
        if (document.getElementById('pctsSwUpdatePill')) return;
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.id = 'pctsSwUpdatePill';
        pill.className = 'pcts-sw-update-pill';
        pill.innerHTML = `
            <i class="fa-solid fa-sparkles"></i>
            <span>มีอัปเดตระบบใหม่${newVer ? ' (' + newVer + ')' : ''} — แตะเพื่อรีเฟรช</span>
        `;
        pill.addEventListener('click', () => {
            if (window.PCTSDraftManager) {
                try { window.PCTSDraftManager.saveEditorDraftNow?.(); } catch (_) { }
                try { window.PCTSDraftManager.saveEmpwDraftNow?.(); } catch (_) { }
            }
            window.location.reload();
        });
        document.body.appendChild(pill);
    }
    window.showNewVersionReadyPill = showNewVersionReadyPill;

    async function syncVersionFromServiceWorkerCache() {
        try {
            const res = await fetch('./service-worker.js', { cache: 'no-cache' });
            if (res.ok) {
                const swText = await res.text();
                const m = swText.match(/pcts-pea-(v[\d.]+)-cache/i);
                if (m && m[1]) {
                    applyAppVersionToUI(m[1]);
                    return m[1];
                }
            }
        } catch (_) { }
        try {
            if ('caches' in window) {
                const keys = await caches.keys();
                const versions = keys
                    .map((k) => (k.match(/pcts-pea-(v[\d.]+)-cache/i) || [])[1])
                    .filter(Boolean)
                    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
                if (versions[0]) {
                    applyAppVersionToUI(versions[0]);
                    return versions[0];
                }
            }
        } catch (_) { }
        return window.PCTS_APP_VERSION;
    }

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

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            applyAppVersionToUI(window.PCTS_APP_VERSION);
            syncVersionFromServiceWorkerCache();
            detectInAppBrowserAndPrompt();
        });
    } else {
        applyAppVersionToUI(window.PCTS_APP_VERSION);
        syncVersionFromServiceWorkerCache();
        detectInAppBrowserAndPrompt();
    }

    // ลงทะเบียน Service Worker เมื่อโหลดหน้าเว็บเสร็จ พร้อมตรวจอัปเดตเมื่อปลุกหน้าจอ
    if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
        navigator.serviceWorker.addEventListener('controllerchange', async () => {
            if (!swHadInitialController) {
                swHadInitialController = true;
                return;
            }
            const ver = await syncVersionFromServiceWorkerCache();
            showNewVersionReadyPill(ver);
        });

        window.addEventListener('load', () => {
            navigator.serviceWorker.register('./service-worker.js', { updateViaCache: 'none' })
                .then((reg) => {
                    console.log('[PWA] Service Worker ลงทะเบียนสำเร็จ: Scope คือ', reg.scope);
                    reg.update().catch(() => {});
                    document.addEventListener('visibilitychange', () => {
                        if (document.visibilityState === 'visible') {
                            reg.update().catch(() => {});
                        }
                    });
                })
                .catch((err) => {
                    console.warn('[PWA] ลงทะเบียน Service Worker ไม่สำเร็จ:', err);
                });
        });
    }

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
