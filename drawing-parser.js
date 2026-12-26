/**
 * ==============================================================================
 * PCTS (PEA Construction Tracking System)
 * Module: drawing-parser.js - AI Transmission Line 115 kV Drawing Reader
 * Reads PEA 115 kV Construction Drawing PDFs / Images using PDF.js + Gemini Vision
 * to extract pole count, pole numbers (P01..PNN), PEA structure types (SS-TG-2,
 * SD-TG-1(MP), SS-DD-4, etc.), pole specs, foundations, spans, and Start/End GPS
 * directly into Pole-by-Pole Matrix.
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
        extractedPoles: [] // [{ towerNo, poleType, poleSpec, foundationType, spanMeters, sheetNo, notes }]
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

                if (fileMetaEl) fileMetaEl.textContent = `PDF • ${pdf.numPages} หน้า • ขนาด ${sizeMb} MB`;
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
     * แปลงหน้า PDF เป็นภาพ JPEG base64 ที่คมชัดพอสำหรับอ่านโค้ดเสา กฟภ.
     */
    async function renderPdfPageToJpegBase64(pdf, pageNum, targetWidth = 1650) {
        const page = await pdf.getPage(pageNum);
        const unscaled = page.getViewport({ scale: 1 });
        const scale = Math.min(2.4, Math.max(1.0, targetWidth / Math.max(unscaled.width, 1)));
        const viewport = page.getViewport({ scale });

        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext('2d', { willReadFrequently: false });
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({ canvasContext: ctx, viewport }).promise;
        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        canvas.width = 0;
        canvas.height = 0;
        return dataUrl.split(',')[1];
    }

    function readImageFileToJpegBase64(file, maxWidth = 1700) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('อ่านไฟล์รูปภาพไม่สำเร็จ'));
            reader.onload = () => {
                const img = new Image();
                img.onerror = () => reject(new Error('ไฟล์รูปภาพเสียหาย'));
                img.onload = () => {
                    const ratio = img.width > maxWidth ? (maxWidth / img.width) : 1;
                    const canvas = document.createElement('canvas');
                    canvas.width = Math.round(img.width * ratio);
                    canvas.height = Math.round(img.height * ratio);
                    const ctx = canvas.getContext('2d');
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
                    resolve(dataUrl.split(',')[1]);
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
    }

    /**
     * เรียก Gemini Vision ผ่าน Supabase gemini-proxy (หรือ API key ส่วนตัวถ้ามี)
     */
    async function callGeminiVisionForDrawingPage(base64Jpeg, pageNum, totalPages) {
        const prompt = `คุณคือวิศวกรไฟฟ้าชำนาญการ การไฟฟ้าส่วนภูมิภาค (กฟภ. / PEA) ผู้เชี่ยวชาญการอ่านแบบผังก่อสร้างสายส่งระบบ 115 kV
จงวิเคราะห์หน้าแบบก่อสร้างนี้ (หน้าที่ ${pageNum} จาก ${totalPages}) และสกัดข้อมูลออกมาเป็น JSON ตามโครงสร้างด้านล่างเท่านั้น (ห้ามใส่ markdown หรือคำอธิบายอื่นนอก JSON):

หลักการอ่านแบบผังสายส่ง 115 kV ของ กฟภ.:
1. **เลือกเฉพาะเสาที่ก่อสร้างใหม่หรือปรับปรุงใหม่** (ในแบบมักเขียนด้วยสีน้ำเงิน หรือเป็นลำดับเสาใหม่ เช่น P1, P2, P3, ... ไปจนถึงต้นสุดท้าย และมีกรอบระบุแบบโครงสร้างชี้ที่ต้นเสา เช่น "SS-TG-2", "SS-TG-5", "SS-DD-4", "SD-TG-4", "SD-TG-1(MP)", "SS-LA-1(MP)", "SS-SW-2", "SS-DD-3" เป็นต้น)
2. **ห้ามนับเสาสายส่งเดิมที่มีอยู่แล้ว** (ในแบบมักเขียนด้วยสีดำ เช่น P285, P286, P287, P288, P289 หรือเสาที่ระบุ (RM) ถูกรื้อถอน ยกเว้นต้นที่มีการดัดแปลง/ติดตั้งอุปกรณ์ใหม่)
3. อ่านรหัสโครงสร้าง (poleType) และแบบฐานราก (foundationType เช่น F1/1, FM1, F2, F3) จากกรอบสี่เหลี่ยมที่ชี้ไปยังต้นเสานั้นอย่างแม่นยำ
4. ตรวจสอบชนิดและความสูงเสา (poleSpec เช่น "คอร. 22 ม." หรือ "Monopole 20 ม.") จากป้าย "20m" / "(MP)" บนกรอบ หรือจากตารางสัญลักษณ์ (Legend) ด้านล่างของแบบ
5. อ่านระยะช่วงพาดระหว่างเสา (spanMeters เป็นตัวเลขหน่วยเมตร เช่น 34, 38, 23) ถ้ามีระบุอยู่ระหว่างต้นเสา
6. หากหน้านี้เป็น "แผนผังสังเขป" หรือมีระบุพิกัด "จุดเริ่มต้น Lat/Long" หรือ "จุดสิ้นสุด Lat/Long" หรือ "แบบเลขที่ (เช่น RN11-A03/680028)" ให้ดึงมาด้วย

ส่งคืน JSON รูปแบบนี้เท่านั้น:
{
  "pageRole": "key_map | plan_profile | other",
  "drawingNo": "",
  "sheetNo": "${pageNum}",
  "startLat": null,
  "startLng": null,
  "endLat": null,
  "endLng": null,
  "legendConcreteSpec": "คอร. 22 ม.",
  "legendMonoSpec": "Monopole 20 ม.",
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

        const payload = {
            model: 'gemini-2.5-flash',
            contents: [{
                parts: [
                    { text: prompt },
                    { inline_data: { mime_type: 'image/jpeg', data: base64Jpeg } }
                ]
            }],
            generationConfig: {
                temperature: 0.1,
                responseMimeType: 'application/json'
            }
        };

        let rawText = '';

        // 1. Prefer Supabase Edge Function gemini-proxy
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

        // 2. Direct fallback if local geminiApiKey exists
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
            if (!resp.ok) throw new Error(json?.error?.message || 'Gemini API Error');
            rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        }

        // Parse JSON robustly (strip accidental ```json fences if any)
        const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
        try {
            return JSON.parse(cleaned);
        } catch (_) {
            const mObj = cleaned.match(/\{[\s\S]*\}/);
            if (mObj) return JSON.parse(mObj[0]);
            return { pageRole: 'other', poles: [] };
        }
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
                const sheetNo = String(res.sheetNo || '').trim();

                if (!poleMap.has(normNo)) {
                    poleMap.set(normNo, {
                        towerNo: normNo,
                        poleType: pType || 'SS-TG-2',
                        poleSpec: pSpec,
                        foundationType: fType,
                        spanMeters: spanM,
                        sheetNo: sheetNo,
                        notes: notes
                    });
                } else {
                    // Merge richer attributes when the same pole appears on adjacent sheet match-line
                    const ex = poleMap.get(normNo);
                    if ((!ex.poleType || ex.poleType === 'SS-TG-2') && pType) ex.poleType = pType;
                    if (!ex.foundationType && fType) ex.foundationType = fType;
                    if (ex.spanMeters === null && spanM !== null) ex.spanMeters = spanM;
                    if (pSpec && pSpec.includes('Monopole')) ex.poleSpec = pSpec;
                    if (notes && !ex.notes.includes(notes)) {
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

                updateProg(`เตรียมอ่านแบบทั้งหมด ${pages.length} หน้า...`);

                // Process 2 pages concurrently for speed without overloading browser canvas/API
                const CONCURRENCY = 2;
                let cursor = 0;
                const worker = async () => {
                    while (cursor < pages.length && !state.cancelRequested) {
                        const pageNum = pages[cursor++];
                        try {
                            updateProg(`กำลังแปลงหน้า ${pageNum}/${endP} และให้ AI อ่านเบอร์เสาและชนิดแบบเสา... (เสร็จแล้ว ${doneCount}/${pages.length} หน้า)`);
                            const b64 = await renderPdfPageToJpegBase64(state.pdfDoc, pageNum);
                            if (state.cancelRequested) break;
                            const res = await callGeminiVisionForDrawingPage(b64, pageNum, state.totalPages);
                            res.sheetNo = String(pageNum);
                            pageResults.push(res);
                        } catch (pgErr) {
                            console.warn(`[DrawingParser] Page ${pageNum} warning:`, pgErr);
                            pageResults.push({ sheetNo: String(pageNum), poles: [], error: pgErr.message });
                        }
                        doneCount++;
                        const tempCount = mergeExtractedPages(pageResults).poles.length;
                        updateProg(`วิเคราะห์แล้ว ${doneCount}/${pages.length} หน้า • อ่านพบเสาใหม่แล้ว ${tempCount} ต้น`);
                    }
                };

                await Promise.all(Array.from({ length: Math.min(CONCURRENCY, pages.length) }, () => worker()));
            } else {
                if (progressBar) progressBar.style.width = '35%';
                if (progressText) progressText.textContent = 'กำลังส่งภาพแบบก่อสร้างให้ AI วิเคราะห์เบอร์เสาและชนิดแบบเสา...';
                const b64 = await readImageFileToJpegBase64(state.file);
                const res = await callGeminiVisionForDrawingPage(b64, 1, 1);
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
     * แสดงผลสรุปชนิดเสา + ตารางตรวจสอบ/แก้ไขก่อนนำเข้า Pole Matrix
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

        // Count by poleType and poleSpec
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
                <tr>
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

        // Compute fractional position along route using cumulative spanMeters if available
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
            // Optional: Update project Start/End GPS & fetch road route if extracted from drawing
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
