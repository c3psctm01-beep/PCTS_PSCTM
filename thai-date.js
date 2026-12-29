/**
 * PCTS v8.1 — Global Thai B.E. Date Formatter & Date Input Enhancer
 * Standardizes all displayed dates & date inputs across the web app to:
 *   วัน/เดือน/ปี พ.ศ. (DD/MM/BBBB, e.g. 25/12/2569)
 */
(function () {
    'use strict';

    const THAI_MONTHS_SHORT = [
        'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
        'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
    ];
    const THAI_MONTHS_FULL = [
        'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
        'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
    ];

    function pad2(n) {
        return String(n).padStart(2, '0');
    }

    function toYearBE(rawYear) {
        let y = parseInt(rawYear, 10);
        if (isNaN(y)) return null;
        if (y < 100) {
            // 2-digit year: >= 40 usually B.E. short (e.g. 68, 69, 70 -> 2568..2570), < 40 -> A.D. 20xx + 543
            y = y >= 45 ? (2500 + y) : (2000 + y + 543);
        } else if (y >= 1900 && y <= 2400) {
            y += 543;
        }
        return y;
    }

    function toYearAD(rawYear) {
        let y = parseInt(rawYear, 10);
        if (isNaN(y)) return null;
        if (y < 100) {
            y = y >= 45 ? (2500 + y - 543) : (2000 + y);
        } else if (y > 2400) {
            y -= 543;
        }
        return y;
    }

    /**
     * Extract { d, m, yBe, yAd, hh, mm, ss, hasTime } from common date inputs
     */
    function parseDateParts(input) {
        if (input === null || input === undefined || input === '') return null;

        if (input instanceof Date) {
            if (isNaN(input.getTime())) return null;
            const yAd = input.getFullYear();
            return {
                d: input.getDate(),
                m: input.getMonth() + 1,
                yBe: toYearBE(yAd),
                yAd: yAd,
                hh: input.getHours(),
                mm: input.getMinutes(),
                ss: input.getSeconds(),
                hasTime: true
            };
        }

        // Excel serial date number (e.g. 45658 -> 2025-2028 range)
        if (typeof input === 'number' && input > 30000 && input < 70000) {
            const utcDays = Math.floor(input - 25569);
            const dt = new Date(utcDays * 86400 * 1000);
            if (!isNaN(dt.getTime())) {
                const yAd = dt.getUTCFullYear();
                return {
                    d: dt.getUTCDate(),
                    m: dt.getUTCMonth() + 1,
                    yBe: toYearBE(yAd),
                    yAd: yAd,
                    hh: 0, mm: 0, ss: 0,
                    hasTime: false
                };
            }
        }

        const s = String(input).trim();
        if (!s || s === '-') return null;

        // 1. YYYY-MM-DD or BBBB-MM-DD (with optional time T / space HH:mm[:ss])
        let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/);
        if (m) {
            // If timezone Z or offset is present on full ISO timestamp, parse via Date for local Thailand time
            if (m[4] !== undefined && m[7]) {
                const dt = new Date(s);
                if (!isNaN(dt.getTime())) return parseDateParts(dt);
            }
            const mo = parseInt(m[2], 10);
            const da = parseInt(m[3], 10);
            if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
                return {
                    d: da,
                    m: mo,
                    yBe: toYearBE(m[1]),
                    yAd: toYearAD(m[1]),
                    hh: m[4] !== undefined ? parseInt(m[4], 10) : 0,
                    mm: m[5] !== undefined ? parseInt(m[5], 10) : 0,
                    ss: m[6] !== undefined ? parseInt(m[6], 10) : 0,
                    hasTime: m[4] !== undefined
                };
            }
        }

        // 2. DD/MM/YYYY or DD.MM.YYYY or DD-MM-YYYY (with optional time)
        m = s.match(/^(\d{1,2})[/. -](\d{1,2})[/. -](\d{2,4})(?:[,\s]+(?:เวลา\s*)?(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
        if (m) {
            let p1 = parseInt(m[1], 10);
            let p2 = parseInt(m[2], 10);
            // Handle rare MM/DD/YYYY if p2 > 12 and p1 <= 12
            let da = p1, mo = p2;
            if (mo > 12 && da <= 12) {
                da = p2;
                mo = p1;
            }
            if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
                return {
                    d: da,
                    m: mo,
                    yBe: toYearBE(m[3]),
                    yAd: toYearAD(m[3]),
                    hh: m[4] !== undefined ? parseInt(m[4], 10) : 0,
                    mm: m[5] !== undefined ? parseInt(m[5], 10) : 0,
                    ss: m[6] !== undefined ? parseInt(m[6], 10) : 0,
                    hasTime: m[4] !== undefined
                };
            }
        }

        // 3. Thai text date: e.g. "25 ธ.ค. 2569", "25 ธันวาคม 2569 14:30"
        for (let i = 0; i < 12; i++) {
            if (s.includes(THAI_MONTHS_FULL[i]) || s.includes(THAI_MONTHS_SHORT[i])) {
                const token = s.includes(THAI_MONTHS_FULL[i]) ? THAI_MONTHS_FULL[i] : THAI_MONTHS_SHORT[i];
                const esc = token.replace('.', '\\.');
                const tm = s.match(new RegExp(`(\\d{1,2})\\s*${esc}\\s*(?:พ\\.ศ\\.\\s*)?(\\d{2,4})(?:[^\\d]+(\\d{1,2}):(\\d{2})(?::(\\d{2}))?)?`));
                if (tm) {
                    const da = parseInt(tm[1], 10);
                    return {
                        d: da,
                        m: i + 1,
                        yBe: toYearBE(tm[2]),
                        yAd: toYearAD(tm[2]),
                        hh: tm[3] !== undefined ? parseInt(tm[3], 10) : 0,
                        mm: tm[4] !== undefined ? parseInt(tm[4], 10) : 0,
                        ss: tm[5] !== undefined ? parseInt(tm[5], 10) : 0,
                        hasTime: tm[3] !== undefined
                    };
                }
            }
        }

        // 4. Fallback native Date parse for RFC/ISO timestamps
        if (/\d{4}/.test(s)) {
            const dt = new Date(s);
            if (!isNaN(dt.getTime())) return parseDateParts(dt);
        }

        return null;
    }

    /**
     * Format any date into วัน/เดือน/ปี พ.ศ. (DD/MM/BBBB), e.g. "25/12/2569"
     */
    function formatDateBE(input, fallback = '-') {
        if (input === null || input === undefined || input === '') return fallback;
        const parts = parseDateParts(input);
        if (!parts || !parts.yBe) return String(input).trim() || fallback;
        return `${pad2(parts.d)}/${pad2(parts.m)}/${parts.yBe}`;
    }

    /**
     * Format any date/time into "DD/MM/BBBB HH:mm" (or with :ss)
     */
    function formatDateTimeBE(input, fallback = '-', includeSeconds = false) {
        if (input === null || input === undefined || input === '') return fallback;
        const parts = parseDateParts(input);
        if (!parts || !parts.yBe) return String(input).trim() || fallback;
        const dateStr = `${pad2(parts.d)}/${pad2(parts.m)}/${parts.yBe}`;
        if (!parts.hasTime && !(input instanceof Date)) return dateStr;
        const timeStr = includeSeconds
            ? `${pad2(parts.hh)}:${pad2(parts.mm)}:${pad2(parts.ss)}`
            : `${pad2(parts.hh)}:${pad2(parts.mm)}`;
        return `${dateStr} ${timeStr}`;
    }

    /**
     * Format YYYY-MM or MM/YYYY into "MM/BBBB" (or "MM/BBBB (ธ.ค. 2569)" when withShortName=true)
     */
    function formatMonthYearBE(input, fallback = '-', withShortName = false) {
        if (!input) return fallback;
        const s = String(input).trim();
        let mo = null, yBe = null;
        let m = s.match(/^(\d{4})[-/](\d{1,2})$/);
        if (m) {
            yBe = toYearBE(m[1]);
            mo = parseInt(m[2], 10);
        } else {
            m = s.match(/^(\d{1,2})[-/](\d{2,4})$/);
            if (m) {
                mo = parseInt(m[1], 10);
                yBe = toYearBE(m[2]);
            }
        }
        if (!mo || mo < 1 || mo > 12 || !yBe) return s || fallback;
        const base = `${pad2(mo)}/${yBe}`;
        return withShortName ? `${base} (${THAI_MONTHS_SHORT[mo - 1]} ${yBe})` : base;
    }

    /**
     * Replace any embedded YYYY-MM-DD or DD.MM.YYYY date inside free text with DD/MM/BBBB
     */
    function formatTextDatesBE(text, fallback = '-') {
        if (text === null || text === undefined || text === '') return fallback;
        let out = String(text).trim();
        if (!out) return fallback;
        out = out.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (_, y, mo, d) => {
            const mNum = parseInt(mo, 10);
            const dNum = parseInt(d, 10);
            if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
                return `${pad2(dNum)}/${pad2(mNum)}/${toYearBE(y)}`;
            }
            return _;
        });
        out = out.replace(/\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/g, (_, d, mo, y) => {
            const mNum = parseInt(mo, 10);
            const dNum = parseInt(d, 10);
            if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
                return `${pad2(dNum)}/${pad2(mNum)}/${toYearBE(y)}`;
            }
            return _;
        });
        return out;
    }

    /**
     * Parse DD/MM/BBBB, DD/MM/YYYY, YYYY-MM-DD, BBBB-MM-DD, DD.MM.YYYY, or Excel serial into canonical YYYY-MM-DD (A.D.)
     */
    function parseDateToISO(input) {
        const parts = parseDateParts(input);
        if (!parts || !parts.yAd) return '';
        return `${parts.yAd}-${pad2(parts.m)}-${pad2(parts.d)}`;
    }

    // Expose globally
    window.formatDateBE = formatDateBE;
    window.formatDateTimeBE = formatDateTimeBE;
    window.formatMonthYearBE = formatMonthYearBE;
    window.formatTextDatesBE = formatTextDatesBE;
    window.parseDateToISO = parseDateToISO;

    /* =========================================================================
     * Global <input type="date"> Thai B.E. (วัน/เดือน/ปี พ.ศ.) Overlay Enhancer
     * Displays DD/MM/BBBB (e.g. 25/12/2569) regardless of OS/Browser locale
     * while keeping native input.value (YYYY-MM-DD) & mobile/desktop date pickers.
     * ========================================================================= */
    function syncDateInputOverlay(input) {
        if (!input || !input._thaiDateOverlay) return;
        const val = input.value;
        const overlay = input._thaiDateOverlay;
        const clearBtn = input._thaiDateClearBtn;
        if (val) {
            overlay.textContent = formatDateBE(val);
            overlay.classList.remove('is-placeholder');
            if (clearBtn) clearBtn.style.display = 'inline-flex';
        } else {
            overlay.textContent = input.getAttribute('data-placeholder') || 'วว/ดด/ปปปป';
            overlay.classList.add('is-placeholder');
            if (clearBtn) clearBtn.style.display = 'none';
        }
    }

    function enhanceDateInput(input) {
        if (!input || input.dataset.thaiDateEnhanced === '1') return;
        if (input.type !== 'date') return;

        input.dataset.thaiDateEnhanced = '1';
        input.classList.add('thai-date-enhanced');

        const wrap = document.createElement('div');
        wrap.className = 'thai-date-wrap';

        // Preserve flex sizing when input was inside a flex row (e.g. workReportStartDate)
        if (input.style.flex) {
            wrap.style.flex = input.style.flex;
            wrap.style.minWidth = '0';
        }
        if (input.style.width) {
            wrap.style.width = input.style.width;
        }

        const parent = input.parentNode;
        if (!parent) return;
        parent.insertBefore(wrap, input);
        wrap.appendChild(input);

        const overlay = document.createElement('span');
        overlay.className = 'thai-date-overlay-text';
        overlay.setAttribute('aria-hidden', 'true');
        wrap.appendChild(overlay);
        input._thaiDateOverlay = overlay;

        // Optional clear button for non-required date filters
        if (!input.required) {
            const clearBtn = document.createElement('button');
            clearBtn.type = 'button';
            clearBtn.className = 'thai-date-clear-btn';
            clearBtn.title = 'ล้างวันที่';
            clearBtn.innerHTML = '&times;';
            clearBtn.addEventListener('click', function (ev) {
                ev.preventDefault();
                ev.stopPropagation();
                input.value = '';
                syncDateInputOverlay(input);
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));
            });
            wrap.appendChild(clearBtn);
            input._thaiDateClearBtn = clearBtn;
        }

        input.addEventListener('input', function () { syncDateInputOverlay(input); });
        input.addEventListener('change', function () { syncDateInputOverlay(input); });
        input.addEventListener('blur', function () { syncDateInputOverlay(input); });

        // Open native calendar picker when clicking anywhere on desktop input box
        input.addEventListener('click', function () {
            if (typeof input.showPicker === 'function' && !input.disabled && !input.readOnly) {
                try { input.showPicker(); } catch (_) { }
            }
        });

        if (input.form && !input.form._thaiDateResetBound) {
            input.form._thaiDateResetBound = true;
            input.form.addEventListener('reset', function () {
                setTimeout(function () {
                    input.form.querySelectorAll('input[type="date"].thai-date-enhanced').forEach(syncDateInputOverlay);
                }, 0);
            });
        }

        syncDateInputOverlay(input);
    }

    function enhanceAllDateInputs(root) {
        const scope = root && root.querySelectorAll ? root : document;
        scope.querySelectorAll('input[type="date"]').forEach(enhanceDateInput);
    }

    // Intercept programmatic input.value = '...' on <input type="date"> so overlay updates immediately
    try {
        const proto = window.HTMLInputElement && window.HTMLInputElement.prototype;
        const desc = proto ? Object.getOwnPropertyDescriptor(proto, 'value') : null;
        if (desc && typeof desc.get === 'function' && typeof desc.set === 'function') {
            Object.defineProperty(proto, 'value', {
                configurable: true,
                enumerable: desc.enumerable,
                get: function () {
                    return desc.get.call(this);
                },
                set: function (v) {
                    desc.set.call(this, v);
                    if (this.type === 'date' && this._thaiDateOverlay) {
                        syncDateInputOverlay(this);
                    }
                }
            });
        }
    } catch (_) { }

    function initThaiDateEnhancer() {
        enhanceAllDateInputs(document);
        if (typeof MutationObserver !== 'undefined' && document.body) {
            // PERF: batch DOM additions and process once per animation frame
            let pendingNodes = [];
            let flushScheduled = false;
            const flushPending = function () {
                flushScheduled = false;
                const nodes = pendingNodes;
                pendingNodes = [];
                for (let k = 0; k < nodes.length; k++) {
                    const node = nodes[k];
                    if (!node.isConnected) continue;
                    if (node.matches && node.matches('input[type="date"]')) {
                        enhanceDateInput(node);
                    } else if (node.querySelectorAll && node.firstElementChild) {
                        enhanceAllDateInputs(node);
                    }
                }
            };
            const obs = new MutationObserver(function (mutations) {
                for (let i = 0; i < mutations.length; i++) {
                    const added = mutations[i].addedNodes;
                    for (let j = 0; j < added.length; j++) {
                        const node = added[j];
                        if (node && node.nodeType === 1 && !(node.classList && node.classList.contains('thai-date-wrap'))) {
                            pendingNodes.push(node);
                        }
                    }
                }
                if (pendingNodes.length && !flushScheduled) {
                    flushScheduled = true;
                    requestAnimationFrame(flushPending);
                }
            });
            obs.observe(document.body, { childList: true, subtree: true });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initThaiDateEnhancer);
    } else {
        initThaiDateEnhancer();
    }

    window.refreshThaiDateInputs = function () {
        document.querySelectorAll('input[type="date"]').forEach(function (inp) {
            if (!inp._thaiDateOverlay) enhanceDateInput(inp);
            else syncDateInputOverlay(inp);
        });
    };
})();
