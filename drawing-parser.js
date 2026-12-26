/**
 * ==============================================================================
 * PCTS (PEA Construction Tracking System)
 * Module: drawing-parser.js - High-Accuracy AI Transmission Line 115 kV Drawing Reader
 * Uses PDF.js 2x Split-Crop Rendering (Full Sheet + Zoomed Left/Right Plan Crops)
 * + Gemini 2.5 Flash Vision + Legend/Profile Count Cross-Check + Automatic Retry
 * + Missing Pole Sequence Gap Detector & One-Click Fill.
 * ==============================================================================
 */

(function () {
    'use strict';

    const state = {
        file: null,
        pdfDoc: null,
        totalPages: 0,
        isAnalyzing: false,
        cancelRequested: false,
        drawingNo: '',
        startLat: null,
        startLng: null,
        endLat: null,
        endLng: null,
        pageReports: [],    // [{ sheetNo, foundCount, legendTotal, status, rawResult }]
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
        if (s && s !== '-') return s;
        const pt = String(poleType || '').toUpperCase();
        if (pt.includes('(MP)') || pt.includes('MP') || pt.includes('MONO')) {
            return 'Monopole 20 ม.';
        }
        return 'คอร. 22 ม.';
    }

    function canUploadDrawingRole() {
        const effRole = String(window.currentRole || window.authenticatedRole || 'viewer').toLowerCase();
        return effRole === 'admin' || effRole === 'editor';
    }

    /**
     * ตรวจหาเบอร์เสาที่ขาดหายไปในช่วง 1..max (เช่น P01..P52 ขาด P14, P23)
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
                // Ignore existing-line high numbers like P285 if isolated far away from 1..150
                if (n > 0 && n <= 200) {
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

        const fileInfo = document.getElementById('drawingFileInfoBox');
        if (fileInfo) fileInfo.style.display = 'none';
        const progressBox = document.getElementById('drawingProgressBox');
        if (progressBox) progressBox.style.display = 'none';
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
        if (analyzeBtn) analyzeBtn.disabled = true;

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

                if (fileMetaEl) fileMetaEl.textContent = `PDF • ${pdf.numPages} หน้า • ขนาด ${sizeMb} MB (โหมดซูมครอป 2× ความละเอียดสูง)`;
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
     * แปลงหน้า PDF เป็นชุดภาพความละเอียดสูง:
     * 1) ภาพเต็มแผ่น (อ่าน Legend + Profile + พิกัด)
     * 2) ครอปขยายโซนซ้าย (0-56% กว้าง × 0-68% สูง)
     * 3) ครอปขยายโซนขวา (44-100% กว้าง × 0-68% สูง)
     */
    async function renderPdfPageToMultiViewJpegs(pdf, pageNum) {
        const page = await pdf.getPage(pageNum);
        const unscaled = page.getViewport({ scale: 1 });
        // Render master canvas at ~2400px wide for razor-sharp CAD text
        const masterWidth = 2400;
        const scale = Math.min(3.0, Math.max(1.2, masterWidth / Math.max(unscaled.width, 1)));
        const viewport = page.getViewport({ scale });

        const master = document.createElement('canvas');
        master.width = Math.round(viewport.width);
        master.height = Math.round(viewport.height);
        const mCtx = master.getContext('2d', { willReadFrequently: false });
        mCtx.fillStyle = '#ffffff';
        mCtx.fillRect(0, 0, master.width, master.height);
        await page.render({ canvasContext: mCtx, viewport }).promise;

        const exportCanvas = (srcCanvas, sx, sy, sw, sh, maxOutW, quality) => {
            const ratio = sw > maxOutW ? (maxOutW / sw) : 1;
            const c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(sw * ratio));
            c.height = Math.max(1, Math.round(sh * ratio));
            const ctx = c.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, c.width, c.height);
            ctx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, c.width, c.height);
            const b64 = c.toDataURL('image/jpeg', quality).split(',')[1];
            c.width = 0;
            c.height = 0;
            return b64;
        };

        const W = master.width;
        const H = master.height;

        // 1. Full sheet (1600px wide) for overview, profile row, and bottom Legend count
        const fullB64 = exportCanvas(master, 0, 0, W, H, 1600, 0.80);

        // If page 1 is likely a Key Map, 1 full image is plenty; for landscape plan sheets, add 2x left & right crops
        const images = [fullB64];
        if (W > H * 1.05 && pageNum >= 2) {
            const cropH = Math.round(H * 0.72);
            const leftW = Math.round(W * 0.56);
            const rightX = Math.round(W * 0.44);
            const rightW = W - rightX;
            images.push(exportCanvas(master, 0, 0, leftW, cropH, 1500, 0.85));
            images.push(exportCanvas(master, rightX, 0, rightW, cropH, 1500, 0.85));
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
                    const out = [exportCrop(0, 0, W, H, 1600, 0.82)];
                    if (W > H * 1.15 && W >= 1400) {
                        const cropH = Math.round(H * 0.72);
                        out.push(exportCrop(0, 0, Math.round(W * 0.56), cropH, 1500, 0.85));
                        out.push(exportCrop(Math.round(W * 0.44), 0, W - Math.round(W * 0.44), cropH, 1500, 0.85));
                    }
                    resolve(out);
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
    }

    /**
     * เรียก Gemini Vision ผ่าน Supabase gemini-proxy (พร้อมส่งภาพเต็มแผ่น + ครอปซูมซ้าย/ขวา)
     */
    async function callGeminiVisionForDrawingPage(base64Images, pageNum, totalPages, retryHint = '') {
        const hasCrops = base64Images.length > 1;
        const imageDesc = hasCrops
            ? `คุณได้รับภาพจำนวน ${base64Images.length} ภาพของแผ่นเดียวกัน (หน้าที่ ${pageNum}/${totalPages}): ภาพที่ 1 คือแบบเต็มแผ่น (ดูตาราง Legend ด้านล่างและแนว Profile), ภาพที่ 2 คือซูมขยายด้านซ้ายของ Plan View, ภาพที่ 3 คือซูมขยายด้านขวาของ Plan View`
            : `ภาพนี้คือแบบก่อสร้างหน้าที่ ${pageNum} จาก ${totalPages}`;

        const prompt = `คุณคือวิศวกรไฟฟ้าชำนาญการ การไฟฟ้าส่วนภูมิภาค (กฟภ. / PEA) ผู้เชี่ยวชาญการอ่านแบบผังก่อสร้างสายส่งระบบ 115 kV
${imageDesc}
${retryHint ? `\n⚠️ คำสั่งตรวจซ้ำรอบที่ 2: ${retryHint}\n` : ''}
จงสกัดข้อมูลเสาก่อสร้างใหม่ **ให้ครบทุกต้น 100% ห้ามตกหล่นแม้แต่ต้นเดียว** และตอบเป็น JSON ตามรูปแบบด้านล่างเท่านั้น:

ขั้นตอนการตรวจนับให้ครบทุกต้น:
1. ดู **แนว Profile ด้านล่างของแบบ** (เส้นกริดระดับ 98.00–102.00) ซึ่งเรียงเบอร์เสาใหม่จากซ้ายไปขวาอย่างเป็นระเบียบ เช่น P1, P2, P3, P4, P5, P6 ... หรือ P7, P8, ..., P15 แล้วจดเบอร์เสาทั้งหมดลงใน "profilePoleNos"
2. ดู **ตารางสัญลักษณ์ (Legend)** ด้านล่างกลางแผ่น อ่านจำนวน "เสาคอนกรีต" (legendConcreteCount) และ "เสาเหล็ก Monopole" (legendMonoCount) และรวมเป็น "legendTotalPoles"
3. ตรวจดูใน **ภาพซูมด้านซ้ายและด้านขวาของ Plan View** ให้ครบทุกเบอร์เสาที่พบในข้อ 1:
   - เอาเฉพาะ**เสาก่อสร้างใหม่/ปรับปรุงใหม่** (มักเขียนด้วยสีน้ำเงิน เช่น P1, P2, ..., P60)
   - **ห้ามนับเสาสายส่งเดิมสีดำ** (เช่น P285, P286, P287, P288, P289) หรือเสารื้อถอน (RM)
   - อ่านรหัสโครงสร้าง (poleType เช่น SS-TG-2, SS-TG-5, SS-DD-4, SD-TG-4, SD-TG-1(MP), SS-LA-1(MP), SS-SW-2, SS-DD-3), แบบฐานราก (foundationType เช่น F1/1, FM1, F2), ชนิด/ความสูงเสา (poleSpec เช่น "คอร. 22 ม." หรือ "Monopole 20 ม."), ระยะช่วงพาดเป็นเมตร (spanMeters), และหมายเหตุพิเศษ (เช่น "ติดตั้ง Air Break Switch 115 kV")
4. หากเป็นหน้าแผนผังสังเขป (Key Map) หรือมีพิกัดจุดเริ่มต้น/จุดสิ้นสุด Lat/Long หรือเลขที่แบบ (drawingNo) ให้ดึงมาด้วย

ส่งคืน JSON รูปแบบนี้เท่านั้น:
{
  "pageRole": "key_map | plan_profile | other",
  "drawingNo": "",
  "sheetNo": "${pageNum}",
  "startLat": null,
  "startLng": null,
  "endLat": null,
  "endLng": null,
  "legendConcreteCount": 0,
  "legendMonoCount": 0,
  "legendTotalPoles": 0,
  "legendConcreteSpec": "คอร. 22 ม.",
  "legendMonoSpec": "Monopole 20 ม.",
  "profilePoleNos": ["P1", "P2"],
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

        const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

        const invokeOnce = async (imgList) => {
            const parts = [{ text: prompt }];
            imgList.forEach(b64 => {
                parts.push({ inline_data: { mime_type: 'image/jpeg', data: b64 } });
            });

            const payload = {
                model: 'gemini-2.5-flash',
                contents: [{ parts }],
                generationConfig: {
                    temperature: 0.05,
                    maxOutputTokens: 4096,
                    responseMimeType: 'application/json'
                }
            };

            let rawText = '';

            if (window.db && window.db.functions) {
                const { data, error } = await window.db.functions.invoke('gemini-proxy', { body: payload });
                if (!error && data && !data.error) {
                    rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
                } else {
                    const apiKey = localStorage.getItem('geminiApiKey');
                    if (!apiKey) {
                        throw new Error(error?.message || data?.error || 'เรียกใช้ Gemini Proxy ไม่สำเร็จ');
                    }
                }
            }

            if (!rawText) {
                const apiKey = localStorage.getItem('geminiApiKey');
                if (!apiKey) throw new Error('ไม่ได้รับผลลัพธ์จาก AI Vision');
                const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: payload.contents,
                        generationConfig: payload.generationConfig
                    })
                });
                const json = await resp.json();
                if (!resp.ok) throw new Error(json?.error?.message || `Gemini API Error (${resp.status})`);
                rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
            }

            const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
            try {
                return JSON.parse(cleaned);
            } catch (_) {
                const mObj = cleaned.match(/\{[\s\S]*\}/);
                if (mObj) return JSON.parse(mObj[0]);
                throw new Error('AI ตอบกลับไม่เป็นรูปแบบ JSON');
            }
        };

        let parsed = { pageRole: 'other', poles: [] };
        let lastErr = null;
        const retryDelays = [1800, 3800, 6500];

        for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
            if (state.cancelRequested) break;
            try {
                // On attempt >= 2, fall back to full-sheet image only in case 3-image payload hit size/memory limit
                const imgsForAttempt = (attempt >= 2 && base64Images.length > 1) ? [base64Images[0]] : base64Images;
                parsed = await invokeOnce(imgsForAttempt);
                lastErr = null;
                break;
            } catch (err) {
                lastErr = err;
                console.warn(`[DrawingParser] Page ${pageNum} attempt ${attempt + 1} failed:`, err?.message || err);
                if (attempt < retryDelays.length && !state.cancelRequested) {
                    const statusEl = document.getElementById('drawingProgressText');
                    if (statusEl) {
                        statusEl.textContent = `หน้า ${pageNum}: ระบบติด Rate Limit/Timeout ชั่วคราว — กำลังรอ ${(retryDelays[attempt] / 1000).toFixed(1)} วินาที แล้วลองใหม่ (ครั้งที่ ${attempt + 2})...`;
                    }
                    await sleep(retryDelays[attempt]);
                }
            }
        }
        if (lastErr) throw lastErr;

        // Cross-fill any pole seen in profilePoleNos that was omitted from poles array
        if (Array.isArray(parsed.profilePoleNos) && parsed.profilePoleNos.length > 0) {
            if (!Array.isArray(parsed.poles)) parsed.poles = [];
            const existingSet = new Set(parsed.poles.map(x => normalizePoleNo(x.towerNo)));
            parsed.profilePoleNos.forEach(pNo => {
                const norm = normalizePoleNo(pNo);
                const m = norm.match(/^P(\d+)/);
                if (m && parseInt(m[1], 10) <= 200 && !existingSet.has(norm)) {
                    existingSet.add(norm);
                    parsed.poles.push({
                        towerNo: norm,
                        poleType: 'SS-TG-2',
                        poleSpec: parsed.legendConcreteSpec || 'คอร. 22 ม.',
                        foundationType: 'F1/1',
                        spanMeters: null,
                        notes: 'พบจากแนว Profile (โปรดตรวจสอบชนิดเสา)'
                    });
                }
            });
        }

        return parsed;
    }

    /**
     * วิเคราะห์ 1 หน้า พร้อมตรวจเทียบจำนวน Legend และสแกนซ้ำอัตโนมัติหากจำนวนเสาไม่ครบ
     */
    async function analyzeSinglePdfPageWithVerify(pageNum, updateProgFn) {
        const images = await renderPdfPageToMultiViewJpegs(state.pdfDoc, pageNum);
        if (state.cancelRequested) return null;

        let res = await callGeminiVisionForDrawingPage(images, pageNum, state.totalPages);
        res.sheetNo = String(pageNum);

        const foundLen = Array.isArray(res.poles) ? res.poles.length : 0;
        const legendTotal = parseInt(res.legendTotalPoles, 10) || ((parseInt(res.legendConcreteCount, 10) || 0) + (parseInt(res.legendMonoCount, 10) || 0));

        // Automatic 2nd-pass verification if extracted poles are fewer than Legend table total
        if (!state.cancelRequested && res.pageRole !== 'key_map' && legendTotal > 0 && foundLen < legendTotal) {
            if (updateProgFn) {
                updateProgFn(`หน้า ${pageNum}: ตาราง Legend ระบุ ${legendTotal} ต้น แต่รอบแรกพบ ${foundLen} ต้น ➔ กำลังสแกนซ้ำเพื่อเก็บเสาที่ตกหล่น...`);
            }
            const existingNos = (res.poles || []).map(x => x.towerNo).join(', ');
            const hint = `ตาราง Legend ด้านล่างระบุว่าแผ่นนี้มีเสาก่อสร้างใหม่ทั้งหมด ${legendTotal} ต้น (คอนกรีต ${res.legendConcreteCount || 0} + Monopole ${res.legendMonoCount || 0}) แต่รอบแรกอ่านได้แค่ ${foundLen} ต้น (${existingNos || 'ไม่มี'}) กรุณาไล่ตรวจแนว Profile และภาพซูมซ้าย/ขวาทีละต้นตั้งแต่ซ้ายสุดไปขวาสุดให้ครบทั้ง ${legendTotal} ต้น`;
            try {
                const retryRes = await callGeminiVisionForDrawingPage(images, pageNum, state.totalPages, hint);
                retryRes.sheetNo = String(pageNum);
                const retryLen = Array.isArray(retryRes.poles) ? retryRes.poles.length : 0;
                if (retryLen >= foundLen) {
                    // Merge both passes so we never lose any pole found in pass 1
                    const combined = mergeExtractedPages([res, retryRes]);
                    res = {
                        ...retryRes,
                        poles: combined.poles
                    };
                }
            } catch (retryErr) {
                console.warn(`[DrawingParser] Retry page ${pageNum} warning:`, retryErr);
            }
        }

        const finalFound = Array.isArray(res.poles) ? res.poles.length : 0;
        const report = {
            sheetNo: pageNum,
            pageRole: res.pageRole || 'plan_profile',
            foundCount: finalFound,
            legendTotal: legendTotal,
            status: (legendTotal > 0 && finalFound < legendTotal) ? 'warn' : 'ok',
            rawResult: res
        };
        return { res, report };
    }

    /**
     * รวมผลเสาจากทุกหน้า ตัดซ้ำตามแนว Match-Line และเรียงลำดับตามหมายเลขเสา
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
                const pType = String(rawPole.poleType || rawPole.type || '').trim().replace(/\s+/g, ' ');
                const pSpec = inferPoleSpec(pType, rawPole.poleSpec || (pType.includes('(MP)') ? res.legendMonoSpec : res.legendConcreteSpec));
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
                    if ((!ex.poleType || ex.poleType === 'SS-TG-2' || ex.isGapFilled) && pType) {
                        ex.poleType = pType;
                        ex.isGapFilled = false;
                    }
                    if (!ex.foundationType && fType) ex.foundationType = fType;
                    if (ex.spanMeters === null && spanM !== null) ex.spanMeters = spanM;
                    if (pSpec && pSpec.includes('Monopole')) ex.poleSpec = pSpec;
                    if (notes && !ex.notes.includes(notes) && !notes.includes('พบจากแนว Profile')) {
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
     * เริ่มกระบวนการวิเคราะห์แบบก่อสร้างด้วย AI
     */
    window.startDrawingAiAnalysis = async function () {
        if (!state.file || state.isAnalyzing) return;

        state.isAnalyzing = true;
        state.cancelRequested = false;
        state.pageReports = [];

        const analyzeBtn = document.getElementById('btnStartDrawingAnalysis');
        const progressBox = document.getElementById('drawingProgressBox');
        const progressBar = document.getElementById('drawingProgressBar');
        const progressText = document.getElementById('drawingProgressText');
        const resultBox = document.getElementById('drawingResultSection');
        const importBtn = document.getElementById('btnImportParsedTowers');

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
                const endP = Math.min(state.totalPages, parseInt(document.getElementById('drawingEndPage')?.value || String(state.totalPages), 10));
                const pages = [];
                for (let pNum = startP; pNum <= endP; pNum++) pages.push(pNum);

                let doneCount = 0;
                const updateProg = (msg) => {
                    const pct = pages.length > 0 ? Math.round((doneCount / pages.length) * 100) : 0;
                    if (progressBar) progressBar.style.width = `${pct}%`;
                    if (progressText) progressText.textContent = msg;
                };

                updateProg(`เตรียมอ่านแบบความละเอียดสูง (ซูมครอป 2× + ลองใหม่อัตโนมัติ) ทั้งหมด ${pages.length} หน้า...`);

                // Sequential pacing (1 page at a time + 600ms cooldown) prevents 429 rate-limit bursts across 10+ page PDFs
                const sleepMs = (ms) => new Promise(r => setTimeout(r, ms));
                for (let idx = 0; idx < pages.length && !state.cancelRequested; idx++) {
                    const pageNum = pages[idx];
                    try {
                        updateProg(`กำลังวิเคราะห์หน้า ${pageNum}/${endP} (ซูมครอป 2×)... เสร็จแล้ว ${doneCount}/${pages.length} หน้า`);
                        const out = await analyzeSinglePdfPageWithVerify(pageNum, updateProg);
                        if (out && out.res) {
                            pageResults.push(out.res);
                            state.pageReports.push(out.report);
                        }
                    } catch (pgErr) {
                        console.warn(`[DrawingParser] Page ${pageNum} warning:`, pgErr);
                        const errRes = { sheetNo: String(pageNum), poles: [], error: pgErr.message };
                        pageResults.push(errRes);
                        state.pageReports.push({ sheetNo: pageNum, foundCount: 0, legendTotal: 0, status: 'error', errorMsg: pgErr.message || 'API Error', rawResult: errRes });
                    }
                    doneCount++;
                    const tempCount = mergeExtractedPages(pageResults).poles.length;
                    updateProg(`วิเคราะห์แล้ว ${doneCount}/${pages.length} หน้า • อ่านพบเสาใหม่แล้ว ${tempCount} ต้น`);
                    if (idx < pages.length - 1 && !state.cancelRequested) {
                        await sleepMs(600);
                    }
                }

                // Automatic recovery pass for any plan sheet (page >= 2) that failed or returned 0 poles
                const failedReports = state.pageReports.filter(r => r.sheetNo >= 2 && (r.status === 'error' || (r.foundCount === 0 && r.pageRole !== 'key_map')));
                if (failedReports.length > 0 && !state.cancelRequested) {
                    const missingNow = detectMissingPoleNumbers(mergeExtractedPages(pageResults).poles);
                    const missHint = missingNow.length > 0 ? ` (ช่วงเสาที่ขาดหายไป: ${missingNow.slice(0, 20).join(', ')})` : '';
                    for (const rep of failedReports) {
                        if (state.cancelRequested) break;
                        updateProg(`กำลังกู้คืนหน้าที่อ่านไม่สำเร็จ: หน้า ${rep.sheetNo}${missHint}...`);
                        await sleepMs(2000);
                        try {
                            const retryOut = await analyzeSinglePdfPageWithVerify(rep.sheetNo, updateProg);
                            if (retryOut && retryOut.res && (retryOut.res.poles || []).length > 0) {
                                pageResults.push(retryOut.res);
                                const rIdx = state.pageReports.findIndex(x => x.sheetNo === rep.sheetNo);
                                if (rIdx !== -1) state.pageReports[rIdx] = retryOut.report;
                            }
                        } catch (_) {}
                    }
                }

                state.pageReports.sort((a, b) => a.sheetNo - b.sheetNo);
            } else {
                if (progressBar) progressBar.style.width = '35%';
                if (progressText) progressText.textContent = 'กำลังส่งภาพแบบก่อสร้างความละเอียดสูงให้ AI วิเคราะห์...';
                const imgs = await readImageFileToMultiViewJpegs(state.file);
                const res = await callGeminiVisionForDrawingPage(imgs, 1, 1);
                pageResults.push(res);
                if (progressBar) progressBar.style.width = '100%';
            }

            const merged = mergeExtractedPages(pageResults);
            state.drawingNo = merged.drawingNo;
            state.startLat = merged.startLat;
            state.startLng = merged.startLng;
            state.endLat = merged.endLat;
            state.endLng = merged.endLng;
            state.extractedPoles = merged.poles;

            if (progressText) {
                progressText.textContent = state.cancelRequested
                    ? `หยุดการวิเคราะห์ (รวบรวมได้ ${merged.poles.length} ต้น)`
                    : `✅ วิเคราะห์แบบเสร็จสมบูรณ์! อ่านพบเสาก่อสร้างใหม่ทั้งหมด ${merged.poles.length} ต้น`;
            }

            renderDrawingPreviewResults();
        } catch (err) {
            console.error('[DrawingParser] Fatal error:', err);
            alert('เกิดข้อผิดพลาดในการวิเคราะห์แบบ: ' + (err.message || err));
        } finally {
            state.isAnalyzing = false;
            if (analyzeBtn) {
                analyzeBtn.disabled = false;
                analyzeBtn.innerHTML = '<i class="fa-solid fa-rotate"></i> วิเคราะห์ใหม่อีกครั้ง';
            }
        }
    };

    /**
     * สแกนเฉพาะหน้าที่ต้องการซ้ำ (กรณีหน้าไหนอ่านได้น้อยกว่า Legend)
     */
    window.rescanDrawingSinglePage = async function (pageNum) {
        if (!state.pdfDoc || state.isAnalyzing) return;
        state.isAnalyzing = true;
        state.cancelRequested = false;

        const progressBox = document.getElementById('drawingProgressBox');
        const progressText = document.getElementById('drawingProgressText');
        const progressBar = document.getElementById('drawingProgressBar');
        if (progressBox) progressBox.style.display = 'block';
        if (progressBar) progressBar.style.width = '45%';
        if (progressText) progressText.textContent = `กำลังสแกนหน้า ${pageNum} ซ้ำด้วยความละเอียดสูง...`;

        try {
            const out = await analyzeSinglePdfPageWithVerify(pageNum, (m) => {
                if (progressText) progressText.textContent = m;
            });
            if (out && out.res) {
                const repIdx = state.pageReports.findIndex(r => r.sheetNo === pageNum);
                if (repIdx !== -1) state.pageReports[repIdx] = out.report;
                else state.pageReports.push(out.report);

                // Merge newly scanned page with currently reviewed poles
                const merged = mergeExtractedPages([
                    { poles: state.extractedPoles },
                    out.res
                ]);
                state.extractedPoles = merged.poles;
                if (progressBar) progressBar.style.width = '100%';
                if (progressText) progressText.textContent = `✅ สแกนหน้า ${pageNum} ซ้ำเสร็จแล้ว (รวมทั้งหมด ${merged.poles.length} ต้น)`;
                renderDrawingPreviewResults();
            }
        } catch (err) {
            alert(`สแกนหน้า ${pageNum} ซ้ำไม่สำเร็จ: ${err.message || err}`);
        } finally {
            state.isAnalyzing = false;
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

        // Missing sequence warning banner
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
                <i class="fa-solid fa-check-double"></i> ลำดับเบอร์เสาต่อเนื่องครบถ้วน ไม่มีเลขเสาที่ขาดหาย
            </div>
        ` : '');

        // Per-sheet Legend verification badges (with 1-click rescan per page)
        const sheetReportsHtml = state.pageReports.length > 0 ? `
            <div style="margin-top: 8px; display: flex; flex-wrap: wrap; gap: 5px; align-items: center;">
                <span style="font-size: 11px; color: #64748b; font-weight: 600;">ตรวจรายหน้า:</span>
                ${state.pageReports.map(r => {
                    if (r.pageRole === 'key_map') {
                        return `<span style="font-size: 10.5px; padding: 2px 7px; border-radius: 99px; background: #e2e8f0; color: #475569;">หน้า ${r.sheetNo}: ผังสังเขป</span>`;
                    }
                    const isWarn = r.status === 'warn' || r.status === 'error';
                    const bg = isWarn ? 'rgba(239, 68, 68, 0.12)' : 'rgba(16, 185, 129, 0.12)';
                    const fg = isWarn ? '#b91c1c' : '#047857';
                    const countTxt = r.legendTotal > 0 ? `${r.foundCount}/${r.legendTotal}` : `${r.foundCount} ต้น`;
                    return `<button type="button" onclick="window.rescanDrawingSinglePage(${r.sheetNo})" title="คลิกเพื่อสแกนหน้า ${r.sheetNo} ซ้ำ" style="font-size: 10.5px; padding: 2px 8px; border-radius: 99px; border: 1px solid ${fg}40; background: ${bg}; color: ${fg}; font-weight: 600; cursor: pointer; font-family: inherit;">หน้า ${r.sheetNo}: ${countTxt} ${isWarn ? '⚠️ สแกนซ้ำ' : '✓'}</button>`;
                }).join('')}
            </div>
        ` : '';

        if (summaryEl) {
            summaryEl.innerHTML = `
                <div style="display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; margin-bottom: 8px;">
                    <div style="font-size: 14px; font-weight: 700; color: var(--pea-purple);">
                        <i class="fa-solid fa-circle-check" style="color: #10b981;"></i>
                        อ่านพบเสาก่อสร้างทั้งหมด <span style="font-size: 18px; color: #1d4ed8;">${poles.length}</span> ต้น
                        ${state.drawingNo ? `<span style="font-size: 12px; color: #64748b; font-weight: 500; margin-left: 8px;">(แบบเลขที่: ${escHtml(state.drawingNo)})</span>` : ''}
                    </div>
                    <button type="button" class="btn btn-secondary btn-sm" onclick="window.addDrawingPreviewRow()" style="font-size: 11.5px; padding: 4px 10px;">
                        <i class="fa-solid fa-plus"></i> เพิ่มแถวเสา
                    </button>
                </div>
                <div style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px;">${specChipsHtml}</div>
                <div style="display: flex; flex-wrap: wrap; gap: 5px;">${typeChipsHtml || '<span style="font-size:12px;color:#94a3b8;">ไม่พบรายการเสา — สามารถกด "+ เพิ่มแถวเสา" เพื่อกรอกเองได้</span>'}</div>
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
            if (importBtn) {
                importBtn.disabled = false;
                importBtn.innerHTML = `<i class="fa-solid fa-file-import"></i> นำเข้าลง Pole Matrix (${state.extractedPoles.length} ต้น)`;
            }
        }
    };

})();
