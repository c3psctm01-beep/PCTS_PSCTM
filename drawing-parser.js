/**
 * ==============================================================================
 * PCTS (PEA Construction Tracking System)
 * Module: drawing-parser.js - High-Accuracy AI Transmission Line 115 kV Drawing Reader
 * - Multi-Page Batch Vision (4 pages/request -> cuts API calls from 12-24 down to 3!)
 * - Multi-Model Automatic Fallback (Gemini 3 Flash / 3.5 Flash-Lite / 3.6 / 3.8)
 * - Uncapped JSON Output with Controlled Thinking Budget (prevents MAX_TOKENS cutoffs)
 * - Gap-Targeted 2x Zoomed Single-Page Recovery + Backup Custom Gemini API Key UI
 * ==============================================================================
 */

(function () {
    'use strict';

    const BATCH_PAGE_SIZE = 4;
    const DRAWING_API_KEY_STORAGE = 'pcts_drawing_backup_gemini_key';

    const GEMINI_VISION_MODELS = [
        'gemini-3-flash-preview',
        'gemini-3.5-flash-lite',
        'gemini-3.1-flash-lite-preview',
        'gemini-flash-lite-latest',
        'gemini-3.6-flash',
        'gemini-3.5-flash',
        'gemini-3.8-flash'
    ];

    const state = {
        file: null,
        pdfDoc: null,
        totalPages: 0,
        isAnalyzing: false,
        cancelRequested: false,
        preferredModelIdx: 0,
        lastUsedModel: '',
        lastErrorMsg: '',
        quotaExhausted: false,
        drawingNo: '',
        startLat: null,
        startLng: null,
        endLat: null,
        endLng: null,
        pageReports: [],    // [{ sheetNo, pageRole, foundCount, legendTotal, status, errorMsg, rawResult }]
        extractedPoles: []  // [{ towerNo, poleType, poleSpec, foundationType, spanMeters, sheetNo, notes, isGapFilled }]
    };

    function escHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function normalizePoleNo(raw) {
        const s = String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
        const m = s.match(/^[PT]?(\d+)([A-Z]?)$/);
        if (m) {
            const num = parseInt(m[1], 10);
            const suffix = m[2] || '';
            return `P${num < 10 ? '0' + num : num}${suffix}`;
        }
        return s || 'P01';
    }

    function poleSortKey(towerNo) {
        const m = String(towerNo || '').toUpperCase().match(/(\d+)([A-Z]?)/);
        if (!m) return [999999, String(towerNo || '')];
        return [parseInt(m[1], 10), m[2] || ''];
    }

    function inferPoleSpec(poleType, rawSpec) {
        const s = String(rawSpec || '').trim();
        const pt = String(poleType || '').toUpperCase();
        if (pt.includes('(MP)') || /\bMP\b/.test(pt) || pt.includes('MONO')) {
            return (s && s.toLowerCase().includes('mono')) ? s : 'Monopole 20 ม.';
        }
        if (s && s !== '-') return s;
        return 'คอร. 22 ม.';
    }

    function canUploadDrawingRole() {
        const effRole = String(window.currentRole || window.authenticatedRole || 'viewer').toLowerCase();
        return effRole === 'admin' || effRole === 'editor';
    }

    function isLikelyValidGeminiKeyFormat(key) {
        return /^AIza[0-9A-Za-z_-]{28,}$/.test(String(key || '').trim());
    }

    function isInvalidApiKeyError(msg) {
        const m = String(msg || '').toLowerCase();
        return m.includes('api key not valid') || m.includes('api_key_invalid') || m.includes('pass a valid api key') || m.includes('invalid api key');
    }

    function getCustomGeminiApiKey() {
        // Clean up any non-AIza junk in legacy geminiApiKey
        const legacy = String(localStorage.getItem('geminiApiKey') || '').trim();
        if (legacy && !isLikelyValidGeminiKeyFormat(legacy)) {
            localStorage.removeItem('geminiApiKey');
        }
        const saved = String(localStorage.getItem(DRAWING_API_KEY_STORAGE) || '').trim();
        if (saved && !isLikelyValidGeminiKeyFormat(saved)) {
            localStorage.removeItem(DRAWING_API_KEY_STORAGE);
            return '';
        }
        return saved;
    }

    function isQuotaOrRateLimitError(msg) {
        const m = String(msg || '').toLowerCase();
        return m.includes('429') || m.includes('quota') || m.includes('rate limit') || m.includes('resource_exhausted') || m.includes('exceeded');
    }

    function syncDrawingApiKeyUI() {
        const badge = document.getElementById('drawingApiKeyStatusBadge');
        const input = document.getElementById('drawingCustomApiKeyInput');
        const saved = getCustomGeminiApiKey();
        if (input && document.activeElement !== input) {
            input.value = saved;
        }
        if (badge) {
            if (saved) {
                const masked = `${saved.slice(0, 6)}...${saved.slice(-4)}`;
                badge.innerHTML = `<i class="fa-solid fa-circle-check" style="color: #059669;"></i> <span style="color:#065f46;">ใช้ Gemini API Key สำรองส่วนตัว (${escHtml(masked)}) • สลับกลับระบบกลางอัตโนมัติหาก Key ขัดข้อง</span>`;
            } else {
                badge.innerHTML = `<i class="fa-solid fa-bolt" style="color: #2563eb;"></i> โหมด AI ระบบกลางประหยัดโควตา (อ่านแบบชุดละ ${BATCH_PAGE_SIZE} หน้า + สลับโมเดลสำรองอัตโนมัติ)`;
            }
        }
    }

    window.toggleDrawingApiKeyBox = function (forceOpen) {
        const box = document.getElementById('drawingApiKeyConfigBox');
        if (!box) return;
        const willShow = (typeof forceOpen === 'boolean') ? forceOpen : (box.style.display === 'none');
        box.style.display = willShow ? 'block' : 'none';
        if (willShow) {
            syncDrawingApiKeyUI();
            const input = document.getElementById('drawingCustomApiKeyInput');
            if (input) input.focus();
        }
    };

    window.saveDrawingCustomApiKey = function () {
        const input = document.getElementById('drawingCustomApiKeyInput');
        const val = String(input?.value || '').trim();
        if (!isLikelyValidGeminiKeyFormat(val)) {
            alert('รูปแบบ Gemini API Key ไม่ถูกต้อง (ต้องขึ้นต้นด้วย AIza... และมีความยาวประมาณ 39 ตัวอักษรจาก Google AI Studio)');
            return;
        }
        localStorage.setItem(DRAWING_API_KEY_STORAGE, val);
        state.quotaExhausted = false;
        state.preferredModelIdx = 0;
        syncDrawingApiKeyUI();
        const box = document.getElementById('drawingApiKeyConfigBox');
        if (box) box.style.display = 'none';
        renderDrawingErrorBanner();
        if (typeof Toastify === 'function') {
            Toastify({
                text: '🔑 บันทึก Gemini API Key สำรองเรียบร้อย พร้อมวิเคราะห์แบบได้ทันที',
                duration: 3200,
                style: { background: 'linear-gradient(135deg, #10B981, #059669)', borderRadius: '8px' }
            }).showToast();
        }
    };

    window.clearDrawingCustomApiKey = function () {
        localStorage.removeItem(DRAWING_API_KEY_STORAGE);
        localStorage.removeItem('geminiApiKey');
        const input = document.getElementById('drawingCustomApiKeyInput');
        if (input) input.value = '';
        state.preferredModelIdx = 0;
        state.lastErrorMsg = '';
        state.quotaExhausted = false;
        syncDrawingApiKeyUI();
        renderDrawingErrorBanner();
        const box = document.getElementById('drawingApiKeyConfigBox');
        if (box) box.style.display = 'none';
    };

    /**
     * ตรวจหาเบอร์เสาที่ขาดหายไปในช่วง 1..max (เช่น P01..P73 ขาด P42..P54)
     */
    function detectMissingPoleNumbers(poles) {
        if (!Array.isArray(poles) || poles.length < 2) return [];
        const nums = new Set();
        let maxNum = 0;
        let minNum = Infinity;
        poles.forEach(pt => {
            const m = String(pt.towerNo || '').toUpperCase().match(/^P(\d+)$/);
            if (m) {
                const n = parseInt(m[1], 10);
                // Ignore existing-line high numbers like P277..P289
                if (n > 0 && n <= 220) {
                    nums.add(n);
                    if (n > maxNum) maxNum = n;
                    if (n < minNum) minNum = n;
                }
            }
        });
        if (maxNum <= 1 || minNum === Infinity) return [];
        const startFrom = minNum <= 3 ? 1 : minNum;
        const missing = [];
        for (let n = startFrom; n <= maxNum; n++) {
            if (!nums.has(n)) {
                missing.push(normalizePoleNo(`P${n}`));
            }
        }
        return missing;
    }

    /**
     * เปิด Modal อัปโหลดแบบก่อสร้างสายส่ง 115 kV
     */
    window.openDrawingUploadModal = function () {
        if (!canUploadDrawingRole()) {
            alert('สิทธิ์ Viewer ไม่สามารถอัปโหลดแบบสายส่งได้ (เฉพาะ Editor และ Admin เท่านั้น)');
            return;
        }
        const p = window.currentProjectViewData;
        if (!p) {
            alert('กรุณาเปิดหน้ารายละเอียดโครงการสายส่งก่อนใช้งาน');
            return;
        }
        const modal = document.getElementById('drawingUploadModal');
        if (!modal) return;

        state.cancelRequested = false;
        state.lastErrorMsg = '';
        state.quotaExhausted = false;
        const titleEl = document.getElementById('drawingModalProjName');
        if (titleEl) titleEl.textContent = p.name || '';

        const fileInput = document.getElementById('drawingFileInput');
        if (fileInput) fileInput.value = '';
        state.file = null;
        state.pdfDoc = null;
        state.totalPages = 0;
        state.extractedPoles = [];
        state.pageReports = [];
        state.drawingNo = '';
        state.startLat = null;
        state.startLng = null;
        state.endLat = null;
        state.endLng = null;

        syncDrawingApiKeyUI();

        const fileInfo = document.getElementById('drawingFileInfoBox');
        if (fileInfo) fileInfo.style.display = 'none';
        const progressBox = document.getElementById('drawingProgressBox');
        if (progressBox) progressBox.style.display = 'none';
        const errBanner = document.getElementById('drawingErrorBanner');
        if (errBanner) errBanner.style.display = 'none';
        const resultBox = document.getElementById('drawingResultSection');
        if (resultBox) resultBox.style.display = 'none';
        const analyzeBtn = document.getElementById('btnStartDrawingAnalysis');
        if (analyzeBtn) {
            analyzeBtn.disabled = true;
            analyzeBtn.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> วิเคราะห์แบบด้วย AI';
        }
        const importBtn = document.getElementById('btnImportParsedTowers');
        if (importBtn) importBtn.style.display = 'none';

        modal.style.display = 'flex';
    };

    window.closeDrawingUploadModal = function () {
        state.cancelRequested = true;
        const modal = document.getElementById('drawingUploadModal');
        if (modal) modal.style.display = 'none';
    };

    window.cancelDrawingAnalysis = function () {
        state.cancelRequested = true;
        const statusTxt = document.getElementById('drawingProgressText');
        if (statusTxt) statusTxt.textContent = 'กำลังยกเลิกการวิเคราะห์...';
    };

    /**
     * เมื่อผู้ใช้เลือกไฟล์แบบ PDF หรือรูปภาพ
     */
    window.handleDrawingFileSelect = async function (evt) {
        const file = evt?.target?.files?.[0] || evt?.dataTransfer?.files?.[0];
        if (!file) return;

        const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
        const isImg = file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(file.name);
        if (!isPdf && !isImg) {
            alert('รองรับเฉพาะไฟล์ PDF (.pdf) หรือรูปภาพ (.png, .jpg, .webp) เท่านั้น');
            return;
        }

        state.file = file;
        state.pdfDoc = null;
        state.totalPages = 1;
        state.lastErrorMsg = '';
        state.quotaExhausted = false;
        renderDrawingErrorBanner();

        const fileInfo = document.getElementById('drawingFileInfoBox');
        const fileNameEl = document.getElementById('drawingFileNameLabel');
        const fileMetaEl = document.getElementById('drawingFileMetaLabel');
        const pageRangeWrap = document.getElementById('drawingPageRangeWrap');
        const startPageIn = document.getElementById('drawingStartPage');
        const endPageIn = document.getElementById('drawingEndPage');
        const analyzeBtn = document.getElementById('btnStartDrawingAnalysis');

        const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
        if (fileInfo) fileInfo.style.display = 'flex';
        if (fileNameEl) fileNameEl.textContent = file.name;
        if (fileMetaEl) fileMetaEl.textContent = `ขนาด ${sizeMb} MB • กำลังตรวจสอบจำนวนหน้า...`;
        if (analyzeBtn) {
            analyzeBtn.disabled = true;
            analyzeBtn.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> วิเคราะห์แบบด้วย AI';
        }

        if (isPdf) {
            try {
                if (typeof window.ensurePdfJs === 'function') {
                    await window.ensurePdfJs();
                }
                if (typeof window.pdfjsLib === 'undefined') {
                    throw new Error('ไม่สามารถโหลดไลบรารี PDF.js ได้');
                }
                const arrayBuf = await file.arrayBuffer();
                const loadingTask = window.pdfjsLib.getDocument({ data: arrayBuf });
                const pdf = await loadingTask.promise;
                state.pdfDoc = pdf;
                state.totalPages = pdf.numPages;

                const estBatches = Math.ceil(pdf.numPages / BATCH_PAGE_SIZE);
                if (fileMetaEl) {
                    fileMetaEl.textContent = `PDF • ${pdf.numPages} หน้า • ขนาด ${sizeMb} MB (อ่านแบบความละเอียดสูงชุดละ ${BATCH_PAGE_SIZE} หน้า = ${estBatches} รอบ)`;
                }
                if (pageRangeWrap) pageRangeWrap.style.display = 'flex';
                if (startPageIn) {
                    startPageIn.min = 1;
                    startPageIn.max = pdf.numPages;
                    startPageIn.value = 1;
                }
                if (endPageIn) {
                    endPageIn.min = 1;
                    endPageIn.max = pdf.numPages;
                    endPageIn.value = pdf.numPages;
                }
                if (analyzeBtn) analyzeBtn.disabled = false;
            } catch (err) {
                console.error('PDF load error:', err);
                if (fileMetaEl) fileMetaEl.textContent = `โหลดไฟล์ PDF ไม่สำเร็จ: ${err.message || err}`;
                alert('ไม่สามารถอ่านไฟล์ PDF ได้: ' + (err.message || ''));
            }
        } else {
            if (fileMetaEl) fileMetaEl.textContent = `รูปภาพแบบก่อสร้าง • ขนาด ${sizeMb} MB`;
            if (pageRangeWrap) pageRangeWrap.style.display = 'none';
            if (analyzeBtn) analyzeBtn.disabled = false;
        }
    };

    /**
     * แปลง 1 หน้า PDF เป็นภาพความคมชัดสูง 2200px สำหรับการส่งแบบชุด (4 หน้า/ครั้ง)
     */
    async function renderPdfPageHighResJpeg(pdf, pageNum, targetWidth = 2200, quality = 0.85) {
        const page = await pdf.getPage(pageNum);
        const unscaled = page.getViewport({ scale: 1 });
        const scale = Math.min(3.2, Math.max(1.3, targetWidth / Math.max(unscaled.width, 1)));
        const viewport = page.getViewport({ scale });

        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext('2d', { willReadFrequently: false });
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport }).promise;

        const b64 = canvas.toDataURL('image/jpeg', quality).split(',')[1];
        canvas.width = 0;
        canvas.height = 0;
        return b64;
    }

    /**
     * แปลง 1 หน้า PDF เป็นชุดภาพเต็มแผ่น + ครอปซูมซ้าย/ขวา 2× (ใช้เฉพาะตอนสแกนเจาะรายหน้าซ้ำ)
     */
    async function renderPdfPageToZoomedJpegs(pdf, pageNum) {
        const page = await pdf.getPage(pageNum);
        const unscaled = page.getViewport({ scale: 1 });
        const masterWidth = 2500;
        const scale = Math.min(3.4, Math.max(1.4, masterWidth / Math.max(unscaled.width, 1)));
        const viewport = page.getViewport({ scale });

        const master = document.createElement('canvas');
        master.width = Math.round(viewport.width);
        master.height = Math.round(viewport.height);
        const mCtx = master.getContext('2d', { willReadFrequently: false });
        mCtx.fillStyle = '#ffffff';
        mCtx.fillRect(0, 0, master.width, master.height);
        await page.render({ canvasContext: mCtx, viewport }).promise;

        const exportCrop = (sx, sy, sw, sh, maxOutW, q) => {
            const ratio = sw > maxOutW ? (maxOutW / sw) : 1;
            const c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(sw * ratio));
            c.height = Math.max(1, Math.round(sh * ratio));
            const ctx = c.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, c.width, c.height);
            ctx.drawImage(master, sx, sy, sw, sh, 0, 0, c.width, c.height);
            const b64 = c.toDataURL('image/jpeg', q).split(',')[1];
            c.width = 0;
            c.height = 0;
            return b64;
        };

        const W = master.width;
        const H = master.height;
        const images = [exportCrop(0, 0, W, H, 1900, 0.84)];
        if (W > H * 1.05) {
            const cropH = Math.round(H * 0.72);
            images.push(exportCrop(0, 0, Math.round(W * 0.56), cropH, 1600, 0.86));
            images.push(exportCrop(Math.round(W * 0.44), 0, W - Math.round(W * 0.44), cropH, 1600, 0.86));
        }
        master.width = 0;
        master.height = 0;
        return images;
    }

    function readImageFileToMultiViewJpegs(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('อ่านไฟล์รูปภาพไม่สำเร็จ'));
            reader.onload = () => {
                const img = new Image();
                img.onerror = () => reject(new Error('ไฟล์รูปภาพเสียหาย'));
                img.onload = () => {
                    const W = img.width;
                    const H = img.height;
                    const exportCrop = (sx, sy, sw, sh, maxW, q) => {
                        const r = sw > maxW ? (maxW / sw) : 1;
                        const c = document.createElement('canvas');
                        c.width = Math.max(1, Math.round(sw * r));
                        c.height = Math.max(1, Math.round(sh * r));
                        const ctx = c.getContext('2d');
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(0, 0, c.width, c.height);
                        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
                        return c.toDataURL('image/jpeg', q).split(',')[1];
                    };
                    const out = [exportCrop(0, 0, W, H, 2100, 0.85)];
                    if (W > H * 1.15 && W >= 1500) {
                        const cropH = Math.round(H * 0.72);
                        out.push(exportCrop(0, 0, Math.round(W * 0.56), cropH, 1500, 0.86));
                        out.push(exportCrop(Math.round(W * 0.44), 0, W - Math.round(W * 0.44), cropH, 1500, 0.86));
                    }
                    resolve(out);
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
    }

    /**
     * ดึงข้อความ Error จริงจาก Supabase FunctionsHttpError
     */
    async function extractInvokeErrorMessage(error, data) {
        if (data && data.error) {
            return typeof data.error === 'string' ? data.error : JSON.stringify(data.error);
        }
        if (!error) return 'เรียกใช้ Gemini Proxy ไม่สำเร็จ';
        if (error.context && typeof error.context.json === 'function') {
            try {
                const errObj = await error.context.json();
                if (errObj && errObj.error) {
                    return typeof errObj.error === 'string' ? errObj.error : JSON.stringify(errObj.error);
                }
            } catch (_) {
                if (error.context && typeof error.context.text === 'function') {
                    try {
                        const txt = await error.context.text();
                        if (txt) return txt;
                    } catch (__) { }
                }
            }
        }
        return error.message || String(error);
    }

    /**
     * แปลง JSON Text ที่ตอบกลับจาก Gemini อย่างทนทาน
     */
    function parseGeminiJsonSafe(rawText) {
        const cleaned = String(rawText || '').replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
        if (!cleaned) throw new Error('AI ตอบกลับมาเป็นข้อความว่าง');
        try {
            return JSON.parse(cleaned);
        } catch (_) {
            const firstArr = cleaned.indexOf('[');
            const firstObj = cleaned.indexOf('{');
            if (firstArr !== -1 && (firstObj === -1 || firstArr < firstObj)) {
                const mArr = cleaned.match(/\[[\s\S]*\]/);
                if (mArr) return JSON.parse(mArr[0]);
            }
            const mObj = cleaned.match(/\{[\s\S]*\}/);
            if (mObj) return JSON.parse(mObj[0]);
            throw new Error('AI ตอบกลับไม่เป็นรูปแบบ JSON ที่สมบูรณ์');
        }
    }

    /**
     * แปลงผลลัพธ์ JSON จาก AI ให้เป็นอาร์เรย์ของหน้าเสมอ รองรับทั้ง {pages:[...]}, [{pages:[...]}], [{sheetNo:...}] และ {poles:[...]}
     */
    function unwrapPagesFromParsedJson(parsed) {
        if (!parsed) return [];
        if (Array.isArray(parsed)) {
            return parsed.flatMap(item => (item && Array.isArray(item.pages)) ? item.pages : [item]).filter(Boolean);
        }
        if (Array.isArray(parsed.pages)) {
            return parsed.pages.filter(Boolean);
        }
        return [parsed];
    }

    /**
     * เรียก Gemini Vision พร้อมระบบสลับโมเดลสำรองอัตโนมัติ (เรียกผ่าน gemini-proxy ของระบบกลางเป็นหลัก
     * และหากผู้ใช้ตั้งค่า Custom API Key ไว้แต่ Key ไม่ถูกต้อง/หมดอายุ จะล้างและสลับกลับมาระบบกลางอัตโนมัติทันที)
     */
    async function invokeGeminiVisionWithModelFallback(parts, onStatusMsg) {
        const sleep = (ms) => new Promise(r => setTimeout(r, ms));
        let customKey = getCustomGeminiApiKey();

        // Build ordered model list starting from last known healthy model
        const orderedModels = [];
        for (let i = 0; i < GEMINI_VISION_MODELS.length; i++) {
            const idx = (state.preferredModelIdx + i) % GEMINI_VISION_MODELS.length;
            orderedModels.push({ model: GEMINI_VISION_MODELS[idx], idx });
        }

        const baseGenConfig = {
            temperature: 0.05,
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingBudget: 512 }
        };

        const callDirectWithKey = async (model, apiKey) => {
            let resp = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{ parts }],
                        generationConfig: baseGenConfig
                    })
                }
            );
            const firstJson = await resp.json().catch(() => ({}));
            // Only retry without thinkingConfig if 400 is NOT an invalid API key error
            if (resp.status === 400 && !isInvalidApiKeyError(firstJson?.error?.message || '')) {
                const noThinkCfg = { temperature: 0.05, responseMimeType: 'application/json' };
                resp = await fetch(
                    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
                    {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            contents: [{ parts }],
                            generationConfig: noThinkCfg
                        })
                    }
                );
                const retryJson = await resp.json().catch(() => ({}));
                if (!resp.ok) {
                    throw new Error(retryJson?.error?.message || `Gemini API Error (${resp.status})`);
                }
                return (retryJson?.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
            }
            if (!resp.ok) {
                throw new Error(firstJson?.error?.message || `Gemini API Error (${resp.status})`);
            }
            return (firstJson?.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
        };

        const callViaSupabaseProxy = async (model) => {
            if (!window.db || !window.db.functions) {
                throw new Error('ไม่พบการเชื่อมต่อ Supabase');
            }
            const { data, error } = await window.db.functions.invoke('gemini-proxy', {
                body: {
                    model,
                    contents: [{ parts }],
                    generationConfig: baseGenConfig
                }
            });
            if (error || !data || data.error) {
                const errMsg = await extractInvokeErrorMessage(error, data);
                throw new Error(errMsg);
            }
            state.lastUsedModel = data._usedModel || model;
            return (data?.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
        };

        let lastErr = null;
        let sawQuotaErr = false;

        for (let mStep = 0; mStep < orderedModels.length; mStep++) {
            if (state.cancelRequested) throw new Error('ยกเลิกการวิเคราะห์');
            const { model, idx } = orderedModels[mStep];

            try {
                let rawText = '';

                if (customKey) {
                    try {
                        rawText = await callDirectWithKey(model, customKey);
                        state.lastUsedModel = model;
                    } catch (directErr) {
                        const dMsg = String(directErr?.message || directErr);
                        if (isInvalidApiKeyError(dMsg)) {
                            console.warn('[DrawingParser] Custom Gemini API key is invalid — auto-clearing and falling back to Supabase gemini-proxy');
                            localStorage.removeItem(DRAWING_API_KEY_STORAGE);
                            localStorage.removeItem('geminiApiKey');
                            customKey = '';
                            syncDrawingApiKeyUI();
                            if (onStatusMsg) {
                                onStatusMsg('API Key สำรองไม่ถูกต้อง ➔ สลับกลับมาใช้ AI ระบบกลางอัตโนมัติ...');
                            }
                            rawText = await callViaSupabaseProxy(model);
                        } else if (isQuotaOrRateLimitError(dMsg) && window.db && window.db.functions) {
                            // Custom key hit quota -> seamlessly fall back to Supabase proxy too
                            rawText = await callViaSupabaseProxy(model);
                        } else {
                            throw directErr;
                        }
                    }
                } else {
                    rawText = await callViaSupabaseProxy(model);
                }

                const parsed = parseGeminiJsonSafe(rawText);
                state.preferredModelIdx = idx;
                state.quotaExhausted = false;
                return parsed;
            } catch (err) {
                lastErr = err;
                const msg = String(err?.message || err);
                const isQuota = isQuotaOrRateLimitError(msg);
                const isNotFound = msg.includes('404') || msg.toLowerCase().includes('no longer available') || msg.toLowerCase().includes('not found');
                const isOverloaded = msg.includes('503') || msg.includes('502') || msg.includes('504') || msg.toLowerCase().includes('high demand') || msg.toLowerCase().includes('overloaded');

                if (isQuota) sawQuotaErr = true;
                console.warn(`[DrawingParser] Model ${model} failed:`, msg);

                if (mStep < orderedModels.length - 1 && (isQuota || isNotFound || isOverloaded)) {
                    const nextModel = orderedModels[mStep + 1].model;
                    if (onStatusMsg) {
                        onStatusMsg(`โมเดล ${model} โควตาเต็ม/คิวหนาแน่น ➔ กำลังสลับไปใช้โมเดลสำรอง (${nextModel}) อัตโนมัติ...`);
                    }
                    await sleep(isOverloaded ? 1200 : 450);
                    continue;
                }

                if (mStep < orderedModels.length - 1) {
                    await sleep(1200);
                    continue;
                }
            }
        }

        if (sawQuotaErr) {
            state.quotaExhausted = true;
        }
        state.lastErrorMsg = lastErr?.message || 'ไม่สามารถเชื่อมต่อ AI Vision ได้';
        throw lastErr || new Error(state.lastErrorMsg);
    }

    /**
     * เติมเสาที่ปรากฏใน profilePoleNos แต่ตกหล่นจากอาร์เรย์ poles และกรองเสาเดิม (P277..P289) ออก
     */
    function sanitizeAndCrossFillPageResult(pgRes, fallbackSheetNo) {
        const res = pgRes && typeof pgRes === 'object' ? pgRes : {};
        res.sheetNo = String(res.sheetNo || fallbackSheetNo || '1');

        // Filter out existing transmission line high-numbered poles (e.g. P277..P289)
        const rawPoles = Array.isArray(res.poles) ? res.poles : [];
        const cleanPoles = rawPoles.filter(p => {
            if (!p || !p.towerNo) return false;
            const norm = normalizePoleNo(p.towerNo);
            const m = norm.match(/^P(\d+)/);
            if (m && parseInt(m[1], 10) > 220) return false;
            return true;
        });

        const existingSet = new Set(cleanPoles.map(x => normalizePoleNo(x.towerNo)));
        if (Array.isArray(res.profilePoleNos)) {
            res.profilePoleNos.forEach(pNo => {
                const norm = normalizePoleNo(pNo);
                const m = norm.match(/^P(\d+)/);
                if (m && parseInt(m[1], 10) <= 220 && !existingSet.has(norm)) {
                    existingSet.add(norm);
                    cleanPoles.push({
                        towerNo: norm,
                        poleType: 'SS-TG-2',
                        poleSpec: res.legendConcreteSpec || 'คอร. 22 ม.',
                        foundationType: 'F1/1',
                        spanMeters: null,
                        notes: 'พบจากแนว Profile (โปรดตรวจชนิดเสา)'
                    });
                }
            });
        }
        res.poles = cleanPoles;
        return res;
    }

    function buildPageReportFromResult(sheetNo, res) {
        const finalFound = Array.isArray(res.poles) ? res.poles.length : 0;
        const legendTotal = parseInt(res.legendTotalPoles, 10)
            || ((parseInt(res.legendConcreteCount, 10) || 0) + (parseInt(res.legendMonoCount, 10) || 0));
        let role = String(res.pageRole || '').toLowerCase();
        if (!role) {
            role = (finalFound === 0 && legendTotal === 0) ? 'other' : 'plan_profile';
        }
        const isNonPoleSheet = (role === 'key_map' || role === 'cross_section' || role === 'other') && finalFound === 0;
        const status = (!isNonPoleSheet && finalFound === 0) ? 'warn' : 'ok';

        return {
            sheetNo: Number(sheetNo),
            pageRole: role,
            foundCount: finalFound,
            legendTotal: legendTotal,
            status,
            rawResult: res
        };
    }

    /**
     * วิเคราะห์แบบ PDF ทีละชุด (เช่น ชุดละ 4 หน้า ใน 1 API Call) เพื่อประหยัดโควตา 4–8 เท่า
     */
    async function analyzePdfPageBatch(pageNums, updateProgFn) {
        const pageImages = [];
        for (const pNum of pageNums) {
            if (state.cancelRequested) return [];
            const b64 = await renderPdfPageHighResJpeg(state.pdfDoc, pNum, 2200, 0.85);
            pageImages.push({ pageNum: pNum, b64 });
        }
        if (state.cancelRequested) return [];

        const pageListLabel = pageNums.join(', ');
        const prompt = `คุณคือวิศวกรไฟฟ้าชำนาญการ การไฟฟ้าส่วนภูมิภาค (กฟภ. / PEA) ผู้เชี่ยวชาญการอ่านแบบผังก่อสร้างสายส่งระบบ 115 kV
คุณได้รับภาพแบบก่อสร้างจำนวน ${pageImages.length} หน้า (ได้แก่ หน้าที่ ${pageListLabel} ตามป้ายกำกับก่อนแต่ละภาพ)
จงสกัดข้อมูลเสาก่อสร้างใหม่ **ให้ครบทุกต้น 100% ห้ามตกหล่นแม้แต่ต้นเดียว** แยกรายหน้าในอาร์เรย์ "pages" และตอบเป็น JSON เท่านั้น:

กฎการอ่านแบบให้ครบ 100%:
1. ในแต่ละหน้า ให้ดู **แนว Profile ด้านล่างของแบบ** (เส้นกริดระดับ 90.00–105.00) ซึ่งเรียงเบอร์เสาใหม่จากซ้ายไปขวาทุกต้น (เช่น P1..P6 หรือ P42..P46) แล้วจดเบอร์เสาใหม่ทุกต้นลงใน "profilePoleNos"
2. ดู **ตารางสัญลักษณ์ (Legend)** ด้านล่างกลางแผ่น อ่านจำนวนเสาคอนกรีต (legendConcreteCount) + เสาเหล็ก Monopole (legendMonoCount) รวมเป็น "legendTotalPoles"
   - หากเป็นหน้าแผนผังสังเขป (Key Map) ให้ระบุ "pageRole": "key_map", "poles": [] และดึงพิกัดจุดเริ่มต้น/จุดสิ้นสุด Lat, Long มาด้วย
   - หากเป็นหน้ารูปตัดขวางถนน / แบบขยายรายละเอียดที่ไม่มีเสาใหม่ ให้ระบุ "pageRole": "cross_section", "legendTotalPoles": 0, "poles": []
3. ดูใน **Plan View ด้านบน** ของแต่ละหน้าเพื่ออ่านรายละเอียดเสาใหม่ทุกต้นในข้อ 1:
   - เอาเฉพาะ**เสาก่อสร้างใหม่** (เช่น P1, P2, ..., P73) **ห้ามนับเสาสายส่งเดิม** (เช่น P277..P289) หรือเสารื้อถอน (RM)
   - poleType: รหัสโครงสร้างในกรอบสี่เหลี่ยม เช่น SS-TG-2, SS-TG-5, SS-SA-2, SS-SA-4, SS-AS-4, SS-DD-4, SS-DD-3, SD-TG-4, SD-TG-1(MP), SS-LA-1(MP), SS-DD-1(MP), SS-LA-1, SS-SW-2
   - foundationType: รหัสฐานรากท้ายกรอบ เช่น F1/1, F2, F6, FM1, FM1/1
   - poleSpec: ใช้ "Monopole 20 ม." ถ้ามี (MP) หรือ 20m, นอกนั้นใช้ "คอร. 22 ม."
   - spanMeters: ตัวเลขระยะช่วงเสา (เมตร) ที่เขียนคั่นระหว่างเสา เช่น 31, 36, 70, 73
   - notes: อุปกรณ์พิเศษในกรอบหรือหมายเหตุ เช่น "A3, G7" หรือ "ติดตั้ง Air Break Switch 115 kV"
4. หากหน้านั้นมีพิกัดจุดเริ่มต้นงาน หรือพิกัดจุดสิ้นสุดงาน (Lat, Long) หรือเลขที่แบบ (เช่น RN11-A03/680028) ให้ดึงมาด้วย

ส่งคืน JSON รูปแบบนี้เท่านั้น (ต้องมีครบทั้ง ${pageImages.length} หน้า คือหน้าที่ ${pageListLabel}):
{
  "pages": [
    {
      "sheetNo": ${pageNums[0]},
      "pageRole": "key_map | plan_profile | cross_section",
      "drawingNo": "",
      "startLat": null,
      "startLng": null,
      "endLat": null,
      "endLng": null,
      "legendConcreteCount": 0,
      "legendMonoCount": 0,
      "legendTotalPoles": 0,
      "profilePoleNos": [],
      "poles": [
        {
          "towerNo": "P1",
          "poleType": "SD-TG-4",
          "poleSpec": "คอร. 22 ม.",
          "foundationType": "F1/1",
          "spanMeters": 31,
          "notes": ""
        }
      ]
    }
  ]
}`;

        const parts = [{ text: prompt }];
        pageImages.forEach(({ pageNum, b64 }) => {
            parts.push({ text: `--- ภาพแบบก่อสร้าง หน้าที่ ${pageNum} ---` });
            parts.push({ inline_data: { mime_type: 'image/jpeg', data: b64 } });
        });

        const parsed = await invokeGeminiVisionWithModelFallback(parts, updateProgFn);
        const returnedPages = unwrapPagesFromParsedJson(parsed);

        const bySheet = new Map();
        returnedPages.forEach((pg, i) => {
            if (!pg || typeof pg !== 'object') return;
            const sNo = Number(pg.sheetNo) || pageNums[i] || pageNums[0];
            bySheet.set(sNo, sanitizeAndCrossFillPageResult(pg, sNo));
        });

        const outputs = [];
        pageNums.forEach((pNum) => {
            const res = bySheet.get(pNum) || sanitizeAndCrossFillPageResult({ sheetNo: pNum, pageRole: 'other', poles: [] }, pNum);
            outputs.push({
                res,
                report: buildPageReportFromResult(pNum, res)
            });
        });
        return outputs;
    }

    /**
     * วิเคราะห์เจาะลึก 1 หน้า แบบครอปซูม 2× (ใช้สำหรับการสแกนซ้ำรายหน้า หรือกู้คืนช่วงเสาที่ขาด)
     */
    async function analyzeSinglePageZoomed(base64Images, pageNum, totalPages, extraHint = '', updateProgFn = null) {
        const hasCrops = base64Images.length > 1;
        const imageDesc = hasCrops
            ? `คุณได้รับภาพจำนวน ${base64Images.length} ภาพของแผ่นเดียวกัน (หน้าที่ ${pageNum}/${totalPages}): ภาพที่ 1 คือแบบเต็มแผ่น (ดูตาราง Legend และแนว Profile), ภาพที่ 2 คือซูมขยายด้านซ้ายของ Plan View, ภาพที่ 3 คือซูมขยายด้านขวาของ Plan View`
            : `ภาพนี้คือแบบก่อสร้างหน้าที่ ${pageNum}/${totalPages}`;

        const prompt = `คุณคือวิศวกรไฟฟ้าชำนาญการ การไฟฟ้าส่วนภูมิภาค (กฟภ. / PEA) ผู้เชี่ยวชาญการอ่านแบบผังก่อสร้างสายส่งระบบ 115 kV
${imageDesc}
${extraHint ? `\n⚠️ คำสั่งเน้นพิเศษ: ${extraHint}\n` : ''}
จงสกัดข้อมูลเสาก่อสร้างใหม่ในแผ่นนี้ให้ครบทุกต้น 100% โดยดูแนว Profile ด้านล่างเทียบกับ Plan View ด้านบน (**ห้ามนับเสาสายส่งเดิม เช่น P277..P289**) และตอบเป็น JSON รูปแบบนี้เท่านั้น:
{
  "sheetNo": ${pageNum},
  "pageRole": "key_map | plan_profile | cross_section",
  "drawingNo": "",
  "startLat": null,
  "startLng": null,
  "endLat": null,
  "endLng": null,
  "legendConcreteCount": 0,
  "legendMonoCount": 0,
  "legendTotalPoles": 0,
  "profilePoleNos": [],
  "poles": [
    {
      "towerNo": "P1",
      "poleType": "SD-TG-4",
      "poleSpec": "คอร. 22 ม.",
      "foundationType": "F1/1",
      "spanMeters": 31,
      "notes": ""
    }
  ]
}`;

        const parts = [{ text: prompt }];
        base64Images.forEach(b64 => {
            parts.push({ inline_data: { mime_type: 'image/jpeg', data: b64 } });
        });

        const raw = await invokeGeminiVisionWithModelFallback(parts, updateProgFn);
        const unwrapped = unwrapPagesFromParsedJson(raw);
        const singleObj = unwrapped[0] || {};
        const res = sanitizeAndCrossFillPageResult(singleObj, pageNum);
        return {
            res,
            report: buildPageReportFromResult(pageNum, res)
        };
    }

    /**
     * ระบุหมายเลขหน้าที่ต้องสแกนซ้ำแบบแม่นยำ เมื่อพบเบอร์เสาขาดหายในลำดับ P01..Pmax
     */
    function findCandidateSheetsForMissingPoles(pageReports, missingNos) {
        const targetSheets = new Set();
        pageReports.forEach(r => {
            if (r.status === 'error') targetSheets.add(r.sheetNo);
        });
        if (!missingNos.length) return Array.from(targetSheets).sort((a, b) => a - b);

        const missingInts = missingNos
            .map(s => (s.match(/^P(\d+)$/) ? parseInt(RegExp.$1, 10) : null))
            .filter(n => n !== null);

        // Build per-sheet min/max pole numbers
        const sheetRanges = pageReports.map(r => {
            const nums = ((r.rawResult && r.rawResult.poles) || [])
                .map(p => {
                    const m = normalizePoleNo(p.towerNo).match(/^P(\d+)$/);
                    return m ? parseInt(m[1], 10) : null;
                })
                .filter(n => n !== null && n <= 220);
            return {
                sheetNo: r.sheetNo,
                pageRole: r.pageRole,
                count: nums.length,
                min: nums.length ? Math.min(...nums) : null,
                max: nums.length ? Math.max(...nums) : null
            };
        }).sort((a, b) => a.sheetNo - b.sheetNo);

        missingInts.forEach(mNum => {
            // 1) Inside a single sheet's [min, max]
            const inside = sheetRanges.find(sr => sr.min !== null && mNum >= sr.min && mNum <= sr.max);
            if (inside) {
                targetSheets.add(inside.sheetNo);
                return;
            }
            // 2) Between two sheets with poles
            let prevWithPoles = null;
            let nextWithPoles = null;
            for (const sr of sheetRanges) {
                if (sr.max !== null && sr.max < mNum) prevWithPoles = sr;
                if (sr.min !== null && sr.min > mNum && !nextWithPoles) nextWithPoles = sr;
            }
            if (prevWithPoles && nextWithPoles) {
                let addedEmptyBetween = false;
                for (const sr of sheetRanges) {
                    if (sr.sheetNo > prevWithPoles.sheetNo && sr.sheetNo < nextWithPoles.sheetNo && sr.count === 0 && sr.pageRole !== 'key_map' && sr.pageRole !== 'cross_section') {
                        targetSheets.add(sr.sheetNo);
                        addedEmptyBetween = true;
                    }
                }
                if (!addedEmptyBetween) {
                    targetSheets.add(prevWithPoles.sheetNo);
                    targetSheets.add(nextWithPoles.sheetNo);
                }
            }
        });

        return Array.from(targetSheets).sort((a, b) => a - b);
    }

    /**
     * รวมผลเสาจากทุกหน้า ตัดซ้ำและเรียงลำดับตามหมายเลขเสาจากน้อยไปมาก
     */
    function mergeExtractedPages(pageResults) {
        const poleMap = new Map();
        let drawingNo = '';
        let startLat = null, startLng = null, endLat = null, endLng = null;

        pageResults.forEach((res) => {
            if (!res || typeof res !== 'object') return;
            if (!drawingNo && res.drawingNo) drawingNo = String(res.drawingNo).trim();
            if (startLat === null && res.startLat && !isNaN(parseFloat(res.startLat))) {
                startLat = parseFloat(res.startLat);
                startLng = parseFloat(res.startLng);
            }
            if (endLat === null && res.endLat && !isNaN(parseFloat(res.endLat))) {
                endLat = parseFloat(res.endLat);
                endLng = parseFloat(res.endLng);
            }

            const poles = Array.isArray(res.poles) ? res.poles : [];
            poles.forEach((rawPole) => {
                if (!rawPole || !rawPole.towerNo) return;
                const normNo = normalizePoleNo(rawPole.towerNo);
                const mNum = normNo.match(/^P(\d+)/);
                if (mNum && parseInt(mNum[1], 10) > 220) return;

                const pType = String(rawPole.poleType || rawPole.type || '').trim().replace(/\s+/g, ' ');
                const pSpec = inferPoleSpec(pType, rawPole.poleSpec);
                const fType = String(rawPole.foundationType || '').trim();
                const spanM = (rawPole.spanMeters !== undefined && rawPole.spanMeters !== null && rawPole.spanMeters !== '' && !isNaN(parseFloat(rawPole.spanMeters)))
                    ? parseFloat(rawPole.spanMeters)
                    : null;
                const notes = String(rawPole.notes || '').trim();
                const sheetNo = String(rawPole.sheetNo || res.sheetNo || '').trim();

                if (!poleMap.has(normNo)) {
                    poleMap.set(normNo, {
                        towerNo: normNo,
                        poleType: pType || 'SS-TG-2',
                        poleSpec: pSpec,
                        foundationType: fType,
                        spanMeters: spanM,
                        sheetNo: sheetNo,
                        notes: notes,
                        isGapFilled: Boolean(rawPole.isGapFilled)
                    });
                } else {
                    const ex = poleMap.get(normNo);
                    const exWasPlaceholder = !ex.poleType || ex.poleType === 'SS-TG-2' || ex.isGapFilled || ex.notes.includes('แนว Profile');
                    if (exWasPlaceholder && pType) {
                        ex.poleType = pType;
                        ex.isGapFilled = false;
                        if (ex.notes.includes('แนว Profile')) ex.notes = notes;
                    }
                    if (!ex.foundationType && fType) ex.foundationType = fType;
                    if (ex.spanMeters === null && spanM !== null) ex.spanMeters = spanM;
                    if (pSpec && pSpec.includes('Monopole')) ex.poleSpec = pSpec;
                    if (notes && !ex.notes.includes(notes) && !notes.includes('แนว Profile')) {
                        ex.notes = ex.notes ? `${ex.notes}; ${notes}` : notes;
                    }
                }
            });
        });

        const sorted = Array.from(poleMap.values()).sort((a, b) => {
            const ka = poleSortKey(a.towerNo);
            const kb = poleSortKey(b.towerNo);
            if (ka[0] !== kb[0]) return ka[0] - kb[0];
            return ka[1].localeCompare(kb[1]);
        });

        return { drawingNo, startLat, startLng, endLat, endLng, poles: sorted };
    }

    /**
     * แสดงแถบแจ้งเตือนชัดเจนกรณีติดโควตา 429 หรือหน้าใดเกิดข้อผิดพลาด
     */
    function renderDrawingErrorBanner() {
        const banner = document.getElementById('drawingErrorBanner');
        if (!banner) return;

        const errPages = (state.pageReports || []).filter(r => r.status === 'error');
        if (!state.quotaExhausted && errPages.length === 0 && !state.lastErrorMsg) {
            banner.style.display = 'none';
            banner.innerHTML = '';
            return;
        }

        if (errPages.length === 0 && state.extractedPoles.length > 0 && !state.quotaExhausted) {
            banner.style.display = 'none';
            return;
        }

        const errSheetsLabel = errPages.map(r => `หน้า ${r.sheetNo}`).join(', ');
        const isQuota = state.quotaExhausted || isQuotaOrRateLimitError(state.lastErrorMsg);

        banner.style.display = 'block';
        banner.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 10px;">
                <div style="flex: 1; min-width: 240px;">
                    <div style="font-weight: 700; font-size: 12.5px; color: #991b1b; margin-bottom: 3px;">
                        <i class="fa-solid fa-circle-exclamation"></i>
                        ${isQuota
                            ? 'โควตา AI ฟรีรายวันของระบบกลางเต็มชั่วคราว (Quota Exceeded 429)'
                            : `พบข้อผิดพลาดในการอ่านแบบบางหน้า (${escHtml(errSheetsLabel || 'AI Error')})`}
                    </div>
                    <div style="font-size: 11.5px; color: #7f1d1d; line-height: 1.45;">
                        ${isQuota
                            ? 'คุณสามารถกดปุ่ม <strong>"ใส่ Gemini API Key สำรอง"</strong> (สร้างฟรีจาก Google AI Studio ใน 10 วินาที) แล้วกดสแกนต่อได้ทันทีโดยไม่ต้องรอรีเซ็ตโควตารายวัน'
                            : `รายละเอียด: ${escHtml(state.lastErrorMsg || 'การเชื่อมต่อขัดข้องชั่วคราว')}`}
                        ${errSheetsLabel ? ` • หน้าที่ยังไม่ได้อ่าน: <strong>${escHtml(errSheetsLabel)}</strong>` : ''}
                    </div>
                </div>
                <div style="display: flex; gap: 6px; flex-wrap: wrap; align-items: center;">
                    <button type="button" onclick="window.toggleDrawingApiKeyBox(true)" style="background: #1d4ed8; color: #fff; border: none; padding: 5px 11px; border-radius: 6px; font-size: 11.5px; font-weight: 600; cursor: pointer; font-family: inherit;">
                        <i class="fa-solid fa-key"></i> ใส่ Gemini API Key สำรอง
                    </button>
                    ${errPages.length > 0 ? `
                    <button type="button" onclick="window.rescanAllFailedDrawingPages()" style="background: #b91c1c; color: #fff; border: none; padding: 5px 11px; border-radius: 6px; font-size: 11.5px; font-weight: 600; cursor: pointer; font-family: inherit;">
                        <i class="fa-solid fa-rotate"></i> สแกนเฉพาะหน้าที่ค้าง (${errPages.length} หน้า)
                    </button>` : ''}
                </div>
            </div>
        `;
    }

    /**
     * เริ่มกระบวนการวิเคราะห์แบบก่อสร้างด้วย AI (โหมดอ่านแบบชุดละ 4 หน้า + กู้คืนเฉพาะจุด)
     */
    window.startDrawingAiAnalysis = async function () {
        if (!state.file || state.isAnalyzing) return;

        state.isAnalyzing = true;
        state.cancelRequested = false;
        state.pageReports = [];
        state.lastErrorMsg = '';
        state.quotaExhausted = false;

        const analyzeBtn = document.getElementById('btnStartDrawingAnalysis');
        const progressBox = document.getElementById('drawingProgressBox');
        const progressBar = document.getElementById('drawingProgressBar');
        const progressText = document.getElementById('drawingProgressText');
        const resultBox = document.getElementById('drawingResultSection');
        const importBtn = document.getElementById('btnImportParsedTowers');
        renderDrawingErrorBanner();

        if (analyzeBtn) {
            analyzeBtn.disabled = true;
            analyzeBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังวิเคราะห์แบบ...';
        }
        if (progressBox) progressBox.style.display = 'block';
        if (resultBox) resultBox.style.display = 'none';
        if (importBtn) importBtn.style.display = 'none';

        const pageResults = [];

        try {
            if (state.pdfDoc) {
                const startP = Math.max(1, parseInt(document.getElementById('drawingStartPage')?.value || '1', 10));
                const endP = Math.min(state.totalPages, Math.max(startP, parseInt(document.getElementById('drawingEndPage')?.value || String(state.totalPages), 10)));
                const pages = [];
                for (let pNum = startP; pNum <= endP; pNum++) pages.push(pNum);

                const batches = [];
                for (let i = 0; i < pages.length; i += BATCH_PAGE_SIZE) {
                    batches.push(pages.slice(i, i + BATCH_PAGE_SIZE));
                }

                let donePages = 0;
                const updateProg = (msg) => {
                    const pct = pages.length > 0 ? Math.min(100, Math.round((donePages / pages.length) * 100)) : 0;
                    if (progressBar) progressBar.style.width = `${pct}%`;
                    if (progressText) progressText.textContent = msg;
                };

                updateProg(`เตรียมอ่านแบบความละเอียดสูง ${pages.length} หน้า (แบ่งเป็น ${batches.length} ชุด ประหยัดโควตา AI)...`);

                for (let bIdx = 0; bIdx < batches.length && !state.cancelRequested; bIdx++) {
                    const batchPages = batches[bIdx];
                    const rangeTxt = batchPages.length > 1
                        ? `หน้า ${batchPages[0]}–${batchPages[batchPages.length - 1]}`
                        : `หน้า ${batchPages[0]}`;

                    updateProg(`กำลังวิเคราะห์ชุดที่ ${bIdx + 1}/${batches.length} (${rangeTxt})...`);

                    try {
                        const batchOut = await analyzePdfPageBatch(batchPages, updateProg);
                        batchOut.forEach(({ res, report }) => {
                            pageResults.push(res);
                            state.pageReports.push(report);
                        });
                        donePages += batchPages.length;
                        const foundSoFar = mergeExtractedPages(pageResults).poles.length;
                        updateProg(`วิเคราะห์แล้ว ${donePages}/${pages.length} หน้า • อ่านพบเสาก่อสร้างใหม่แล้ว ${foundSoFar} ต้น`);
                    } catch (batchErr) {
                        console.warn(`[DrawingParser] Batch ${rangeTxt} error:`, batchErr);
                        // If not quota-exhausted across all models and batch had multiple pages, split into single pages
                        if (!state.quotaExhausted && batchPages.length > 1 && !state.cancelRequested) {
                            for (const pNum of batchPages) {
                                if (state.cancelRequested || state.quotaExhausted) {
                                    const errRes = { sheetNo: String(pNum), poles: [], error: state.lastErrorMsg };
                                    pageResults.push(errRes);
                                    state.pageReports.push({ sheetNo: pNum, pageRole: 'plan_profile', foundCount: 0, legendTotal: 0, status: 'error', errorMsg: state.lastErrorMsg, rawResult: errRes });
                                    donePages++;
                                    continue;
                                }
                                try {
                                    updateProg(`กำลังวิเคราะห์แยกเฉพาะหน้า ${pNum}...`);
                                    const singleOut = await analyzePdfPageBatch([pNum], updateProg);
                                    if (singleOut[0]) {
                                        pageResults.push(singleOut[0].res);
                                        state.pageReports.push(singleOut[0].report);
                                    }
                                } catch (sErr) {
                                    const errRes = { sheetNo: String(pNum), poles: [], error: sErr.message };
                                    pageResults.push(errRes);
                                    state.pageReports.push({ sheetNo: pNum, pageRole: 'plan_profile', foundCount: 0, legendTotal: 0, status: 'error', errorMsg: sErr.message, rawResult: errRes });
                                }
                                donePages++;
                            }
                        } else {
                            batchPages.forEach(pNum => {
                                const errRes = { sheetNo: String(pNum), poles: [], error: batchErr.message };
                                pageResults.push(errRes);
                                state.pageReports.push({ sheetNo: pNum, pageRole: 'plan_profile', foundCount: 0, legendTotal: 0, status: 'error', errorMsg: batchErr.message, rawResult: errRes });
                                donePages++;
                            });
                            if (state.quotaExhausted) break;
                        }
                    }
                }

                // Smart Gap-Targeted Zoom Recovery: ONLY rescan specific sheets if sequence P01..Pmax actually has a gap!
                if (!state.cancelRequested && !state.quotaExhausted) {
                    const prelimMerged = mergeExtractedPages(pageResults);
                    const prelimMissing = detectMissingPoleNumbers(prelimMerged.poles);
                    const targetSheets = findCandidateSheetsForMissingPoles(state.pageReports, prelimMissing);

                    for (const sheetNo of targetSheets) {
                        if (state.cancelRequested || state.quotaExhausted) break;
                        const hint = prelimMissing.length > 0
                            ? `พบช่วงเบอร์เสาที่ขาดหายไปในลำดับ ได้แก่ ${prelimMissing.slice(0, 20).join(', ')} กรุณาตรวจแนว Profile และภาพซูมซ้าย/ขวาของหน้านี้เพื่อเก็บเสาที่ตกหล่นให้ครบทุกต้น`
                            : '';
                        updateProg(`กำลังสแกนซูมขยาย 2× เฉพาะหน้า ${sheetNo} เพื่อเก็บรายละเอียดเสาให้ครบ 100%...`);
                        try {
                            const zoomImgs = await renderPdfPageToZoomedJpegs(state.pdfDoc, sheetNo);
                            const zoomOut = await analyzeSinglePageZoomed(zoomImgs, sheetNo, state.totalPages, hint, updateProg);
                            if (zoomOut && zoomOut.res && (zoomOut.res.poles || []).length > 0) {
                                pageResults.push(zoomOut.res);
                                const idx = state.pageReports.findIndex(r => r.sheetNo === sheetNo);
                                if (idx !== -1) {
                                    const combinedForSheet = mergeExtractedPages([state.pageReports[idx].rawResult, zoomOut.res]);
                                    zoomOut.res.poles = combinedForSheet.poles;
                                    zoomOut.report.foundCount = combinedForSheet.poles.length;
                                    zoomOut.report.status = 'ok';
                                    state.pageReports[idx] = zoomOut.report;
                                }
                            }
                        } catch (zErr) {
                            console.warn(`[DrawingParser] Zoom recovery page ${sheetNo} warning:`, zErr);
                        }
                    }
                }

                state.pageReports.sort((a, b) => a.sheetNo - b.sheetNo);
            } else {
                if (progressBar) progressBar.style.width = '35%';
                if (progressText) progressText.textContent = 'กำลังส่งภาพแบบก่อสร้างความละเอียดสูงให้ AI วิเคราะห์...';
                const imgs = await readImageFileToMultiViewJpegs(state.file);
                const singleOut = await analyzeSinglePageZoomed(imgs, 1, 1, '', (m) => {
                    if (progressText) progressText.textContent = m;
                });
                pageResults.push(singleOut.res);
                state.pageReports.push(singleOut.report);
                if (progressBar) progressBar.style.width = '100%';
            }

            const merged = mergeExtractedPages(pageResults);
            state.drawingNo = merged.drawingNo;
            state.startLat = merged.startLat;
            state.startLng = merged.startLng;
            state.endLat = merged.endLat;
            state.endLng = merged.endLng;
            state.extractedPoles = merged.poles;

            if (progressBar) progressBar.style.width = '100%';
            const errCount = state.pageReports.filter(r => r.status === 'error').length;
            if (progressText) {
                if (state.cancelRequested) {
                    progressText.textContent = `หยุดการวิเคราะห์ (รวบรวมได้ ${merged.poles.length} ต้น)`;
                } else if (errCount > 0 && merged.poles.length === 0) {
                    progressText.textContent = state.quotaExhausted
                        ? `⚠️ ไม่สามารถอ่านแบบได้เนื่องจากติดข้อจำกัดโควตา AI — กรุณาดูคำแนะนำด้านล่าง`
                        : `⚠️ เกิดข้อผิดพลาดในการเชื่อมต่อ AI — กรุณาดูรายละเอียดและปุ่มสแกนซ้ำด้านล่าง`;
                } else if (errCount > 0) {
                    progressText.textContent = `⚠️ อ่านพบเสาแล้ว ${merged.poles.length} ต้น (มี ${errCount} หน้าที่รอลองสแกนซ้ำ)`;
                } else {
                    const modelTag = state.lastUsedModel ? ` • โมเดล ${state.lastUsedModel}` : '';
                    progressText.textContent = `✅ วิเคราะห์แบบเสร็จสมบูรณ์! อ่านพบเสาก่อสร้างใหม่ทั้งหมด ${merged.poles.length} ต้น${modelTag}`;
                }
            }

            renderDrawingErrorBanner();
            renderDrawingPreviewResults();
        } catch (err) {
            console.error('[DrawingParser] Fatal error:', err);
            state.lastErrorMsg = err.message || String(err);
            renderDrawingErrorBanner();
            renderDrawingPreviewResults();
        } finally {
            state.isAnalyzing = false;
            if (analyzeBtn) {
                analyzeBtn.disabled = false;
                analyzeBtn.innerHTML = '<i class="fa-solid fa-rotate"></i> วิเคราะห์ใหม่อีกครั้ง';
            }
        }
    };

    /**
     * สแกนซ้ำเฉพาะหน้าที่เคย Error ทั้งหมด (เช่น หลังจากผู้ใช้ใส่ API Key สำรองแล้ว)
     */
    window.rescanAllFailedDrawingPages = async function () {
        if (!state.pdfDoc || state.isAnalyzing) return;
        const failedPages = state.pageReports.filter(r => r.status === 'error').map(r => r.sheetNo);
        if (!failedPages.length) return;

        state.isAnalyzing = true;
        state.cancelRequested = false;
        state.quotaExhausted = false;
        state.lastErrorMsg = '';
        renderDrawingErrorBanner();

        const progressBox = document.getElementById('drawingProgressBox');
        const progressText = document.getElementById('drawingProgressText');
        const progressBar = document.getElementById('drawingProgressBar');
        if (progressBox) progressBox.style.display = 'block';

        try {
            const batches = [];
            for (let i = 0; i < failedPages.length; i += BATCH_PAGE_SIZE) {
                batches.push(failedPages.slice(i, i + BATCH_PAGE_SIZE));
            }
            const newlyExtracted = [];
            for (let i = 0; i < batches.length && !state.cancelRequested; i++) {
                const bPages = batches[i];
                if (progressBar) progressBar.style.width = `${Math.round(((i + 0.5) / batches.length) * 100)}%`;
                if (progressText) progressText.textContent = `กำลังสแกนหน้าที่ค้าง (${bPages.join(', ')})...`;
                const outList = await analyzePdfPageBatch(bPages, (m) => {
                    if (progressText) progressText.textContent = m;
                });
                outList.forEach(({ res, report }) => {
                    newlyExtracted.push(res);
                    const idx = state.pageReports.findIndex(r => r.sheetNo === report.sheetNo);
                    if (idx !== -1) state.pageReports[idx] = report;
                    else state.pageReports.push(report);
                });
            }

            const merged = mergeExtractedPages([{
                drawingNo: state.drawingNo,
                startLat: state.startLat,
                startLng: state.startLng,
                endLat: state.endLat,
                endLng: state.endLng,
                poles: state.extractedPoles
            }, ...newlyExtracted]);

            state.drawingNo = merged.drawingNo || state.drawingNo;
            if (merged.startLat !== null) { state.startLat = merged.startLat; state.startLng = merged.startLng; }
            if (merged.endLat !== null) { state.endLat = merged.endLat; state.endLng = merged.endLng; }
            state.extractedPoles = merged.poles;

            if (progressBar) progressBar.style.width = '100%';
            if (progressText) progressText.textContent = `✅ สแกนหน้าที่ค้างเสร็จสมบูรณ์! รวมเสาทั้งหมด ${merged.poles.length} ต้น`;
        } catch (err) {
            state.lastErrorMsg = err.message || String(err);
        } finally {
            state.isAnalyzing = false;
            renderDrawingErrorBanner();
            renderDrawingPreviewResults();
        }
    };

    /**
     * สแกนเฉพาะหน้าที่ต้องการซ้ำด้วยโหมดซูมครอป 2×
     */
    window.rescanDrawingSinglePage = async function (pageNum) {
        if (!state.pdfDoc || state.isAnalyzing) return;
        state.isAnalyzing = true;
        state.cancelRequested = false;
        state.quotaExhausted = false;
        state.lastErrorMsg = '';
        renderDrawingErrorBanner();

        const progressBox = document.getElementById('drawingProgressBox');
        const progressText = document.getElementById('drawingProgressText');
        const progressBar = document.getElementById('drawingProgressBar');
        if (progressBox) progressBox.style.display = 'block';
        if (progressBar) progressBar.style.width = '45%';
        if (progressText) progressText.textContent = `กำลังสแกนหน้า ${pageNum} ซ้ำด้วยโหมดซูมครอป 2× ความละเอียดสูง...`;

        try {
            const zoomImgs = await renderPdfPageToZoomedJpegs(state.pdfDoc, pageNum);
            const out = await analyzeSinglePageZoomed(zoomImgs, pageNum, state.totalPages, '', (m) => {
                if (progressText) progressText.textContent = m;
            });
            if (out && out.res) {
                const repIdx = state.pageReports.findIndex(r => r.sheetNo === pageNum);
                if (repIdx !== -1) state.pageReports[repIdx] = out.report;
                else state.pageReports.push(out.report);

                const merged = mergeExtractedPages([
                    {
                        drawingNo: state.drawingNo,
                        startLat: state.startLat,
                        startLng: state.startLng,
                        endLat: state.endLat,
                        endLng: state.endLng,
                        poles: state.extractedPoles
                    },
                    out.res
                ]);
                state.drawingNo = merged.drawingNo || state.drawingNo;
                if (merged.startLat !== null) { state.startLat = merged.startLat; state.startLng = merged.startLng; }
                if (merged.endLat !== null) { state.endLat = merged.endLat; state.endLng = merged.endLng; }
                state.extractedPoles = merged.poles;

                if (progressBar) progressBar.style.width = '100%';
                if (progressText) progressText.textContent = `✅ สแกนหน้า ${pageNum} ซ้ำเสร็จแล้ว (พบในหน้านี้ ${out.report.foundCount} ต้น • รวมทั้งหมด ${merged.poles.length} ต้น)`;
            }
        } catch (err) {
            state.lastErrorMsg = err.message || String(err);
        } finally {
            state.isAnalyzing = false;
            renderDrawingErrorBanner();
            renderDrawingPreviewResults();
        }
    };

    /**
     * เติมเบอร์เสาที่ขาดหายไปในลำดับ P01..Pmax อัตโนมัติ (ไฮไลต์สีเหลืองให้ตรวจชนิดเสา)
     */
    window.fillMissingDrawingPoles = function () {
        const missing = detectMissingPoleNumbers(state.extractedPoles);
        if (!missing.length) return;
        missing.forEach(pNo => {
            state.extractedPoles.push({
                towerNo: pNo,
                poleType: 'SS-TG-2',
                poleSpec: 'คอร. 22 ม.',
                foundationType: 'F1/1',
                spanMeters: 35,
                sheetNo: '',
                notes: 'เติมอัตโนมัติ (โปรดตรวจสอบชนิดเสา)',
                isGapFilled: true
            });
        });
        state.extractedPoles.sort((a, b) => {
            const ka = poleSortKey(a.towerNo);
            const kb = poleSortKey(b.towerNo);
            if (ka[0] !== kb[0]) return ka[0] - kb[0];
            return ka[1].localeCompare(kb[1]);
        });
        renderDrawingPreviewResults();
    };

    /**
     * แสดงผลสรุปชนิดเสา + ตรวจลำดับที่ขาด + ตารางตรวจสอบ/แก้ไขก่อนนำเข้า Pole Matrix
     */
    function renderDrawingPreviewResults() {
        const resultBox = document.getElementById('drawingResultSection');
        const summaryEl = document.getElementById('drawingSummaryArea');
        const tbody = document.getElementById('drawingPreviewTableBody');
        const importBtn = document.getElementById('btnImportParsedTowers');
        const gpsSyncWrap = document.getElementById('drawingGpsSyncWrap');
        const gpsSyncLabel = document.getElementById('drawingGpsSyncLabel');

        if (!resultBox || !tbody) return;
        resultBox.style.display = 'block';

        const poles = state.extractedPoles || [];
        const missingNos = detectMissingPoleNumbers(poles);

        const typeCounts = {};
        const specCounts = {};
        poles.forEach(pt => {
            const k = pt.poleType || 'ไม่ระบุ';
            typeCounts[k] = (typeCounts[k] || 0) + 1;
            const sk = pt.poleSpec || 'คอร. 22 ม.';
            specCounts[sk] = (specCounts[sk] || 0) + 1;
        });

        const typeChipsHtml = Object.entries(typeCounts)
            .sort((a, b) => b[1] - a[1])
            .map(([k, v]) => `<span class="drawing-type-chip"><strong>${escHtml(k)}</strong>: ${v} ต้น</span>`)
            .join('');

        const specChipsHtml = Object.entries(specCounts)
            .sort((a, b) => b[1] - a[1])
            .map(([k, v]) => `<span class="drawing-spec-chip"><i class="fa-solid fa-tower-broadcast"></i> ${escHtml(k)}: <strong>${v}</strong> ต้น</span>`)
            .join('');

        const missingHtml = missingNos.length > 0 ? `
            <div style="margin-top: 8px; padding: 8px 12px; background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.45); border-radius: 8px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
                <div style="font-size: 12px; color: #92400e;">
                    <i class="fa-solid fa-triangle-exclamation" style="color: #d97706;"></i>
                    <strong>ตรวจพบเบอร์เสาที่ขาดหายไปในลำดับ (${missingNos.length} ต้น):</strong>
                    <span style="font-weight: 700;">${escHtml(missingNos.join(', '))}</span>
                </div>
                <button type="button" class="btn btn-sm" onclick="window.fillMissingDrawingPoles()" style="background: #d97706; color: #fff; border: none; padding: 4px 10px; border-radius: 6px; font-size: 11.5px; font-weight: 600; cursor: pointer;">
                    <i class="fa-solid fa-wand-magic-sparkles"></i> เติมเบอร์เสาที่ขาดทั้งหมด (${missingNos.length} ต้น)
                </button>
            </div>
        ` : (poles.length > 0 ? `
            <div style="margin-top: 8px; font-size: 11.5px; color: #059669; font-weight: 600;">
                <i class="fa-solid fa-check-double"></i> ลำดับเบอร์เสาต่อเนื่องครบถ้วน (${escHtml(poles[0].towerNo)} ถึง ${escHtml(poles[poles.length - 1].towerNo)}) ไม่มีเลขเสาที่ขาดหาย
            </div>
        ` : '');

        const sheetReportsHtml = state.pageReports.length > 0 ? `
            <div style="margin-top: 8px; display: flex; flex-wrap: wrap; gap: 5px; align-items: center;">
                <span style="font-size: 11px; color: #64748b; font-weight: 600;">ตรวจรายหน้า (คลิกเพื่อซูมสแกนซ้ำ):</span>
                ${state.pageReports.map(r => {
                    if (r.pageRole === 'key_map') {
                        return `<button type="button" onclick="window.rescanDrawingSinglePage(${r.sheetNo})" title="คลิกเพื่อสแกนหน้า ${r.sheetNo} ซ้ำ" style="font-size: 10.5px; padding: 2px 8px; border-radius: 99px; border: 1px solid #cbd5e1; background: #f1f5f9; color: #475569; cursor: pointer; font-family: inherit;">หน้า ${r.sheetNo}: ผังสังเขป</button>`;
                    }
                    if ((r.pageRole === 'cross_section' || r.pageRole === 'other') && r.foundCount === 0 && r.status !== 'error') {
                        return `<button type="button" onclick="window.rescanDrawingSinglePage(${r.sheetNo})" title="คลิกเพื่อสแกนหน้า ${r.sheetNo} ซ้ำ" style="font-size: 10.5px; padding: 2px 8px; border-radius: 99px; border: 1px solid #cbd5e1; background: #f1f5f9; color: #475569; cursor: pointer; font-family: inherit;">หน้า ${r.sheetNo}: แบบขยาย/รูปตัด</button>`;
                    }
                    const isErr = r.status === 'error';
                    const isWarn = r.status === 'warn';
                    const bg = (isErr || isWarn) ? 'rgba(239, 68, 68, 0.12)' : 'rgba(16, 185, 129, 0.12)';
                    const fg = (isErr || isWarn) ? '#b91c1c' : '#047857';
                    const labelTxt = isErr ? 'รอสแกนซ้ำ ⚠️' : `${r.foundCount} ต้น ${isWarn ? '⚠️ สแกนซ้ำ' : '✓'}`;
                    return `<button type="button" onclick="window.rescanDrawingSinglePage(${r.sheetNo})" title="คลิกเพื่อซูมสแกนหน้า ${r.sheetNo} ซ้ำ" style="font-size: 10.5px; padding: 2px 8px; border-radius: 99px; border: 1px solid ${fg}40; background: ${bg}; color: ${fg}; font-weight: 600; cursor: pointer; font-family: inherit;">หน้า ${r.sheetNo}: ${labelTxt}</button>`;
                }).join('')}
            </div>
        ` : '';

        const hasErr = state.pageReports.some(r => r.status === 'error');
        const headIcon = (poles.length === 0 && hasErr)
            ? '<i class="fa-solid fa-triangle-exclamation" style="color: #dc2626;"></i>'
            : '<i class="fa-solid fa-circle-check" style="color: #10b981;"></i>';

        if (summaryEl) {
            summaryEl.innerHTML = `
                <div style="display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; margin-bottom: 8px;">
                    <div style="font-size: 14px; font-weight: 700; color: var(--pea-purple);">
                        ${headIcon}
                        อ่านพบเสาก่อสร้างทั้งหมด <span style="font-size: 18px; color: #1d4ed8;">${poles.length}</span> ต้น
                        ${state.drawingNo ? `<span style="font-size: 12px; color: #64748b; font-weight: 500; margin-left: 8px;">(แบบเลขที่: ${escHtml(state.drawingNo)})</span>` : ''}
                    </div>
                    <button type="button" class="btn btn-secondary btn-sm" onclick="window.addDrawingPreviewRow()" style="font-size: 11.5px; padding: 4px 10px;">
                        <i class="fa-solid fa-plus"></i> เพิ่มแถวเสา
                    </button>
                </div>
                <div style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px;">${specChipsHtml}</div>
                <div style="display: flex; flex-wrap: wrap; gap: 5px;">${typeChipsHtml || '<span style="font-size:12px;color:#94a3b8;">ไม่พบรายการเสา — สามารถกด "+ เพิ่มแถวเสา" เพื่อกรอกเอง หรือใส่ API Key สำรองแล้วสแกนใหม่</span>'}</div>
                ${missingHtml}
                ${sheetReportsHtml}
            `;
        }

        if (gpsSyncWrap && gpsSyncLabel) {
            const hasStart = state.startLat !== null && state.startLng !== null && !isNaN(state.startLat) && !isNaN(state.startLng);
            const hasEnd = state.endLat !== null && state.endLng !== null && !isNaN(state.endLat) && !isNaN(state.endLng);
            if (hasStart || hasEnd) {
                gpsSyncWrap.style.display = 'flex';
                const parts = [];
                if (hasStart) parts.push(`จุดเริ่มต้น A (${state.startLat.toFixed(5)}, ${state.startLng.toFixed(5)})`);
                if (hasEnd) parts.push(`จุดสิ้นสุด B (${state.endLat.toFixed(5)}, ${state.endLng.toFixed(5)})`);
                gpsSyncLabel.textContent = `อัปเดตพิกัดจากแบบลงแผนที่ GIS ของโครงการด้วย: ${parts.join(' → ')}`;
            } else {
                gpsSyncWrap.style.display = 'none';
            }
        }

        if (poles.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:18px; color:#94a3b8;">ไม่พบรายการเสาในหน้าที่เลือก</td></tr>';
        } else {
            tbody.innerHTML = poles.map((pt, idx) => `
                <tr style="${pt.isGapFilled ? 'background: rgba(245, 158, 11, 0.12);' : ''}">
                    <td style="width: 72px;">
                        <input type="text" value="${escHtml(pt.towerNo)}" onchange="window.updateDrawingPreviewField(${idx}, 'towerNo', this.value)" class="drawing-cell-input" style="font-weight:700; text-align:center;">
                    </td>
                    <td style="width: 135px;">
                        <input type="text" list="peaPoleTypeDatalist" value="${escHtml(pt.poleType)}" onchange="window.updateDrawingPreviewField(${idx}, 'poleType', this.value)" class="drawing-cell-input">
                    </td>
                    <td style="width: 120px;">
                        <input type="text" value="${escHtml(pt.poleSpec || '')}" onchange="window.updateDrawingPreviewField(${idx}, 'poleSpec', this.value)" class="drawing-cell-input">
                    </td>
                    <td style="width: 76px;">
                        <input type="text" value="${escHtml(pt.foundationType || '')}" onchange="window.updateDrawingPreviewField(${idx}, 'foundationType', this.value)" class="drawing-cell-input" placeholder="F1/1">
                    </td>
                    <td style="width: 72px;">
                        <input type="number" step="1" min="0" value="${pt.spanMeters !== null && pt.spanMeters !== undefined ? pt.spanMeters : ''}" onchange="window.updateDrawingPreviewField(${idx}, 'spanMeters', this.value)" class="drawing-cell-input" placeholder="ม.">
                    </td>
                    <td>
                        <input type="text" value="${escHtml(pt.notes || '')}" onchange="window.updateDrawingPreviewField(${idx}, 'notes', this.value)" class="drawing-cell-input" placeholder="-">
                    </td>
                    <td style="width: 40px; text-align: center;">
                        <button type="button" onclick="window.removeDrawingPreviewRow(${idx})" style="border:none; background:transparent; color:#ef4444; cursor:pointer; font-size:14px;" title="ลบแถวนี้">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>
                    </td>
                </tr>
            `).join('');
        }

        if (importBtn) {
            importBtn.style.display = poles.length > 0 ? 'inline-flex' : 'none';
            importBtn.innerHTML = `<i class="fa-solid fa-file-import"></i> นำเข้าลง Pole Matrix (${poles.length} ต้น)`;
        }
    }

    window.updateDrawingPreviewField = function (idx, field, val) {
        if (!state.extractedPoles[idx]) return;
        if (field === 'towerNo') {
            state.extractedPoles[idx].towerNo = normalizePoleNo(val);
        } else if (field === 'spanMeters') {
            state.extractedPoles[idx].spanMeters = val !== '' ? parseFloat(val) : null;
        } else {
            state.extractedPoles[idx][field] = String(val || '').trim();
        }
        state.extractedPoles[idx].isGapFilled = false;
        state.extractedPoles.sort((a, b) => {
            const ka = poleSortKey(a.towerNo);
            const kb = poleSortKey(b.towerNo);
            if (ka[0] !== kb[0]) return ka[0] - kb[0];
            return ka[1].localeCompare(kb[1]);
        });
        renderDrawingPreviewResults();
    };

    window.removeDrawingPreviewRow = function (idx) {
        state.extractedPoles.splice(idx, 1);
        renderDrawingPreviewResults();
    };

    window.addDrawingPreviewRow = function () {
        const nextNum = state.extractedPoles.length + 1;
        state.extractedPoles.push({
            towerNo: normalizePoleNo(`P${nextNum}`),
            poleType: 'SS-TG-2',
            poleSpec: 'คอร. 22 ม.',
            foundationType: 'F1/1',
            spanMeters: 35,
            sheetNo: '',
            notes: ''
        });
        renderDrawingPreviewResults();
    };

    /**
     * กระจายพิกัด Lat/Long ของเสาแต่ละต้นตามแนวเส้นทางถนนจริงของโครงการ
     */
    function interpolateCoordinatesAlongProjectRoute(project, poles) {
        let routePts = null;
        if (project.lineRoute && Array.isArray(project.lineRoute.path) && project.lineRoute.path.length >= 2) {
            routePts = project.lineRoute.path;
        } else if (project.latitude && project.longitude && project.endLatitude && project.endLongitude) {
            routePts = [
                [parseFloat(project.latitude), parseFloat(project.longitude)],
                [parseFloat(project.endLatitude), parseFloat(project.endLongitude)]
            ];
        }
        if (!routePts || routePts.length < 2) return null;

        const segKm = (a, b) => {
            const R = 6371;
            const dLat = (b[0] - a[0]) * Math.PI / 180;
            const dLng = (b[1] - a[1]) * Math.PI / 180;
            const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * Math.PI / 180) * Math.cos(b[0] * Math.PI / 180) * (Math.sin(dLng / 2) ** 2);
            return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
        };

        const segDists = [];
        let totalKm = 0;
        for (let i = 1; i < routePts.length; i++) {
            const d = segKm(routePts[i - 1], routePts[i]);
            segDists.push(d);
            totalKm += d;
        }
        if (totalKm <= 0) return null;

        const cumM = [0];
        for (let i = 1; i < poles.length; i++) {
            const step = (poles[i - 1].spanMeters && poles[i - 1].spanMeters > 0) ? poles[i - 1].spanMeters : 35;
            cumM.push(cumM[i - 1] + step);
        }
        const totalSpanM = cumM[cumM.length - 1] || 1;

        return poles.map((_, idx) => {
            const frac = poles.length > 1 ? (cumM[idx] / totalSpanM) : 0;
            const targetKm = frac * totalKm;
            let acc = 0;
            for (let s = 0; s < segDists.length; s++) {
                const len = segDists[s];
                if (acc + len >= targetKm || s === segDists.length - 1) {
                    const r = len > 0 ? Math.min(1, Math.max(0, (targetKm - acc) / len)) : 0;
                    const pA = routePts[s];
                    const pB = routePts[s + 1];
                    return [
                        parseFloat((pA[0] + (pB[0] - pA[0]) * r).toFixed(6)),
                        parseFloat((pA[1] + (pB[1] - pA[1]) * r).toFixed(6))
                    ];
                }
                acc += len;
            }
            const last = routePts[routePts.length - 1];
            return [parseFloat(Number(last[0]).toFixed(6)), parseFloat(Number(last[1]).toFixed(6))];
        });
    }

    /**
     * นำเข้าเสาทั้งหมดที่ตรวจสอบแล้วลง Pole Matrix และบันทึกลง Supabase
     */
    window.confirmImportDrawingTowers = async function () {
        if (!canUploadDrawingRole()) {
            alert('สิทธิ์ Viewer ไม่สามารถนำเข้าข้อมูลเสาได้');
            return;
        }
        const p = window.currentProjectViewData;
        if (!p || !state.extractedPoles.length) return;

        const importMode = document.getElementById('drawingImportModeSelect')?.value || 'replace';
        const syncGpsCheck = document.getElementById('drawingSyncGpsCheckbox')?.checked;
        const importBtn = document.getElementById('btnImportParsedTowers');

        if (importBtn) {
            importBtn.disabled = true;
            importBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังนำเข้าและบันทึก...';
        }

        window._pctsSuppressLineForPoleMatrix = true;
        try {
            if (syncGpsCheck && state.startLat !== null && state.startLng !== null && !isNaN(state.startLat) && !isNaN(state.startLng)) {
                p.latitude = state.startLat;
                p.longitude = state.startLng;
                if (state.endLat !== null && state.endLng !== null && !isNaN(state.endLat) && !isNaN(state.endLng)) {
                    p.endLatitude = state.endLat;
                    p.endLongitude = state.endLng;
                    if (typeof window.fetchRoadRoutesOSRM === 'function') {
                        const routes = await window.fetchRoadRoutesOSRM([[p.latitude, p.longitude], [p.endLatitude, p.endLongitude]]);
                        if (routes && routes.length > 0) {
                            p.lineRoute = {
                                mode: 'road',
                                routeIndex: 0,
                                distanceKm: routes[0].distanceKm,
                                roadSummary: routes[0].roadSummary || '',
                                waypoints: [],
                                path: routes[0].path
                            };
                        }
                    }
                }
            }

            const existingMap = new Map();
            if (Array.isArray(p.towers)) {
                p.towers.forEach(t => existingMap.set(normalizePoleNo(t.towerNo || t.id), t));
            }

            const todayStr = new Date().toISOString().split('T')[0];
            const interpCoords = interpolateCoordinatesAlongProjectRoute(p, state.extractedPoles);

            let cumKm = 0;
            const builtTowers = state.extractedPoles.map((pt, idx) => {
                const normNo = normalizePoleNo(pt.towerNo);
                const prev = (importMode === 'merge') ? existingMap.get(normNo) : null;
                const spanM = (pt.spanMeters !== null && pt.spanMeters !== undefined && !isNaN(pt.spanMeters)) ? Number(pt.spanMeters) : null;
                const kmStart = cumKm;
                if (spanM && spanM > 0) cumKm += spanM / 1000;
                const spanLabel = spanM ? `กม. ${kmStart.toFixed(2)} (ช่วง ${spanM} ม.)` : `กม. ${kmStart.toFixed(2)}`;

                const lat = (prev && prev.latitude) ? prev.latitude : (interpCoords ? interpCoords[idx][0] : (p.latitude || null));
                const lng = (prev && prev.longitude) ? prev.longitude : (interpCoords ? interpCoords[idx][1] : (p.longitude || null));

                return {
                    id: normNo,
                    towerNo: normNo,
                    type: pt.poleType || 'SS-TG-2',
                    poleSpec: pt.poleSpec || inferPoleSpec(pt.poleType, ''),
                    foundationType: pt.foundationType || '',
                    span: spanLabel,
                    spanMeters: spanM,
                    sheetNo: pt.sheetNo || '',
                    drawingNo: state.drawingNo || '',
                    latitude: lat,
                    longitude: lng,
                    foundation: prev ? prev.foundation : 'pending',
                    erection: prev ? prev.erection : 'pending',
                    stringing: prev ? prev.stringing : 'pending',
                    testing: prev ? prev.testing : 'pending',
                    obstacle: (prev && prev.obstacle) ? prev.obstacle : (pt.notes || ''),
                    updatedAt: todayStr
                };
            });

            if (importMode === 'merge' && Array.isArray(p.towers)) {
                const newIds = new Set(builtTowers.map(t => t.id));
                const untouched = p.towers.filter(t => !newIds.has(normalizePoleNo(t.towerNo || t.id)));
                p.towers = builtTowers.concat(untouched).sort((a, b) => {
                    const ka = poleSortKey(a.towerNo);
                    const kb = poleSortKey(b.towerNo);
                    if (ka[0] !== kb[0]) return ka[0] - kb[0];
                    return ka[1].localeCompare(kb[1]);
                });
            } else {
                p.towers = builtTowers;
            }

            if (Array.isArray(window.projects)) {
                const match = window.projects.find(proj => String(proj.id) === String(p.id));
                if (match) {
                    match.towers = p.towers;
                    match.latitude = p.latitude;
                    match.longitude = p.longitude;
                    match.endLatitude = p.endLatitude;
                    match.endLongitude = p.endLongitude;
                    match.lineRoute = p.lineRoute;
                }
            }

            let savedOk = true;
            if (typeof window.saveProjects === 'function') {
                savedOk = await window.saveProjects(p.id);
            }

            window.closeDrawingUploadModal();
            if (typeof window.renderTowerMatrixTab === 'function') {
                window.renderTowerMatrixTab(p);
            }
            if (typeof window.renderProjectDetailMap === 'function' && document.getElementById('tabMap')?.style.display !== 'none') {
                window.renderProjectDetailMap(p);
            }
            if (typeof window.renderGisMap === 'function' && window.currentProjectViewMode === 'gis') {
                window.renderGisMap();
            }

            if (typeof Toastify === 'function') {
                Toastify({
                    text: savedOk
                        ? `✅ นำเข้าเสาสายส่งจากแบบจำนวน ${builtTowers.length} ต้น ลง Pole Matrix เรียบร้อยแล้ว!`
                        : `⚠️ นำเข้าลงหน้าจอแล้ว (${builtTowers.length} ต้น) แต่บันทึกขึ้น Cloud ไม่สำเร็จ`,
                    duration: 4500,
                    style: {
                        background: savedOk
                            ? 'linear-gradient(135deg, #10B981, #059669)'
                            : 'linear-gradient(135deg, #F59E0B, #D97706)',
                        borderRadius: '8px'
                    }
                }).showToast();
            }
        } catch (err) {
            console.error('[DrawingParser] Import error:', err);
            alert('นำเข้าข้อมูลเสาไม่สำเร็จ: ' + (err.message || err));
        } finally {
            window._pctsSuppressLineForPoleMatrix = false;
            if (importBtn) {
                importBtn.disabled = false;
                importBtn.innerHTML = `<i class="fa-solid fa-file-import"></i> นำเข้าลง Pole Matrix (${state.extractedPoles.length} ต้น)`;
            }
        }
    };

})();
