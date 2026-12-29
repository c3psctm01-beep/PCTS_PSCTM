/**
 * ==============================================================================
 * PCTS (PEA Construction Tracking System)
 * Module: charts-3d.js - Global 3D Dimensional Charts, Readable Typography
 *         & Universal Full-Name Hover/Tap Tooltips (Desktop + Mobile/Tablet)
 * ==============================================================================
 */

(function () {
    'use strict';

    if (typeof window === 'undefined' || !window.Chart) return;

    const Chart = window.Chart;

    // --------------------------------------------------------------------------
    // 1. Color Utilities (Safe Hex / RGB / RGBA Shading for 3D Gradients — Memoized)
    // --------------------------------------------------------------------------
    const _rgbParseCache = new Map();
    function parseColorToRgb(colorStr) {
        if (!colorStr || typeof colorStr !== 'string') return null;
        let cached = _rgbParseCache.get(colorStr);
        if (cached !== undefined) return cached;
        const s = colorStr.trim();
        let res = null;

        // Hex (#rgb, #rrggbb, #rrggbbaa)
        if (s.startsWith('#')) {
            let hex = s.slice(1);
            if (hex.length === 3 || hex.length === 4) {
                hex = hex.split('').map(ch => ch + ch).join('');
            }
            if (hex.length >= 6) {
                const r = parseInt(hex.slice(0, 2), 16);
                const g = parseInt(hex.slice(2, 4), 16);
                const b = parseInt(hex.slice(4, 6), 16);
                const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
                if (!isNaN(r) && !isNaN(g) && !isNaN(b)) {
                    res = { r, g, b, a };
                }
            }
        } else {
            // rgb() / rgba()
            const m = s.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
            if (m) {
                res = {
                    r: Math.min(255, Math.max(0, Math.round(parseFloat(m[1])))),
                    g: Math.min(255, Math.max(0, Math.round(parseFloat(m[2])))),
                    b: Math.min(255, Math.max(0, Math.round(parseFloat(m[3])))),
                    a: m[4] !== undefined ? Math.min(1, Math.max(0, parseFloat(m[4]))) : 1
                };
            }
        }
        if (_rgbParseCache.size > 512) _rgbParseCache.clear();
        _rgbParseCache.set(colorStr, res);
        return res;
    }

    function shadeRgb(rgb, factor, alphaOverride) {
        // factor > 0 lightens towards white; factor < 0 darkens towards black
        let { r, g, b, a } = rgb;
        if (factor > 0) {
            r = Math.round(r + (255 - r) * factor);
            g = Math.round(g + (255 - g) * factor);
            b = Math.round(b + (255 - b) * factor);
        } else if (factor < 0) {
            const k = 1 + factor;
            r = Math.round(r * k);
            g = Math.round(g * k);
            b = Math.round(b * k);
        }
        const finalA = alphaOverride !== undefined ? alphaOverride : a;
        return `rgba(${r}, ${g}, ${b}, ${finalA.toFixed(3)})`;
    }

    function isDarkMode() {
        return document.documentElement.getAttribute('data-theme') === 'dark' ||
            document.body.classList.contains('dark-theme') ||
            document.body.classList.contains('theme-dark');
    }

    function isMobileViewport() {
        return window.innerWidth <= 768;
    }

    function wrapThaiTooltipTitle(str, maxChars = 42) {
        const text = String(str || '').trim();
        if (!text || text.length <= maxChars) return text;
        const lines = [];
        let remaining = text;
        while (remaining.length > maxChars) {
            let cut = remaining.lastIndexOf(' ', maxChars);
            if (cut < Math.floor(maxChars * 0.5)) cut = remaining.lastIndexOf('-', maxChars);
            if (cut < Math.floor(maxChars * 0.5)) cut = maxChars;
            lines.push(remaining.slice(0, cut).trim());
            remaining = remaining.slice(cut).trim();
        }
        if (remaining) lines.push(remaining);
        return lines;
    }

    function getFullLabelForIndex(chart, dataIndex) {
        if (!chart || !chart.data) return '';
        const ds0 = (chart.data.datasets || [])[0] || {};
        if (Array.isArray(ds0.fullNames) && ds0.fullNames[dataIndex]) {
            return String(ds0.fullNames[dataIndex]);
        }
        if (Array.isArray(chart.data.fullLabels) && chart.data.fullLabels[dataIndex]) {
            return String(chart.data.fullLabels[dataIndex]);
        }
        const lbl = (chart.data.labels || [])[dataIndex];
        return Array.isArray(lbl) ? lbl.join(' ') : String(lbl || '');
    }

    function truncateForAxis(str, maxLen) {
        const s = String(str || '').trim();
        if (!s || s.length <= maxLen) return s;
        return s.slice(0, Math.max(4, maxLen - 1)).trim() + '…';
    }

    function prefersReducedMotion() {
        return document.documentElement.classList.contains('pcts-lite') ||
            !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function isExportingOrPrinting() {
        return document.body.classList.contains('psctm-pdf-exporting') ||
            document.body.classList.contains('print-all-topics') ||
            document.body.classList.contains('print-active-topic') ||
            Chart.defaults.animation === false;
    }

    // --------------------------------------------------------------------------
    // 2. Global Chart.js Defaults (Typography, Tooltips, Touch & Motion)
    // --------------------------------------------------------------------------
    Chart.defaults.font.family = "'Prompt', 'Sarabun', -apple-system, BlinkMacSystemFont, sans-serif";
    Chart.defaults.font.size = 11.5;
    Chart.defaults.color = '#334155';

    // Enable both hover (desktop) and tap/click (mobile/tablet) interactions everywhere
    Chart.defaults.events = ['mousemove', 'mouseout', 'click', 'touchstart', 'touchmove'];

    // Snappy entrance animation (PERF: 160ms crisp transition instead of 760ms+480ms heavy canvas redraw loop)
    Chart.defaults.animation = Object.assign({}, Chart.defaults.animation, {
        duration: prefersReducedMotion() ? 0 : 160,
        easing: 'easeOutQuad'
    });

    // Sleek elevated glass tooltip styling across all devices
    const tipDefaults = Chart.defaults.plugins.tooltip;
    tipDefaults.enabled = true;
    tipDefaults.backgroundColor = 'rgba(15, 23, 42, 0.94)';
    tipDefaults.titleColor = '#f8fafc';
    tipDefaults.bodyColor = '#e2e8f0';
    tipDefaults.borderColor = 'rgba(148, 163, 184, 0.28)';
    tipDefaults.borderWidth = 1;
    tipDefaults.cornerRadius = 10;
    tipDefaults.padding = { top: 10, right: 13, bottom: 10, left: 13 };
    tipDefaults.boxPadding = 6;
    tipDefaults.usePointStyle = true;
    tipDefaults.caretSize = 6;
    tipDefaults.caretPadding = 8;
    tipDefaults.displayColors = true;
    tipDefaults.titleFont = { family: "'Prompt', 'Sarabun', sans-serif", size: 12.5, weight: '600' };
    tipDefaults.bodyFont = { family: "'Prompt', 'Sarabun', sans-serif", size: 11.5, weight: '400' };
    tipDefaults.titleMarginBottom = 6;
    tipDefaults.bodySpacing = 4;
    tipDefaults.multiKeyBackground = 'transparent';

    // Wrap default title callback to always prefer full untruncated names
    const origTitleCb = tipDefaults.callbacks && tipDefaults.callbacks.title;
    tipDefaults.callbacks = Object.assign({}, tipDefaults.callbacks, {
        title(items) {
            if (!items || !items.length) return '';
            const first = items[0];
            const chart = first.chart;
            const full = getFullLabelForIndex(chart, first.dataIndex);
            let raw = first.label || '';
            if (origTitleCb && this && this.chart) {
                try {
                    const out = origTitleCb.call(this, items);
                    raw = Array.isArray(out) ? out.join(' ') : String(out || raw);
                } catch (_) { }
            }
            const candidate = (full && full.length >= String(raw || '').length) ? full : String(raw || '');
            return wrapThaiTooltipTitle(candidate, isMobileViewport() ? 30 : 44);
        }
    });

    // Global legend readability defaults
    if (Chart.defaults.plugins.legend && Chart.defaults.plugins.legend.labels) {
        Chart.defaults.plugins.legend.labels.font = {
            family: "'Prompt', 'Sarabun', sans-serif",
            size: 11.5,
            weight: '500'
        };
        Chart.defaults.plugins.legend.labels.usePointStyle = true;
        Chart.defaults.plugins.legend.labels.boxWidth = 10;
        Chart.defaults.plugins.legend.labels.boxHeight = 10;
        Chart.defaults.plugins.legend.labels.padding = 14;
    }

    // --------------------------------------------------------------------------
    // 3. Floating Axis-Label Full-Name Tooltip (Hover on Desktop / Tap on Mobile)
    // --------------------------------------------------------------------------
    let floatingLabelTip = null;
    let hideTipTimer = null;

    function ensureFloatingTip() {
        if (floatingLabelTip && document.body.contains(floatingLabelTip)) return floatingLabelTip;
        const el = document.createElement('div');
        el.id = 'pctsChartAxisTooltip';
        el.setAttribute('role', 'tooltip');
        el.style.cssText = [
            'position:fixed',
            'z-index:100000',
            'pointer-events:none',
            'opacity:0',
            'transform:translateY(4px) scale(0.98)',
            'transition:opacity 0.16s ease, transform 0.16s ease',
            'max-width:min(320px, calc(100vw - 24px))',
            'padding:8px 12px',
            'border-radius:10px',
            'background:rgba(15, 23, 42, 0.96)',
            'color:#f8fafc',
            'border:1px solid rgba(168, 85, 247, 0.35)',
            'box-shadow:0 12px 28px rgba(15, 23, 42, 0.35)',
            "font-family:'Prompt','Sarabun',sans-serif",
            'font-size:12px',
            'font-weight:500',
            'line-height:1.45',
            'word-break:break-word',
            'backdrop-filter:blur(8px)'
        ].join(';');
        document.body.appendChild(el);
        floatingLabelTip = el;
        return el;
    }

    function showAxisTooltip(text, clientX, clientY, autoHideMs = 0) {
        if (!text) return;
        const el = ensureFloatingTip();
        clearTimeout(hideTipTimer);
        el.textContent = text;
        el.style.opacity = '1';
        el.style.transform = 'translateY(0) scale(1)';

        // Measure and clamp inside viewport so it never clips off edges on phones
        const pad = 12;
        el.style.left = '0px';
        el.style.top = '0px';
        const rect = el.getBoundingClientRect();
        let left = clientX + 12;
        let top = clientY - rect.height - 12;

        if (left + rect.width > window.innerWidth - pad) {
            left = Math.max(pad, window.innerWidth - rect.width - pad);
        }
        if (left < pad) left = pad;
        if (top < pad) {
            top = Math.min(window.innerHeight - rect.height - pad, clientY + 16);
        }
        el.style.left = `${left}px`;
        el.style.top = `${top}px`;

        if (autoHideMs > 0) {
            hideTipTimer = setTimeout(hideAxisTooltip, autoHideMs);
        }
    }

    function hideAxisTooltip() {
        clearTimeout(hideTipTimer);
        if (floatingLabelTip) {
            floatingLabelTip.style.opacity = '0';
            floatingLabelTip.style.transform = 'translateY(4px) scale(0.98)';
        }
    }

    window.addEventListener('scroll', hideAxisTooltip, true);
    document.addEventListener('click', (e) => {
        if (e.target && e.target.tagName !== 'CANVAS') {
            hideAxisTooltip();
        }
    }, { passive: true });

    function getHitAxisLabel(chart, canvasX, canvasY) {
        if (!chart || !chart.scales) return null;
        const isHorizontal = chart.options?.indexAxis === 'y';
        const scale = isHorizontal ? chart.scales.y : chart.scales.x;
        if (!scale || !scale.ticks || !scale.ticks.length) return null;

        // Check if pointer is inside the axis label region
        const inYAxisRegion = isHorizontal &&
            canvasX >= 0 && canvasX <= scale.right + 8 &&
            canvasY >= scale.top && canvasY <= scale.bottom;
        const inXAxisRegion = !isHorizontal &&
            canvasX >= scale.left && canvasX <= scale.right &&
            canvasY >= scale.top - 6 && canvasY <= scale.bottom + 8;

        if (!inYAxisRegion && !inXAxisRegion) return null;

        const tickCount = scale.ticks.length;
        let bestIdx = -1;
        let bestDist = Infinity;

        for (let i = 0; i < tickCount; i++) {
            const tickVal = scale.ticks[i].value;
            const pos = scale.getPixelForTick(i);
            if (typeof pos !== 'number' || isNaN(pos)) continue;
            const d = isHorizontal ? Math.abs(canvasY - pos) : Math.abs(canvasX - pos);
            const maxThreshold = isHorizontal
                ? Math.max(12, Math.min(28, scale.height / Math.max(tickCount, 1) * 0.55))
                : Math.max(16, Math.min(48, scale.width / Math.max(tickCount, 1) * 0.55));
            if (d <= maxThreshold && d < bestDist) {
                bestDist = d;
                bestIdx = typeof tickVal === 'number' ? tickVal : i;
            }
        }

        if (bestIdx < 0) return null;
        const fullText = getFullLabelForIndex(chart, bestIdx);
        return fullText ? { text: fullText, index: bestIdx } : null;
    }

    function attachAxisTooltipListeners(chart) {
        const canvas = chart.canvas;
        if (!canvas || canvas._pctsAxisTipBound) return;
        canvas._pctsAxisTipBound = true;

        const handlePoint = (evt, isTouchOrClick) => {
            const activeChart = Chart.getChart(canvas);
            if (!activeChart) return;
            const rect = canvas.getBoundingClientRect();
            const pt = evt.touches ? evt.touches[0] : (evt.changedTouches ? evt.changedTouches[0] : evt);
            if (!pt) return;
            const cx = pt.clientX - rect.left;
            const cy = pt.clientY - rect.top;
            const hit = getHitAxisLabel(activeChart, cx, cy);
            if (hit) {
                canvas.style.cursor = 'pointer';
                showAxisTooltip(hit.text, pt.clientX, pt.clientY, isTouchOrClick ? 3600 : 0);
            } else {
                canvas.style.cursor = '';
                if (!isTouchOrClick) hideAxisTooltip();
            }
        };

        let moveRaf = null;
        let lastMoveEvt = null;
        canvas.addEventListener('mousemove', (e) => {
            lastMoveEvt = e;
            if (moveRaf) return;
            moveRaf = requestAnimationFrame(() => {
                moveRaf = null;
                if (!lastMoveEvt) return;
                handlePoint(lastMoveEvt, false);
            });
        }, { passive: true });
        canvas.addEventListener('mouseleave', () => {
            lastMoveEvt = null;
            if (moveRaf) { cancelAnimationFrame(moveRaf); moveRaf = null; }
            canvas.style.cursor = '';
            hideAxisTooltip();
        }, { passive: true });
        canvas.addEventListener('click', (e) => handlePoint(e, true), { passive: true });
        canvas.addEventListener('touchstart', (e) => handlePoint(e, true), { passive: true });
    }

    // --------------------------------------------------------------------------
    // 4. Dimensional 3D Rendering Plugin (Bar, Doughnut/Pie, Line/S-Curve)
    // --------------------------------------------------------------------------
    const peaDimensionalPlugin = {
        id: 'peaDimensionalCharts',

        afterInit(chart) {
            attachAxisTooltipListeners(chart);
        },

        beforeUpdate(chart) {
            try {
                if (chart.config.options?.plugins?.dimensional === false) return;
                const type = chart.config.type;
                const isDark = isDarkMode();
                const isMobile = isMobileViewport();

                // Improve font contrast dynamically for dark/light themes
                const axisTextColor = isDark ? '#e2e8f0' : '#334155';
                const gridCol = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(148, 163, 184, 0.22)';

                const rawScales = chart.config && chart.config.options && chart.config.options.scales;
                if (rawScales && typeof rawScales === 'object') {
                    const isHorizontal = chart.config.options.indexAxis === 'y';
                    Object.keys(rawScales).forEach((axisKey) => {
                        const sc = rawScales[axisKey];
                        if (!sc || typeof sc !== 'object') return;
                        sc.ticks = (sc.ticks && typeof sc.ticks === 'object') ? sc.ticks : {};
                        if (!sc.ticks.color) sc.ticks.color = axisTextColor;
                        const prevFont = (sc.ticks.font && typeof sc.ticks.font === 'object') ? sc.ticks.font : {};
                        sc.ticks.font = Object.assign({}, prevFont, {
                            family: "'Prompt', 'Sarabun', sans-serif",
                            size: isMobile ? 10 : (prevFont.size || 11)
                        });
                        if (sc.grid && typeof sc.grid === 'object' && sc.grid.display !== false && !sc.grid.color) {
                            sc.grid.color = gridCol;
                        }

                        // On tight screens (mobile/tablet), cleanly truncate overly long category labels
                        // while preserving the full name inside hover/tap tooltips!
                        if ((isHorizontal && axisKey === 'y') || (!isHorizontal && axisKey === 'x')) {
                            if (type === 'bar' && !sc.ticks._pctsCompactWrapped && typeof sc.ticks.callback !== 'function') {
                                const hasCategoryLabels = Array.isArray(chart.data?.labels) && chart.data.labels.length > 0;
                                if (hasCategoryLabels) {
                                    const maxChars = isMobile ? 16 : 28;
                                    sc.ticks.callback = function (value) {
                                        const arr = chart.data && Array.isArray(chart.data.labels) ? chart.data.labels : null;
                                        const lbl = (arr && typeof value === 'number' && arr[value] !== undefined)
                                            ? arr[value]
                                            : value;
                                        return truncateForAxis(Array.isArray(lbl) ? lbl.join(' ') : String(lbl ?? ''), maxChars);
                                    };
                                    sc.ticks._pctsCompactWrapped = true;
                                }
                            }
                        }
                    });
                }

                // Store full labels automatically before any shortening occurs
                if (Array.isArray(chart.data?.labels) && !chart.data.fullLabels) {
                    const ds0 = (chart.data.datasets || [])[0];
                    if (ds0 && Array.isArray(ds0.fullNames) && ds0.fullNames.length === chart.data.labels.length) {
                        chart.data.fullLabels = ds0.fullNames.slice();
                    } else {
                        chart.data.fullLabels = chart.data.labels.map(l => Array.isArray(l) ? l.join(' ') : String(l || ''));
                    }
                }

                // PERF: snappy 160ms entrance without 480ms per-bar wave stagger (cuts 2D canvas draw frames by ~80%)
                const animOpt = chart.config.options && chart.config.options.animation;
                if (animOpt !== false && !isExportingOrPrinting() && !prefersReducedMotion()) {
                    chart.config.options = chart.config.options || {};
                    if (!animOpt || typeof animOpt !== 'object' || !animOpt._pctsWave) {
                        chart.config.options.animation = Object.assign({}, typeof animOpt === 'object' ? animOpt : {}, {
                            duration: 160,
                            easing: 'easeOutQuad',
                            _pctsWave: true
                        });
                    }
                }

                // Enhance Doughnut / Pie slice feel
                if (type === 'doughnut' || type === 'pie') {
                    (chart.data.datasets || []).forEach(ds => {
                        if (ds.hoverOffset === undefined || ds.hoverOffset < 10) {
                            ds.hoverOffset = 12;
                        }
                        if (ds.borderWidth === undefined || ds.borderWidth < 2) {
                            ds.borderWidth = 2.5;
                        }
                        ds.borderColor = isDark ? '#0f172a' : '#ffffff';
                    });
                }

                // Enhance Line / S-Curve datasets
                if (type === 'line') {
                    (chart.data.datasets || []).forEach(ds => {
                        if (ds.tension === undefined) ds.tension = 0.34;
                        if (ds.pointHoverRadius === undefined || ds.pointHoverRadius < 7) {
                            ds.pointHoverRadius = 7.5;
                        }
                        if (ds.pointBorderColor === undefined) {
                            ds.pointBorderColor = isDark ? '#0f172a' : '#ffffff';
                        }
                        if (ds.pointBorderWidth === undefined) {
                            ds.pointBorderWidth = 2;
                        }
                    });
                }

                // Ensure crisp touch-friendly padding on bars
                if (type === 'bar') {
                    (chart.data.datasets || []).forEach(ds => {
                        if (ds.borderRadius === undefined || (typeof ds.borderRadius === 'number' && ds.borderRadius < 5)) {
                            ds.borderRadius = 7;
                        }
                        if (ds.borderSkipped === undefined) {
                            ds.borderSkipped = false;
                        }
                    });
                }
            } catch (_) { }
        },

        beforeDatasetsDraw(chart) {
            try {
                if (chart.config.options?.plugins?.dimensional === false) return;
                const { ctx, chartArea } = chart;
                if (!ctx || !chartArea) return;
                const type = chart.config.type;
                const isDark = isDarkMode();

                // --------------------------------------------------------------
                // A) BAR CHARTS: 3D Cylindrical Gradients + Grounded Drop Shadow
                // --------------------------------------------------------------
                if (type === 'bar') {
                    const isHorizontal = chart.config.options?.indexAxis === 'y';
                    chart.data.datasets.forEach((ds, dsIdx) => {
                        const meta = chart.getDatasetMeta(dsIdx);
                        if (!meta || meta.hidden || !meta.data || !meta.data.length) return;

                        // Cache base colors once so updates never double-darken
                        if (!ds._pctsBaseBg) {
                            ds._pctsBaseBg = Array.isArray(ds.backgroundColor)
                                ? ds.backgroundColor.slice()
                                : ds.backgroundColor;
                        }
                        const baseBg = ds._pctsBaseBg;
                        if (typeof baseBg !== 'string' && !Array.isArray(baseBg)) return;

                        const resolved = meta.data.map((el, i) => {
                            const rawCol = Array.isArray(baseBg) ? baseBg[i % baseBg.length] : baseBg;
                            const rgb = parseColorToRgb(rawCol);
                            if (!rgb || !el) return rawCol;

                            if (isHorizontal) {
                                const h = Math.round(Math.max(8, el.height || 18));
                                const yTop = Math.round((el.y || 0) - h / 2);
                                const gKey = `H:${rawCol}:${yTop}:${h}`;
                                if (el._pctsGradKey === gKey && el._pctsGrad) return el._pctsGrad;
                                const grad = ctx.createLinearGradient(0, yTop, 0, yTop + h);
                                grad.addColorStop(0, shadeRgb(rgb, 0.34));
                                grad.addColorStop(0.28, shadeRgb(rgb, 0.08));
                                grad.addColorStop(0.75, shadeRgb(rgb, -0.05));
                                grad.addColorStop(1, shadeRgb(rgb, -0.24));
                                el._pctsGradKey = gKey;
                                el._pctsGrad = grad;
                                return grad;
                            } else {
                                const w = Math.round(Math.max(8, el.width || 20));
                                const xLeft = Math.round((el.x || 0) - w / 2);
                                const gKey = `V:${rawCol}:${xLeft}:${w}`;
                                if (el._pctsGradKey === gKey && el._pctsGrad) return el._pctsGrad;
                                const grad = ctx.createLinearGradient(xLeft, 0, xLeft + w, 0);
                                grad.addColorStop(0, shadeRgb(rgb, 0.32));
                                grad.addColorStop(0.32, shadeRgb(rgb, 0.08));
                                grad.addColorStop(0.76, shadeRgb(rgb, -0.04));
                                grad.addColorStop(1, shadeRgb(rgb, -0.24));
                                el._pctsGradKey = gKey;
                                el._pctsGrad = grad;
                                return grad;
                            }
                        });

                        ds.backgroundColor = Array.isArray(baseBg) ? resolved : (resolved[0] || baseBg);
                    });

                    // PERF: skip expensive Gaussian shadowBlur on dense multi-bar charts (>6 bars) or lite mode
                    const totalBars = chart.data.datasets.reduce((acc, d) => acc + (Array.isArray(d.data) ? d.data.length : 0), 0);
                    if (totalBars <= 6 && !document.documentElement.classList.contains('pcts-lite')) {
                        ctx.save();
                        ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.38)' : 'rgba(15, 23, 42, 0.14)';
                        ctx.shadowBlur = 6;
                        ctx.shadowOffsetX = isHorizontal ? 0 : 1;
                        ctx.shadowOffsetY = 2;
                        chart._pctsDidShadow = true;
                    }
                }

                // --------------------------------------------------------------
                // B) DOUGHNUT / PIE: Radial Enamel 3D Gradients + Elevation Shadow
                // --------------------------------------------------------------
                else if (type === 'doughnut' || type === 'pie') {
                    chart.data.datasets.forEach((ds, dsIdx) => {
                        const meta = chart.getDatasetMeta(dsIdx);
                        if (!meta || meta.hidden || !meta.data || !meta.data.length) return;
                        if (!ds._pctsBaseBg) {
                            ds._pctsBaseBg = Array.isArray(ds.backgroundColor)
                                ? ds.backgroundColor.slice()
                                : ds.backgroundColor;
                        }
                        const baseBg = ds._pctsBaseBg;
                        if (!Array.isArray(baseBg)) return;

                        const firstEl = meta.data[0];
                        if (!firstEl || typeof firstEl.x !== 'number') return;
                        const cx = firstEl.x;
                        const cy = firstEl.y;
                        const outerR = Math.max(20, firstEl.outerRadius || 80);
                        const innerR = Math.max(0, firstEl.innerRadius || 0);

                        ds.backgroundColor = baseBg.map(col => {
                            const rgb = parseColorToRgb(col);
                            if (!rgb) return col;
                            const grad = ctx.createRadialGradient(
                                cx - outerR * 0.14,
                                cy - outerR * 0.16,
                                Math.max(2, innerR * 0.85),
                                cx,
                                cy,
                                outerR * 1.04
                            );
                            grad.addColorStop(0, shadeRgb(rgb, 0.30));
                            grad.addColorStop(0.55, shadeRgb(rgb, 0.04));
                            grad.addColorStop(1, shadeRgb(rgb, -0.22));
                            return grad;
                        });
                    });

                    // Elevated ring drop shadow
                    ctx.save();
                    ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.55)' : 'rgba(15, 23, 42, 0.20)';
                    ctx.shadowBlur = isDark ? 18 : 16;
                    ctx.shadowOffsetX = 0;
                    ctx.shadowOffsetY = 6;
                    chart._pctsDidShadow = true;
                }

                // --------------------------------------------------------------
                // C) LINE / S-CURVE: Soft Area Gradient + Glowing Curve Shadow
                // --------------------------------------------------------------
                else if (type === 'line') {
                    chart.data.datasets.forEach((ds) => {
                        if (ds.fill && typeof ds.borderColor === 'string') {
                            const rgb = parseColorToRgb(ds.borderColor);
                            if (rgb) {
                                const grad = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
                                grad.addColorStop(0, shadeRgb(rgb, 0.05, isDark ? 0.32 : 0.24));
                                grad.addColorStop(0.65, shadeRgb(rgb, 0.0, isDark ? 0.10 : 0.07));
                                grad.addColorStop(1, shadeRgb(rgb, 0.0, 0.01));
                                ds.backgroundColor = grad;
                            }
                        }
                    });

                    ctx.save();
                    ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.45)' : 'rgba(15, 23, 42, 0.16)';
                    ctx.shadowBlur = 7;
                    ctx.shadowOffsetX = 0;
                    ctx.shadowOffsetY = 3;
                    chart._pctsDidShadow = true;
                }
            } catch (_) {
                if (chart._pctsDidShadow) {
                    try { chart.ctx.restore(); } catch (__) { }
                    chart._pctsDidShadow = false;
                }
            }
        },

        afterDatasetsDraw(chart) {
            try {
                if (chart._pctsDidShadow) {
                    chart.ctx.restore();
                    chart._pctsDidShadow = false;
                }

                if (chart.config.options?.plugins?.dimensional === false) return;
                const { ctx, chartArea } = chart;
                if (!ctx) return;

                const activeEls = (typeof chart.getActiveElements === 'function') ? chart.getActiveElements() : [];

                // Subtle specular rim highlight on bars + luminous focus halo on hovered bar
                if (chart.config.type === 'bar') {
                    const isHorizontal = chart.config.options?.indexAxis === 'y';
                    const hoveredKeySet = new Set(activeEls.map(a => `${a.datasetIndex}:${a.index}`));

                    chart.data.datasets.forEach((ds, dsIdx) => {
                        const meta = chart.getDatasetMeta(dsIdx);
                        if (!meta || meta.hidden || !meta.data) return;
                        meta.data.forEach((el, idx) => {
                            if (!el || typeof el.x !== 'number' || typeof el.base !== 'number') return;
                            const len = isHorizontal ? Math.abs(el.x - el.base) : Math.abs(el.base - el.y);
                            if (len < 10) return;

                            const isHovered = hoveredKeySet.has(`${dsIdx}:${idx}`);
                            ctx.save();
                            ctx.strokeStyle = isHovered ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.36)';
                            ctx.lineWidth = isHovered ? 2.1 : 1.25;
                            ctx.lineCap = 'round';
                            if (isHovered) {
                                ctx.shadowColor = isDarkMode() ? 'rgba(192, 132, 252, 0.75)' : 'rgba(116, 44, 129, 0.45)';
                                ctx.shadowBlur = 14;
                            }
                            ctx.beginPath();
                            if (isHorizontal) {
                                const h = Math.max(6, el.height || 16);
                                const xStart = Math.min(el.base, el.x) + 4;
                                const xEnd = Math.max(el.base, el.x) - 5;
                                const yLine = el.y - h / 2 + 1.8;
                                if (xEnd > xStart) {
                                    ctx.moveTo(xStart, yLine);
                                    ctx.lineTo(xEnd, yLine);
                                    ctx.stroke();
                                }
                            } else {
                                const w = Math.max(6, el.width || 16);
                                const yStart = Math.min(el.y, el.base) + 4;
                                const yEnd = Math.max(el.y, el.base) - 4;
                                const xLine = el.x - w / 2 + 2;
                                if (yEnd > yStart) {
                                    ctx.moveTo(xLine, yStart);
                                    ctx.lineTo(xLine, yEnd);
                                    ctx.stroke();
                                }
                            }
                            ctx.restore();
                        });
                    });
                }

                // Vertical hover crosshair + luminous focus ring on Line / S-Curve charts
                if (chart.config.type === 'line' && chartArea && activeEls.length > 0 && !isExportingOrPrinting()) {
                    const primary = activeEls[0];
                    const ptEl = primary && primary.element;
                    if (ptEl && typeof ptEl.x === 'number' && typeof ptEl.y === 'number') {
                        ctx.save();
                        ctx.beginPath();
                        ctx.setLineDash([4, 4]);
                        ctx.strokeStyle = isDarkMode() ? 'rgba(192, 132, 252, 0.45)' : 'rgba(116, 44, 129, 0.32)';
                        ctx.lineWidth = 1.25;
                        ctx.moveTo(ptEl.x, chartArea.top);
                        ctx.lineTo(ptEl.x, chartArea.bottom);
                        ctx.stroke();
                        ctx.setLineDash([]);

                        // Luminous outer halo around every hovered point at this x-index
                        activeEls.forEach((act) => {
                            const p = act && act.element;
                            if (!p || typeof p.x !== 'number' || typeof p.y !== 'number') return;
                            const ds = chart.data.datasets[act.datasetIndex];
                            const col = (ds && typeof ds.borderColor === 'string') ? ds.borderColor : '#8b5cf6';
                            const rgb = parseColorToRgb(col);
                            ctx.beginPath();
                            ctx.arc(p.x, p.y, 11.5, 0, Math.PI * 2);
                            ctx.fillStyle = rgb ? shadeRgb(rgb, 0.1, 0.22) : 'rgba(139, 92, 246, 0.22)';
                            ctx.fill();
                            ctx.lineWidth = 1.6;
                            ctx.strokeStyle = rgb ? shadeRgb(rgb, 0.2, 0.65) : 'rgba(139, 92, 246, 0.65)';
                            ctx.stroke();
                        });
                        ctx.restore();
                    }
                }

                // Subtle recessed inner ring shadow + active slice outer glow for Doughnut charts
                if (chart.config.type === 'doughnut') {
                    const meta = chart.getDatasetMeta(0);
                    const firstEl = meta && meta.data && meta.data[0];
                    if (firstEl && firstEl.innerRadius > 16) {
                        ctx.save();
                        ctx.beginPath();
                        ctx.arc(firstEl.x, firstEl.y, firstEl.innerRadius - 1, 0, Math.PI * 2);
                        ctx.strokeStyle = isDarkMode()
                            ? 'rgba(255, 255, 255, 0.08)'
                            : 'rgba(15, 23, 42, 0.07)';
                        ctx.lineWidth = 2;
                        ctx.stroke();
                        ctx.restore();
                    }
                    if (activeEls.length > 0 && !isExportingOrPrinting()) {
                        const arc = activeEls[0].element;
                        if (arc && typeof arc.startAngle === 'number' && typeof arc.endAngle === 'number') {
                            ctx.save();
                            ctx.beginPath();
                            ctx.arc(arc.x, arc.y, (arc.outerRadius || 80) + 3, arc.startAngle, arc.endAngle);
                            ctx.strokeStyle = isDarkMode() ? 'rgba(253, 224, 71, 0.55)' : 'rgba(116, 44, 129, 0.42)';
                            ctx.lineWidth = 2.6;
                            ctx.lineCap = 'round';
                            ctx.stroke();
                            ctx.restore();
                        }
                    }
                }
            } catch (_) { }
        }
    };

    // Register plugin globally so ALL Chart.js charts (Dashboard, S-Curve, Disbursement, CLSD, etc.) gain 3D polish immediately!
    Chart.register(peaDimensionalPlugin);

    // Expose helpers for modules that want custom tooltip wrapping
    window.PCTSCharts3D = {
        wrapThaiTooltipTitle,
        truncateForAxis,
        showAxisTooltip,
        hideAxisTooltip
    };
})();
