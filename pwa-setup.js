/**
 * ==============================================================================
 * PCTS (PEA Construction Tracking System)
 * Module: pwa-setup.js - Progressive Web App Registration, Install & WebView Helper
 * ==============================================================================
 */

(function () {
    'use strict';

    let deferredPrompt = null;
    window.PCTS_APP_VERSION = 'v8.47';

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

    async function syncVersionFromServiceWorkerCache() {
        try {
            const res = await fetch('./service-worker.js', { cache: 'no-cache' });
            if (res.ok) {
                const swText = await res.text();
                const m = swText.match(/pcts-pea-(v[\d.]+)-cache/i);
                if (m && m[1]) {
                    applyAppVersionToUI(m[1]);
                    return;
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
                if (versions[0]) applyAppVersionToUI(versions[0]);
            }
        } catch (_) { }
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

    // ลงทะเบียน Service Worker เมื่อโหลดหน้าเว็บเสร็จ (บังคับตรวจอัปเดตสดโดยไม่ติด HTTP Cache)
    if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('./service-worker.js', { updateViaCache: 'none' })
                .then((reg) => {
                    console.log('[PWA] Service Worker ลงทะเบียนสำเร็จ: Scope คือ', reg.scope);
                    reg.update().catch(() => {});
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

        // แสดงปุ่มหรือแบนเนอร์ติดตั้งแอป (ถ้ามี)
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
