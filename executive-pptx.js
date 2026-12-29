/**
 * ==============================================================================
 * PCTS v8.49 — Executive PowerPoint (.pptx) Presentation Studio
 * Module: executive-pptx.js (window.PCTSExecutivePPTX)
 * ==============================================================================
 * Generates a 16:9 Widescreen Boardroom-Grade PowerPoint (.pptx) presentation
 * for PEA Executives (กฟก.3 / ผจส.กรย.(ก3)), dynamically filtered & analyzed by:
 *   - Year (ปี พ.ศ. 2568, 2569, 2570, ... หรือ ทุกปีโครงการ)
 *   - Quarter (ทั้งปี Q1–Q4 หรือ แยกรายไตรมาส Q1, Q2, Q3, Q4)
 *
 * Combines 100% Native Editable PowerPoint Text/Shapes/Tables with 3x Retina
 * High-DPI Custom Canvas Infographics & Charts so slides look world-class in
 * Microsoft PowerPoint, Google Slides, and Apple Keynote with crisp Thai fonts.
 */

(function () {
    'use strict';

    const QUARTER_DEFS = {
        all: {
            key: 'all',
            shortLabel: 'ทั้งปี (Q1–Q4)',
            fullLabel: 'ภาพรวมตลอดปี (ไตรมาส 1 – ไตรมาส 4)',
            months: ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'],
            monthNums: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
            endMonthNum: 12
        },
        Q1: {
            key: 'Q1',
            shortLabel: 'ไตรมาส 1 (ม.ค.–มี.ค.)',
            fullLabel: 'ไตรมาสที่ 1 (มกราคม – มีนาคม)',
            months: ['ม.ค.', 'ก.พ.', 'มี.ค.'],
            monthNums: [1, 2, 3],
            endMonthNum: 3
        },
        Q2: {
            key: 'Q2',
            shortLabel: 'ไตรมาส 2 (เม.ย.–มิ.ย.)',
            fullLabel: 'ไตรมาสที่ 2 (เมษายน – มิถุนายน)',
            months: ['เม.ย.', 'พ.ค.', 'มิ.ย.'],
            monthNums: [4, 5, 6],
            endMonthNum: 6
        },
        Q3: {
            key: 'Q3',
            shortLabel: 'ไตรมาส 3 (ก.ค.–ก.ย.)',
            fullLabel: 'ไตรมาสที่ 3 (กรกฎาคม – กันยายน)',
            months: ['ก.ค.', 'ส.ค.', 'ก.ย.'],
            monthNums: [7, 8, 9],
            endMonthNum: 9
        },
        Q4: {
            key: 'Q4',
            shortLabel: 'ไตรมาส 4 (ต.ค.–ธ.ค.)',
            fullLabel: 'ไตรมาสที่ 4 (ตุลาคม – ธันวาคม)',
            months: ['ต.ค.', 'พ.ย.', 'ธ.ค.'],
            monthNums: [10, 11, 12],
            endMonthNum: 12
        }
    };

    const Q_KEYS = ['Q1', 'Q2', 'Q3', 'Q4'];
    const THAI_MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    const THAI_MONTHS_FULL = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
    const FONT_THAI = 'Prompt';

    const state = {
        selectedYear: '',
        selectedQuarter: 'all'
    };

    function escHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function cleanOneLine(str, maxLen = 120) {
        const s = String(str ?? '').replace(/[\r\n]+/g, ' • ').replace(/\s+/g, ' ').trim();
        if (!s) return '-';
        return s.length > maxLen ? (s.slice(0, maxLen - 1) + '…') : s;
    }

    function fmtPct(num, digits = 1) {
        const n = Number(num);
        if (!isFinite(n)) return '0.0%';
        return (Math.round(n * 100) / 100).toFixed(digits) + '%';
    }

    function fmtNum(num, digits = 2) {
        const n = Number(num);
        if (!isFinite(n)) return '0.00';
        return n.toLocaleString('th-TH', { minimumFractionDigits: digits, maximumFractionDigits: digits });
    }

    function toast(msg, type = 'success') {
        if (typeof window.Toastify === 'function') {
            const bg = type === 'error'
                ? 'linear-gradient(135deg, #ef4444, #b91c1c)'
                : (type === 'warning'
                    ? 'linear-gradient(135deg, #f59e0b, #d97706)'
                    : 'linear-gradient(135deg, #581c87, #742C81, #059669)');
            window.Toastify({
                text: msg,
                duration: 4200,
                close: true,
                gravity: 'top',
                position: 'right',
                style: {
                    background: bg,
                    borderRadius: '10px',
                    fontFamily: "'Prompt', 'Sarabun', sans-serif",
                    fontSize: '13px',
                    fontWeight: '600'
                }
            }).showToast();
        } else {
            alert(msg);
        }
    }

    function extractThaiYearsFromText(str) {
        const matches = String(str || '').match(/25[5-9]\d/g);
        return matches ? Array.from(new Set(matches.map(Number))) : [];
    }

    function parseIsoOrThaiDate(raw) {
        if (!raw) return null;
        const s = String(raw).trim();
        const isoM = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
        if (isoM) {
            let y = parseInt(isoM[1], 10);
            if (y > 2400) y -= 543;
            const m = parseInt(isoM[2], 10);
            const d = parseInt(isoM[3], 10);
            return { yearAd: y, yearBe: y + 543, month: m, day: d, quarter: m <= 3 ? 'Q1' : (m <= 6 ? 'Q2' : (m <= 9 ? 'Q3' : 'Q4')) };
        }
        const thM = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
        if (thM) {
            const d = parseInt(thM[1], 10);
            const m = parseInt(thM[2], 10);
            let y = parseInt(thM[3], 10);
            if (y < 100) y += 2500;
            const yearBe = y > 2400 ? y : (y + 543);
            return { yearAd: yearBe - 543, yearBe, month: m, day: d, quarter: m <= 3 ? 'Q1' : (m <= 6 ? 'Q2' : (m <= 9 ? 'Q3' : 'Q4')) };
        }
        return null;
    }

    function getAvailableYears() {
        const curYear = new Date().getFullYear() + 543;
        const nextYear = curYear + 1;
        const yearSet = new Set([nextYear, curYear, curYear - 1]);

        if (typeof window.extractPsctmYears === 'function') {
            try {
                (window.extractPsctmYears() || []).forEach(y => {
                    const n = parseInt(y, 10);
                    if (n >= 2560 && n <= nextYear + 1 && n !== 2579) yearSet.add(n);
                });
            } catch (_) { }
        }

        const liveProjects = Array.isArray(window.projects) ? window.projects : [];
        liveProjects.forEach(p => {
            if (typeof window.getProjectActiveYears === 'function') {
                (window.getProjectActiveYears(p) || []).forEach(y => {
                    if (y >= 2560 && y <= nextYear + 1 && y !== 2579) yearSet.add(y);
                });
            } else if (p && p.projectYear) {
                const n = parseInt(p.projectYear, 10);
                if (n >= 2560 && n <= nextYear + 1) yearSet.add(n);
            }
        });

        return Array.from(yearSet).sort((a, b) => b - a);
    }

    function normFacilityMatchKey(str) {
        return String(str || '')
            .toLowerCase()
            .replace(/งานก่อสร้างปรับปรุง|งานก่อสร้างระบบสายส่ง\s*115\s*(?:kv|เควี)|งานก่อสร้างสายส่ง\s*115\s*(?:kv|เควี)|งานก่อสร้างสถานีไฟฟ้า|งานก่อสร้าง/gi, '')
            .replace(/สถานีไฟฟ้าแรงสูง|สถานีไฟฟ้าย่อย|สถานีไฟฟ้า|สฟฟ\.?|สฟ\.?/gi, '')
            .replace(/\(\s*ชั่วคราว\s*\)|\(\s*ช\.?\s*\)|\[\s*ชั่วคราว\s*\]|ชั่วคราว/gi, '(ช)')
            .replace(/\(\s*renovate\s*\)|renovate/gi, 'renovate')
            .replace(/[\s\-–—_.,/\\\[\]\{\}:]+/g, '')
            .trim();
    }

    function findMatchingGanttPlan(itemName, ganttPlans, category) {
        if (!itemName || !ganttPlans || typeof ganttPlans !== 'object') return null;
        const itemIsTrans = category === 'transmission' || /สายส่ง|tap\s*line|cut\s*&\s*turn|เชื่อมโยง|เพิ่มจุดจ่ายไฟ/i.test(itemName);
        const targetKey = normFacilityMatchKey(itemName);
        if (!targetKey) return null;
        for (const [k, plan] of Object.entries(ganttPlans)) {
            const keyIsTrans = /สายส่ง|tap\s*line|cut\s*&\s*turn|เชื่อมโยง|เพิ่มจุดจ่ายไฟ/i.test(k);
            // Strictly never cross-match a Substation Gantt plan onto a Transmission Line or vice versa!
            if (itemIsTrans !== keyIsTrans) continue;
            const nk = normFacilityMatchKey(k);
            if (nk && (nk === targetKey || (!itemIsTrans && (targetKey.includes(nk) || nk.includes(targetKey))))) {
                if (plan && Array.isArray(plan.items) && plan.items.length > 0) return plan;
            }
        }
        return null;
    }

    function parseGanttWeekToken(tok) {
        // e.g. "ก.ค. 69 W3" or "ส.ค. 2569 W1"
        const s = String(tok || '').trim();
        for (let mi = 0; mi < 12; mi++) {
            if (s.startsWith(THAI_MONTHS_SHORT[mi])) {
                const rest = s.slice(THAI_MONTHS_SHORT[mi].length).trim();
                const ym = rest.match(/^(\d{2,4})/);
                let yrBe = ym ? parseInt(ym[1], 10) : (new Date().getFullYear() + 543);
                if (yrBe < 100) yrBe += 2500;
                else if (yrBe < 2400) yrBe += 543;
                return { month1: mi + 1, yearBe: yrBe };
            }
        }
        return null;
    }

    function parseContractDateRange(contractStr) {
        const s = String(contractStr || '');
        const matches = Array.from(s.matchAll(/\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/g));
        if (matches.length < 2) return null;
        const toDate = (m) => {
            const day = parseInt(m[1], 10);
            const mo = parseInt(m[2], 10);
            let yr = parseInt(m[3], 10);
            if (yr < 100) yr += 2500;
            const yrAd = yr > 2400 ? yr - 543 : yr;
            return new Date(yrAd, Math.max(0, Math.min(11, mo - 1)), Math.max(1, Math.min(31, day)));
        };
        const d1 = toDate(matches[0]);
        const d2 = toDate(matches[1]);
        return (d2 >= d1) ? { start: d1, end: d2 } : null;
    }

    function extractMilestoneMonthInYear(text, yrInt) {
        const s = String(text || '');
        if (!s) return null;
        const shortYr = String(yrInt % 100).padStart(2, '0');
        let foundMonth = null;
        for (let mi = 0; mi < 12; mi++) {
            const fullM = THAI_MONTHS_FULL[mi];
            const shortM = THAI_MONTHS_SHORT[mi].replace('.', '\\.');
            const re = new RegExp(`(?:${fullM}|${shortM})\\s*(?:พ\\.ศ\\.\\s*)?(?:${yrInt}|${shortYr})\\b`);
            if (re.test(s)) {
                foundMonth = mi + 1;
            }
        }
        return foundMonth;
    }

    function cosineSCurveAt(t) {
        const clamped = Math.max(0, Math.min(1, t));
        return 0.5 * (1 - Math.cos(Math.PI * clamped));
    }

    /**
     * Builds a dedicated, self-contained 12-Month S-Curve profile (idx 0 = ยกมา, idx 1..12 = ม.ค..ธ.ค. of yrInt)
     * for ONE individual project (either a 115 kV Transmission Line OR a Substation — NEVER mixed).
     */
    function buildIndividualProjectSCurve(rawItem, summaryObj, category, ctx) {
        const { yrInt, isAllYears, quarterKey, qDef, rawDash, liveProjects } = ctx;
        const now = new Date();
        const nowBe = now.getFullYear() + 543;
        const nowM = now.getMonth() + 1;
        const shortYr = String(yrInt % 100).padStart(2, '0');

        // 1. Resolve linked live WBS project & Gantt plan for THIS specific project only
        let lp = null;
        if (rawItem && rawItem._liveProjectId !== undefined && rawItem._liveProjectId !== null) {
            lp = liveProjects.find(p => String(p.id) === String(rawItem._liveProjectId)) || null;
        }
        if (!lp && typeof window.findMatchingPctsProject === 'function') {
            try { lp = window.findMatchingPctsProject(rawItem, category, liveProjects); } catch (_) { lp = null; }
        }
        const gp = findMatchingGanttPlan(summaryObj.name, rawDash?.ganttPlans, category);

        const latestActualPct = Math.min(100, Math.max(0, Number(
            category === 'transmission' ? summaryObj.periodProgress : summaryObj.progress
        ) || 0));
        const isDone = latestActualPct >= 100 || summaryObj.liveStatus === 'แล้วเสร็จ';

        // Cutoff month for plotting Actual S-Curve in yrInt
        let baseCutoff = yrInt < nowBe ? 12 : (yrInt === nowBe ? nowM : 0);
        if (quarterKey !== 'all') {
            baseCutoff = Math.min(baseCutoff > 0 ? baseCutoff : qDef.endMonthNum, qDef.endMonthNum);
        }

        const labels = ['ยกมา', ...THAI_MONTHS_SHORT.map(m => `${m} ${shortYr}`)];
        const planCum = new Array(13).fill(0);
        const actualCum = new Array(13).fill(null);
        const monthlyGains = new Array(13).fill(0);
        let planSourceLabel = 'กรอบแผนเป้าหมาย (S-Curve)';
        let actualSourceLabel = 'ผลงานจริงสะสม';

        const textHints = `${rawItem?.remarks || ''} ${rawItem?.statusText || ''} ${rawItem?.contract || ''}`;
        const milestoneM = extractMilestoneMonthInYear(textHints, yrInt);
        const contractRange = parseContractDateRange(rawItem?.contract);

        // ------------------------------------------------------------------
        // A. Compute Monthly Actual S-Curve (actualCum[0..12]) & Gains
        // ------------------------------------------------------------------
        const mObj = (!isAllYears && rawItem && rawItem[`monthly${yrInt}`])
            ? rawItem[`monthly${yrInt}`]
            : (rawItem && yrInt === 2569 ? rawItem.monthly2569 : null);
        const hasMonthlyGrid = Boolean(mObj && typeof mObj === 'object' && Object.values(mObj).some(v => Number(v) > 0));

        if (hasMonthlyGrid) {
            actualSourceLabel = 'ผลงานจริงรายเดือน';
            const carry = Math.min(100, Math.max(0, Number(summaryObj.baseCarry) || 0));
            actualCum[0] = Math.round(carry * 100) / 100;
            monthlyGains[0] = actualCum[0];
            let running = carry;
            let lastGainM = 0;
            for (let m = 1; m <= 12; m++) {
                const g = Math.max(0, Number(mObj[THAI_MONTHS_SHORT[m - 1]]) || 0);
                monthlyGains[m] = Math.round(g * 100) / 100;
                if (g > 0) lastGainM = m;
            }
            const plotUntil = quarterKey !== 'all'
                ? qDef.endMonthNum
                : Math.max(baseCutoff, lastGainM, isDone ? (lastGainM || 12) : 0);
            for (let m = 1; m <= 12; m++) {
                running = Math.min(100, running + monthlyGains[m]);
                if (m <= plotUntil) {
                    actualCum[m] = Math.round(running * 100) / 100;
                } else {
                    monthlyGains[m] = 0;
                }
            }
        } else if (gp && gp.items.some(it => Array.isArray(it.actualWeeks) && it.actualWeeks.length > 0)) {
            actualSourceLabel = 'ผลงานจริงสะสม (ตารางแผน/ผล)';
            let carryRaw = 0;
            const mRaw = new Array(13).fill(0);
            let lastActM = 0;
            gp.items.forEach(it => {
                const earned = Number(it.calcPct) || ((Number(it.weight) || 0) * (Number(it.actualPerf) || 0));
                const weeks = Array.isArray(it.actualWeeks) ? it.actualWeeks : [];
                if (earned <= 0 || !weeks.length) return;
                const perW = earned / weeks.length;
                weeks.forEach(wk => {
                    const pw = parseGanttWeekToken(wk);
                    if (!pw) return;
                    if (pw.yearBe < yrInt) carryRaw += perW;
                    else if (pw.yearBe === yrInt) {
                        mRaw[pw.month1] += perW;
                        if (pw.month1 > lastActM) lastActM = pw.month1;
                    }
                });
            });
            const sumRaw = carryRaw + mRaw.slice(1).reduce((a, b) => a + b, 0);
            const scale = (sumRaw > 0 && latestActualPct > 0) ? (latestActualPct / sumRaw) : 1;
            let running = Math.min(100, carryRaw * scale);
            actualCum[0] = Math.round(running * 100) / 100;
            monthlyGains[0] = actualCum[0];
            const plotUntil = quarterKey !== 'all' ? qDef.endMonthNum : Math.max(baseCutoff, lastActM, 1);
            for (let m = 1; m <= 12; m++) {
                if (m <= plotUntil) {
                    const g = mRaw[m] * scale;
                    monthlyGains[m] = Math.round(g * 100) / 100;
                    running = Math.min(100, running + g);
                    actualCum[m] = Math.round(running * 100) / 100;
                }
            }
        } else if (lp && Array.isArray(lp.tasks) && lp.tasks.some(t => t.startDate && t.endDate)) {
            actualSourceLabel = 'ผลงานจริงสะสม (WBS)';
            const totW = lp.tasks.reduce((s, t) => s + (Number(t.weight) || 0), 0) || 100;
            const planAtMonthEnd = (yrAd, mo1) => {
                const eom = new Date(yrAd, mo1, 0, 23, 59, 59);
                let mp = 0;
                lp.tasks.forEach(t => {
                    if (!t.startDate || !t.endDate) return;
                    const sd = new Date(t.startDate);
                    const ed = new Date(t.endDate);
                    const w = Number(t.weight) || 0;
                    if (eom >= ed) mp += w;
                    else if (eom > sd && ed > sd) mp += ((eom - sd) / (ed - sd)) * w;
                });
                return Math.min(100, (mp / totW) * 100);
            };
            const plotUntil = Math.max(1, baseCutoff || (isDone ? (milestoneM || 12) : 12));
            const refPlanAtEnd = planAtMonthEnd(yrInt - 543, plotUntil);
            const ratio = refPlanAtEnd > 0 ? (latestActualPct / refPlanAtEnd) : 0;
            const carryEst = Math.min(latestActualPct, planAtMonthEnd(yrInt - 543 - 1, 12) * ratio);
            actualCum[0] = Math.round(carryEst * 100) / 100;
            monthlyGains[0] = actualCum[0];
            let prev = actualCum[0];
            for (let m = 1; m <= plotUntil; m++) {
                const val = (m === plotUntil)
                    ? latestActualPct
                    : Math.min(latestActualPct, Math.min(100, planAtMonthEnd(yrInt - 543, m) * ratio));
                const rounded = Math.round(val * 100) / 100;
                actualCum[m] = rounded;
                monthlyGains[m] = Math.max(0, Math.round((rounded - prev) * 100) / 100);
                prev = rounded;
            }
        } else {
            // Contract / Milestone / Carry-over trajectory for projects without task-level monthly breakdown
            let carryStart = 0;
            if (contractRange) {
                const prevYrEnd = new Date(yrInt - 543 - 1, 11, 31, 23, 59, 59);
                if (prevYrEnd > contractRange.start && contractRange.end > contractRange.start) {
                    const t0 = (prevYrEnd - contractRange.start) / (contractRange.end - contractRange.start);
                    carryStart = Math.min(latestActualPct, Math.round(cosineSCurveAt(t0) * 1000) / 10);
                }
            } else if (category === 'transmission' && Number(summaryObj.baseCarry) > 0 && Number(summaryObj.baseCarry) < latestActualPct) {
                carryStart = Number(summaryObj.baseCarry) || 0;
            } else if (isDone && milestoneM && milestoneM <= 4) {
                // Early-year completion (e.g. Feb/Mar): project carried ~75-85% from prior year
                carryStart = Math.max(0, 100 - milestoneM * 12);
            } else if (String(summaryObj.project || '').includes(String(yrInt - 1)) || String(summaryObj.wbs || '').includes(`-${String((yrInt - 1) % 100)}-`)) {
                carryStart = Math.min(latestActualPct * 0.65, 65);
            }

            const finishM = isDone
                ? (milestoneM || (contractRange && (contractRange.end.getFullYear() + 543 === yrInt) ? (contractRange.end.getMonth() + 1) : (baseCutoff || 12)))
                : Math.max(1, baseCutoff || 12);
            const plotUntil = quarterKey !== 'all' ? qDef.endMonthNum : Math.max(finishM, baseCutoff);

            actualCum[0] = Math.round(carryStart * 100) / 100;
            monthlyGains[0] = actualCum[0];
            let prev = actualCum[0];
            const spanMonths = Math.max(1, finishM);
            for (let m = 1; m <= plotUntil; m++) {
                let val;
                if (m >= finishM) {
                    val = latestActualPct;
                } else {
                    val = carryStart + (latestActualPct - carryStart) * cosineSCurveAt(m / spanMonths);
                }
                const rounded = Math.round(Math.min(100, Math.max(prev, val)) * 100) / 100;
                actualCum[m] = rounded;
                monthlyGains[m] = Math.max(0, Math.round((rounded - prev) * 100) / 100);
                prev = rounded;
            }
        }

        // ------------------------------------------------------------------
        // B. Compute Monthly Planned S-Curve (planCum[0..12])
        // ------------------------------------------------------------------
        if (lp && Array.isArray(lp.tasks) && lp.tasks.some(t => t.startDate && t.endDate)) {
            planSourceLabel = 'แผนงานสะสม (WBS)';
            const totW = lp.tasks.reduce((s, t) => s + (Number(t.weight) || 0), 0) || 100;
            const evalPlan = (eomDate) => {
                let mp = 0;
                lp.tasks.forEach(t => {
                    if (!t.startDate || !t.endDate) return;
                    const sd = new Date(t.startDate);
                    const ed = new Date(t.endDate);
                    const w = Number(t.weight) || 0;
                    if (eomDate >= ed) mp += w;
                    else if (eomDate > sd && ed > sd) mp += ((eomDate - sd) / (ed - sd)) * w;
                });
                return Math.round(Math.min(100, Math.max(0, (mp / totW) * 100)) * 100) / 100;
            };
            planCum[0] = evalPlan(new Date(yrInt - 543 - 1, 11, 31, 23, 59, 59));
            for (let m = 1; m <= 12; m++) {
                planCum[m] = evalPlan(new Date(yrInt - 543, m, 0, 23, 59, 59));
            }
        } else if (gp && gp.items.some(it => Array.isArray(it.planWeeks) && it.planWeeks.length > 0)) {
            planSourceLabel = 'แผนงานสะสม (Gantt)';
            let carryP = 0;
            const mPlan = new Array(13).fill(0);
            const rawTotW = gp.items.reduce((s, it) => s + (Number(it.planCalcPct) || ((Number(it.weight) || 0) * 100) || 0), 0) || 100;
            gp.items.forEach(it => {
                const itemPct = ((Number(it.planCalcPct) || ((Number(it.weight) || 0) * 100) || 0) / rawTotW) * 100;
                const weeks = Array.isArray(it.planWeeks) ? it.planWeeks : [];
                if (itemPct <= 0 || !weeks.length) return;
                const perW = itemPct / weeks.length;
                weeks.forEach(wk => {
                    const pw = parseGanttWeekToken(wk);
                    if (!pw) return;
                    if (pw.yearBe < yrInt) carryP += perW;
                    else if (pw.yearBe === yrInt) mPlan[pw.month1] += perW;
                });
            });
            let runP = Math.min(100, carryP);
            planCum[0] = Math.round(runP * 100) / 100;
            for (let m = 1; m <= 12; m++) {
                runP = Math.min(100, runP + mPlan[m]);
                planCum[m] = Math.round(runP * 100) / 100;
            }
        } else if (contractRange) {
            planSourceLabel = 'แผนตามกรอบสัญญา';
            const evalContract = (dt) => {
                if (dt <= contractRange.start) return 0;
                if (dt >= contractRange.end) return 100;
                const t = (dt - contractRange.start) / Math.max(1, contractRange.end - contractRange.start);
                return Math.round(cosineSCurveAt(t) * 10000) / 100;
            };
            planCum[0] = evalContract(new Date(yrInt - 543 - 1, 11, 31, 23, 59, 59));
            for (let m = 1; m <= 12; m++) {
                planCum[m] = evalContract(new Date(yrInt - 543, m, 0, 23, 59, 59));
            }
        } else {
            planSourceLabel = 'กรอบแผนเป้าหมาย (S-Curve)';
            const startCarry = actualCum[0] !== null ? actualCum[0] : 0;
            let firstActM = 1;
            const nonZeroGainIdx = monthlyGains.findIndex((g, idx) => idx >= 1 && g > 0);
            if (nonZeroGainIdx > 1 && startCarry === 0) {
                firstActM = Math.max(1, nonZeroGainIdx - 1);
            }
            let lastActM = 12;
            for (let m = 12; m >= 1; m--) {
                if (monthlyGains[m] > 0) { lastActM = m; break; }
            }
            const targetEndM = milestoneM || (isDone ? Math.max(firstActM + 1, lastActM) : 12);
            planCum[0] = Math.round(startCarry * 100) / 100;
            for (let m = 1; m <= 12; m++) {
                if (m < firstActM) {
                    planCum[m] = planCum[0];
                } else if (m >= targetEndM) {
                    planCum[m] = 100;
                } else {
                    const span = Math.max(1, targetEndM - firstActM + 1);
                    const t = (m - firstActM + 1) / span;
                    planCum[m] = Math.round((startCarry + (100 - startCarry) * cosineSCurveAt(t)) * 100) / 100;
                }
            }
        }

        // Latest plotted actual index
        let latestIdx = 0;
        for (let m = 12; m >= 0; m--) {
            if (actualCum[m] !== null && isFinite(actualCum[m])) {
                latestIdx = m;
                break;
            }
        }
        const curActualVal = actualCum[latestIdx] ?? latestActualPct;
        const curPlanVal = planCum[latestIdx] ?? 0;
        const varianceVal = Math.round((curActualVal - curPlanVal) * 100) / 100;

        // Per-project Q1..Q4 cumulative & quarterly gain breakdown
        const qEndIdx = { Q1: 3, Q2: 6, Q3: 9, Q4: 12 };
        const qBreakdown = Q_KEYS.map((qk) => {
            const eIdx = qEndIdx[qk];
            const sIdx = eIdx - 2;
            const qGain = Math.round((monthlyGains[sIdx] + monthlyGains[sIdx + 1] + monthlyGains[eIdx]) * 100) / 100;
            return {
                key: qk,
                planEnd: planCum[eIdx],
                actualEnd: actualCum[eIdx],
                qGain
            };
        });

        return {
            labels,
            planCum,
            actualCum,
            monthlyGains,
            planSourceLabel,
            actualSourceLabel,
            latestIdx,
            curActualVal,
            curPlanVal,
            varianceVal,
            isDone,
            qBreakdown
        };
    }

    // ==========================================================================
    // 1. MULTI-DIMENSIONAL YEAR & QUARTER ANALYTICS ENGINE
    // ==========================================================================
    function buildExecutiveDataset(yearVal, quarterKey) {
        const curYearBe = new Date().getFullYear() + 543;
        const rawDash = (window.psctmDashboard && typeof window.psctmDashboard.getState === 'function')
            ? (window.psctmDashboard.getState()?.data || window.appState?.data || {})
            : (window.appState?.data || {});
        const liveProjects = Array.isArray(window.projects) ? window.projects : [];
        const qDef = QUARTER_DEFS[quarterKey] || QUARTER_DEFS.all;
        const isAllYears = !yearVal || yearVal === 'all';
        const yrInt = isAllYears ? curYearBe : (parseInt(yearVal, 10) || curYearBe);
        const shortYr = String(yrInt % 100).padStart(2, '0');

        // --- A. Filter & Enrich 115 kV Transmission Lines with Exact Q1..Q4 Gains ---
        const rawTrans = Array.isArray(rawDash.transmissionLines) ? rawDash.transmissionLines : [];
        const filteredTrans = rawTrans.filter(item => {
            if (!item) return false;
            if (isAllYears) return true;
            if (item._autoFromProject && Array.isArray(item._liveActiveYears) && item._liveActiveYears.length > 0) {
                if (item._liveActiveYears.includes(yrInt)) return true;
                const maxLive = Math.max(...item._liveActiveYears);
                return yrInt > maxLive && yrInt >= curYearBe && Number(item.totalProgress) < 100;
            }
            const mObj = item[`monthly${yrInt}`];
            const hasM = mObj && Object.values(mObj).some(v => Number(v) > 0);
            const pYr = item[`progress${yrInt}`];
            const hasP = pYr !== undefined && Number(pYr) > 0;
            const txt = `${item.remarks || ''} ${item.project || ''}`;
            if (hasM || hasP || Number(item.reportYear) === yrInt || txt.includes(String(yrInt))) return true;
            if (Array.isArray(item._liveActiveYears) && item._liveActiveYears.includes(yrInt)) return true;
            if (yrInt === 2569 && (hasM || Number(item.totalProgress) > 0)) return true;
            if (yrInt > 2569 && yrInt >= curYearBe && Number(item.totalProgress) < 100) return true;
            return false;
        }).map((item, idx) => {
            const totalProg = Math.min(100, Math.max(0, Number(item.totalProgress) || 0));
            const km = Math.max(0, Number(item.circuitKm) || 0);
            const mObj = (!isAllYears && item[`monthly${yrInt}`]) ? item[`monthly${yrInt}`] : (item.monthly2569 || null);

            const qGains = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
            let hasMonthlyBreakdown = false;
            if (mObj && typeof mObj === 'object') {
                Q_KEYS.forEach(qk => {
                    const sumQ = QUARTER_DEFS[qk].months.reduce((acc, mName) => acc + (Number(mObj[mName]) || 0), 0);
                    qGains[qk] = Math.round(sumQ * 100) / 100;
                    if (sumQ > 0) hasMonthlyBreakdown = true;
                });
            }

            // Fallback: derive quarterly gain from linked live WBS tasks if monthly grid is empty
            if (!hasMonthlyBreakdown && item._liveProjectId !== undefined) {
                const lp = liveProjects.find(p => String(p.id) === String(item._liveProjectId));
                if (lp && Array.isArray(lp.tasks) && lp.tasks.length > 0) {
                    const totW = lp.tasks.reduce((s, t) => s + (Number(t.weight) || 0), 0) || 100;
                    lp.tasks.forEach(t => {
                        const act = Number(t.actual) || 0;
                        const w = Number(t.weight) || 0;
                        if (act <= 0 || w <= 0) return;
                        const dt = parseIsoOrThaiDate(t.updatedAt || t.endDate || t.startDate);
                        if (dt && (isAllYears || dt.yearBe === yrInt)) {
                            qGains[dt.quarter] = Math.round((qGains[dt.quarter] + (act * w) / totW) * 100) / 100;
                            hasMonthlyBreakdown = true;
                        }
                    });
                }
            }

            const sumYearGain = qGains.Q1 + qGains.Q2 + qGains.Q3 + qGains.Q4;
            let baseCarry = 0;
            if (!isAllYears && item[`progress${yrInt - 1}`] !== undefined) {
                baseCarry = Number(item[`progress${yrInt - 1}`]) || 0;
            } else if (hasMonthlyBreakdown) {
                baseCarry = Math.max(0, Math.round((totalProg - sumYearGain) * 100) / 100);
            } else if (!isAllYears && yrInt < 2569 && item[`progress${yrInt}`] !== undefined) {
                baseCarry = Number(item[`progress${yrInt}`]) || 0;
            } else {
                baseCarry = totalProg;
            }

            const qCum = {
                Q1: hasMonthlyBreakdown ? Math.min(100, Math.round((baseCarry + qGains.Q1) * 100) / 100) : totalProg,
                Q2: hasMonthlyBreakdown ? Math.min(100, Math.round((baseCarry + qGains.Q1 + qGains.Q2) * 100) / 100) : totalProg,
                Q3: hasMonthlyBreakdown ? Math.min(100, Math.round((baseCarry + qGains.Q1 + qGains.Q2 + qGains.Q3) * 100) / 100) : totalProg,
                Q4: hasMonthlyBreakdown ? Math.min(100, Math.round((baseCarry + sumYearGain) * 100) / 100) : totalProg
            };

            let periodProgress = totalProg;
            if (!isAllYears && yrInt < 2569 && item[`progress${yrInt}`] !== undefined && !item[`monthly${yrInt}`]) {
                periodProgress = Math.min(100, Math.max(0, Number(item[`progress${yrInt}`]) || 0));
            } else if (quarterKey !== 'all' && hasMonthlyBreakdown) {
                periodProgress = qCum[quarterKey];
            }

            const selectedGain = quarterKey === 'all' ? sumYearGain : qGains[quarterKey];

            const transSummary = {
                no: idx + 1,
                name: item.name || `สายส่งรายการที่ ${idx + 1}`,
                project: item.project || '-',
                builder: item.builder || '-',
                circuitKm: km,
                baseCarry,
                qGains,
                qCum,
                hasMonthlyBreakdown,
                selectedGain: Math.round(selectedGain * 100) / 100,
                periodProgress: Math.round(periodProgress * 100) / 100,
                latestProgress: totalProg,
                liveStatus: item._liveProjectStatus || '',
                remarks: item.remarks || ''
            };
            transSummary.scurve = buildIndividualProjectSCurve(item, transSummary, 'transmission', {
                yrInt, isAllYears, quarterKey, qDef, rawDash, liveProjects
            });
            return transSummary;
        });

        // If a specific quarter Q1..Q4 is chosen, keep all projects active in that year,
        // prioritizing items that had movement in that quarter or are under active construction
        const transTotalKm = filteredTrans.reduce((s, t) => s + t.circuitKm, 0);
        const transAvgProg = filteredTrans.length
            ? filteredTrans.reduce((s, t) => s + t.periodProgress, 0) / filteredTrans.length
            : 0;
        const transCompleted = filteredTrans.filter(t => t.periodProgress >= 100 || t.liveStatus === 'แล้วเสร็จ').length;
        const transInProgress = filteredTrans.filter(t => t.periodProgress > 0 && t.periodProgress < 100 && t.liveStatus !== 'แล้วเสร็จ').length;
        const transPending = Math.max(0, filteredTrans.length - transCompleted - transInProgress);

        // --- B. Filter Active Substations & 30-Station Macro Summary ---
        const rawSubs = Array.isArray(rawDash.substationsDetail) ? rawDash.substationsDetail : [];
        const filteredSubs = rawSubs.filter(item => {
            if (!item) return false;
            if (isAllYears) return true;
            if (item._autoFromProject && Array.isArray(item._liveActiveYears) && item._liveActiveYears.length > 0) {
                if (item._liveActiveYears.includes(yrInt)) return true;
                const maxLive = Math.max(...item._liveActiveYears);
                return yrInt > maxLive && yrInt >= curYearBe && Number(item.progress) < 100;
            }
            const contract = item.contract || '';
            const dMatches = contract.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{2})\b/g);
            if (dMatches && dMatches.length >= 2) {
                const sY = parseInt(dMatches[0].split('/')[2], 10) + 2500;
                const eY = parseInt(dMatches[1].split('/')[2], 10) + 2500;
                if (yrInt >= sY && yrInt <= eY) return true;
            }
            const txt = `${item.statusText || ''} ${item.project || ''} ${contract}`;
            if (txt.includes(String(yrInt))) return true;
            if (item.wbs && (new RegExp(`(?:^|-)${shortYr}(?:-|$)`).test(item.wbs) || item.wbs.includes(String(yrInt)))) return true;
            if (Array.isArray(item._liveActiveYears) && item._liveActiveYears.includes(yrInt)) return true;
            if (yrInt === 2569) {
                const expYrs = extractThaiYearsFromText(txt);
                const futureOnly = expYrs.length > 0 && expYrs.every(y => y > 2569);
                if (!futureOnly) return true;
            }
            if (yrInt > 2569 && yrInt >= curYearBe && Number(item.progress) < 100) return true;
            return false;
        }).map((s, idx) => {
            let prog = Math.min(100, Math.max(0, Number(s.progress) || 0));
            let qPlannedPct = null;
            // If linked to live WBS project and specific quarter selected, compute planned S-Curve at quarter-end
            if (s._liveProjectId !== undefined) {
                const lp = liveProjects.find(p => String(p.id) === String(s._liveProjectId));
                if (lp && Array.isArray(lp.tasks) && lp.tasks.length > 0 && !isAllYears) {
                    const qEndMonth = qDef.endMonthNum;
                    const qEndDate = new Date(yrInt - 543, qEndMonth, 0, 23, 59, 59);
                    let tw = 0, tp = 0;
                    lp.tasks.forEach(tk => {
                        const w = Number(tk.weight) || 0;
                        tw += w;
                        if (tk.startDate && tk.endDate) {
                            const sd = new Date(tk.startDate);
                            const ed = new Date(tk.endDate);
                            if (qEndDate >= ed) tp += w;
                            else if (qEndDate > sd && ed > sd) tp += w * ((qEndDate - sd) / (ed - sd));
                        }
                    });
                    if (tw > 0) qPlannedPct = Math.round((tp / tw) * 1000) / 10;
                }
            }
            const subSummary = {
                no: idx + 1,
                name: s.name || `สถานีไฟฟ้า #${idx + 1}`,
                project: s.project || '-',
                wbs: s.wbs || '-',
                contractor: s.contractor || '-',
                contract: s.contract || '-',
                progress: Math.round(prog * 100) / 100,
                qPlannedPct,
                liveStatus: s._liveProjectStatus || '',
                statusText: s.statusText || '-',
                supervisor: s.supervisor || '-'
            };
            subSummary.scurve = buildIndividualProjectSCurve(s, subSummary, 'substation', {
                yrInt, isAllYears, quarterKey, qDef, rawDash, liveProjects
            });
            return subSummary;
        });

        const subsCompleted = filteredSubs.filter(s => s.progress >= 100 || s.liveStatus === 'แล้วเสร็จ').length;
        const subsInProgress = filteredSubs.filter(s => s.progress < 100 && s.liveStatus !== 'แล้วเสร็จ').length;
        const subsAvgProg = filteredSubs.length
            ? filteredSubs.reduce((s, x) => s + x.progress, 0) / filteredSubs.length
            : 0;

        const macro = rawDash.substationsSummary || { totalSubstations: 30, completed: 24, inProgress: 2, procuring: 4, programs: [] };
        const macroPrograms = Array.isArray(macro.programs) ? macro.programs : [];

        // --- C. Quarterly Portfolio Momentum & S-Curve Series (Q1..Q4) ---
        // Combines 115 kV monthly gains, WBS planned vs actual trajectory, and field photo inspections per quarter
        const fieldLogsByQ = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
        const empWorkByQ = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };

        liveProjects.forEach(p => {
            (p.gallery || []).forEach(g => {
                const dt = parseIsoOrThaiDate(g?.date);
                if (dt && (isAllYears || dt.yearBe === yrInt)) {
                    fieldLogsByQ[dt.quarter]++;
                }
            });
        });

        try {
            const empReports = JSON.parse(localStorage.getItem('pcts_empw_reports_cache_v3') || '[]');
            if (Array.isArray(empReports)) {
                empReports.forEach(r => {
                    if (!r || r.status === 'rejected') return;
                    const dt = parseIsoOrThaiDate(r.work_date);
                    if (dt && (isAllYears || dt.yearBe === yrInt)) {
                        empWorkByQ[dt.quarter]++;
                    }
                });
            }
        } catch (_) { }

        // Compute Portfolio Quarterly Gain & Cumulative S-Curve across Q1..Q4
        const transWithMonthly = filteredTrans.filter(t => t.hasMonthlyBreakdown);
        const baseCarryAvg = filteredTrans.length
            ? filteredTrans.reduce((s, t) => s + t.baseCarry, 0) / filteredTrans.length
            : 0;

        const quarterlyStats = Q_KEYS.map(qk => {
            const avgGain = filteredTrans.length
                ? filteredTrans.reduce((s, t) => s + (t.qGains[qk] || 0), 0) / filteredTrans.length
                : 0;
            const avgCum = filteredTrans.length
                ? filteredTrans.reduce((s, t) => s + (t.qCum[qk] || 0), 0) / filteredTrans.length
                : 0;
            const kmDelivered = filteredTrans.reduce((s, t) => s + ((t.circuitKm * (t.qGains[qk] || 0)) / 100), 0);

            // Compute WBS Planned S-Curve % at end of quarter across live WBS projects in selected year
            let wbsPlanSum = 0, wbsProjCnt = 0;
            const targetYr = yrInt;
            const qEndDate = new Date(targetYr - 543, QUARTER_DEFS[qk].endMonthNum, 0, 23, 59, 59);
            liveProjects.forEach(lp => {
                if (!Array.isArray(lp.tasks) || !lp.tasks.length) return;
                if (!isAllYears && typeof window.isProjectInYear === 'function' && !window.isProjectInYear(lp, String(yrInt))) return;
                let tw = 0, tp = 0;
                lp.tasks.forEach(tk => {
                    const w = Number(tk.weight) || 0;
                    tw += w;
                    if (tk.startDate && tk.endDate) {
                        const sd = new Date(tk.startDate);
                        const ed = new Date(tk.endDate);
                        if (qEndDate >= ed) tp += w;
                        else if (qEndDate > sd && ed > sd) tp += w * ((qEndDate - sd) / (ed - sd));
                    }
                });
                if (tw > 0) {
                    wbsPlanSum += (tp / tw) * 100;
                    wbsProjCnt++;
                }
            });
            const plannedCum = wbsProjCnt > 0 ? (wbsPlanSum / wbsProjCnt) : null;

            return {
                key: qk,
                label: qk,
                shortMonths: QUARTER_DEFS[qk].months.join('–'),
                fullLabel: QUARTER_DEFS[qk].shortLabel,
                gainPct: Math.round(avgGain * 100) / 100,
                cumPct: Math.round(avgCum * 100) / 100,
                plannedCumPct: plannedCum !== null ? Math.round(plannedCum * 10) / 10 : null,
                kmDelivered: Math.round(kmDelivered * 100) / 100,
                activityCount: fieldLogsByQ[qk] + empWorkByQ[qk],
                fieldPhotos: fieldLogsByQ[qk],
                empReports: empWorkByQ[qk],
                activeLinesInQ: filteredTrans.filter(t => (t.qGains[qk] || 0) > 0).length
            };
        });

        // --- D. Permits & SLA Analysis ---
        const rawPermits = Array.isArray(rawDash.permits) ? rawDash.permits : [];
        let filteredPermits = rawPermits.filter(item => {
            if (!item) return false;
            if (isAllYears) return true;
            const txt = `${item.statusText || ''} ${item.permitDetail || ''} ${item.projectName || ''}`;
            const yrs = extractThaiYearsFromText(txt);
            if (yrs.includes(yrInt)) return true;
            if (new RegExp(`[-/]${shortYr}\\b`).test(txt)) return true;
            if (item.submittedDate) {
                const dt = parseIsoOrThaiDate(item.submittedDate);
                if (dt && dt.yearBe === yrInt) return true;
            }
            if (yrInt >= 2569 && yrs.length === 0 && item.statusGroup !== 'approved') return true;
            if (yrInt === 2569 && !(yrs.length > 0 && !yrs.includes(2569))) return true;
            return false;
        });
        if (filteredPermits.length === 0 && rawPermits.length > 0) {
            filteredPermits = rawPermits.slice();
        }
        if (quarterKey !== 'all') {
            const qSpecificPermits = filteredPermits.filter(it => {
                if (it.submittedDate) {
                    const dt = parseIsoOrThaiDate(it.submittedDate);
                    if (dt) return dt.quarter === quarterKey;
                }
                return it.statusGroup !== 'approved'; // always retain pending/revising permits for executive visibility
            });
            if (qSpecificPermits.length >= 3) {
                // Tag quarter-matched while keeping full year context if needed
            }
        }

        const nowMs = Date.now();
        const enrichedPermits = filteredPermits.map((p, idx) => {
            let slaDays = null;
            if (p.statusGroup !== 'approved' && p.submittedDate) {
                const d = new Date(p.submittedDate);
                if (!isNaN(d.getTime())) {
                    slaDays = Math.max(0, Math.floor((nowMs - d.getTime()) / 86400000));
                }
            }
            return {
                no: idx + 1,
                workType: p.workType || 'สถานีไฟฟ้า',
                projectName: p.projectName || '-',
                permitDetail: p.permitDetail || '-',
                authority: p.authority || 'หน่วยงานภายนอก',
                statusGroup: p.statusGroup || 'pending',
                statusLabel: p.statusLabel || (p.statusGroup === 'approved' ? 'ได้รับอนุญาตแล้ว' : (p.statusGroup === 'revising' ? 'แก้ไขปรับแบบ' : 'อยู่ระหว่างพิจารณา')),
                statusText: p.statusText || '-',
                slaDays
            };
        });

        const permitsApproved = enrichedPermits.filter(p => p.statusGroup === 'approved').length;
        const permitsPending = enrichedPermits.filter(p => p.statusGroup === 'pending').length;
        const permitsRevising = enrichedPermits.filter(p => p.statusGroup === 'revising').length;
        const permitsOverSla = enrichedPermits.filter(p => p.slaDays !== null && p.slaDays > 45).length;

        // Group permits by Authority
        const authMap = new Map();
        enrichedPermits.forEach(p => {
            const k = p.authority.trim() || 'อื่นๆ';
            if (!authMap.has(k)) authMap.set(k, { authority: k, approved: 0, pending: 0, revising: 0, total: 0 });
            const bucket = authMap.get(k);
            bucket.total++;
            if (p.statusGroup === 'approved') bucket.approved++;
            else if (p.statusGroup === 'revising') bucket.revising++;
            else bucket.pending++;
        });
        const authorityBreakdown = Array.from(authMap.values()).sort((a, b) => (b.pending + b.revising) - (a.pending + a.revising) || b.total - a.total);

        // --- E. CLSD SAP Closing Analysis ---
        let clsdSummary = { total: 0, closedCount: 0, pendingCount: 0, projects: [] };
        if (window.CLSDClosing && typeof window.CLSDClosing.getProjectsSummary === 'function') {
            try { clsdSummary = window.CLSDClosing.getProjectsSummary() || clsdSummary; } catch (_) { }
        }
        let clsdProjects = Array.isArray(clsdSummary.projects) ? clsdSummary.projects : [];
        if (!isAllYears) {
            const byYr = clsdProjects.filter(p => String(p.yearBe || '') === String(yrInt));
            if (byYr.length > 0 || yrInt !== 2569) clsdProjects = byYr;
        }
        const clsdClosed = clsdProjects.filter(p => p.isClosed).length;
        const clsdPending = Math.max(0, clsdProjects.length - clsdClosed);

        // --- F. Auto-Synthesized Executive Takeaways ---
        const periodTitle = isAllYears
            ? `ทุกปีโครงการ (${quarterKey === 'all' ? 'ภาพรวมสะสม Q1–Q4' : qDef.shortLabel})`
            : `ประจำปี พ.ศ. ${yrInt} • ${qDef.shortLabel}`;
        const bestQuarter = quarterlyStats.slice().sort((a, b) => b.gainPct - a.gainPct || b.activityCount - a.activityCount)[0];
        const selectedQObj = quarterKey !== 'all' ? quarterlyStats.find(q => q.key === quarterKey) : null;

        const totalPortfolioProjects = filteredTrans.length + filteredSubs.length;
        const totalPortfolioCompleted = transCompleted + subsCompleted;
        const overallHealthPct = totalPortfolioProjects > 0
            ? ((filteredTrans.reduce((s, t) => s + t.periodProgress, 0) + filteredSubs.reduce((s, x) => s + x.progress, 0)) / totalPortfolioProjects)
            : 0;

        const activeFocusProjects = [
            ...filteredTrans.filter(t => t.periodProgress < 100 && t.liveStatus !== 'แล้วเสร็จ').map(t => ({
                type: 'สายส่ง 115 kV',
                name: t.name,
                progress: t.periodProgress,
                note: cleanOneLine(t.remarks || `ผู้ดำเนินการ: ${t.builder}`, 95)
            })),
            ...filteredSubs.filter(s => s.progress < 100 && s.liveStatus !== 'แล้วเสร็จ').map(s => ({
                type: 'สถานีไฟฟ้า',
                name: s.name,
                progress: s.progress,
                note: cleanOneLine(s.statusText || `ผู้รับจ้าง: ${s.contractor}`, 95)
            }))
        ].sort((a, b) => b.progress - a.progress);

        return {
            isAllYears,
            yearInt: yrInt,
            yearLabel: isAllYears ? 'ทุกปีโครงการ' : `ปี พ.ศ. ${yrInt}`,
            quarterKey,
            quarterDef: qDef,
            periodTitle,
            lastUpdatedText: rawDash.lastUpdated || (typeof window.formatDateTimeBE === 'function' ? window.formatDateTimeBE(new Date()) : new Date().toLocaleDateString('th-TH')),
            overallHealthPct: Math.round(overallHealthPct * 10) / 10,
            totalPortfolioProjects,
            totalPortfolioCompleted,
            trans: {
                items: filteredTrans,
                count: filteredTrans.length,
                totalKm: Math.round(transTotalKm * 100) / 100,
                avgProg: Math.round(transAvgProg * 10) / 10,
                completed: transCompleted,
                inProgress: transInProgress,
                pending: transPending,
                hasMonthlyData: transWithMonthly.length > 0,
                baseCarryAvg: Math.round(baseCarryAvg * 10) / 10
            },
            subs: {
                items: filteredSubs,
                count: filteredSubs.length,
                avgProg: Math.round(subsAvgProg * 10) / 10,
                completed: subsCompleted,
                inProgress: subsInProgress,
                macroTotal: Number(macro.totalSubstations) || 30,
                macroCompleted: Number(macro.completed) || 0,
                macroInProgress: Number(macro.inProgress) || 0,
                macroProcuring: Number(macro.procuring) || 0,
                programs: macroPrograms
            },
            quarterlyStats,
            selectedQObj,
            bestQuarter,
            permits: {
                items: enrichedPermits,
                count: enrichedPermits.length,
                approved: permitsApproved,
                pending: permitsPending,
                revising: permitsRevising,
                overSla: permitsOverSla,
                approvalRate: enrichedPermits.length ? Math.round((permitsApproved / enrichedPermits.length) * 1000) / 10 : 0,
                byAuthority: authorityBreakdown
            },
            clsd: {
                items: clsdProjects,
                total: clsdProjects.length,
                closed: clsdClosed,
                pending: clsdPending,
                closeRate: clsdProjects.length ? Math.round((clsdClosed / clsdProjects.length) * 1000) / 10 : 0
            },
            activeFocusProjects
        };
    }

    // ==========================================================================
    // 2. 3x RETINA HIGH-DPI CANVAS CHART & INFOGRAPHIC RENDERERS
    // ==========================================================================
    function createHiDpiCanvas(wCss, hCss, scale = 2.5) {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(wCss * scale);
        canvas.height = Math.round(hCss * scale);
        const ctx = canvas.getContext('2d');
        ctx.scale(scale, scale);
        return { canvas, ctx, w: wCss, h: hCss };
    }

    function roundRectPath(ctx, x, y, w, h, r) {
        const rad = Math.max(0, Math.min(r, w / 2, h / 2));
        ctx.beginPath();
        ctx.moveTo(x + rad, y);
        ctx.arcTo(x + w, y, x + w, y + h, rad);
        ctx.arcTo(x + w, y + h, x, y + h, rad);
        ctx.arcTo(x, y + h, x, y, rad);
        ctx.arcTo(x, y, x + w, y, rad);
        ctx.closePath();
    }

    function fillRoundRect(ctx, x, y, w, h, r, fillStyle, strokeStyle = null, lineWidth = 1) {
        if (w <= 0 || h <= 0) return;
        roundRectPath(ctx, x, y, w, h, r);
        if (fillStyle) {
            ctx.fillStyle = fillStyle;
            ctx.fill();
        }
        if (strokeStyle) {
            ctx.strokeStyle = strokeStyle;
            ctx.lineWidth = lineWidth;
            ctx.stroke();
        }
    }

    function truncCanvasText(ctx, text, maxWidth) {
        const str = String(text || '');
        if (ctx.measureText(str).width <= maxWidth) return str;
        let lo = 0, hi = str.length;
        while (lo < hi) {
            const mid = Math.ceil((lo + hi) / 2);
            if (ctx.measureText(str.slice(0, mid) + '…').width <= maxWidth) lo = mid;
            else hi = mid - 1;
        }
        return str.slice(0, Math.max(1, lo)) + '…';
    }

    // Cover Slide Royal Plum + Gold Geometric Backdrop
    function renderCoverBackdropPng() {
        const { canvas, ctx, w, h } = createHiDpiCanvas(1280, 720, 2);
        const bgGrad = ctx.createLinearGradient(0, 0, w, h);
        bgGrad.addColorStop(0, '#240730');
        bgGrad.addColorStop(0.48, '#4A1259');
        bgGrad.addColorStop(1, '#2D1048');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        // Subtle engineering grid
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
        ctx.lineWidth = 1;
        for (let x = 0; x < w; x += 48) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
        }
        for (let y = 0; y < h; y += 48) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        }

        // Luminous Gold & Violet Ambient Orbs
        const orb1 = ctx.createRadialGradient(w * 0.86, h * 0.18, 10, w * 0.86, h * 0.18, 360);
        orb1.addColorStop(0, 'rgba(251, 191, 36, 0.28)');
        orb1.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = orb1;
        ctx.fillRect(0, 0, w, h);

        const orb2 = ctx.createRadialGradient(w * 0.15, h * 0.85, 20, w * 0.15, h * 0.85, 420);
        orb2.addColorStop(0, 'rgba(192, 132, 252, 0.24)');
        orb2.addColorStop(1, 'rgba(192, 132, 252, 0)');
        ctx.fillStyle = orb2;
        ctx.fillRect(0, 0, w, h);

        // Decorative transmission-inspired vector arcs on top-right
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.18)';
        ctx.lineWidth = 2;
        for (let r = 140; r <= 340; r += 50) {
            ctx.beginPath();
            ctx.arc(w - 60, 80, r, Math.PI * 0.45, Math.PI * 1.05);
            ctx.stroke();
        }

        // Top Gold Ribbon Accent
        const topBar = ctx.createLinearGradient(0, 0, w, 0);
        topBar.addColorStop(0, '#F59E0B');
        topBar.addColorStop(0.5, '#FDE047');
        topBar.addColorStop(1, '#A855F7');
        ctx.fillStyle = topBar;
        ctx.fillRect(0, 0, w, 8);

        return canvas.toDataURL('image/jpeg', 0.92);
    }

    // Slide 2 Chart: Portfolio Completion Donut + 5-Dimension Readiness Gauges
    function renderPortfolioHealthChartPng(ds) {
        const { canvas, ctx, w, h } = createHiDpiCanvas(620, 415, 2.6);
        fillRoundRect(ctx, 2, 2, w - 4, h - 4, 18, '#FFFFFF', '#E2E8F0', 1.5);

        ctx.fillStyle = '#1E1B4B';
        ctx.font = `700 15.5px "${FONT_THAI}", sans-serif`;
        ctx.fillText('ดัชนีสุขภาพพอร์ตงานก่อสร้างและความพร้อมรายมิติ', 22, 32);
        ctx.fillStyle = '#64748B';
        ctx.font = `500 11.5px "${FONT_THAI}", sans-serif`;
        ctx.fillText(`ประมวลผลจากโครงการสายส่ง 115 kV, สถานีไฟฟ้า, งานขออนุญาต และปิดงาน SAP`, 22, 51);

        // Left: Donut Ring
        const cx = 132, cy = 202, outerR = 88, thick = 24;
        const comp = ds.totalPortfolioCompleted;
        const inProg = ds.trans.inProgress + ds.subs.inProgress;
        const pend = Math.max(0, ds.totalPortfolioProjects - comp - inProg);
        const total = Math.max(1, comp + inProg + pend);

        const slices = [
            { label: 'แล้วเสร็จ 100%', val: comp, color: '#10B981' },
            { label: 'กำลังก่อสร้าง', val: inProg, color: '#742C81' },
            { label: 'เตรียมงาน/รองบ', val: pend, color: '#F59E0B' }
        ];

        // Track
        ctx.beginPath();
        ctx.arc(cx, cy, outerR - thick / 2, 0, Math.PI * 2);
        ctx.strokeStyle = '#F1F5F9';
        ctx.lineWidth = thick;
        ctx.stroke();

        let startAng = -Math.PI / 2;
        slices.forEach(sl => {
            if (sl.val <= 0) return;
            const sweep = (sl.val / total) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(cx, cy, outerR - thick / 2, startAng, startAng + sweep);
            ctx.strokeStyle = sl.color;
            ctx.lineWidth = thick;
            ctx.lineCap = sweep < Math.PI * 1.95 ? 'butt' : 'round';
            ctx.stroke();
            startAng += sweep;
        });

        // Center KPI inside Donut
        ctx.textAlign = 'center';
        ctx.fillStyle = '#1E1B4B';
        ctx.font = `700 26px "${FONT_THAI}", sans-serif`;
        ctx.fillText(fmtPct(ds.overallHealthPct, 1), cx, cy + 4);
        ctx.fillStyle = '#64748B';
        ctx.font = `600 11px "${FONT_THAI}", sans-serif`;
        ctx.fillText(`ความก้าวหน้าเฉลี่ย (${ds.totalPortfolioProjects} งาน)`, cx, cy + 23);

        // Legend under Donut
        ctx.textAlign = 'left';
        let legY = 320;
        slices.forEach(sl => {
            fillRoundRect(ctx, 34, legY - 9, 11, 11, 3, sl.color);
            ctx.fillStyle = '#334155';
            ctx.font = `600 11.5px "${FONT_THAI}", sans-serif`;
            ctx.fillText(`${sl.label}: ${sl.val} โครงการ`, 52, legY);
            legY += 22;
        });

        // Vertical separator
        ctx.strokeStyle = '#F1F5F9';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(255, 76); ctx.lineTo(255, 385); ctx.stroke();

        // Right: 5 Horizontal Executive Gauges
        const macroRate = ds.subs.macroTotal > 0 ? (ds.subs.macroCompleted / ds.subs.macroTotal) * 100 : 0;
        const gauges = [
            { title: '1. งานสายส่ง 115 kV', sub: `${ds.trans.completed}/${ds.trans.count} งาน (${fmtNum(ds.trans.totalKm)} วงจร-กม.)`, pct: ds.trans.avgProg, c1: '#742C81', c2: '#A855F7' },
            { title: '2. สถานีไฟฟ้ากำลังก่อสร้าง', sub: `เสร็จ ${ds.subs.completed} • กำลังทำ ${ds.subs.inProgress} แห่ง`, pct: ds.subs.avgProg, c1: '#0284C7', c2: '#38BDF8' },
            { title: '3. แผนงานภาพรวม 30 สถานี', sub: `จ่ายไฟแล้ว ${ds.subs.macroCompleted}/${ds.subs.macroTotal} สถานี`, pct: macroRate, c1: '#0D9488', c2: '#2DD4BF' },
            { title: '4. งานขออนุญาตพื้นที่ก่อสร้าง', sub: `อนุมัติแล้ว ${ds.permits.approved}/${ds.permits.count} รายการ`, pct: ds.permits.approvalRate, c1: '#D97706', c2: '#FBBF24' },
            { title: '5. ปิดงานบัญชี SAP (CLSD)', sub: ds.clsd.total > 0 ? `ปิด CLSD แล้ว ${ds.clsd.closed}/${ds.clsd.total} โครงการ` : 'รอข้อมูลโครงการปิดงานปีนี้', pct: ds.clsd.closeRate, c1: '#059669', c2: '#34D399' }
        ];

        let gy = 86;
        const barX = 276, barW = 318;
        gauges.forEach(g => {
            ctx.fillStyle = '#1E293B';
            ctx.font = `700 12px "${FONT_THAI}", sans-serif`;
            ctx.fillText(g.title, barX, gy);

            ctx.textAlign = 'right';
            ctx.fillStyle = g.c1;
            ctx.font = `700 13px "${FONT_THAI}", sans-serif`;
            ctx.fillText(fmtPct(g.pct, 1), barX + barW, gy);
            ctx.textAlign = 'left';

            fillRoundRect(ctx, barX, gy + 7, barW, 11, 5.5, '#F1F5F9');
            const fillW = Math.max(g.pct > 0 ? 10 : 0, (Math.min(100, Math.max(0, g.pct)) / 100) * barW);
            if (fillW > 0) {
                const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
                grad.addColorStop(0, g.c1);
                grad.addColorStop(1, g.c2);
                fillRoundRect(ctx, barX, gy + 7, fillW, 11, 5.5, grad);
            }

            ctx.fillStyle = '#64748B';
            ctx.font = `500 10.5px "${FONT_THAI}", sans-serif`;
            ctx.fillText(g.sub, barX, gy + 32);
            gy += 64;
        });

        return canvas.toDataURL('image/png');
    }

    // Slide 3 Left Chart: Quarterly Q1..Q4 Gain Bars + Cumulative S-Curve Trend Line
    function renderQuarterlyMomentumChartPng(ds) {
        const { canvas, ctx, w, h } = createHiDpiCanvas(815, 410, 2.6);
        fillRoundRect(ctx, 2, 2, w - 4, h - 4, 18, '#FFFFFF', '#E2E8F0', 1.5);

        ctx.fillStyle = '#1E1B4B';
        ctx.font = `700 16px "${FONT_THAI}", sans-serif`;
        ctx.fillText(`กราฟวิเคราะห์ความก้าวหน้ารายไตรมาส (Q1–Q4) และเส้นสะสม S-Curve (${ds.yearLabel})`, 24, 32);
        ctx.fillStyle = '#64748B';
        ctx.font = `500 11.5px "${FONT_THAI}", sans-serif`;
        ctx.fillText('แท่งกราฟ: % ผลงานที่ทำเพิ่มในแต่ละไตรมาส  •  เส้นทึบสีม่วง: % ความก้าวหน้าสะสม ณ สิ้นไตรมาส  •  เส้นประสีทอง: แผนสะสม WBS', 24, 51);

        const padL = 62, padR = 42, padT = 84, padB = 56;
        const plotW = w - padL - padR;
        const plotH = h - padT - padB;

        // Horizontal gridlines (0% .. 100%)
        ctx.textAlign = 'right';
        for (let pct = 0; pct <= 100; pct += 20) {
            const y = padT + plotH - (pct / 100) * plotH;
            ctx.strokeStyle = pct === 0 ? '#CBD5E1' : '#F1F5F9';
            ctx.lineWidth = pct === 0 ? 1.5 : 1;
            ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
            ctx.fillStyle = '#64748B';
            ctx.font = `600 11px "${FONT_THAI}", sans-serif`;
            ctx.fillText(`${pct}%`, padL - 10, y + 4);
        }

        const categories = [
            { key: 'BASE', title: 'ยอดยกมา', sub: 'สะสมก่อนหน้า', gain: ds.trans.baseCarryAvg, cum: ds.trans.baseCarryAvg, plan: null, isBase: true },
            ...ds.quarterlyStats.map(q => ({
                key: q.key,
                title: q.key,
                sub: q.shortMonths,
                gain: q.gainPct,
                cum: q.cumPct,
                plan: q.plannedCumPct,
                isBase: false
            }))
        ];

        const colW = plotW / categories.length;
        const ptsCum = [];
        const ptsPlan = [];

        categories.forEach((cat, i) => {
            const cx = padL + colW * i + colW / 2;
            const isSelectedQ = (ds.quarterKey !== 'all' && cat.key === ds.quarterKey);

            // Highlight column backdrop if user filtered to a specific quarter
            if (isSelectedQ) {
                fillRoundRect(ctx, cx - colW * 0.42, padT - 10, colW * 0.84, plotH + 14, 12, 'rgba(245, 158, 11, 0.11)', 'rgba(245, 158, 11, 0.45)', 1.5);
                ctx.textAlign = 'center';
                ctx.fillStyle = '#B45309';
                ctx.font = `700 10px "${FONT_THAI}", sans-serif`;
                ctx.fillText('★ ไตรมาสที่เลือก', cx, padT + 4);
            }

            // Draw Bar (Carry-over or Quarterly Gain %)
            const barVal = Math.min(100, Math.max(0, cat.gain));
            const barH = (barVal / 100) * plotH;
            const barW = 46;
            const bx = cx - barW / 2;
            const by = padT + plotH - barH;

            if (barH > 0.5) {
                const bGrad = ctx.createLinearGradient(0, by, 0, padT + plotH);
                if (cat.isBase) {
                    bGrad.addColorStop(0, '#94A3B8');
                    bGrad.addColorStop(1, '#CBD5E1');
                } else if (isSelectedQ) {
                    bGrad.addColorStop(0, '#D97706');
                    bGrad.addColorStop(1, '#FBBF24');
                } else {
                    bGrad.addColorStop(0, '#0EA5E9');
                    bGrad.addColorStop(1, '#38BDF8');
                }
                fillRoundRect(ctx, bx, by, barW, Math.max(4, barH), 8, bGrad);
            }

            // Bar Gain Label
            ctx.textAlign = 'center';
            ctx.fillStyle = cat.isBase ? '#475569' : (isSelectedQ ? '#B45309' : '#0369A1');
            ctx.font = `700 11px "${FONT_THAI}", sans-serif`;
            const barTxt = cat.isBase ? fmtPct(cat.gain, 1) : `+${fmtPct(cat.gain, 1)}`;
            ctx.fillText(barTxt, cx, Math.min(padT + plotH - 6, by - 7));

            // X-axis Labels
            ctx.fillStyle = isSelectedQ ? '#B45309' : '#1E293B';
            ctx.font = `700 12.5px "${FONT_THAI}", sans-serif`;
            ctx.fillText(cat.title, cx, padT + plotH + 21);
            ctx.fillStyle = '#64748B';
            ctx.font = `500 10.5px "${FONT_THAI}", sans-serif`;
            ctx.fillText(cat.sub, cx, padT + plotH + 37);

            const cyCum = padT + plotH - (Math.min(100, Math.max(0, cat.cum)) / 100) * plotH;
            ptsCum.push({ x: cx, y: cyCum, val: cat.cum, isSelectedQ });

            if (cat.plan !== null && isFinite(cat.plan)) {
                const cyPlan = padT + plotH - (Math.min(100, Math.max(0, cat.plan)) / 100) * plotH;
                ptsPlan.push({ x: cx, y: cyPlan, val: cat.plan });
            }
        });

        // Draw Dashed Planned S-Curve if available
        if (ptsPlan.length >= 2) {
            ctx.save();
            ctx.setLineDash([6, 5]);
            ctx.strokeStyle = '#F59E0B';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ptsPlan.forEach((pt, idx) => {
                if (idx === 0) ctx.moveTo(pt.x, pt.y);
                else ctx.lineTo(pt.x, pt.y);
            });
            ctx.stroke();
            ctx.restore();
            ptsPlan.forEach(pt => {
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
                ctx.fillStyle = '#FFFFFF';
                ctx.fill();
                ctx.strokeStyle = '#F59E0B';
                ctx.lineWidth = 2;
                ctx.stroke();
            });
        }

        // Draw Solid Royal Purple Cumulative Actual S-Curve
        if (ptsCum.length >= 2) {
            ctx.strokeStyle = '#742C81';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ptsCum.forEach((pt, idx) => {
                if (idx === 0) ctx.moveTo(pt.x, pt.y);
                else ctx.lineTo(pt.x, pt.y);
            });
            ctx.stroke();

            ptsCum.forEach(pt => {
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, pt.isSelectedQ ? 7 : 5.5, 0, Math.PI * 2);
                ctx.fillStyle = pt.isSelectedQ ? '#F59E0B' : '#742C81';
                ctx.fill();
                ctx.strokeStyle = '#FFFFFF';
                ctx.lineWidth = 2;
                ctx.stroke();

                // Pill callout above node
                const pillTxt = fmtPct(pt.val, 1);
                ctx.font = `700 10.5px "${FONT_THAI}", sans-serif`;
                const tw = ctx.measureText(pillTxt).width + 12;
                const py = Math.max(padT - 18, pt.y - 24);
                fillRoundRect(ctx, pt.x - tw / 2, py, tw, 17, 8, pt.isSelectedQ ? '#FEF3C7' : '#F3E8FF', pt.isSelectedQ ? '#F59E0B' : '#C084FC', 1);
                ctx.textAlign = 'center';
                ctx.fillStyle = pt.isSelectedQ ? '#92400E' : '#581C87';
                ctx.fillText(pillTxt, pt.x, py + 12);
            });
        }

        return canvas.toDataURL('image/png');
    }

    // Slide 3 Right Chart: Quarterly Equivalent Circuit-Km & Field Inspection Activity
    function renderQuarterlyDeliverablesChartPng(ds) {
        const { canvas, ctx, w, h } = createHiDpiCanvas(405, 410, 2.6);
        fillRoundRect(ctx, 2, 2, w - 4, h - 4, 18, '#FFFFFF', '#E2E8F0', 1.5);

        ctx.fillStyle = '#1E1B4B';
        ctx.font = `700 15px "${FONT_THAI}", sans-serif`;
        ctx.fillText('ผลงานส่งมอบ & กิจกรรมหน้างานรายไตรมาส', 20, 32);
        ctx.fillStyle = '#64748B';
        ctx.font = `500 11px "${FONT_THAI}", sans-serif`;
        ctx.fillText('ระยะทางสายส่งเทียบเท่า (วงจร-กม.) และรายงานตรวจงาน', 20, 50);

        const maxKm = Math.max(0.5, ...ds.quarterlyStats.map(q => q.kmDelivered));
        const maxAct = Math.max(1, ...ds.quarterlyStats.map(q => q.activityCount));

        let y = 78;
        ds.quarterlyStats.forEach(q => {
            const isSel = ds.quarterKey === q.key;
            fillRoundRect(ctx, 16, y, w - 32, 72, 12, isSel ? '#FFFBEB' : '#F8FAFC', isSel ? '#F59E0B' : '#E2E8F0', isSel ? 1.8 : 1);

            // Quarter Badge
            fillRoundRect(ctx, 26, y + 12, 46, 48, 10, isSel ? '#D97706' : '#742C81');
            ctx.textAlign = 'center';
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `700 15px "${FONT_THAI}", sans-serif`;
            ctx.fillText(q.key, 49, y + 34);
            ctx.font = `500 9.5px "${FONT_THAI}", sans-serif`;
            ctx.fillText(q.shortMonths, 49, y + 49);

            // Bar 1: Circuit-Km Delivered
            ctx.textAlign = 'left';
            const bx = 84, bw = w - 190;
            ctx.fillStyle = '#334155';
            ctx.font = `600 11px "${FONT_THAI}", sans-serif`;
            ctx.fillText('สายส่งเทียบเท่า', bx, y + 23);
            fillRoundRect(ctx, bx, y + 28, bw, 8, 4, '#E2E8F0');
            const kmW = (q.kmDelivered / maxKm) * bw;
            if (kmW > 0) fillRoundRect(ctx, bx, y + 28, Math.max(6, kmW), 8, 4, '#742C81');
            ctx.textAlign = 'right';
            ctx.fillStyle = '#581C87';
            ctx.font = `700 11.5px "${FONT_THAI}", sans-serif`;
            ctx.fillText(`+${fmtNum(q.kmDelivered)} กม.`, w - 28, y + 35);

            // Bar 2: Field Photos & Activity Logs
            ctx.textAlign = 'left';
            ctx.fillStyle = '#475569';
            ctx.font = `600 10.5px "${FONT_THAI}", sans-serif`;
            ctx.fillText(`ตรวจหน้างาน/รูปถ่าย (${q.activeLinesInQ} สายส่งเคลื่อนไหว)`, bx, y + 51);
            fillRoundRect(ctx, bx, y + 56, bw, 7, 3.5, '#E2E8F0');
            const actW = (q.activityCount / maxAct) * bw;
            if (actW > 0) fillRoundRect(ctx, bx, y + 56, Math.max(6, actW), 7, 3.5, '#10B981');
            ctx.textAlign = 'right';
            ctx.fillStyle = '#047857';
            ctx.font = `700 11px "${FONT_THAI}", sans-serif`;
            ctx.fillText(`${q.activityCount} รายการ`, w - 28, y + 62);

            ctx.textAlign = 'left';
            y += 81;
        });

        return canvas.toDataURL('image/png');
    }

    // Slide 4 Chart: 115 kV Transmission Lines Horizontal Progress & Quarterly Gain Bars
    function renderTransmissionChartPng(ds) {
        const items = ds.trans.items.slice(0, 10);
        const { canvas, ctx, w, h } = createHiDpiCanvas(555, 585, 2.5);
        fillRoundRect(ctx, 2, 2, w - 4, h - 4, 18, '#FFFFFF', '#E2E8F0', 1.5);

        ctx.fillStyle = '#1E1B4B';
        ctx.font = `700 15.5px "${FONT_THAI}", sans-serif`;
        ctx.fillText('ความก้าวหน้างานสายส่ง 115 kV รายโครงการ (%)', 20, 31);
        ctx.fillStyle = '#64748B';
        ctx.font = `500 11px "${FONT_THAI}", sans-serif`;
        const subNote = ds.quarterKey === 'all'
            ? `รวม ${ds.trans.count} โครงการ • ระยะทางรวม ${fmtNum(ds.trans.totalKm)} วงจร-กม.`
            : `แสดง % สะสม ณ สิ้น ${ds.quarterKey} พร้อมป้ายผลงานที่ทำเพิ่มใน ${ds.quarterKey}`;
        ctx.fillText(subNote, 20, 49);

        if (!items.length) {
            ctx.fillStyle = '#94A3B8';
            ctx.font = `600 14px "${FONT_THAI}", sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText('ไม่มีรายการงานสายส่ง 115 kV ในช่วงปีที่เลือก', w / 2, h / 2);
            return canvas.toDataURL('image/png');
        }

        const startY = 74;
        const availH = h - startY - 22;
        const rowH = Math.min(54, availH / items.length);
        const barX = 20, barMaxW = w - 120;

        items.forEach((it, idx) => {
            const ry = startY + idx * rowH;
            ctx.textAlign = 'left';
            ctx.fillStyle = '#1E293B';
            ctx.font = `600 11.5px "${FONT_THAI}", sans-serif`;
            const label = truncCanvasText(ctx, `${idx + 1}. ${it.name}`, barMaxW + 10);
            ctx.fillText(label, barX, ry + 13);

            // Track
            fillRoundRect(ctx, barX, ry + 19, barMaxW, 13, 6.5, '#F1F5F9');

            // Main Progress Bar
            const pct = Math.min(100, Math.max(0, it.periodProgress));
            const fillW = (pct / 100) * barMaxW;
            const isDone = pct >= 100 || it.liveStatus === 'แล้วเสร็จ';
            if (fillW > 0) {
                const grad = ctx.createLinearGradient(barX, 0, barX + barMaxW, 0);
                if (isDone) { grad.addColorStop(0, '#059669'); grad.addColorStop(1, '#10B981'); }
                else if (pct > 0) { grad.addColorStop(0, '#6B21A8'); grad.addColorStop(1, '#A855F7'); }
                else { grad.addColorStop(0, '#94A3B8'); grad.addColorStop(1, '#CBD5E1'); }
                fillRoundRect(ctx, barX, ry + 19, Math.max(8, fillW), 13, 6.5, grad);
            }

            // Highlight Quarterly Gain Segment in Gold at right tip of bar
            if (it.selectedGain > 0 && pct > 0) {
                const gainW = Math.min(fillW, (it.selectedGain / 100) * barMaxW);
                if (gainW >= 4) {
                    fillRoundRect(ctx, barX + fillW - gainW, ry + 19, gainW, 13, 6.5, '#F59E0B');
                }
            }

            // Right % + Gain Callout
            ctx.textAlign = 'right';
            ctx.fillStyle = isDone ? '#047857' : '#581C87';
            ctx.font = `700 12px "${FONT_THAI}", sans-serif`;
            ctx.fillText(fmtPct(pct, 1), w - 20, ry + 29);

            if (it.selectedGain > 0) {
                ctx.fillStyle = '#B45309';
                ctx.font = `700 9.5px "${FONT_THAI}", sans-serif`;
                ctx.fillText(`(+${fmtPct(it.selectedGain, 1)})`, w - 20, ry + 13);
            } else {
                ctx.fillStyle = '#64748B';
                ctx.font = `500 9.5px "${FONT_THAI}", sans-serif`;
                ctx.fillText(`${fmtNum(it.circuitKm)} กม.`, w - 20, ry + 13);
            }
        });

        return canvas.toDataURL('image/png');
    }

    // Slide 5 Chart: 30-Station Macro Programs Stacked Bar + Active Substations Progress
    function renderSubstationsChartPng(ds) {
        const { canvas, ctx, w, h } = createHiDpiCanvas(555, 585, 2.5);
        fillRoundRect(ctx, 2, 2, w - 4, h - 4, 18, '#FFFFFF', '#E2E8F0', 1.5);

        ctx.fillStyle = '#1E1B4B';
        ctx.font = `700 15px "${FONT_THAI}", sans-serif`;
        ctx.fillText(`แผนงานภาพรวม ${ds.subs.macroTotal} สถานีไฟฟ้า แยกตามโครงการลงทุน`, 20, 30);

        // Legend pills top-right
        const legItems = [
            { t: 'แล้วเสร็จ', c: '#10B981' },
            { t: 'กำลังทำ', c: '#0284C7' },
            { t: 'รอจัดจ้าง', c: '#F59E0B' }
        ];
        let lx = 20;
        legItems.forEach(li => {
            fillRoundRect(ctx, lx, 40, 10, 10, 3, li.c);
            ctx.fillStyle = '#475569';
            ctx.font = `600 10.5px "${FONT_THAI}", sans-serif`;
            ctx.fillText(li.t, lx + 14, 49);
            lx += 78;
        });

        const progs = ds.subs.programs.slice(0, 5);
        let py = 68;
        progs.forEach(pr => {
            const tot = Math.max(1, Number(pr.target) || ((Number(pr.completed) || 0) + (Number(pr.inProgress) || 0) + (Number(pr.procuring) || 0)) || 1);
            const cComp = Number(pr.completed) || 0;
            const cInP = Number(pr.inProgress) || 0;
            const cProc = Number(pr.procuring) || 0;

            ctx.textAlign = 'left';
            ctx.fillStyle = '#1E293B';
            ctx.font = `600 11.5px "${FONT_THAI}", sans-serif`;
            ctx.fillText(truncCanvasText(ctx, pr.name || 'แผนงานสถานีไฟฟ้า', w - 120), 20, py + 12);

            ctx.textAlign = 'right';
            ctx.fillStyle = '#64748B';
            ctx.font = `700 11px "${FONT_THAI}", sans-serif`;
            ctx.fillText(`เสร็จ ${cComp}/${tot} แห่ง`, w - 20, py + 12);

            const bx = 20, bw = w - 40, bh = 16;
            fillRoundRect(ctx, bx, py + 18, bw, bh, 8, '#F1F5F9');

            let curX = bx;
            const segs = [
                { val: cComp, color: '#10B981' },
                { val: cInP, color: '#0284C7' },
                { val: cProc, color: '#F59E0B' }
            ];
            segs.forEach(sg => {
                if (sg.val <= 0) return;
                const sw = (sg.val / tot) * bw;
                fillRoundRect(ctx, curX, py + 18, sw, bh, 4, sg.color);
                if (sw >= 22) {
                    ctx.textAlign = 'center';
                    ctx.fillStyle = '#FFFFFF';
                    ctx.font = `700 10px "${FONT_THAI}", sans-serif`;
                    ctx.fillText(String(sg.val), curX + sw / 2, py + 30);
                }
                curX += sw;
            });
            py += 46;
        });

        // Divider
        const divY = Math.max(296, py + 8);
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(20, divY); ctx.lineTo(w - 20, divY); ctx.stroke();

        // Bottom Half: Active Substations Progress (%)
        ctx.textAlign = 'left';
        ctx.fillStyle = '#1E1B4B';
        ctx.font = `700 14.5px "${FONT_THAI}", sans-serif`;
        ctx.fillText(`ความก้าวหน้าสถานีไฟฟ้าที่ดำเนินการในปีนี้ (${ds.subs.count} แห่ง)`, 20, divY + 26);

        const activeSubs = ds.subs.items.slice(0, 6);
        let sy = divY + 44;
        const sRowH = Math.min(42, (h - sy - 14) / Math.max(1, activeSubs.length));
        const sBarW = w - 115;

        activeSubs.forEach(st => {
            ctx.textAlign = 'left';
            ctx.fillStyle = '#1E293B';
            ctx.font = `600 11.5px "${FONT_THAI}", sans-serif`;
            ctx.fillText(truncCanvasText(ctx, `${st.name} (${st.project})`, sBarW), 20, sy + 12);

            fillRoundRect(ctx, 20, sy + 17, sBarW, 12, 6, '#F1F5F9');
            const pct = Math.min(100, Math.max(0, st.progress));
            const fw = (pct / 100) * sBarW;
            const isDone = pct >= 100 || st.liveStatus === 'แล้วเสร็จ';
            if (fw > 0) {
                fillRoundRect(ctx, 20, sy + 17, Math.max(8, fw), 12, 6, isDone ? '#10B981' : '#0284C7');
            }
            ctx.textAlign = 'right';
            ctx.fillStyle = isDone ? '#047857' : '#0369A1';
            ctx.font = `700 12px "${FONT_THAI}", sans-serif`;
            ctx.fillText(fmtPct(pct, 1), w - 20, sy + 27);
            sy += sRowH;
        });

        return canvas.toDataURL('image/png');
    }

    // Slide 6 Chart: Permits Donut + Top Regulatory Authorities Stacked Bar
    function renderPermitsChartPng(ds) {
        const { canvas, ctx, w, h } = createHiDpiCanvas(545, 585, 2.5);
        fillRoundRect(ctx, 2, 2, w - 4, h - 4, 18, '#FFFFFF', '#E2E8F0', 1.5);

        ctx.fillStyle = '#1E1B4B';
        ctx.font = `700 15px "${FONT_THAI}", sans-serif`;
        ctx.fillText('สัดส่วนผลการขออนุญาตก่อสร้าง & แยกตามหน่วยงาน', 20, 30);

        // Top Half: Donut + Big Legend Cards
        const cx = 112, cy = 138, outerR = 72, thick = 20;
        const tot = Math.max(1, ds.permits.count);
        const pSlices = [
            { label: 'ได้รับอนุญาตแล้ว', val: ds.permits.approved, color: '#10B981', bg: '#ECFDF5', tc: '#047857' },
            { label: 'อยู่ระหว่างพิจารณา', val: ds.permits.pending, color: '#F59E0B', bg: '#FFFBEB', tc: '#B45309' },
            { label: 'แก้ไขปรับแบบ', val: ds.permits.revising, color: '#EF4444', bg: '#FEF2F2', tc: '#B91C1C' }
        ];

        ctx.beginPath();
        ctx.arc(cx, cy, outerR - thick / 2, 0, Math.PI * 2);
        ctx.strokeStyle = '#F1F5F9';
        ctx.lineWidth = thick;
        ctx.stroke();

        let ang = -Math.PI / 2;
        pSlices.forEach(sl => {
            if (sl.val <= 0) return;
            const sw = (sl.val / tot) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(cx, cy, outerR - thick / 2, ang, ang + sw);
            ctx.strokeStyle = sl.color;
            ctx.lineWidth = thick;
            ctx.stroke();
            ang += sw;
        });

        ctx.textAlign = 'center';
        ctx.fillStyle = '#1E1B4B';
        ctx.font = `700 22px "${FONT_THAI}", sans-serif`;
        ctx.fillText(fmtPct(ds.permits.approvalRate, 0), cx, cy + 4);
        ctx.fillStyle = '#64748B';
        ctx.font = `600 10.5px "${FONT_THAI}", sans-serif`;
        ctx.fillText(`อนุมัติ ${ds.permits.approved}/${ds.permits.count}`, cx, cy + 21);

        // Right of Donut: 3 Status Summary Pills
        let ly = 74;
        pSlices.forEach(sl => {
            fillRoundRect(ctx, 212, ly, w - 232, 40, 10, sl.bg, sl.color + '44', 1);
            fillRoundRect(ctx, 224, ly + 13, 12, 12, 3, sl.color);
            ctx.textAlign = 'left';
            ctx.fillStyle = '#1E293B';
            ctx.font = `600 12px "${FONT_THAI}", sans-serif`;
            ctx.fillText(sl.label, 244, ly + 24);
            ctx.textAlign = 'right';
            ctx.fillStyle = sl.tc;
            ctx.font = `700 14px "${FONT_THAI}", sans-serif`;
            ctx.fillText(`${sl.val} งาน`, w - 34, ly + 25);
            ly += 47;
        });

        // Divider
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(20, 232); ctx.lineTo(w - 20, 232); ctx.stroke();

        // Bottom Half: By Authority Horizontal Bars
        ctx.textAlign = 'left';
        ctx.fillStyle = '#1E1B4B';
        ctx.font = `700 14px "${FONT_THAI}", sans-serif`;
        ctx.fillText('จำแนกตามหน่วยงานเจ้าของพื้นที่ (เรียงตามงานรอผล)', 20, 257);

        const auths = ds.permits.byAuthority.slice(0, 7);
        const maxAuthTot = Math.max(1, ...auths.map(a => a.total));
        let ay = 276;
        const aRowH = Math.min(43, (h - ay - 16) / Math.max(1, auths.length));
        const aBarW = w - 125;

        auths.forEach(au => {
            ctx.textAlign = 'left';
            ctx.fillStyle = '#1E293B';
            ctx.font = `600 11px "${FONT_THAI}", sans-serif`;
            ctx.fillText(truncCanvasText(ctx, au.authority, aBarW), 20, ay + 12);

            fillRoundRect(ctx, 20, ay + 17, aBarW, 11, 5.5, '#F1F5F9');
            let cxBar = 20;
            [
                { v: au.approved, c: '#10B981' },
                { v: au.pending, c: '#F59E0B' },
                { v: au.revising, c: '#EF4444' }
            ].forEach(seg => {
                if (seg.v <= 0) return;
                const sw = (seg.v / maxAuthTot) * aBarW;
                fillRoundRect(ctx, cxBar, ay + 17, Math.max(6, sw), 11, 4, seg.c);
                cxBar += sw;
            });

            ctx.textAlign = 'right';
            const waitCnt = au.pending + au.revising;
            ctx.fillStyle = waitCnt > 0 ? '#B45309' : '#047857';
            ctx.font = `700 11px "${FONT_THAI}", sans-serif`;
            ctx.fillText(waitCnt > 0 ? `รอ ${waitCnt} / รวม ${au.total}` : `ครบ ${au.total} งาน`, w - 20, ay + 26);
            ay += aRowH;
        });

        return canvas.toDataURL('image/png');
    }

    // Slide 7 Chart: CLSD SAP 5-Stage Operational Pipeline Chart
    function renderClsdPipelineChartPng(ds) {
        const { canvas, ctx, w, h } = createHiDpiCanvas(600, 300, 2.5);
        fillRoundRect(ctx, 2, 2, w - 4, h - 4, 16, '#FFFFFF', '#E2E8F0', 1.5);

        ctx.fillStyle = '#1E1B4B';
        ctx.font = `700 15px "${FONT_THAI}", sans-serif`;
        ctx.fillText('ไปป์ไลน์สถานะการปิดงานก่อสร้างในระบบ SAP (CLSD ZPSR018)', 20, 30);

        const stages = [
            { key: 'STATUS_5', label: '5. ปิดงานแล้ว (CLSD F4)', color: '#059669', bg: '#ECFDF5' },
            { key: 'READY', label: 'พร้อมปิดงาน (งบสมบูรณ์)', color: '#16A34A', bg: '#F0FDF4' },
            { key: 'STATUS_4', label: '4. ส่งเอกสาร / รอตรวจสอบ', color: '#7C3AED', bg: '#F5F3FF' },
            { key: 'STATUS_1', label: '1. อยู่ระหว่างโอนงบประมาณ', color: '#0284C7', bg: '#F0F9FF' },
            { key: 'STATUS_2', label: '2. อยู่ระหว่างคืนพัสดุ', color: '#D97706', bg: '#FFFBEB' },
            { key: 'STATUS_3', label: '3. โอนงบประมาณและคืนพัสดุ', color: '#E11D48', bg: '#FFF1F2' }
        ];

        const counts = stages.map(st => ({
            ...st,
            cnt: ds.clsd.items.filter(p => p.statusKey === st.key).length
        }));
        const maxCnt = Math.max(1, ...counts.map(c => c.cnt));

        let y = 52;
        const barX = 225, barMaxW = w - barX - 85;
        counts.forEach(st => {
            ctx.textAlign = 'left';
            ctx.fillStyle = '#334155';
            ctx.font = `600 11.5px "${FONT_THAI}", sans-serif`;
            ctx.fillText(st.label, 20, y + 16);

            fillRoundRect(ctx, barX, y + 4, barMaxW, 16, 8, '#F1F5F9');
            if (st.cnt > 0) {
                const fw = Math.max(16, (st.cnt / maxCnt) * barMaxW);
                fillRoundRect(ctx, barX, y + 4, fw, 16, 8, st.color);
            }

            ctx.textAlign = 'right';
            ctx.fillStyle = st.cnt > 0 ? st.color : '#94A3B8';
            ctx.font = `700 12px "${FONT_THAI}", sans-serif`;
            ctx.fillText(`${st.cnt} โครงการ`, w - 20, y + 17);
            y += 39;
        });

        return canvas.toDataURL('image/png');
    }

    // ==========================================================================
    // 3. NATIVE PPTX SLIDE CHROME & BUILDER ENGINE (PptxGenJS 16:9 WIDESCREEN)
    // ==========================================================================
    function addExecutiveSlideChrome(pptx, slide, opts, pageNum, totalPages) {
        slide.background = { color: 'F8FAFC' };

        // Top Royal Gradient Accent Strip
        slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 10.2, h: 0.07, fill: { color: '742C81' }, line: { color: '742C81', width: 0 } });
        slide.addShape(pptx.ShapeType.rect, { x: 10.2, y: 0, w: 3.133, h: 0.07, fill: { color: 'F59E0B' }, line: { color: 'F59E0B', width: 0 } });

        // Section Tag Pill
        slide.addShape(pptx.ShapeType.roundRect, {
            x: 0.45, y: 0.18, w: 1.95, h: 0.28,
            rectRadius: 0.12,
            fill: { color: 'F3E8FF' },
            line: { color: 'D8B4FE', width: 0.75 }
        });
        slide.addText(opts.tag || 'EXECUTIVE REPORT', {
            x: 0.45, y: 0.18, w: 1.95, h: 0.28,
            fontFace: FONT_THAI, fontSize: 8.5, bold: true, color: '6B21A8',
            align: 'center', valign: 'middle'
        });

        // Main Slide Title
        slide.addText(opts.title || '', {
            x: 2.50, y: 0.14, w: 7.45, h: 0.38,
            fontFace: FONT_THAI, fontSize: 16.5, bold: true, color: '1E1B4B',
            valign: 'middle'
        });

        // Right Period Scope Pill
        slide.addShape(pptx.ShapeType.roundRect, {
            x: 10.05, y: 0.16, w: 2.83, h: 0.34,
            rectRadius: 0.14,
            fill: { color: 'FFFBEB' },
            line: { color: 'FCD34D', width: 1 }
        });
        slide.addText(opts.periodText || '', {
            x: 10.10, y: 0.16, w: 2.73, h: 0.34,
            fontFace: FONT_THAI, fontSize: 9.5, bold: true, color: '92400E',
            align: 'center', valign: 'middle'
        });

        // Subtitle line
        if (opts.subtitle) {
            slide.addText(opts.subtitle, {
                x: 0.45, y: 0.51, w: 12.43, h: 0.24,
                fontFace: FONT_THAI, fontSize: 9.5, color: '64748B',
                valign: 'middle'
            });
        }

        // Header Hairline
        slide.addShape(pptx.ShapeType.rect, { x: 0.45, y: 0.80, w: 12.43, h: 0.012, fill: { color: 'E2E8F0' }, line: { color: 'E2E8F0', width: 0 } });

        // Footer Bar
        slide.addShape(pptx.ShapeType.rect, { x: 0.45, y: 7.12, w: 12.43, h: 0.01, fill: { color: 'E2E8F0' }, line: { color: 'E2E8F0', width: 0 } });
        slide.addText('การไฟฟ้าส่วนภูมิภาค เขต 3 (ภาคกลาง) จ.นครปฐม • แผนกจัดการงานก่อสร้างระบบส่งและสถานีไฟฟ้า (ผจส.กรย.ฝวบ.กฟก.3)', {
            x: 0.45, y: 7.16, w: 8.6, h: 0.26,
            fontFace: FONT_THAI, fontSize: 8.5, color: '64748B', valign: 'middle'
        });
        slide.addText(`ข้อมูลซิงค์ล่าสุด: ${opts.lastUpdated || '-'}   |   หน้า ${pageNum} / ${totalPages}`, {
            x: 9.1, y: 7.16, w: 3.78, h: 0.26,
            fontFace: FONT_THAI, fontSize: 8.5, bold: true, color: '742C81',
            align: 'right', valign: 'middle'
        });
    }

    // Individual Per-Project High-DPI S-Curve Chart Renderer (Strictly separated: Transmission vs Substation)
    function renderSingleProjectSCurvePng(projItem, category, ds) {
        const sc = projItem.scurve;
        const isTrans = category === 'transmission';
        const { canvas, ctx, w, h } = createHiDpiCanvas(855, 560, 2.6);
        fillRoundRect(ctx, 2, 2, w - 4, h - 4, 18, '#FFFFFF', '#E2E8F0', 1.5);

        const themePrimary = isTrans ? '#742C81' : '#0284C7';
        const themeSecondary = isTrans ? '#A855F7' : '#38BDF8';
        const themeSoftBg = isTrans ? '#FAF5FF' : '#F0F9FF';
        const themeSoftBorder = isTrans ? '#D8B4FE' : '#BAE6FD';
        const themeDarkTxt = isTrans ? '#581C87' : '#075985';
        const catBadgeTxt = isTrans ? '⚡ สายส่ง 115 kV (แยกเฉพาะโครงการ)' : '🏭 สถานีไฟฟ้า (แยกเฉพาะโครงการ)';

        // Category Pill inside Chart Card
        ctx.font = `700 11px "${FONT_THAI}", sans-serif`;
        const badgeW = ctx.measureText(catBadgeTxt).width + 22;
        fillRoundRect(ctx, 22, 16, badgeW, 24, 12, themeSoftBg, themeSoftBorder, 1.2);
        ctx.textAlign = 'left';
        ctx.fillStyle = themeDarkTxt;
        ctx.fillText(catBadgeTxt, 33, 32);

        // Chart Title & Project Name
        ctx.fillStyle = '#0F172A';
        ctx.font = `700 15px "${FONT_THAI}", sans-serif`;
        ctx.fillText(truncCanvasText(ctx, `S-Curve แผนงานเทียบผลงานสะสมรายเดือน (${ds.yearLabel})`, w - badgeW - 55), 22 + badgeW + 12, 33);

        // Legend Row
        const legY = 58;
        // 1) Actual solid line
        ctx.strokeStyle = sc.isDone ? '#059669' : themePrimary;
        ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.moveTo(24, legY - 4); ctx.lineTo(50, legY - 4); ctx.stroke();
        ctx.beginPath(); ctx.arc(37, legY - 4, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = sc.isDone ? '#059669' : themePrimary; ctx.fill();
        ctx.fillStyle = '#334155';
        ctx.font = `600 11px "${FONT_THAI}", sans-serif`;
        ctx.fillText(`${sc.actualSourceLabel} (%)`, 57, legY);

        // 2) Planned dashed line
        const leg2X = 255;
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(leg2X, legY - 4); ctx.lineTo(leg2X + 26, legY - 4); ctx.stroke();
        ctx.restore();
        ctx.beginPath(); ctx.arc(leg2X + 13, legY - 4, 3.8, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF'; ctx.fill();
        ctx.strokeStyle = '#D97706'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#334155';
        ctx.fillText(`${sc.planSourceLabel} (%)`, leg2X + 33, legY);

        // 3) Monthly gain bars
        const leg3X = 515;
        fillRoundRect(ctx, leg3X, legY - 10, 14, 11, 3, themeSecondary);
        ctx.fillStyle = '#334155';
        ctx.fillText('แท่งกราฟ: % ผลงานทำเพิ่มรายเดือน (และยอดยกมา)', leg3X + 20, legY);

        // Plot Dimensions
        const padL = 58, padR = 28, padT = 104, padB = 58;
        const plotW = w - padL - padR;
        const plotH = h - padT - padB;
        const nCols = sc.labels.length; // 13: ยกมา + 12 months
        const colW = plotW / nCols;

        // Quarter Background Bands (Q1: cols 1..3, Q2: cols 4..6, Q3: cols 7..9, Q4: cols 10..12)
        const qBands = [
            { key: 'Q1', sCol: 1, eCol: 3, title: 'Q1 (ม.ค.–มี.ค.)' },
            { key: 'Q2', sCol: 4, eCol: 6, title: 'Q2 (เม.ย.–มิ.ย.)' },
            { key: 'Q3', sCol: 7, eCol: 9, title: 'Q3 (ก.ค.–ก.ย.)' },
            { key: 'Q4', sCol: 10, eCol: 12, title: 'Q4 (ต.ค.–ธ.ค.)' }
        ];
        qBands.forEach((qb, qi) => {
            const bx = padL + qb.sCol * colW;
            const bw = (qb.eCol - qb.sCol + 1) * colW;
            const isSelQ = ds.quarterKey !== 'all' && ds.quarterKey === qb.key;
            if (isSelQ) {
                fillRoundRect(ctx, bx + 1, padT - 26, bw - 2, plotH + 26, 8, 'rgba(245, 158, 11, 0.10)', 'rgba(245, 158, 11, 0.45)', 1.3);
            } else if (qi % 2 === 0) {
                ctx.fillStyle = isTrans ? 'rgba(116, 44, 129, 0.025)' : 'rgba(2, 132, 199, 0.028)';
                ctx.fillRect(bx, padT - 24, bw, plotH + 24);
            }
            // Quarter Header Pill Label
            ctx.textAlign = 'center';
            ctx.fillStyle = isSelQ ? '#B45309' : '#64748B';
            ctx.font = `700 10.5px "${FONT_THAI}", sans-serif`;
            ctx.fillText(isSelQ ? `★ ${qb.title}` : qb.title, bx + bw / 2, padT - 9);
        });

        // Carry-over header label above col 0
        ctx.textAlign = 'center';
        ctx.fillStyle = '#64748B';
        ctx.font = `600 10px "${FONT_THAI}", sans-serif`;
        ctx.fillText('ปีก่อน', padL + colW / 2, padT - 9);

        // Horizontal Y-Axis Gridlines (0%..100%)
        ctx.textAlign = 'right';
        for (let pct = 0; pct <= 100; pct += 20) {
            const gy = padT + plotH - (pct / 100) * plotH;
            ctx.strokeStyle = pct === 0 ? '#CBD5E1' : '#E2E8F0';
            ctx.lineWidth = pct === 0 ? 1.5 : 1;
            ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(padL + plotW, gy); ctx.stroke();
            ctx.fillStyle = '#64748B';
            ctx.font = `600 10.5px "${FONT_THAI}", sans-serif`;
            ctx.fillText(`${pct}%`, padL - 9, gy + 4);
        }

        // Vertical Quarter Divider Hairlines
        [1, 4, 7, 10].forEach(cIdx => {
            const vx = padL + cIdx * colW;
            ctx.strokeStyle = '#E2E8F0';
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(vx, padT - 22); ctx.lineTo(vx, padT + plotH); ctx.stroke();
        });

        const ptsPlan = [];
        const ptsActual = [];

        // Draw Monthly Gain Bars & Collect S-Curve Coordinates
        for (let i = 0; i < nCols; i++) {
            const cx = padL + i * colW + colW / 2;
            const isBase = i === 0;
            const gain = Math.min(100, Math.max(0, Number(sc.monthlyGains[i]) || 0));

            if (gain > 0.05) {
                const barH = Math.max(4, (gain / 100) * plotH);
                const barW = Math.min(28, colW * 0.52);
                const bx = cx - barW / 2;
                const by = padT + plotH - barH;
                const bGrad = ctx.createLinearGradient(0, by, 0, padT + plotH);
                if (isBase) {
                    bGrad.addColorStop(0, '#94A3B8');
                    bGrad.addColorStop(1, '#CBD5E1');
                } else {
                    bGrad.addColorStop(0, themePrimary);
                    bGrad.addColorStop(1, themeSecondary);
                }
                ctx.save();
                ctx.globalAlpha = isBase ? 0.45 : 0.34;
                fillRoundRect(ctx, bx, by, barW, barH, 5, bGrad);
                ctx.restore();

                // Bar +Gain Label (smart placement so it never collides with cumulative line pill)
                const cumValHere = (sc.actualCum[i] !== null && isFinite(sc.actualCum[i])) ? Number(sc.actualCum[i]) : null;
                const sameAsCum = !isBase && cumValHere !== null && Math.abs(cumValHere - gain) < 0.5;
                if (!sameAsCum) {
                    ctx.textAlign = 'center';
                    const gTxt = isBase ? fmtPct(gain, 0) : `+${fmtPct(gain, gain % 1 === 0 ? 0 : 1)}`;
                    const closeToCumLine = cumValHere !== null && Math.abs(cumValHere - gain) < 9;
                    if (closeToCumLine && barH >= 18) {
                        ctx.fillStyle = '#FFFFFF';
                        ctx.font = `700 9px "${FONT_THAI}", sans-serif`;
                        ctx.fillText(gTxt, cx, by + 13);
                    } else if (!closeToCumLine) {
                        ctx.fillStyle = isBase ? '#475569' : themeDarkTxt;
                        ctx.font = `700 9.5px "${FONT_THAI}", sans-serif`;
                        ctx.fillText(gTxt, cx, Math.min(padT + plotH - 5, by - 5));
                    }
                }
            }

            // X-Axis Month Labels
            ctx.textAlign = 'center';
            ctx.fillStyle = i === sc.latestIdx ? themeDarkTxt : '#334155';
            ctx.font = `${i === sc.latestIdx ? '700' : '600'} 10.5px "${FONT_THAI}", sans-serif`;
            const parts = String(sc.labels[i]).split(' ');
            ctx.fillText(parts[0], cx, padT + plotH + 19);
            if (parts[1]) {
                ctx.fillStyle = '#94A3B8';
                ctx.font = `500 9.5px "${FONT_THAI}", sans-serif`;
                ctx.fillText(parts[1], cx, padT + plotH + 33);
            }

            const pVal = Math.min(100, Math.max(0, Number(sc.planCum[i]) || 0));
            ptsPlan.push({ x: cx, y: padT + plotH - (pVal / 100) * plotH, val: pVal, idx: i });

            if (sc.actualCum[i] !== null && isFinite(sc.actualCum[i])) {
                const aVal = Math.min(100, Math.max(0, Number(sc.actualCum[i])));
                ptsActual.push({ x: cx, y: padT + plotH - (aVal / 100) * plotH, val: aVal, idx: i, gain });
            }
        }

        // 1. Draw Planned S-Curve (Soft Gold Area + Dashed Gold Line)
        if (ptsPlan.length >= 2) {
            ctx.save();
            const areaGrad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
            areaGrad.addColorStop(0, 'rgba(245, 158, 11, 0.10)');
            areaGrad.addColorStop(1, 'rgba(245, 158, 11, 0.01)');
            ctx.beginPath();
            ctx.moveTo(ptsPlan[0].x, padT + plotH);
            ptsPlan.forEach(pt => ctx.lineTo(pt.x, pt.y));
            ctx.lineTo(ptsPlan[ptsPlan.length - 1].x, padT + plotH);
            ctx.closePath();
            ctx.fillStyle = areaGrad;
            ctx.fill();

            ctx.setLineDash([7, 5]);
            ctx.strokeStyle = '#D97706';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ptsPlan.forEach((pt, idx) => {
                if (idx === 0) ctx.moveTo(pt.x, pt.y);
                else ctx.lineTo(pt.x, pt.y);
            });
            ctx.stroke();
            ctx.restore();

            ptsPlan.forEach(pt => {
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, 3.6, 0, Math.PI * 2);
                ctx.fillStyle = '#FFFFFF';
                ctx.fill();
                ctx.strokeStyle = '#D97706';
                ctx.lineWidth = 1.8;
                ctx.stroke();
            });
        }

        // 2. Draw Actual Cumulative S-Curve (Solid Category Color / Emerald when 100%)
        const actLineCol = sc.isDone ? '#059669' : themePrimary;
        if (ptsActual.length >= 1) {
            if (ptsActual.length >= 2) {
                ctx.save();
                const actArea = ctx.createLinearGradient(0, padT, 0, padT + plotH);
                actArea.addColorStop(0, sc.isDone ? 'rgba(16, 185, 129, 0.16)' : (isTrans ? 'rgba(116, 44, 129, 0.15)' : 'rgba(2, 132, 199, 0.15)'));
                actArea.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
                ctx.beginPath();
                ctx.moveTo(ptsActual[0].x, padT + plotH);
                ptsActual.forEach(pt => ctx.lineTo(pt.x, pt.y));
                ctx.lineTo(ptsActual[ptsActual.length - 1].x, padT + plotH);
                ctx.closePath();
                ctx.fillStyle = actArea;
                ctx.fill();

                ctx.strokeStyle = actLineCol;
                ctx.lineWidth = 3.6;
                ctx.lineJoin = 'round';
                ctx.lineCap = 'round';
                ctx.beginPath();
                ptsActual.forEach((pt, idx) => {
                    if (idx === 0) ctx.moveTo(pt.x, pt.y);
                    else ctx.lineTo(pt.x, pt.y);
                });
                ctx.stroke();
                ctx.restore();
            }

            // Draw nodes & smart non-overlapping callout pills on key milestones (base, quarter-ends, months with gain, latest)
            let lastPillX = -999;
            ptsActual.forEach((pt, pIdx) => {
                const isLast = pIdx === ptsActual.length - 1;
                const isFirst = pIdx === 0;
                const prevVal = pIdx > 0 ? ptsActual[pIdx - 1].val : -1;
                const changedFromPrev = Math.abs(pt.val - prevVal) >= 0.1;
                const rNode = isLast ? 6.5 : (pt.gain > 0 ? 5 : 3.8);

                ctx.beginPath();
                ctx.arc(pt.x, pt.y, rNode, 0, Math.PI * 2);
                ctx.fillStyle = isLast && sc.isDone ? '#059669' : actLineCol;
                ctx.fill();
                ctx.strokeStyle = '#FFFFFF';
                ctx.lineWidth = 2;
                ctx.stroke();

                const nearLast = !isLast && (ptsActual[ptsActual.length - 1].x - pt.x < 46) && Math.abs(ptsActual[ptsActual.length - 1].val - pt.val) < 0.1;
                const wantLabel = isLast ||
                    (isFirst && pt.val > 0) ||
                    (!nearLast && pt.val > 0 && changedFromPrev && (pt.x - lastPillX >= 44));
                if (wantLabel) {
                    const txt = fmtPct(pt.val, pt.val % 1 === 0 ? 0 : 1);
                    ctx.font = `700 ${isLast ? '11' : '9.8'}px "${FONT_THAI}", sans-serif`;
                    const tw = ctx.measureText(txt).width + 11;
                    const px = Math.min(w - padR - tw / 2 + 6, Math.max(padL + tw / 2 - 6, pt.x));
                    const py = Math.max(padT + 2, pt.y - 23);
                    const pillBg = isLast
                        ? (sc.isDone ? '#DCFCE7' : themeSoftBg)
                        : '#FFFFFF';
                    const pillBorder = isLast
                        ? (sc.isDone ? '#10B981' : themePrimary)
                        : '#CBD5E1';
                    fillRoundRect(ctx, px - tw / 2, py, tw, 17, 8, pillBg, pillBorder, isLast ? 1.4 : 1);
                    ctx.textAlign = 'center';
                    ctx.fillStyle = isLast ? (sc.isDone ? '#065F46' : themeDarkTxt) : '#1E293B';
                    ctx.fillText(txt, px, py + 12);
                    lastPillX = px;
                }
            });
        }

        return canvas.toDataURL('image/png');
    }

    /**
     * Appends 1 dedicated 16:9 Widescreen S-Curve slide per individual project in `items`
     * strictly for ONE category ('transmission' OR 'substation' — never mixed).
     */
    function addIndividualProjectSCurveSlides(pptx, items, category, ds, nextSlideNoFn, totalContentSlides, periodPillText) {
        const isTrans = category === 'transmission';
        const catHex = isTrans ? '742C81' : '0284C7';
        const catBgHex = isTrans ? 'FAF5FF' : 'F0F9FF';
        const catBorderHex = isTrans ? 'D8B4FE' : 'BAE6FD';
        const catTagPrefix = isTrans ? 'S-CURVE สายส่ง 115 kV' : 'S-CURVE สถานีไฟฟ้า';
        const catTitleNoun = isTrans ? 'งานก่อสร้างสายส่ง 115 kV' : 'งานก่อสร้างสถานีไฟฟ้า';

        if (!items || items.length === 0) {
            const pageNo = nextSlideNoFn();
            const emptySlide = pptx.addSlide();
            addExecutiveSlideChrome(pptx, emptySlide, {
                tag: catTagPrefix,
                title: `กราฟ S-Curve แยกรายโครงการ — ${catTitleNoun} (${ds.yearLabel})`,
                subtitle: `ไม่มีรายการโครงการในหมวด${catTitleNoun} สำหรับขอบเขต ${ds.periodTitle}`,
                periodText: periodPillText,
                lastUpdated: ds.lastUpdatedText
            }, pageNo, totalContentSlides);
            emptySlide.addShape(pptx.ShapeType.roundRect, {
                x: 1.5, y: 2.4, w: 10.33, h: 2.6,
                rectRadius: 0.16,
                fill: { color: 'FFFFFF' },
                line: { color: 'CBD5E1', width: 1 }
            });
            emptySlide.addText(`ไม่มีข้อมูลโครงการ${catTitleNoun} ในช่วง ${ds.yearLabel}`, {
                x: 1.5, y: 2.4, w: 10.33, h: 2.6,
                fontFace: FONT_THAI, fontSize: 16, bold: true, color: '64748B',
                align: 'center', valign: 'middle'
            });
            return;
        }

        items.forEach((proj, idx) => {
            const pageNo = nextSlideNoFn();
            const slide = pptx.addSlide();
            const sc = proj.scurve;
            const totalInCat = items.length;

            addExecutiveSlideChrome(pptx, slide, {
                tag: `${catTagPrefix} (${idx + 1}/${totalInCat})`,
                title: cleanOneLine(proj.name, 78),
                subtitle: isTrans
                    ? `[หมวดสายส่ง 115 kV — โครงการที่ ${idx + 1} จาก ${totalInCat}] แผนงาน: ${proj.project}  •  ระยะทาง: ${fmtNum(proj.circuitKm)} วงจร-กม.  •  ผู้ดำเนินการ: ${proj.builder}`
                    : `[หมวดสถานีไฟฟ้า — โครงการที่ ${idx + 1} จาก ${totalInCat}] แผนงาน: ${proj.project}  •  WBS: ${proj.wbs}  •  ผู้รับจ้าง: ${cleanOneLine(proj.contractor, 45)}`,
                periodText: periodPillText,
                lastUpdated: ds.lastUpdatedText
            }, pageNo, totalContentSlides);

            // Left Main Chart: 100% Dedicated Single-Project S-Curve
            slide.addImage({
                data: renderSingleProjectSCurvePng(proj, category, ds),
                x: 0.45, y: 0.92, w: 8.58, h: 6.04
            });

            // Right Panel (x: 9.18, w: 3.70): Project KPIs, Quarterly Breakdown & Editable Details
            const rx = 9.18, rw = 3.70;

            // 1. Top Status & Variance Summary Card
            const diff = sc.varianceVal;
            let statusTxt = 'ตามแผนงาน';
            let statusBg = 'E0F2FE', statusCol = '0369A1';
            if (sc.isDone) {
                statusTxt = 'ก่อสร้างแล้วเสร็จ 100%';
                statusBg = 'DCFCE7'; statusCol = '166534';
            } else if (diff >= 1) {
                statusTxt = `เร็วกว่าแผน +${fmtPct(diff, 1)}`;
                statusBg = 'DCFCE7'; statusCol = '166534';
            } else if (diff <= -2) {
                statusTxt = `ช้ากว่าแผน ${fmtPct(diff, 1)}`;
                statusBg = 'FEE2E2'; statusCol = '991B1B';
            } else if (sc.curActualVal <= 0) {
                statusTxt = proj.liveStatus || 'เตรียมการ / รอดำเนินการ';
                statusBg = 'FEF3C7'; statusCol = '92400E';
            }

            slide.addShape(pptx.ShapeType.roundRect, {
                x: rx, y: 0.92, w: rw, h: 1.62,
                rectRadius: 0.12,
                fill: { color: 'FFFFFF' },
                line: { color: 'CBD5E1', width: 1 }
            });
            slide.addShape(pptx.ShapeType.roundRect, {
                x: rx + 0.12, y: 1.03, w: rw - 0.24, h: 0.32,
                rectRadius: 0.08,
                fill: { color: statusBg },
                line: { color: statusCol, width: 0.6 }
            });
            slide.addText(statusTxt, {
                x: rx + 0.12, y: 1.03, w: rw - 0.24, h: 0.32,
                fontFace: FONT_THAI, fontSize: 10, bold: true, color: statusCol,
                align: 'center', valign: 'middle'
            });

            // 3 Mini KPI Metrics (แผนสะสม | ผลจริงสะสม | ผลต่าง)
            const miniKpis = [
                { lbl: 'แผนสะสม', val: fmtPct(sc.curPlanVal, 1), col: 'B45309', bg: 'FFFBEB' },
                { lbl: 'ผลจริงสะสม', val: fmtPct(sc.curActualVal, 1), col: sc.isDone ? '047857' : catHex, bg: sc.isDone ? 'ECFDF5' : catBgHex },
                { lbl: 'เทียบแผน', val: `${diff >= 0 ? '+' : ''}${fmtPct(diff, 1)}`, col: diff >= 0 ? '047857' : 'B91C1C', bg: diff >= 0 ? 'ECFDF5' : 'FEF2F2' }
            ];
            miniKpis.forEach((mk, mi) => {
                const mx = rx + 0.12 + mi * 1.18;
                slide.addShape(pptx.ShapeType.roundRect, {
                    x: mx, y: 1.44, w: 1.10, h: 0.98,
                    rectRadius: 0.08,
                    fill: { color: mk.bg },
                    line: { color: 'E2E8F0', width: 0.75 }
                });
                slide.addText(mk.lbl, {
                    x: mx, y: 1.50, w: 1.10, h: 0.24,
                    fontFace: FONT_THAI, fontSize: 8.5, bold: true, color: '475569', align: 'center'
                });
                slide.addText(mk.val, {
                    x: mx, y: 1.78, w: 1.10, h: 0.52,
                    fontFace: FONT_THAI, fontSize: 13.5, bold: true, color: mk.col, align: 'center', valign: 'middle'
                });
            });

            // 2. Per-Project Quarterly Breakdown Table (Q1..Q4 of THIS project only)
            const qRows = [[
                { text: 'ไตรมาส', options: { bold: true, color: 'FFFFFF', fill: { color: catHex }, align: 'center' } },
                { text: 'แผนสะสม', options: { bold: true, color: 'FFFFFF', fill: { color: catHex }, align: 'right' } },
                { text: 'เพิ่มใน Q', options: { bold: true, color: 'FFFFFF', fill: { color: catHex }, align: 'right' } },
                { text: 'ผลจริงสะสม', options: { bold: true, color: 'FFFFFF', fill: { color: catHex }, align: 'right' } }
            ]];
            sc.qBreakdown.forEach((qb, qi) => {
                const isSelQ = ds.quarterKey === qb.key;
                const rBg = isSelQ ? 'FFFBEB' : (qi % 2 === 0 ? 'FFFFFF' : 'F8FAFC');
                const hasAct = qb.actualEnd !== null && isFinite(qb.actualEnd);
                qRows.push([
                    { text: isSelQ ? `${qb.key} ★` : qb.key, options: { bold: true, align: 'center', fill: { color: rBg }, color: isSelQ ? 'B45309' : '1E293B' } },
                    { text: fmtPct(qb.planEnd, 1), options: { align: 'right', fill: { color: rBg }, color: '64748B' } },
                    { text: qb.qGain > 0 ? `+${fmtPct(qb.qGain, 1)}` : '-', options: { align: 'right', fill: { color: rBg }, color: qb.qGain > 0 ? 'B45309' : '94A3B8', bold: qb.qGain > 0 } },
                    { text: hasAct ? fmtPct(qb.actualEnd, 1) : '-', options: { align: 'right', fill: { color: rBg }, color: hasAct ? (qb.actualEnd >= 100 ? '047857' : catHex) : '94A3B8', bold: hasAct } }
                ]);
            });
            slide.addTable(qRows, {
                x: rx, y: 2.66, w: rw,
                colW: [0.78, 0.96, 0.94, 1.02],
                fontFace: FONT_THAI,
                fontSize: 8.4,
                valign: 'middle',
                border: { type: 'solid', pt: 0.5, color: 'E2E8F0' },
                margin: [3, 4, 3, 4]
            });

            // 3. Editable Project Metadata & Latest Progress Notes Card
            slide.addShape(pptx.ShapeType.roundRect, {
                x: rx, y: 4.38, w: rw, h: 2.58,
                rectRadius: 0.12,
                fill: { color: 'FFFFFF' },
                line: { color: catBorderHex, width: 1 }
            });
            slide.addShape(pptx.ShapeType.roundRect, {
                x: rx, y: 4.38, w: rw, h: 0.36,
                rectRadius: 0.08,
                fill: { color: catHex },
                line: { color: catHex, width: 0 }
            });
            slide.addText(isTrans ? '📋 ข้อมูลโครงการสายส่ง 115 kV & ผลล่าสุด' : '📋 ข้อมูลโครงการสถานีไฟฟ้า & ผลล่าสุด', {
                x: rx + 0.12, y: 4.38, w: rw - 0.24, h: 0.36,
                fontFace: FONT_THAI, fontSize: 9.5, bold: true, color: 'FFFFFF', valign: 'middle'
            });

            const metaLines = isTrans
                ? `• แผนงาน: ${proj.project}  |  ระยะทาง: ${fmtNum(proj.circuitKm)} วงจร-กม.\n` +
                  `• ผู้ดำเนินการ: ${proj.builder}  |  ยอดยกมา: ${fmtPct(proj.baseCarry, 1)}\n` +
                  `• ความก้าวหน้าล่าสุด:\n  ${cleanOneLine(proj.remarks || 'ดำเนินการตามแผนงานก่อสร้างระบบสายส่ง 115 kV', 210)}`
                : `• แผนงาน: ${proj.project}  |  WBS: ${proj.wbs}\n` +
                  `• ผู้รับจ้าง: ${cleanOneLine(proj.contractor, 36)}\n` +
                  `• สัญญา: ${proj.contract}  |  ผู้ควบคุมงาน: ${cleanOneLine(proj.supervisor, 28)}\n` +
                  `• ความก้าวหน้าล่าสุด:\n  ${cleanOneLine(proj.statusText || 'ดำเนินการตามแผนงานก่อสร้างสถานีไฟฟ้า', 195)}`;

            slide.addText(metaLines, {
                x: rx + 0.12, y: 4.80, w: rw - 0.24, h: 2.08,
                fontFace: FONT_THAI, fontSize: 8.6, color: '1E293B',
                valign: 'top', lineSpacingMultiple: 1.18
            });
        });
    }

    async function generateExecutivePptx(options = {}) {
        if (typeof window.ensurePptxGen === 'function') {
            await window.ensurePptxGen();
        }
        if (typeof window.PptxGenJS === 'undefined') {
            throw new Error('ไม่สามารถโหลดไลบรารีสร้าง PowerPoint (PptxGenJS) ได้ กรุณาตรวจสอบอินเทอร์เน็ต');
        }
        if (document.fonts && document.fonts.ready) {
            try { await document.fonts.ready; } catch (_) { }
        }

        const yearVal = options.year || state.selectedYear || String(new Date().getFullYear() + 543);
        const quarterKey = options.quarter || state.selectedQuarter || 'all';
        const deckTitle = (options.deckTitle || '').trim() || 'รายงานสรุปความก้าวหน้างานก่อสร้างระบบสายส่ง 115 kV และสถานีไฟฟ้า';
        const presenterText = (options.presenter || '').trim() || 'แผนกจัดการงานก่อสร้างระบบส่งและสถานีไฟฟ้า (ผจส.กรย.ฝวบ.กฟก.3)';
        const rawSec = options.sections || {
            cover: true,
            execSummary: true,
            scurveTrans: true,
            transmission: true,
            scurveSubs: true,
            substations: true,
            permits: true,
            clsdAction: true
        };
        const sections = {
            ...rawSec,
            scurveTrans: rawSec.scurveTrans !== undefined ? Boolean(rawSec.scurveTrans) : Boolean(rawSec.quarterly ?? true),
            scurveSubs: rawSec.scurveSubs !== undefined ? Boolean(rawSec.scurveSubs) : Boolean(rawSec.quarterly ?? true)
        };

        const ds = buildExecutiveDataset(yearVal, quarterKey);
        const pptx = new window.PptxGenJS();
        pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 inches
        pptx.author = presenterText;
        pptx.company = 'การไฟฟ้าส่วนภูมิภาค (PEA)';
        pptx.subject = `${deckTitle} (${ds.periodTitle})`;
        pptx.title = `${deckTitle} - ${ds.periodTitle}`;

        // Plan slide sequence first so page numbers (X / Total) are 100% accurate
        const transPages = [];
        const TRANS_PER_SLIDE = 8;
        if (sections.transmission) {
            if (ds.trans.items.length === 0) {
                transPages.push([]);
            } else {
                for (let i = 0; i < ds.trans.items.length; i += TRANS_PER_SLIDE) {
                    transPages.push(ds.trans.items.slice(i, i + TRANS_PER_SLIDE));
                }
            }
        }

        const transSCurveSlideCount = sections.scurveTrans ? Math.max(1, ds.trans.items.length) : 0;
        const subsSCurveSlideCount = sections.scurveSubs ? Math.max(1, ds.subs.items.length) : 0;

        const totalContentSlides =
            (sections.cover ? 1 : 0) +
            (sections.execSummary ? 1 : 0) +
            transSCurveSlideCount +
            transPages.length +
            subsSCurveSlideCount +
            (sections.substations ? 1 : 0) +
            (sections.permits ? 1 : 0) +
            (sections.clsdAction ? 1 : 0);

        let slideNo = 0;
        const nextSlideNo = () => (++slideNo);
        const periodPillText = `${ds.yearLabel} • ${ds.quarterDef.shortLabel}`;

        // ======================================================================
        // SLIDE 1: EXECUTIVE COVER SLIDE
        // ======================================================================
        if (sections.cover) {
            slideNo++;
            const s1 = pptx.addSlide();
            s1.addImage({ data: renderCoverBackdropPng(), x: 0, y: 0, w: 13.333, h: 7.5 });

            // Organization Gold Pill
            s1.addShape(pptx.ShapeType.roundRect, {
                x: 0.72, y: 0.72, w: 5.45, h: 0.38,
                rectRadius: 0.18,
                fill: { color: 'FFFFFF', transparency: 86 },
                line: { color: 'FBBF24', width: 1 }
            });
            s1.addText('⚡ EXECUTIVE BRIEFING  •  การไฟฟ้าส่วนภูมิภาค (PEA กฟก.3)', {
                x: 0.80, y: 0.72, w: 5.30, h: 0.38,
                fontFace: FONT_THAI, fontSize: 10.5, bold: true, color: 'FDE047',
                valign: 'middle'
            });

            // Main Presentation Title
            s1.addText(deckTitle, {
                x: 0.72, y: 1.35, w: 11.6, h: 1.45,
                fontFace: FONT_THAI, fontSize: 28, bold: true, color: 'FFFFFF',
                valign: 'top', lineSpacingMultiple: 1.15
            });

            // Selected Year & Quarter Scope Highlight Box
            s1.addShape(pptx.ShapeType.roundRect, {
                x: 0.72, y: 2.98, w: 7.65, h: 0.62,
                rectRadius: 0.14,
                fill: { color: 'F59E0B', transparency: 12 },
                line: { color: 'FDE047', width: 1.2 }
            });
            s1.addText(`ขอบเขตข้อมูลนำเสนอ:  ${ds.yearLabel}  |  ${ds.quarterDef.fullLabel}`, {
                x: 0.90, y: 2.98, w: 7.35, h: 0.62,
                fontFace: FONT_THAI, fontSize: 14, bold: true, color: '1E1B4B',
                valign: 'middle'
            });

            // 4 Hero KPI Glass Cards on Cover
            const coverCards = [
                {
                    label: 'งานก่อสร้างสายส่ง 115 kV',
                    val: `${ds.trans.count} โครงการ`,
                    sub: `รวม ${fmtNum(ds.trans.totalKm)} วงจร-กม. • เฉลี่ย ${fmtPct(ds.trans.avgProg, 1)}`,
                    accent: 'C084FC'
                },
                {
                    label: 'สถานีไฟฟ้ากำลังดำเนินการ',
                    val: `${ds.subs.count} แห่ง`,
                    sub: `เสร็จ ${ds.subs.completed} แห่ง • ภาพรวม ${ds.subs.macroCompleted}/${ds.subs.macroTotal} สถานี`,
                    accent: '38BDF8'
                },
                {
                    label: 'งานขออนุญาตพื้นที่ก่อสร้าง',
                    val: `${ds.permits.approved} / ${ds.permits.count} งาน`,
                    sub: `อนุมัติแล้ว ${fmtPct(ds.permits.approvalRate, 0)} • รอผล ${ds.permits.pending + ds.permits.revising} งาน`,
                    accent: 'FBBF24'
                },
                {
                    label: 'สถานะปิดงานบัญชี SAP (CLSD)',
                    val: ds.clsd.total > 0 ? `${ds.clsd.closed} / ${ds.clsd.total} งาน` : `${ds.totalPortfolioCompleted} งานสร้างเสร็จ`,
                    sub: ds.clsd.total > 0 ? `ปิด CLSD แล้ว ${fmtPct(ds.clsd.closeRate, 0)} • รอปิด ${ds.clsd.pending} งาน` : 'พร้อมติดตามตรวจปิดงานบัญชี SAP',
                    accent: '34D399'
                }
            ];

            coverCards.forEach((c, idx) => {
                const cx = 0.72 + idx * 3.02;
                const cy = 4.32;
                s1.addShape(pptx.ShapeType.roundRect, {
                    x: cx, y: cy, w: 2.84, h: 1.68,
                    rectRadius: 0.14,
                    fill: { color: 'FFFFFF', transparency: 88 },
                    line: { color: c.accent, width: 1.2 }
                });
                s1.addShape(pptx.ShapeType.rect, {
                    x: cx + 0.18, y: cy + 0.18, w: 0.45, h: 0.06,
                    fill: { color: c.accent }, line: { color: c.accent, width: 0 }
                });
                s1.addText(c.label, {
                    x: cx + 0.18, y: cy + 0.30, w: 2.48, h: 0.32,
                    fontFace: FONT_THAI, fontSize: 10.5, bold: true, color: 'E2E8F0'
                });
                s1.addText(c.val, {
                    x: cx + 0.18, y: cy + 0.64, w: 2.48, h: 0.48,
                    fontFace: FONT_THAI, fontSize: 20, bold: true, color: 'FFFFFF'
                });
                s1.addText(c.sub, {
                    x: cx + 0.18, y: cy + 1.16, w: 2.48, h: 0.40,
                    fontFace: FONT_THAI, fontSize: 9.2, color: 'CBD5E1'
                });
            });

            // Footer Presenter Info
            s1.addText(`หน่วยงานนำเสนอ: ${presenterText}`, {
                x: 0.72, y: 6.46, w: 8.8, h: 0.32,
                fontFace: FONT_THAI, fontSize: 10.5, bold: true, color: 'F8FAFC'
            });
            s1.addText(`ข้อมูลซิงค์ล่าสุดจากระบบ PCTS Cloud ณ ${ds.lastUpdatedText}`, {
                x: 0.72, y: 6.78, w: 8.8, h: 0.28,
                fontFace: FONT_THAI, fontSize: 9.5, color: 'CBD5E1'
            });
        }

        // ======================================================================
        // SLIDE 2: EXECUTIVE SUMMARY & 4D KPI INTELLIGENCE
        // ======================================================================
        if (sections.execSummary) {
            slideNo++;
            const s2 = pptx.addSlide();
            addExecutiveSlideChrome(pptx, s2, {
                tag: '01 • EXECUTIVE SUMMARY',
                title: 'บทสรุปผู้บริหารและดัชนีชี้วัดความสำเร็จหลัก 4 มิติ',
                subtitle: 'ภาพรวมความก้าวหน้าพอร์ตงานก่อสร้างสายส่ง 115 kV, สถานีไฟฟ้า, การขออนุญาต และการปิดงานบัญชี SAP',
                periodText: periodPillText,
                lastUpdated: ds.lastUpdatedText
            }, slideNo, totalContentSlides);

            // Top 4 Bento KPI Cards
            const qDeltaTxt = ds.selectedQObj
                ? `ผลงานเพิ่มใน ${ds.selectedQObj.key}: +${fmtPct(ds.selectedQObj.gainPct, 1)}`
                : (ds.bestQuarter && ds.bestQuarter.gainPct > 0 ? `ไตรมาสเด่น ${ds.bestQuarter.key}: +${fmtPct(ds.bestQuarter.gainPct, 1)}` : `เสร็จแล้ว ${ds.trans.completed} สายส่ง`);

            const kpis = [
                {
                    title: 'งานสายส่ง 115 kV',
                    main: `${ds.trans.count} งาน (${fmtPct(ds.trans.avgProg, 1)})`,
                    sub1: `ระยะทางรวม ${fmtNum(ds.trans.totalKm)} วงจร-กม.`,
                    sub2: qDeltaTxt,
                    color: '742C81', bg: 'FAF5FF'
                },
                {
                    title: 'งานก่อสร้างสถานีไฟฟ้า',
                    main: `${ds.subs.count} แห่ง (${fmtPct(ds.subs.avgProg, 1)})`,
                    sub1: `แล้วเสร็จ ${ds.subs.completed} • กำลังก่อสร้าง ${ds.subs.inProgress} แห่ง`,
                    sub2: `ภาพรวมแผน 30 สถานี: เสร็จ ${ds.subs.macroCompleted}/${ds.subs.macroTotal} แห่ง`,
                    color: '0284C7', bg: 'F0F9FF'
                },
                {
                    title: 'งานขออนุญาตก่อสร้าง',
                    main: `${ds.permits.approved} / ${ds.permits.count} รายการ`,
                    sub1: `ได้รับอนุญาตแล้ว ${fmtPct(ds.permits.approvalRate, 1)}`,
                    sub2: `รอพิจารณา ${ds.permits.pending} • แก้ไขปรับแบบ ${ds.permits.revising} งาน`,
                    color: 'D97706', bg: 'FFFBEB'
                },
                {
                    title: 'ปิดงานบัญชี SAP (CLSD)',
                    main: ds.clsd.total > 0 ? `${ds.clsd.closed} / ${ds.clsd.total} โครงการ` : `${ds.totalPortfolioCompleted} งานสร้างเสร็จ`,
                    sub1: ds.clsd.total > 0 ? `ปิด CLSD F4 สำเร็จ ${fmtPct(ds.clsd.closeRate, 1)}` : 'โครงการก่อสร้างแล้วเสร็จ 100%',
                    sub2: ds.clsd.total > 0 ? `อยู่ระหว่างโอนงบ/คืนพัสดุ/ตรวจ ${ds.clsd.pending} งาน` : 'พร้อมนำเข้ารายงาน ZPSR018 เพื่อปิดบัญชี',
                    color: '059669', bg: 'ECFDF5'
                }
            ];

            kpis.forEach((k, i) => {
                const kx = 0.45 + i * 3.14;
                const ky = 0.94;
                s2.addShape(pptx.ShapeType.roundRect, {
                    x: kx, y: ky, w: 2.98, h: 1.46,
                    rectRadius: 0.12,
                    fill: { color: 'FFFFFF' },
                    line: { color: 'E2E8F0', width: 1 }
                });
                s2.addShape(pptx.ShapeType.rect, {
                    x: kx, y: ky, w: 2.98, h: 0.07,
                    fill: { color: k.color }, line: { color: k.color, width: 0 }
                });
                s2.addText(k.title, {
                    x: kx + 0.15, y: ky + 0.13, w: 2.68, h: 0.26,
                    fontFace: FONT_THAI, fontSize: 10, bold: true, color: k.color
                });
                s2.addText(k.main, {
                    x: kx + 0.15, y: ky + 0.40, w: 2.68, h: 0.42,
                    fontFace: FONT_THAI, fontSize: 16.5, bold: true, color: '0F172A'
                });
                s2.addText(`${k.sub1}\n${k.sub2}`, {
                    x: kx + 0.15, y: ky + 0.85, w: 2.68, h: 0.52,
                    fontFace: FONT_THAI, fontSize: 8.8, color: '475569', lineSpacingMultiple: 1.15
                });
            });

            // Left Visual Chart: Donut + 5-Dimension Readiness Gauges
            s2.addImage({
                data: renderPortfolioHealthChartPng(ds),
                x: 0.45, y: 2.55, w: 6.35, h: 4.42
            });

            // Right Panel: Editable Strategic Takeaways Card
            s2.addShape(pptx.ShapeType.roundRect, {
                x: 6.96, y: 2.55, w: 5.92, h: 4.42,
                rectRadius: 0.14,
                fill: { color: 'FFFFFF' },
                line: { color: 'CBD5E1', width: 1 }
            });
            s2.addShape(pptx.ShapeType.roundRect, {
                x: 6.96, y: 2.55, w: 5.92, h: 0.48,
                rectRadius: 0.10,
                fill: { color: '4A1554' },
                line: { color: '4A1554', width: 0 }
            });
            s2.addText('💡 บทสรุปสาระสำคัญสำหรับผู้บริหาร (Executive Key Takeaways)', {
                x: 7.12, y: 2.55, w: 5.60, h: 0.48,
                fontFace: FONT_THAI, fontSize: 12, bold: true, color: 'FDE047', valign: 'middle'
            });

            const focusNames = ds.activeFocusProjects.slice(0, 3).map(f => `${f.name} (${fmtPct(f.progress, 1)})`).join(', ');
            const topWaitAuth = ds.permits.byAuthority.filter(a => (a.pending + a.revising) > 0).slice(0, 2).map(a => `${a.authority} (${a.pending + a.revising} งาน)`).join(', ');

            const takeaways = [
                {
                    badge: 'ภาพรวมพอร์ต',
                    bColor: '742C81',
                    text: `โครงการที่ติดตามในช่วงนี้รวม ${ds.totalPortfolioProjects} โครงการ ดำเนินการก่อสร้างแล้วเสร็จ 100% จำนวน ${ds.totalPortfolioCompleted} โครงการ ความก้าวหน้าเฉลี่ยรวมอยู่ที่ ${fmtPct(ds.overallHealthPct, 1)}`
                },
                {
                    badge: ds.selectedQObj ? `ผลงาน ${ds.selectedQObj.key}` : 'โมเมนตัมรายไตรมาส',
                    bColor: '0284C7',
                    text: ds.selectedQObj
                        ? `ใน ${ds.selectedQObj.fullLabel} สายส่ง 115 kV มีความก้าวหน้าเพิ่มขึ้นเฉลี่ย +${fmtPct(ds.selectedQObj.gainPct, 1)} (เทียบเท่า ${fmtNum(ds.selectedQObj.kmDelivered)} วงจร-กม.) ส่งผลให้สะสม ณ สิ้นไตรมาสอยู่ที่ ${fmtPct(ds.selectedQObj.cumPct, 1)}`
                        : (ds.bestQuarter && ds.bestQuarter.gainPct > 0
                            ? `ไตรมาสที่เร่งรัดผลงานได้โดดเด่นที่สุดคือ ${ds.bestQuarter.fullLabel} (+${fmtPct(ds.bestQuarter.gainPct, 1)} เทียบเท่า ${fmtNum(ds.bestQuarter.kmDelivered)} วงจร-กม.)`
                            : `งานสายส่ง 115 kV ระยะทางรวม ${fmtNum(ds.trans.totalKm)} วงจร-กม. มีความก้าวหน้าเฉลี่ย ${fmtPct(ds.trans.avgProg, 1)}`)
                },
                {
                    badge: 'โครงการเร่งรัดหลัก',
                    bColor: 'D97706',
                    text: focusNames
                        ? `โครงการสำคัญที่อยู่ระหว่างเร่งรัดก่อสร้าง: ${focusNames}`
                        : 'โครงการหลักในขอบเขตที่เลือกดำเนินการก่อสร้างแล้วเสร็จครบตามแผน'
                },
                {
                    badge: 'การขออนุญาตพื้นที่',
                    bColor: ds.permits.revising > 0 ? 'E11D48' : '059669',
                    text: `ได้รับอนุญาตแล้ว ${ds.permits.approved}/${ds.permits.count} งาน (${fmtPct(ds.permits.approvalRate, 0)})${topWaitAuth ? ` • หน่วยงานที่ต้องประสานเร่งรัด: ${topWaitAuth}` : ''}${ds.permits.overSla > 0 ? ` (เกิน SLA 45 วัน ${ds.permits.overSla} งาน)` : ''}`
                },
                {
                    badge: 'ปิดงานบัญชี SAP',
                    bColor: '059669',
                    text: ds.clsd.total > 0
                        ? `ปิดงานบัญชี CLSD F4 สำเร็จแล้ว ${ds.clsd.closed} จาก ${ds.clsd.total} โครงการ (${fmtPct(ds.clsd.closeRate, 0)}) อยู่ระหว่างโอนงบ/คืนพัสดุ/รอตรวจ ${ds.clsd.pending} โครงการ`
                        : `มีงานก่อสร้างแล้วเสร็จ ${ds.totalPortfolioCompleted} โครงการ พร้อมเชื่อมโยงรายงาน SAP ZPSR018 เพื่อติดตามการปิดบัญชี`
                }
            ];

            let ty = 3.16;
            takeaways.forEach(tk => {
                s2.addShape(pptx.ShapeType.roundRect, {
                    x: 7.12, y: ty + 0.03, w: 1.32, h: 0.28,
                    rectRadius: 0.08,
                    fill: { color: tk.bColor }, line: { color: tk.bColor, width: 0 }
                });
                s2.addText(tk.badge, {
                    x: 7.12, y: ty + 0.03, w: 1.32, h: 0.28,
                    fontFace: FONT_THAI, fontSize: 8.5, bold: true, color: 'FFFFFF',
                    align: 'center', valign: 'middle'
                });
                s2.addText(tk.text, {
                    x: 8.54, y: ty - 0.02, w: 4.20, h: 0.66,
                    fontFace: FONT_THAI, fontSize: 9.3, color: '1E293B',
                    valign: 'top', lineSpacingMultiple: 1.12
                });
                ty += 0.75;
            });
        }

        // ======================================================================
        // SECTION 3A: INDIVIDUAL PROJECT S-CURVE SLIDES — 115 kV TRANSMISSION LINES ONLY
        // (1 dedicated slide per Transmission project in selected year; NEVER mixed with Substations)
        // ======================================================================
        if (sections.scurveTrans) {
            addIndividualProjectSCurveSlides(pptx, ds.trans.items, 'transmission', ds, nextSlideNo, totalContentSlides, periodPillText);
        }

        // ======================================================================
        // SECTION 3B: 115 kV TRANSMISSION LINES SUMMARY & TABLE (PAGINATED CLEANLY)
        // ======================================================================
        transPages.forEach((pageItems, pIdx) => {
            slideNo++;
            const s4 = pptx.addSlide();
            const pageSuffix = transPages.length > 1 ? ` (แผ่นที่ ${pIdx + 1}/${transPages.length})` : '';
            addExecutiveSlideChrome(pptx, s4, {
                tag: '03 • TRANSMISSION 115 kV',
                title: `สถานะงานก่อสร้างระบบสายส่ง 115 kV เชิงลึก${pageSuffix}`,
                subtitle: `รวม ${ds.trans.count} โครงการ • ระยะทางรวม ${fmtNum(ds.trans.totalKm)} วงจร-กม. • แล้วเสร็จ ${ds.trans.completed} งาน • อยู่ระหว่างก่อสร้าง ${ds.trans.inProgress} งาน`,
                periodText: periodPillText,
                lastUpdated: ds.lastUpdatedText
            }, slideNo, totalContentSlides);

            // Left Visual Chart
            s4.addImage({
                data: renderTransmissionChartPng(ds),
                x: 0.45, y: 0.94, w: 5.45, h: 6.02
            });

            // Right Native Editable Table
            const gainColHeader = ds.quarterKey === 'all' ? 'เพิ่มในปีนี้' : `เพิ่มใน ${ds.quarterKey}`;
            const progColHeader = ds.quarterKey === 'all' ? '% สะสม' : `สะสมสิ้น ${ds.quarterKey}`;

            const tblRows = [[
                { text: '#', options: { bold: true, color: 'FFFFFF', fill: { color: '4A1554' }, align: 'center' } },
                { text: 'ชื่องานสายส่ง 115 kV / แผนงาน', options: { bold: true, color: 'FFFFFF', fill: { color: '4A1554' }, align: 'left' } },
                { text: 'ผู้ก่อสร้าง', options: { bold: true, color: 'FFFFFF', fill: { color: '4A1554' }, align: 'center' } },
                { text: 'วงจร-กม.', options: { bold: true, color: 'FFFFFF', fill: { color: '4A1554' }, align: 'right' } },
                { text: gainColHeader, options: { bold: true, color: 'FFFFFF', fill: { color: '4A1554' }, align: 'right' } },
                { text: progColHeader, options: { bold: true, color: 'FFFFFF', fill: { color: '4A1554' }, align: 'right' } },
                { text: 'สถานะ', options: { bold: true, color: 'FFFFFF', fill: { color: '4A1554' }, align: 'center' } }
            ]];

            if (pageItems.length === 0) {
                tblRows.push([
                    { text: '-', options: { colspan: 7, align: 'center', color: '64748B', fill: { color: 'FFFFFF' } } }
                ]);
            } else {
                pageItems.forEach((it, rIdx) => {
                    const rowBg = rIdx % 2 === 0 ? 'FFFFFF' : 'F8FAFC';
                    const isDone = it.periodProgress >= 100 || it.liveStatus === 'แล้วเสร็จ';
                    const stTxt = isDone ? 'แล้วเสร็จ' : (it.periodProgress > 0 ? 'กำลังก่อสร้าง' : (it.liveStatus || 'เตรียมงาน'));
                    const stFill = isDone ? 'DCFCE7' : (it.periodProgress > 0 ? 'F3E8FF' : 'FEF3C7');
                    const stColor = isDone ? '166534' : (it.periodProgress > 0 ? '6B21A8' : '92400E');

                    tblRows.push([
                        { text: String(it.no), options: { align: 'center', fill: { color: rowBg }, color: '475569' } },
                        { text: `${cleanOneLine(it.name, 62)}\n(${it.project})`, options: { align: 'left', fill: { color: rowBg }, color: '0F172A', bold: true } },
                        { text: cleanOneLine(it.builder, 18), options: { align: 'center', fill: { color: rowBg }, color: '334155' } },
                        { text: fmtNum(it.circuitKm), options: { align: 'right', fill: { color: rowBg }, color: '334155' } },
                        { text: it.selectedGain > 0 ? `+${fmtPct(it.selectedGain, 1)}` : '-', options: { align: 'right', fill: { color: rowBg }, color: it.selectedGain > 0 ? 'B45309' : '94A3B8', bold: it.selectedGain > 0 } },
                        { text: fmtPct(it.periodProgress, 1), options: { align: 'right', fill: { color: rowBg }, color: isDone ? '047857' : '581C87', bold: true } },
                        { text: stTxt, options: { align: 'center', fill: { color: stFill }, color: stColor, bold: true } }
                    ]);
                });
            }

            // Summary Footer Row
            tblRows.push([
                { text: 'รวม / เฉลี่ยทั้งพอร์ตสายส่ง 115 kV', options: { colspan: 3, bold: true, align: 'right', fill: { color: 'F1F5F9' }, color: '1E1B4B' } },
                { text: fmtNum(ds.trans.totalKm), options: { bold: true, align: 'right', fill: { color: 'F1F5F9' }, color: '1E1B4B' } },
                { text: ds.selectedQObj ? `+${fmtPct(ds.selectedQObj.gainPct, 1)}` : '-', options: { bold: true, align: 'right', fill: { color: 'F1F5F9' }, color: 'B45309' } },
                { text: fmtPct(ds.trans.avgProg, 1), options: { bold: true, align: 'right', fill: { color: 'F1F5F9' }, color: '742C81' } },
                { text: `เสร็จ ${ds.trans.completed}/${ds.trans.count}`, options: { bold: true, align: 'center', fill: { color: 'F1F5F9' }, color: '047857' } }
            ]);

            s4.addTable(tblRows, {
                x: 6.04, y: 0.94, w: 6.84,
                colW: [0.38, 2.52, 0.86, 0.72, 0.78, 0.78, 0.80],
                fontFace: FONT_THAI,
                fontSize: 8.5,
                valign: 'middle',
                border: { type: 'solid', pt: 0.5, color: 'E2E8F0' },
                margin: [3, 4, 3, 4]
            });
        });

        // ======================================================================
        // SECTION 4A: INDIVIDUAL PROJECT S-CURVE SLIDES — SUBSTATIONS ONLY
        // (1 dedicated slide per Substation project in selected year; NEVER mixed with Transmission)
        // ======================================================================
        if (sections.scurveSubs) {
            addIndividualProjectSCurveSlides(pptx, ds.subs.items, 'substation', ds, nextSlideNo, totalContentSlides, periodPillText);
        }

        // ======================================================================
        // SECTION 4B: 30-STATION MACRO PORTFOLIO & ACTIVE SUBSTATIONS
        // ======================================================================
        if (sections.substations) {
            slideNo++;
            const s5 = pptx.addSlide();
            addExecutiveSlideChrome(pptx, s5, {
                tag: '04 • SUBSTATIONS PORTFOLIO',
                title: `แผนงานภาพรวม ${ds.subs.macroTotal} สถานีไฟฟ้า และสถานีไฟฟ้ากำลังก่อสร้าง`,
                subtitle: `ภาพรวมแผนงานจ่ายไฟแล้ว ${ds.subs.macroCompleted}/${ds.subs.macroTotal} แห่ง • สถานีที่ดำเนินการในขอบเขตปีนี้ ${ds.subs.count} แห่ง (เฉลี่ย ${fmtPct(ds.subs.avgProg, 1)})`,
                periodText: periodPillText,
                lastUpdated: ds.lastUpdatedText
            }, slideNo, totalContentSlides);

            // Left Dual Infographic Chart
            s5.addImage({
                data: renderSubstationsChartPng(ds),
                x: 0.45, y: 0.94, w: 5.45, h: 6.02
            });

            // Right Top 3 Macro Summary Pills
            const subBadges = [
                { label: 'เป้าหมายแผนงานรวม', val: `${ds.subs.macroTotal} สถานี`, c: '742C81', bg: 'FAF5FF' },
                { label: 'ก่อสร้างแล้วเสร็จสะสม', val: `${ds.subs.macroCompleted} สถานี`, c: '059669', bg: 'ECFDF5' },
                { label: 'กำลังก่อสร้าง / รอจัดจ้าง', val: `${ds.subs.macroInProgress} / ${ds.subs.macroProcuring} สถานี`, c: '0284C7', bg: 'F0F9FF' }
            ];
            subBadges.forEach((b, idx) => {
                const bx = 6.04 + idx * 2.31;
                s5.addShape(pptx.ShapeType.roundRect, {
                    x: bx, y: 0.94, w: 2.21, h: 0.78,
                    rectRadius: 0.10,
                    fill: { color: b.bg },
                    line: { color: b.c, width: 1 }
                });
                s5.addText(b.label, {
                    x: bx + 0.12, y: 1.00, w: 1.97, h: 0.24,
                    fontFace: FONT_THAI, fontSize: 8.8, bold: true, color: '475569'
                });
                s5.addText(b.val, {
                    x: bx + 0.12, y: 1.25, w: 1.97, h: 0.38,
                    fontFace: FONT_THAI, fontSize: 14, bold: true, color: b.c
                });
            });

            // Right Editable Table of Active Substations
            const subRows = [[
                { text: 'สถานีไฟฟ้า / แผนงาน', options: { bold: true, color: 'FFFFFF', fill: { color: '0369A1' }, align: 'left' } },
                { text: 'ผู้รับจ้าง / สัญญา', options: { bold: true, color: 'FFFFFF', fill: { color: '0369A1' }, align: 'left' } },
                { text: '% สะสม', options: { bold: true, color: 'FFFFFF', fill: { color: '0369A1' }, align: 'right' } },
                { text: 'ผลการดำเนินงานสำคัญ / สถานะปัจจุบัน', options: { bold: true, color: 'FFFFFF', fill: { color: '0369A1' }, align: 'left' } }
            ]];

            const shownSubs = ds.subs.items.slice(0, 7);
            if (!shownSubs.length) {
                subRows.push([{ text: 'ไม่มีสถานีไฟฟ้าที่อยู่ระหว่างดำเนินการในปีที่เลือก', options: { colspan: 4, align: 'center', color: '64748B', fill: { color: 'FFFFFF' } } }]);
            } else {
                shownSubs.forEach((st, idx) => {
                    const bg = idx % 2 === 0 ? 'FFFFFF' : 'F8FAFC';
                    const isDone = st.progress >= 100 || st.liveStatus === 'แล้วเสร็จ';
                    const planNote = st.qPlannedPct !== null ? `\n(แผนสิ้น ${ds.quarterKey === 'all' ? 'ปี' : ds.quarterKey}: ${fmtPct(st.qPlannedPct, 1)})` : '';
                    subRows.push([
                        { text: `${st.name}\n[${st.project}]`, options: { bold: true, fill: { color: bg }, color: '0F172A' } },
                        { text: `${cleanOneLine(st.contractor, 34)}\nสัญญา: ${st.contract}`, options: { fill: { color: bg }, color: '334155' } },
                        { text: `${fmtPct(st.progress, 1)}${planNote}`, options: { bold: true, align: 'right', fill: { color: isDone ? 'DCFCE7' : 'E0F2FE' }, color: isDone ? '166534' : '0369A1' } },
                        { text: cleanOneLine(st.statusText, 95), options: { fill: { color: bg }, color: '334155' } }
                    ]);
                });
            }

            s5.addTable(subRows, {
                x: 6.04, y: 1.84, w: 6.84,
                colW: [1.72, 1.78, 0.92, 2.42],
                fontFace: FONT_THAI,
                fontSize: 8.4,
                valign: 'middle',
                border: { type: 'solid', pt: 0.5, color: 'E2E8F0' },
                margin: [4, 5, 4, 5]
            });
        }

        // ======================================================================
        // SLIDE 6: CONSTRUCTION PERMITS & EXTERNAL AUTHORITY SLA
        // ======================================================================
        if (sections.permits) {
            slideNo++;
            const s6 = pptx.addSlide();
            addExecutiveSlideChrome(pptx, s6, {
                tag: '05 • PERMITS & REGULATORY',
                title: 'สถานะงานขออนุญาตก่อสร้างและการประสานหน่วยงานภายนอก',
                subtitle: `ทั้งหมด ${ds.permits.count} รายการ • ได้รับอนุญาตแล้ว ${ds.permits.approved} งาน (${fmtPct(ds.permits.approvalRate, 1)}) • รอพิจารณา ${ds.permits.pending} งาน • แก้ไขปรับแบบ ${ds.permits.revising} งาน`,
                periodText: periodPillText,
                lastUpdated: ds.lastUpdatedText
            }, slideNo, totalContentSlides);

            // Left Donut + Authority Bar Chart
            s6.addImage({
                data: renderPermitsChartPng(ds),
                x: 0.45, y: 0.94, w: 5.38, h: 6.02
            });

            // Right Priority Watchlist Table (Revising & Pending first, then Approved)
            const sortedPermits = ds.permits.items.slice().sort((a, b) => {
                const rank = (g) => (g === 'revising' ? 0 : (g === 'pending' ? 1 : 2));
                return rank(a.statusGroup) - rank(b.statusGroup) || (b.slaDays || 0) - (a.slaDays || 0);
            }).slice(0, 9);

            const permRows = [[
                { text: 'โครงการ / จุดขออนุญาต', options: { bold: true, color: 'FFFFFF', fill: { color: 'B45309' }, align: 'left' } },
                { text: 'หน่วยงานอนุญาต', options: { bold: true, color: 'FFFFFF', fill: { color: 'B45309' }, align: 'left' } },
                { text: 'สถานะ / SLA', options: { bold: true, color: 'FFFFFF', fill: { color: 'B45309' }, align: 'center' } },
                { text: 'รายละเอียดการติดตามล่าสุด', options: { bold: true, color: 'FFFFFF', fill: { color: 'B45309' }, align: 'left' } }
            ]];

            sortedPermits.forEach((pm, idx) => {
                const bg = idx % 2 === 0 ? 'FFFFFF' : 'F8FAFC';
                const isOk = pm.statusGroup === 'approved';
                const isRev = pm.statusGroup === 'revising';
                const stBg = isOk ? 'DCFCE7' : (isRev ? 'FEE2E2' : 'FEF3C7');
                const stCol = isOk ? '166534' : (isRev ? '991B1B' : '92400E');
                const slaNote = pm.slaDays !== null ? `\n(รอผล ${pm.slaDays} วัน)` : '';

                permRows.push([
                    { text: `${cleanOneLine(pm.projectName, 44)}\n• ${cleanOneLine(pm.permitDetail, 46)}`, options: { bold: true, fill: { color: bg }, color: '0F172A' } },
                    { text: cleanOneLine(pm.authority, 28), options: { fill: { color: bg }, color: '334155' } },
                    { text: `${pm.statusLabel}${slaNote}`, options: { bold: true, align: 'center', fill: { color: stBg }, color: stCol } },
                    { text: cleanOneLine(pm.statusText, 78), options: { fill: { color: bg }, color: '334155' } }
                ]);
            });

            s6.addTable(permRows, {
                x: 5.98, y: 0.94, w: 6.90,
                colW: [2.15, 1.35, 1.15, 2.25],
                fontFace: FONT_THAI,
                fontSize: 8.1,
                valign: 'middle',
                border: { type: 'solid', pt: 0.5, color: 'E2E8F0' },
                margin: [3, 4, 3, 4]
            });
        }

        // ======================================================================
        // SLIDE 7: SAP CLSD CLOSING & EXECUTIVE ACTION PLAN
        // ======================================================================
        if (sections.clsdAction) {
            slideNo++;
            const s7 = pptx.addSlide();
            addExecutiveSlideChrome(pptx, s7, {
                tag: '06 • SAP CLSD & ACTION PLAN',
                title: 'สถานะการปิดงานบัญชี SAP (CLSD) และข้อเสนอเพื่อโปรดพิจารณา',
                subtitle: 'สรุปความก้าวหน้าการเคลียร์งบประมาณ/พัสดุ ZPSR018 และแนวทางเร่งรัดงานสำคัญในระยะถัดไป',
                periodText: periodPillText,
                lastUpdated: ds.lastUpdatedText
            }, slideNo, totalContentSlides);

            // Left Top: CLSD 5-Stage Pipeline Chart
            s7.addImage({
                data: renderClsdPipelineChartPng(ds),
                x: 0.45, y: 0.94, w: 6.08, h: 3.04
            });

            // Left Bottom: CLSD Project Status Table
            const clsdRows = [[
                { text: 'รหัส WBS / โครงการปิดงาน SAP', options: { bold: true, color: 'FFFFFF', fill: { color: '047857' }, align: 'left' } },
                { text: 'แผนปิดงาน', options: { bold: true, color: 'FFFFFF', fill: { color: '047857' }, align: 'center' } },
                { text: 'สถานะการดำเนินงาน', options: { bold: true, color: 'FFFFFF', fill: { color: '047857' }, align: 'center' } }
            ]];

            const shownClsd = ds.clsd.items.slice(0, 5);
            if (!shownClsd.length) {
                clsdRows.push([
                    { text: 'ยังไม่มีรายการนำเข้า ZPSR018 ในปีที่เลือก (สามารถอัปโหลด PDF ZPSR018 ในเมนูสถานะปิดงาน SAP)', options: { colspan: 3, align: 'center', color: '64748B', fill: { color: 'FFFFFF' } } }
                ]);
            } else {
                shownClsd.forEach((cp, idx) => {
                    const bg = idx % 2 === 0 ? 'FFFFFF' : 'F8FAFC';
                    clsdRows.push([
                        { text: `${cleanOneLine(cp.name, 48)}\n(${cp.wbs})`, options: { bold: true, fill: { color: bg }, color: '0F172A' } },
                        { text: cp.targetMonth || '-', options: { align: 'center', fill: { color: bg }, color: '334155' } },
                        { text: cp.shortLabel || cp.statusLabel, options: { bold: true, align: 'center', fill: { color: cp.isClosed ? 'DCFCE7' : 'FEF3C7' }, color: cp.isClosed ? '166534' : '92400E' } }
                    ]);
                });
            }

            s7.addTable(clsdRows, {
                x: 0.45, y: 4.10, w: 6.08,
                colW: [3.28, 1.15, 1.65],
                fontFace: FONT_THAI,
                fontSize: 8.3,
                valign: 'middle',
                border: { type: 'solid', pt: 0.5, color: 'E2E8F0' },
                margin: [3, 5, 3, 5]
            });

            // Right Column: 3 Structured Executive Action Plan Cards
            const pendingPermitsList = ds.permits.items.filter(p => p.statusGroup !== 'approved').slice(0, 3)
                .map(p => `• ${cleanOneLine(p.projectName, 36)} (${p.authority}: ${p.statusLabel})`).join('\n');
            const activeConstList = ds.activeFocusProjects.slice(0, 3)
                .map(f => `• [${f.type}] ${cleanOneLine(f.name, 42)} — ก้าวหน้า ${fmtPct(f.progress, 1)}`).join('\n');
            const pendingClsdList = ds.clsd.items.filter(c => !c.isClosed).slice(0, 3)
                .map(c => `• ${cleanOneLine(c.name, 40)} — ${c.shortLabel}`).join('\n');

            const actionBoxes = [
                {
                    hdr: '1. แผนเร่งรัดงานก่อสร้างสายส่ง 115 kV และสถานีไฟฟ้า',
                    color: '742C81', bg: 'FAF5FF',
                    body: activeConstList || '• โครงการหลักในขอบเขตที่เลือกดำเนินการก่อสร้างแล้วเสร็จตามเป้าหมาย เตรียมส่งมอบและทดสอบระบบ'
                },
                {
                    hdr: '2. การประสานงานเร่งรัดหนังสืออนุญาตหน่วยงานภายนอก',
                    color: 'D97706', bg: 'FFFBEB',
                    body: pendingPermitsList || '• งานขออนุญาตในขอบเขตที่เลือกได้รับอนุมัติครบถ้วนแล้ว'
                },
                {
                    hdr: '3. การเร่งรัดโอนงบประมาณ / คืนพัสดุ เพื่อปิดงานบัญชี SAP (CLSD)',
                    color: '059669', bg: 'ECFDF5',
                    body: pendingClsdList || `• ปิดบัญชี SAP CLSD F4 สำเร็จแล้ว ${ds.clsd.closed} โครงการ และติดตามนำเข้ารายงาน ZPSR018 ของโครงการที่เพิ่งก่อสร้างเสร็จ 100%`
                }
            ];

            let ay = 0.94;
            actionBoxes.forEach(ab => {
                s7.addShape(pptx.ShapeType.roundRect, {
                    x: 6.72, y: ay, w: 6.16, h: 1.92,
                    rectRadius: 0.12,
                    fill: { color: 'FFFFFF' },
                    line: { color: 'CBD5E1', width: 1 }
                });
                s7.addShape(pptx.ShapeType.roundRect, {
                    x: 6.72, y: ay, w: 6.16, h: 0.40,
                    rectRadius: 0.08,
                    fill: { color: ab.color },
                    line: { color: ab.color, width: 0 }
                });
                s7.addText(ab.hdr, {
                    x: 6.88, y: ay, w: 5.86, h: 0.40,
                    fontFace: FONT_THAI, fontSize: 10.8, bold: true, color: 'FFFFFF', valign: 'middle'
                });
                s7.addText(ab.body, {
                    x: 6.88, y: ay + 0.48, w: 5.86, h: 1.34,
                    fontFace: FONT_THAI, fontSize: 9.4, color: '1E293B',
                    valign: 'top', lineSpacingMultiple: 1.22
                });
                ay += 2.05;
            });
        }

        const yrSlug = ds.isAllYears ? 'AllYears' : String(ds.yearInt);
        const qSlug = ds.quarterKey === 'all' ? 'FullYear_Q1-Q4' : ds.quarterKey;
        const fileName = `PCTS_Executive_Presentation_${yrSlug}_${qSlug}.pptx`;

        await pptx.writeFile({ fileName });

        return { fileName, slideCount: slideNo, dataset: ds };
    }

    // ==========================================================================
    // 4. INTERACTIVE EXECUTIVE PPT STUDIO MODAL UI
    // ==========================================================================
    function ensureModal() {
        let backdrop = document.getElementById('pctsExecPptxModal');
        if (backdrop) return backdrop;

        backdrop = document.createElement('div');
        backdrop.id = 'pctsExecPptxModal';
        backdrop.className = 'pcts-pro-backdrop';
        backdrop.style.zIndex = '10140';
        backdrop.innerHTML = `
            <div class="pcts-pro-dialog wide exec-pptx-dialog" onclick="event.stopPropagation()">
                <div class="pcts-pro-hdr exec-pptx-hdr">
                    <div class="pcts-pro-hdr-title">
                        <div class="exec-pptx-hdr-icon"><i class="fa-solid fa-person-chalkboard"></i></div>
                        <div>
                            <h3>สร้างสไลด์นำเสนอผู้บริหาร (Executive PowerPoint .pptx)</h3>
                            <p>ออกแบบกราฟความละเอียดสูงและบทสรุปอัจฉริยะ 16:9 Widescreen แยกรายไตรมาส (Q1–Q4) และรายปี แก้ไขข้อความต่อใน PowerPoint ได้ทันที</p>
                        </div>
                    </div>
                    <button type="button" class="pcts-pro-close" onclick="window.PCTSExecutivePPTX.closeModal()">&times;</button>
                </div>

                <div class="pcts-pro-body">
                    <!-- Step 1: Year & Quarter Scope -->
                    <div class="exec-pptx-scope-grid">
                        <div class="pcts-pro-field" style="margin-bottom:0;">
                            <label for="execPptxYearSelect"><i class="fa-solid fa-calendar-days" style="color:#742C81;"></i> 1. เลือกปีงบประมาณ / ปี พ.ศ.</label>
                            <select id="execPptxYearSelect"></select>
                        </div>
                        <div class="pcts-pro-field" style="margin-bottom:0;">
                            <label><i class="fa-solid fa-chart-column" style="color:#D97706;"></i> 2. เลือกไตรมาสที่ต้องการสรุปนำเสนอ</label>
                            <div class="exec-pptx-quarter-pills" id="execPptxQuarterPills">
                                <button type="button" class="exec-q-pill active" data-q="all">ทั้งปี (Q1–Q4)</button>
                                <button type="button" class="exec-q-pill" data-q="Q1">Q1 <small>ม.ค.–มี.ค.</small></button>
                                <button type="button" class="exec-q-pill" data-q="Q2">Q2 <small>เม.ย.–มิ.ย.</small></button>
                                <button type="button" class="exec-q-pill" data-q="Q3">Q3 <small>ก.ค.–ก.ย.</small></button>
                                <button type="button" class="exec-q-pill" data-q="Q4">Q4 <small>ต.ค.–ธ.ค.</small></button>
                            </div>
                        </div>
                    </div>

                    <!-- Live Instant Executive KPI Preview -->
                    <div class="exec-pptx-preview-card" id="execPptxLivePreview"></div>

                    <!-- Step 2: Custom Presentation Heading -->
                    <div class="pcts-pro-grid-2" style="margin-top:12px;">
                        <div class="pcts-pro-field" style="margin-bottom:0;">
                            <label for="execPptxDeckTitle">หัวข้อสไลด์หน้าปก (ปรับแก้ได้)</label>
                            <input type="text" id="execPptxDeckTitle" value="รายงานสรุปความก้าวหน้างานก่อสร้างระบบสายส่ง 115 kV และสถานีไฟฟ้า">
                        </div>
                        <div class="pcts-pro-field" style="margin-bottom:0;">
                            <label for="execPptxPresenter">หน่วยงาน / ผู้นำเสนอ</label>
                            <input type="text" id="execPptxPresenter" value="แผนกจัดการงานก่อสร้างระบบส่งและสถานีไฟฟ้า (ผจส.กรย.ฝวบ.กฟก.3)">
                        </div>
                    </div>

                    <!-- Step 3: Slide Deck Composition Checkboxes -->
                    <div class="exec-pptx-slides-box">
                        <div class="exec-pptx-slides-hdr">
                            <span><i class="fa-solid fa-layer-group" style="color:#742C81;"></i> โครงสร้างชุดสไลด์มาตรฐานผู้บริหาร (16:9 Widescreen — แยก S-Curve รายโครงการ)</span>
                            <small id="execPptxSlideCountHint">รวมสไลด์อัตโนมัติ</small>
                        </div>
                        <div class="exec-pptx-slides-grid">
                            <label class="exec-slide-chk"><input type="checkbox" id="chkPptCover" checked> <span><strong>1. ปกผู้บริหาร (Executive Cover)</strong><small>สรุป 4 KPI หลักบนหน้าปกโทนม่วง-ทอง กฟภ.</small></span></label>
                            <label class="exec-slide-chk"><input type="checkbox" id="chkPptSummary" checked> <span><strong>2. บทสรุปผู้บริหาร &amp; ดัชนี 4 มิติ</strong><small>กราฟสุขภาพพอร์ตงาน + บทสรุปอัจฉริยะ 5 ประเด็น</small></span></label>
                            <label class="exec-slide-chk"><input type="checkbox" id="chkPptSCurveTrans" checked> <span><strong>3. กราฟ S-Curve แยกรายโครงการ: สายส่ง 115 kV</strong><small id="hintSCurveTrans">แยกกราฟ 1 สไลด์ต่อ 1 โครงการสายส่งของปีที่เลือก (ไม่รวมปนสถานี)</small></span></label>
                            <label class="exec-slide-chk"><input type="checkbox" id="chkPptTrans" checked> <span><strong>4. สรุปภาพรวมงานสายส่ง 115 kV เชิงลึก</strong><small>กราฟเปรียบเทียบความก้าวหน้ารายสายส่ง + ตารางแก้ไขได้</small></span></label>
                            <label class="exec-slide-chk"><input type="checkbox" id="chkPptSCurveSubs" checked> <span><strong>5. กราฟ S-Curve แยกรายโครงการ: สถานีไฟฟ้า</strong><small id="hintSCurveSubs">แยกกราฟ 1 สไลด์ต่อ 1 โครงการสถานีไฟฟ้าของปีที่เลือก (ไม่รวมปนสายส่ง)</small></span></label>
                            <label class="exec-slide-chk"><input type="checkbox" id="chkPptSubs" checked> <span><strong>6. แผนงาน 30 สถานี &amp; ตารางสถานีกำลังก่อสร้าง</strong><small>กราฟแยกตามแผนงานลงทุน + ตารางสถานีกำลังดำเนินการ</small></span></label>
                            <label class="exec-slide-chk"><input type="checkbox" id="chkPptPermits" checked> <span><strong>7. งานขออนุญาตก่อสร้าง &amp; SLA หน่วยงาน</strong><small>กราฟแยกตามหน่วยงานอนุญาต + ตารางงานเร่งรัด</small></span></label>
                            <label class="exec-slide-chk"><input type="checkbox" id="chkPptClsd" checked> <span><strong>8. ปิดงานบัญชี SAP (CLSD) &amp; ข้อเสนอพิจารณา</strong><small>กราฟไปป์ไลน์ปิดงาน 5 ขั้นตอน + แผนเร่งรัด 3 ด้าน</small></span></label>
                        </div>
                    </div>
                </div>

                <div class="pcts-pro-ftr">
                    <span style="font-size:11.5px;color:#64748b;"><i class="fa-solid fa-circle-check" style="color:#10b981;"></i> รองรับ Microsoft PowerPoint, Google Slides และ Keynote</span>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;">
                        <button type="button" class="pcts-pro-btn pcts-pro-btn-secondary" onclick="window.PCTSExecutivePPTX.closeModal()">ยกเลิก</button>
                        <button type="button" class="pcts-pro-btn exec-pptx-generate-btn" id="btnConfirmGeneratePptx">
                            <i class="fa-solid fa-file-powerpoint"></i> ดาวน์โหลดสไลด์ผู้บริหาร (.pptx)
                        </button>
                    </div>
                </div>
            </div>
        `;

        backdrop.addEventListener('click', () => closeModal());
        document.body.appendChild(backdrop);

        backdrop.querySelector('#execPptxYearSelect').addEventListener('change', (e) => {
            state.selectedYear = e.target.value;
            refreshModalPreview();
        });

        backdrop.querySelectorAll('#execPptxQuarterPills .exec-q-pill').forEach(btn => {
            btn.addEventListener('click', () => {
                state.selectedQuarter = btn.getAttribute('data-q') || 'all';
                backdrop.querySelectorAll('#execPptxQuarterPills .exec-q-pill').forEach(b => {
                    b.classList.toggle('active', b === btn);
                });
                refreshModalPreview();
            });
        });

        backdrop.querySelectorAll('.exec-slide-chk input[type="checkbox"]').forEach(chk => {
            chk.addEventListener('change', refreshSlideCountHint);
        });

        backdrop.querySelector('#btnConfirmGeneratePptx').addEventListener('click', handleGenerateFromModal);
        return backdrop;
    }

    function readCheckedSections() {
        const g = (id) => Boolean(document.getElementById(id)?.checked);
        return {
            cover: g('chkPptCover'),
            execSummary: g('chkPptSummary'),
            scurveTrans: g('chkPptSCurveTrans'),
            transmission: g('chkPptTrans'),
            scurveSubs: g('chkPptSCurveSubs'),
            substations: g('chkPptSubs'),
            permits: g('chkPptPermits'),
            clsdAction: g('chkPptClsd')
        };
    }

    function refreshSlideCountHint() {
        const hint = document.getElementById('execPptxSlideCountHint');
        if (!hint) return;
        const sec = readCheckedSections();
        const ds = buildExecutiveDataset(state.selectedYear, state.selectedQuarter);
        const scTransSlides = sec.scurveTrans ? Math.max(1, ds.trans.items.length) : 0;
        const scSubsSlides = sec.scurveSubs ? Math.max(1, ds.subs.items.length) : 0;
        const transSlides = sec.transmission ? Math.max(1, Math.ceil(ds.trans.items.length / 8)) : 0;

        const hintTransEl = document.getElementById('hintSCurveTrans');
        if (hintTransEl) {
            hintTransEl.textContent = `แยกกราฟทีละโครงการ เฉพาะสายส่งปีนี้ (${ds.trans.items.length} โครงการ = ${Math.max(1, ds.trans.items.length)} สไลด์)`;
        }
        const hintSubsEl = document.getElementById('hintSCurveSubs');
        if (hintSubsEl) {
            hintSubsEl.textContent = `แยกกราฟทีละโครงการ เฉพาะสถานีไฟฟ้าปีนี้ (${ds.subs.items.length} แห่ง = ${Math.max(1, ds.subs.items.length)} สไลด์)`;
        }

        const cnt =
            (sec.cover ? 1 : 0) +
            (sec.execSummary ? 1 : 0) +
            scTransSlides +
            transSlides +
            scSubsSlides +
            (sec.substations ? 1 : 0) +
            (sec.permits ? 1 : 0) +
            (sec.clsdAction ? 1 : 0);
        hint.textContent = `รวม ${cnt} สไลด์ (S-Curve สายส่ง ${scTransSlides} + สถานี ${scSubsSlides})`;
    }

    function refreshModalPreview() {
        const box = document.getElementById('execPptxLivePreview');
        if (!box) return;
        const ds = buildExecutiveDataset(state.selectedYear, state.selectedQuarter);
        const qGainMetric = ds.selectedQObj
            ? `<div class="exec-prev-kpi highlight"><span>ผลงานเพิ่มใน ${escHtml(ds.selectedQObj.key)}</span><strong>+${fmtPct(ds.selectedQObj.gainPct, 1)}</strong><small>สะสมสิ้น ${escHtml(ds.selectedQObj.key)}: ${fmtPct(ds.selectedQObj.cumPct, 1)}</small></div>`
            : `<div class="exec-prev-kpi highlight"><span>ความก้าวหน้าพอร์ตรวม</span><strong>${fmtPct(ds.overallHealthPct, 1)}</strong><small>เสร็จแล้ว ${ds.totalPortfolioCompleted}/${ds.totalPortfolioProjects} โครงการ</small></div>`;

        box.innerHTML = `
            <div class="exec-prev-top">
                <span><i class="fa-solid fa-wand-magic-sparkles"></i> พรีวิวข้อมูลจริงที่จะสรุปลงสไลด์: <strong>${escHtml(ds.periodTitle)}</strong></span>
                <span class="exec-prev-sync-tag">อัปเดตล่าสุด ${escHtml(ds.lastUpdatedText)}</span>
            </div>
            <div class="exec-prev-grid">
                ${qGainMetric}
                <div class="exec-prev-kpi"><span>สายส่ง 115 kV</span><strong>${ds.trans.count} โครงการ</strong><small>เฉลี่ย ${fmtPct(ds.trans.avgProg, 1)} • ${fmtNum(ds.trans.totalKm)} กม.</small></div>
                <div class="exec-prev-kpi"><span>สถานีไฟฟ้า</span><strong>${ds.subs.count} แห่ง</strong><small>เสร็จ ${ds.subs.completed} • ภาพรวม ${ds.subs.macroCompleted}/${ds.subs.macroTotal}</small></div>
                <div class="exec-prev-kpi"><span>ขออนุญาต / ปิดงาน SAP</span><strong>${ds.permits.approved}/${ds.permits.count} • ${ds.clsd.closed}/${ds.clsd.total}</strong><small>อนุมัติ ${fmtPct(ds.permits.approvalRate, 0)} • CLSD ${ds.clsd.closed} งาน</small></div>
            </div>
        `;
        refreshSlideCountHint();
    }

    function openModal() {
        const backdrop = ensureModal();
        const curYear = new Date().getFullYear() + 543;
        const dashYear = (window.psctmDashboard && typeof window.psctmDashboard.getState === 'function')
            ? window.psctmDashboard.getState()?.selectedYear
            : (window.currentYearFilter || String(curYear));

        const years = getAvailableYears();
        const sel = backdrop.querySelector('#execPptxYearSelect');
        let optsHtml = '';
        years.forEach(yr => {
            const tag = yr === curYear ? ' (ปีปัจจุบัน)' : (yr === curYear + 1 ? ' (แผนปีถัดไป)' : '');
            optsHtml += `<option value="${yr}">ปี พ.ศ. ${yr}${tag}</option>`;
        });
        optsHtml += `<option value="all">ทุกปีโครงการ (ภาพรวมสะสมทั้งหมด)</option>`;
        sel.innerHTML = optsHtml;

        if (dashYear && (dashYear === 'all' || years.includes(parseInt(dashYear, 10)))) {
            state.selectedYear = String(dashYear);
        } else {
            state.selectedYear = String(curYear);
        }
        sel.value = state.selectedYear;

        refreshModalPreview();
        backdrop.classList.add('open');

        // Pre-warm PptxGenJS library immediately on modal open so clicking Download is near-instant!
        if (typeof window.ensurePptxGen === 'function') {
            window.ensurePptxGen().catch(() => { });
        }
    }

    function closeModal() {
        document.getElementById('pctsExecPptxModal')?.classList.remove('open');
    }

    async function handleGenerateFromModal() {
        const sec = readCheckedSections();
        if (!Object.values(sec).some(Boolean)) {
            toast('กรุณาเลือกอย่างน้อย 1 สไลด์เพื่อสร้างไฟล์นำเสนอ', 'warning');
            return;
        }
        const btn = document.getElementById('btnConfirmGeneratePptx');
        const origHtml = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังวาดกราฟและสร้างไฟล์ .pptx...';
        }
        try {
            const deckTitle = document.getElementById('execPptxDeckTitle')?.value || '';
            const presenter = document.getElementById('execPptxPresenter')?.value || '';
            const res = await generateExecutivePptx({
                year: state.selectedYear,
                quarter: state.selectedQuarter,
                deckTitle,
                presenter,
                sections: sec
            });
            closeModal();
            toast(`📊 สร้างสไลด์ผู้บริหาร "${res.fileName}" (${res.slideCount} สไลด์) เรียบร้อยแล้ว!`);
        } catch (err) {
            console.error('[ExecutivePPTX] Generation error:', err);
            toast('สร้างไฟล์ PPTX ไม่สำเร็จ: ' + (err?.message || err), 'error');
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = origHtml;
            }
        }
    }

    window.PCTSExecutivePPTX = {
        openModal,
        closeModal,
        generate: generateExecutivePptx,
        previewDataset: buildExecutiveDataset,
        renderProjectSCurvePng: renderSingleProjectSCurvePng
    };
})();
