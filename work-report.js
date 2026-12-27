/**
 * ==============================================================================
 * PCTS (PEA Construction Tracking System)
 * Module: work-report.js - Work Operations & Photo Report Generator (Print/PDF)
 * ==============================================================================
 */

(function () {
    'use strict';

    // Store currently filtered report items for preview & export
    window.currentWorkReportItems = [];

    // Helper: Format Thai Date (วัน/เดือน/ปี พ.ศ.)
    function formatThaiDateString(dateStr) {
        if (!dateStr) return '-';
        if (typeof window.formatDateBE === 'function') {
            return window.formatDateBE(dateStr, '-');
        }
        try {
            const d = new Date(dateStr + (dateStr.length === 10 ? 'T00:00:00' : ''));
            if (isNaN(d.getTime())) return dateStr;
            const dd = String(d.getDate()).padStart(2, '0');
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            return `${dd}/${mm}/${d.getFullYear() + 543}`;
        } catch (e) {
            return dateStr;
        }
    }

    // Helper: Escape HTML
    function escapeHtmlForReport(str) {
        return typeof window.escapeHtmlForReport === 'function' ? window.escapeHtmlForReport(str) : String(str || '');
    }

    window.openWorkReportModal = function (targetProjectId = null) {
        const modal = document.getElementById('workReportModal');
        if (!modal) return;

        const projList = window.projects || [];
        const projSelect = document.getElementById('workReportProjectSelect');
        if (projSelect) {
            projSelect.innerHTML = '';
            projList.forEach(p => {
                const opt = document.createElement('option');
                opt.value = p.id;
                opt.textContent = p.name;
                projSelect.appendChild(opt);
            });

            // Determine which project to select
            if (targetProjectId) {
                projSelect.value = targetProjectId;
            } else if (window.currentProjectViewData && window.currentProjectViewData.id) {
                projSelect.value = window.currentProjectViewData.id;
            } else {
                const edSelect = document.getElementById('editorProjectSelect');
                if (edSelect && edSelect.value) {
                    projSelect.value = edSelect.value;
                } else if (projList.length > 0) {
                    projSelect.value = projList[0].id;
                }
            }
        }

        // Populate Tasks for selected project
        window.onWorkReportProjectChange(false);

        // Set intelligent default date range based on project's recorded dates
        const selProjId = parseInt(projSelect ? projSelect.value : (projList[0]?.id || 1));
        const p = projList.find(item => item.id === selProjId);
        const validGallery = (p && p.gallery) ? p.gallery.filter(g => g.date) : [];

        const startInput = document.getElementById('workReportStartDate');
        const endInput = document.getElementById('workReportEndDate');

        if (validGallery.length > 0) {
            const sortedDates = validGallery.map(g => g.date).sort();
            const latestDate = sortedDates[sortedDates.length - 1];
            const earliestDate = sortedDates[0];
            if (startInput) startInput.value = earliestDate;
            if (endInput) endInput.value = latestDate;
        } else {
            const todayStr = new Date().toISOString().split('T')[0];
            if (startInput) startInput.value = todayStr;
            if (endInput) endInput.value = todayStr;
        }

        // Highlight 'all' or active date preset if matching
        document.querySelectorAll('.btn-preset-chip').forEach(btn => btn.classList.remove('active'));

        // Generate initial preview
        window.generateWorkReportPreview();

        // Show modal
        modal.style.display = 'flex';

        // Initialize Digital Signature pads
        setTimeout(() => {
            if (typeof window.initPctsSignaturePads === 'function') {
                window.initPctsSignaturePads();
            }
            if (p) {
                const supEl = document.getElementById('sigSupervisorNameText');
                const conEl = document.getElementById('sigContractorNameText');
                const comEl = document.getElementById('sigCommitteeNameText');
                if (supEl) supEl.textContent = p.supervisor ? `(${p.supervisor})` : '-';
                if (conEl) conEl.textContent = p.contractor ? `(${p.contractor})` : '-';
                if (comEl) comEl.textContent = (p.committee1 || p.committee) ? `(${p.committee1 || p.committee})` : '-';
            }
        }, 120);
    };

    window.closeWorkReportModal = function () {
        const modal = document.getElementById('workReportModal');
        if (modal) modal.style.display = 'none';
    };

    window.onWorkReportProjectChange = function (refreshPreview = true) {
        const projSelect = document.getElementById('workReportProjectSelect');
        const taskSelect = document.getElementById('workReportTaskSelect');
        if (!projSelect || !taskSelect) return;

        const projList = window.projects || [];
        const projId = parseInt(projSelect.value);
        const p = projList.find(item => item.id === projId);

        taskSelect.innerHTML = '<option value="all">ทุกแผนงานย่อย</option>';
        if (p && p.tasks) {
            p.tasks.forEach(t => {
                const opt = document.createElement('option');
                opt.value = t.id;
                opt.textContent = `${t.name} (ความก้าวหน้า: ${t.actual || 0}%)`;
                taskSelect.appendChild(opt);
            });
        }

        // Update signer names below signature pads
        if (p) {
            const supEl = document.getElementById('sigSupervisorNameText');
            const conEl = document.getElementById('sigContractorNameText');
            const comEl = document.getElementById('sigCommitteeNameText');
            if (supEl) supEl.textContent = p.supervisor ? `(${p.supervisor})` : '-';
            if (conEl) conEl.textContent = p.contractor ? `(${p.contractor})` : '-';
            if (comEl) comEl.textContent = (p.committee1 || p.committee) ? `(${p.committee1 || p.committee})` : '-';
        }

        if (refreshPreview) {
            window.generateWorkReportPreview();
        }
    };

    window.setWorkReportDatePreset = function (preset) {
        const startInput = document.getElementById('workReportStartDate');
        const endInput = document.getElementById('workReportEndDate');
        if (!startInput || !endInput) return;

        const now = new Date();
        const todayStr = now.toISOString().split('T')[0];

        document.querySelectorAll('.btn-preset-chip').forEach(btn => btn.classList.remove('active'));
        if (window.event && window.event.target && window.event.target.classList.contains('btn-preset-chip')) {
            window.event.target.classList.add('active');
        }

        if (preset === 'today') {
            startInput.value = todayStr;
            endInput.value = todayStr;
        } else if (preset === 'yesterday') {
            const yest = new Date(now);
            yest.setDate(now.getDate() - 1);
            const yestStr = yest.toISOString().split('T')[0];
            startInput.value = yestStr;
            endInput.value = yestStr;
        } else if (preset === 'last7') {
            const d7 = new Date(now);
            d7.setDate(now.getDate() - 6);
            startInput.value = d7.toISOString().split('T')[0];
            endInput.value = todayStr;
        } else if (preset === 'thisMonth') {
            const year = now.getFullYear();
            const month = String(now.getMonth() + 1).padStart(2, '0');
            startInput.value = `${year}-${month}-01`;
            endInput.value = todayStr;
        } else if (preset === 'all') {
            startInput.value = '';
            endInput.value = '';
        }

        window.generateWorkReportPreview();
    };

    window.generateWorkReportPreview = function () {
        const projSelect = document.getElementById('workReportProjectSelect');
        const taskSelect = document.getElementById('workReportTaskSelect');
        const startInput = document.getElementById('workReportStartDate');
        const endInput = document.getElementById('workReportEndDate');
        const photosOnlyCb = document.getElementById('workReportPhotosOnly');
        const container = document.getElementById('workReportPreviewList');
        const countBadge = document.getElementById('workReportResultBadge');

        if (!projSelect || !container) return;

        const projList = window.projects || [];
        const projId = parseInt(projSelect.value);
        const p = projList.find(item => item.id === projId);

        if (!p) {
            container.innerHTML = '<div style="text-align: center; color: #94a3b8; padding: 30px;">ไม่พบข้อมูลโครงการ</div>';
            if (countBadge) countBadge.textContent = '0 รายการ';
            window.currentWorkReportItems = [];
            return;
        }

        const startDate = startInput ? startInput.value : '';
        const endDate = endInput ? endInput.value : '';
        const selectedTask = taskSelect ? taskSelect.value : 'all';
        const photosOnly = photosOnlyCb ? photosOnlyCb.checked : false;

        const rawGallery = p.gallery || [];

        // Filter items
        const filtered = rawGallery.filter((item) => {
            // Date filter
            if (item.date) {
                if (startDate && item.date < startDate) return false;
                if (endDate && item.date > endDate) return false;
            } else {
                if (startDate || endDate) return false;
            }

            // Task filter
            if (selectedTask !== 'all') {
                const taskIdNum = parseInt(selectedTask);
                const taskObj = p.tasks ? p.tasks.find(t => t.id === taskIdNum) : null;
                const matchesId = item.taskId === taskIdNum;
                const matchesName = taskObj && item.taskName === taskObj.name;
                if (!matchesId && !matchesName) return false;
            }

            // Photos only
            if (photosOnly && !item.url) {
                return false;
            }

            return true;
        });

        // Sort chronologically ascending (วัน -> เดือน -> ปี พ.ศ.)
        filtered.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));

        // Store in global window for printing
        window.currentWorkReportItems = filtered;

        const photoCount = filtered.filter(item => item.url).length;
        if (countBadge) {
            countBadge.textContent = `${filtered.length} รายการ (มีรูป ${photoCount} ภาพ)`;
        }

        if (filtered.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 35px 20px; color: #64748b;">
                    <i class="fa-regular fa-folder-open" style="font-size: 38px; color: #cbd5e1; margin-bottom: 12px; display: block;"></i>
                    <div style="font-size: 13.5px; font-weight: 600; color: #475569; margin-bottom: 4px;">ไม่พบข้อมูลผลงาน/ภาพถ่ายในช่วงวันที่ที่เลือก</div>
                    <p style="font-size: 12px; color: #94a3b8; margin: 0 0 14px 0;">ลองปรับเปลี่ยนช่วงวันที่ หรือเลือก "ทุกช่วงเวลา" เพื่อดูรายการผลงานทั้งหมดที่มีในระบบ</p>
                    <button type="button" class="btn btn-secondary" style="font-size: 11.5px; padding: 5px 12px;" onclick="setWorkReportDatePreset('all')">
                        <i class="fa-solid fa-arrows-rotate"></i> แสดงทุกช่วงเวลา
                    </button>
                </div>
            `;
            return;
        }

        let html = '';
        filtered.forEach((item, index) => {
            const thaiDate = formatThaiDateString(item.date);
            const taskName = item.taskName || (p.tasks?.find(t => t.id === item.taskId)?.name) || 'งานทั่วไป';
            const hasPhoto = Boolean(item.url);

            html += `
                <div class="work-report-preview-card">
                    <input type="checkbox" class="work-report-item-cb" data-index="${index}" checked style="margin-top: 6px; cursor: pointer; accent-color: var(--pea-purple); width: 16px; height: 16px;">
                    ${hasPhoto ? `
                        <img src="${item.url}" class="work-report-preview-thumb" alt="Photo" onclick="openImageModal('${item.url}')" title="คลิกเพื่อดูรูปภาพขนาดใหญ่" onerror="this.src='mascot.jpg'">
                    ` : `
                        <div class="work-report-preview-noimg" title="ไม่มีรูปภาพแนบ">
                            <i class="fa-solid fa-file-lines"></i>
                        </div>
                    `}
                    <div style="flex: 1; min-width: 0;">
                        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 4px; flex-wrap: wrap;">
                            <span style="font-size: 12px; font-weight: 700; color: #742C81; display: inline-flex; align-items: center; gap: 4px;">
                                <i class="fa-solid fa-calendar-day"></i> ${thaiDate}
                            </span>
                            <span class="status-badge" style="background: #e2e8f0; color: #334155; font-size: 10.5px; max-width: 280px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                                <i class="fa-solid fa-tag" style="color: #64748b;"></i> ${escapeHtmlForReport(taskName)}
                            </span>
                        </div>
                        <div style="font-size: 12px; color: #1e293b; line-height: 1.5; word-break: break-word;">
                            ${escapeHtmlForReport(item.desc || 'ไม่มีคำอธิบาย')}
                        </div>
                        ${hasPhoto ? `
                            <div style="margin-top: 4px; font-size: 10.5px; color: #10B981; display: inline-flex; align-items: center; gap: 4px;">
                                <i class="fa-solid fa-camera"></i> มีรูปภาพแนบ
                            </div>
                        ` : ''}
                    </div>
                </div>
            `;
        });

        container.innerHTML = html;
    };

    window.toggleWorkReportSelectAll = function (selectAll) {
        const cbs = document.querySelectorAll('.work-report-item-cb');
        cbs.forEach(cb => cb.checked = selectAll);
    };

    // Helper: Parse embedded inspector metadata "[ผู้ตรวจ: ... | รหัส: ... | ตำแหน่ง: ...]" out of item.desc
    function parseWorkItemDescription(rawDesc, item) {
        let cleanText = String(rawDesc || '').trim();
        let inspectorName = item?.uploaderName || '';
        let inspectorEmpId = item?.uploaderEmpId || '';
        let inspectorPos = item?.uploaderPosition || '';

        const tagMatch = cleanText.match(/\[\s*ผู้ตรวจ:\s*([^|\]]*?)(?:\|\s*รหัส:\s*([^|\]]*?))?(?:\|\s*ตำแหน่ง:\s*([^\]]*?))?\]\s*$/);
        if (tagMatch) {
            cleanText = cleanText.slice(0, tagMatch.index).trim();
            if (!inspectorName && tagMatch[1]) inspectorName = tagMatch[1].trim();
            if (!inspectorEmpId && tagMatch[2]) inspectorEmpId = tagMatch[2].trim();
            if (!inspectorPos && tagMatch[3]) inspectorPos = tagMatch[3].trim();
        }

        if (!cleanText) cleanText = 'ปฏิบัติงานตามแผนงานปกติ';

        let inspectorLabel = '';
        if (inspectorName && inspectorName !== '-') {
            inspectorLabel = inspectorName;
            if (inspectorEmpId && inspectorEmpId !== '-') {
                inspectorLabel += ` (${inspectorEmpId})`;
            }
        }

        return {
            cleanText,
            inspectorLabel,
            inspectorPos
        };
    }

    // Helper: Estimate vertical height units of a card for balanced A4 pagination
    function estimateCardHeightUnits(parsedDesc, hasPhoto, isLandscape) {
        const text = parsedDesc.cleanText || '';
        const explicitLines = text.split(/\r?\n/).length;
        const charsPerLine = isLandscape ? 42 : 54;
        const wrappedLines = Math.ceil(text.length / charsPerLine);
        const estLines = Math.max(explicitLines, wrappedLines, 1);

        if (isLandscape) {
            return hasPhoto ? Math.max(210, 170 + Math.max(0, estLines - 4) * 15) : Math.max(135, 105 + Math.max(0, estLines - 3) * 15);
        }
        if (hasPhoto) {
            return 205 + Math.max(0, estLines - 5) * 16;
        }
        return 108 + Math.max(0, estLines - 3) * 16;
    }

    window.buildWorkReportPayload = function () {
        const projSelect = document.getElementById('workReportProjectSelect');
        if (!projSelect) return null;

        const projList = window.projects || [];
        const projId = parseInt(projSelect.value);
        const p = projList.find(item => item.id === projId);
        if (!p) {
            alert('ไม่พบข้อมูลโครงการ');
            return null;
        }

        const startInput = document.getElementById('workReportStartDate');
        const endInput = document.getElementById('workReportEndDate');
        const includeSignatures = document.getElementById('workReportIncludeSignatures')?.checked ?? true;
        const orientation = document.getElementById('workReportOrientation')?.value || 'portrait';
        const isLandscape = orientation === 'landscape';

        // Get checked indices
        const checkedBoxes = Array.from(document.querySelectorAll('.work-report-item-cb:checked'));
        if (checkedBoxes.length === 0) {
            alert('กรุณาเลือกอย่างน้อย 1 รายการเพื่อออกรายงาน');
            return null;
        }

        const selectedItems = checkedBoxes.map(cb => {
            const idx = parseInt(cb.dataset.index);
            return window.currentWorkReportItems[idx];
        }).filter(Boolean);

        const todayThai = typeof window.formatDateBE === 'function'
            ? window.formatDateBE(new Date())
            : formatThaiDateString(new Date().toISOString().slice(0, 10));
        const printTimestamp = typeof window.formatDateTimeBE === 'function'
            ? window.formatDateTimeBE(new Date())
            : new Date().toLocaleDateString('th-TH', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });

        const startDateVal = startInput ? startInput.value : '';
        const endDateVal = endInput ? endInput.value : '';

        let datePeriodText = 'ข้อมูลการปฏิบัติงานทั้งหมด';
        if (startDateVal && endDateVal) {
            if (startDateVal === endDateVal) {
                datePeriodText = `ประจำวันที่ ${formatThaiDateString(startDateVal)}`;
            } else {
                datePeriodText = `ระหว่างวันที่ ${formatThaiDateString(startDateVal)} ถึง ${formatThaiDateString(endDateVal)}`;
            }
        } else if (startDateVal) {
            datePeriodText = `ตั้งแต่วันที่ ${formatThaiDateString(startDateVal)} เป็นต้นไป`;
        } else if (endDateVal) {
            datePeriodText = `จนถึงวันที่ ${formatThaiDateString(endDateVal)}`;
        }

        const photoCount = selectedItems.filter(item => item.url).length;
        const uniqueTasks = Array.from(new Set(selectedItems.map(item => item.taskName || 'งานทั่วไป')));

        // Build individual card HTML + height estimate
        const preparedCards = selectedItems.map((item, index) => {
            const thaiDate = formatThaiDateString(item.date);
            const taskName = item.taskName || (p.tasks?.find(t => t.id === item.taskId)?.name) || 'งานทั่วไป';
            const taskObj = p.tasks?.find(t => t.name === taskName || t.id === item.taskId);
            const taskActual = (taskObj && taskObj.actual !== undefined && taskObj.actual !== null) ? Number(taskObj.actual) : null;
            const hasPhoto = Boolean(item.url);
            const parsed = parseWorkItemDescription(item.desc, item);
            const estUnits = estimateCardHeightUnits(parsed, hasPhoto, isLandscape);

            const inspectorHtml = parsed.inspectorLabel
                ? `<span><i class="fa-solid fa-user-check" style="color:#742C81;"></i> ผู้รายงาน: <strong>${escapeHtmlForReport(parsed.inspectorLabel)}</strong></span>`
                : `<span><i class="fa-solid fa-circle-check" style="color:#10B981;"></i> บันทึกผ่านระบบ PCTS</span>`;

            const cardHtml = `
                <div class="work-report-item-card ${hasPhoto ? 'has-photo' : 'no-photo'}">
                    <div class="work-report-item-header">
                        <div class="work-report-item-header-left">
                            <span class="report-item-num">#${index + 1}</span>
                            <span class="report-item-date"><i class="fa-regular fa-calendar"></i> ${thaiDate}</span>
                        </div>
                        <div class="work-report-item-header-right">
                            <span class="badge-report-task"><i class="fa-solid fa-layer-group"></i> ${escapeHtmlForReport(taskName)}</span>
                            ${taskActual !== null ? `<span class="badge-report-actual">สะสม ${Number.isInteger(taskActual) ? taskActual : taskActual.toFixed(1)}%</span>` : ''}
                        </div>
                    </div>
                    <div class="work-report-item-body">
                        ${hasPhoto ? `
                            <div class="work-report-photo-col">
                                <div class="work-report-img-wrapper">
                                    <img src="${item.url}" alt="ภาพถ่ายหน้างาน" onerror="this.src='mascot.jpg'">
                                </div>
                            </div>
                            <div class="work-report-desc-col">
                                <div class="desc-title"><i class="fa-solid fa-clipboard-check"></i> รายละเอียดการปฏิบัติงาน</div>
                                <div class="desc-box">${escapeHtmlForReport(parsed.cleanText)}</div>
                                <div class="desc-meta">
                                    ${inspectorHtml}
                                    <span>วันที่บันทึก: ${thaiDate}</span>
                                </div>
                            </div>
                        ` : `
                            <div class="work-report-desc-col full-width">
                                <div class="desc-title text-only-title"><i class="fa-solid fa-file-lines"></i> บันทึกผลการปฏิบัติงาน (ไม่มีภาพถ่ายแนบ)</div>
                                <div class="desc-box text-only-box">${escapeHtmlForReport(parsed.cleanText)}</div>
                                <div class="desc-meta">
                                    ${inspectorHtml}
                                    <span>วันที่บันทึก: ${thaiDate}</span>
                                </div>
                            </div>
                        `}
                    </div>
                </div>
            `;

            return { html: cardHtml, units: estUnits, hasPhoto };
        });

        // 3-Party Signatures HTML
        let signaturesHtml = '';
        if (includeSignatures) {
            const digitalSigs = (typeof window.getPctsSignatures === 'function')
                ? window.getPctsSignatures()
                : { supervisor: null, contractor: null, committee: null };

            const sigImgSupervisor = digitalSigs.supervisor
                ? `<div class="sig-img-box"><img src="${digitalSigs.supervisor}" alt="Supervisor Signature"></div>`
                : `<div class="sig-space"></div>`;

            const sigImgContractor = digitalSigs.contractor
                ? `<div class="sig-img-box"><img src="${digitalSigs.contractor}" alt="Contractor Signature"></div>`
                : `<div class="sig-space"></div>`;

            const sigImgCommittee = digitalSigs.committee
                ? `<div class="sig-img-box"><img src="${digitalSigs.committee}" alt="Committee Signature"></div>`
                : `<div class="sig-space"></div>`;

            signaturesHtml = `
                <div class="signatures-section">
                    <div class="print-section-header">
                        <span class="section-icon"><i class="fa-solid fa-file-signature"></i></span>
                        <h2 class="print-section-title">การตรวจรับและรับรองผลการปฏิบัติงานก่อสร้าง</h2>
                    </div>
                    <div class="sig-cert-note">
                        ขอรับรองว่าการปฏิบัติงาน คำอธิบาย และภาพถ่ายประกอบข้างต้น เป็นผลการดำเนินงานจริง ณ สถานที่ก่อสร้างโครงการ
                    </div>
                    <div class="signatures-grid">
                        <div class="signature-card">
                            <div class="sig-title">ผู้ควบคุมงาน</div>
                            ${sigImgSupervisor}
                            <div class="sig-dots">..........................................................</div>
                            <div class="sig-name">( ${escapeHtmlForReport(p.supervisor || '..............................................')} )</div>
                            <div class="sig-position">ผู้ควบคุมงาน การไฟฟ้าส่วนภูมิภาค</div>
                            <div class="sig-date">${digitalSigs.supervisor ? `วันที่ ${todayThai}` : 'วันที่ ....... / ....... / .............'}</div>
                        </div>
                        <div class="signature-card">
                            <div class="sig-title">${p.type === 'ดำเนินการเอง' ? 'หัวหน้าชุดงาน / ผู้ปฏิบัติงาน' : 'ผู้รับจ้าง / ผู้แทนผู้รับจ้าง'}</div>
                            ${sigImgContractor}
                            <div class="sig-dots">..........................................................</div>
                            <div class="sig-name">( ${escapeHtmlForReport(p.contractor || '..............................................')} )</div>
                            <div class="sig-position">${p.type === 'ดำเนินการเอง' ? 'การไฟฟ้าส่วนภูมิภาค' : 'ผู้รับจ้างตามสัญญา'}</div>
                            <div class="sig-date">${digitalSigs.contractor ? `วันที่ ${todayThai}` : 'วันที่ ....... / ....... / .............'}</div>
                        </div>
                        <div class="signature-card">
                            <div class="sig-title">ประธานกรรมการตรวจรับพัสดุ</div>
                            ${sigImgCommittee}
                            <div class="sig-dots">..........................................................</div>
                            <div class="sig-name">( ${escapeHtmlForReport(p.committee1 || p.committee || '..............................................')} )</div>
                            <div class="sig-position">ประธานกรรมการตรวจรับพัสดุ</div>
                            <div class="sig-date">${digitalSigs.committee ? `วันที่ ${todayThai}` : 'วันที่ ....... / ....... / .............'}</div>
                        </div>
                    </div>
                </div>
            `;
        }

        // Paginate cards cleanly into discrete A4 pages
        const pagesSpec = [];
        if (isLandscape) {
            // Landscape uses a crisp 2-column grid: Page 1 holds up to 2 cards (1 row), Page 2+ holds up to 4 cards (2 rows)
            let cursor = 0;
            const firstCount = Math.min(2, preparedCards.length);
            pagesSpec.push({
                isFirst: true,
                cards: preparedCards.slice(0, firstCount),
                usedRows: firstCount > 0 ? 1 : 0,
                maxRows: 1,
                hasSignatures: false
            });
            cursor = firstCount;
            while (cursor < preparedCards.length) {
                const chunk = preparedCards.slice(cursor, cursor + 4);
                pagesSpec.push({
                    isFirst: false,
                    cards: chunk,
                    usedRows: Math.ceil(chunk.length / 2),
                    maxRows: 2,
                    hasSignatures: false
                });
                cursor += chunk.length;
            }
            if (includeSignatures) {
                const lastPg = pagesSpec[pagesSpec.length - 1];
                if (!lastPg.isFirst && lastPg.usedRows <= 1) {
                    lastPg.hasSignatures = true;
                } else {
                    pagesSpec.push({ isFirst: false, cards: [], usedRows: 0, maxRows: 2, hasSignatures: true });
                }
            }
        } else {
            // Portrait uses vertical card stack packed by height budget so no page ever overflows or looks sparse
            const FIRST_PAGE_BUDGET = 670; // Comfortably fits 3 standard photo cards (~210u each) or 2 long-text photo cards
            const NEXT_PAGE_BUDGET = 910;  // Comfortably fits 4 standard photo cards or 3 long-text photo cards
            const SIG_UNITS = 235;

            let currentCards = [];
            let currentBudget = FIRST_PAGE_BUDGET;
            let currentUsed = 0;
            let isFirst = true;

            preparedCards.forEach((card) => {
                if (currentCards.length > 0 && (currentUsed + card.units > currentBudget)) {
                    pagesSpec.push({
                        isFirst,
                        cards: currentCards,
                        usedUnits: currentUsed,
                        budgetUnits: currentBudget,
                        hasSignatures: false
                    });
                    isFirst = false;
                    currentCards = [card];
                    currentBudget = NEXT_PAGE_BUDGET;
                    currentUsed = card.units;
                } else {
                    currentCards.push(card);
                    currentUsed += card.units;
                }
            });

            pagesSpec.push({
                isFirst,
                cards: currentCards,
                usedUnits: currentUsed,
                budgetUnits: currentBudget,
                hasSignatures: false
            });

            if (includeSignatures) {
                const lastPg = pagesSpec[pagesSpec.length - 1];
                if ((lastPg.usedUnits + SIG_UNITS) <= lastPg.budgetUnits) {
                    lastPg.hasSignatures = true;
                } else {
                    pagesSpec.push({
                        isFirst: false,
                        cards: [],
                        usedUnits: SIG_UNITS,
                        budgetUnits: NEXT_PAGE_BUDGET,
                        hasSignatures: true
                    });
                }
            }
        }

        const totalPages = pagesSpec.length;
        const sheetWidthPx = isLandscape ? 1060 : 760;
        const sheetMinHeightPx = isLandscape ? 738 : 1118;

        const firstPageIntroHtml = `
            <div class="report-header">
                <div class="report-header-left">
                    <div class="pea-emblem-badge">
                        <i class="fa-solid fa-bolt"></i>
                    </div>
                    <div class="report-title-block">
                        <h1>รายงานผลการปฏิบัติงานก่อสร้างและภาพถ่ายประกอบ</h1>
                        <div class="doc-subtitle">แผนกจัดการงานก่อสร้างระบบส่งและสถานีไฟฟ้า กองก่อสร้างระบบไฟฟ้าและงานโยธา ฝ่ายวิศวกรรมและบริการ</div>
                        <div class="doc-subtitle-org">การไฟฟ้าส่วนภูมิภาค เขต 3 (ภาคกลาง) จังหวัดนครปฐม &bull; ${escapeHtmlForReport(datePeriodText)}</div>
                    </div>
                </div>
                <div class="report-header-right">
                    <div class="brand-pcts">PCTS</div>
                    <div class="brand-sub">PEA Construction Tracking</div>
                    <span class="report-meta-tag">ออกเอกสาร: ${printTimestamp}</span>
                </div>
            </div>

            <table class="info-table">
                <tr>
                    <td class="label-cell">โครงการ:</td>
                    <td class="value-cell" colspan="3"><strong>${escapeHtmlForReport(p.name)}</strong></td>
                </tr>
                <tr>
                    <td class="label-cell">ประเภทงาน:</td>
                    <td class="value-cell"><strong>${escapeHtmlForReport(p.type || '-')}</strong></td>
                    <td class="label-cell">ระยะเวลาตามสัญญา:</td>
                    <td class="value-cell">${escapeHtmlForReport(p.duration || '-')}</td>
                </tr>
                <tr>
                    <td class="label-cell">ผู้ควบคุมงาน (กฟภ.):</td>
                    <td class="value-cell">${escapeHtmlForReport(p.supervisor || '-')}</td>
                    <td class="label-cell">ผู้รับจ้าง/ผู้ปฏิบัติงาน:</td>
                    <td class="value-cell">${escapeHtmlForReport(p.contractor || '-')}</td>
                </tr>
                <tr>
                    <td class="label-cell">ประธานตรวจรับ:</td>
                    <td class="value-cell">${escapeHtmlForReport(p.committee1 || p.committee || '-')}</td>
                    <td class="label-cell">ช่วงเวลาที่รายงาน:</td>
                    <td class="value-cell"><strong style="color: #742C81;">${escapeHtmlForReport(datePeriodText)}</strong></td>
                </tr>
            </table>

            <div class="kpi-summary-strip">
                <div class="kpi-summary-box">
                    <span class="kpi-label">จำนวนรายการปฏิบัติงาน</span>
                    <span class="kpi-val">${selectedItems.length} รายการ</span>
                </div>
                <div class="kpi-summary-box" style="border-left-color: #2563EB;">
                    <span class="kpi-label">จำนวนภาพถ่ายแนบประกอบ</span>
                    <span class="kpi-val" style="color: #2563EB;">${photoCount} ภาพ</span>
                </div>
                <div class="kpi-summary-box" style="border-left-color: #10B981;">
                    <span class="kpi-label">แผนงานย่อยที่รายงาน</span>
                    <span class="kpi-val" style="color: #10B981;">${uniqueTasks.length} แผนงาน</span>
                </div>
            </div>
        `;

        const sheetHtmlList = pagesSpec.map((pg, idx) => {
            const pageNo = idx + 1;
            const runningHeaderHtml = pg.isFirst
                ? firstPageIntroHtml
                : `
                    <div class="continuation-header">
                        <div class="cont-left">
                            <span class="cont-badge">PCTS</span>
                            <div>
                                <div class="cont-title">รายงานผลการปฏิบัติงานก่อสร้าง &bull; ${escapeHtmlForReport(p.name)}</div>
                                <div class="cont-sub">${escapeHtmlForReport(datePeriodText)}</div>
                            </div>
                        </div>
                        <div class="cont-right">แผ่นที่ ${pageNo} จาก ${totalPages}</div>
                    </div>
                `;

            const itemsSectionHtml = pg.cards.length > 0
                ? `
                    <div class="work-report-items-section">
                        ${pg.isFirst ? `
                            <div class="print-section-header">
                                <span class="section-icon"><i class="fa-solid fa-camera-retro"></i></span>
                                <h2 class="print-section-title">บันทึกผลการปฏิบัติงาน คำอธิบาย และภาพถ่ายหน้างาน</h2>
                            </div>
                        ` : ''}
                        <div class="wr-items-grid ${isLandscape ? 'landscape-grid' : 'portrait-stack'}">
                            ${pg.cards.map(c => c.html).join('')}
                        </div>
                    </div>
                `
                : '';

            const sigBlockHtml = pg.hasSignatures ? signaturesHtml : '';

            return `
                <div class="wr-a4-sheet ${idx < totalPages - 1 ? 'has-page-break' : ''}">
                    <div class="wr-sheet-body">
                        ${runningHeaderHtml}
                        ${itemsSectionHtml}
                        ${sigBlockHtml}
                    </div>
                    <div class="report-footer">
                        <span>แผนกจัดการงานก่อสร้างระบบส่งและสถานีไฟฟ้า กองก่อสร้างระบบไฟฟ้าและงานโยธา ฝ่ายวิศวกรรมและบริการ กฟก.3 (PCTS)</span>
                        <span>วันที่พิมพ์: ${todayThai} &bull; <strong>หน้า ${pageNo} / ${totalPages}</strong></span>
                    </div>
                </div>
            `;
        });

        // Styles for Discrete A4 Report Sheets
        const reportStyles = `
            @page {
                size: A4 ${orientation};
                margin: 8mm 10mm 8mm 10mm;
            }
            * {
                box-sizing: border-box;
                margin: 0;
                padding: 0;
            }
            body {
                font-family: 'Sarabun', 'Prompt', sans-serif;
                color: #1E293B;
                background-color: #FFFFFF;
                font-size: 11px;
                line-height: 1.45;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
            }
            h1, h2, h3, h4, .font-prompt {
                font-family: 'Prompt', 'Sarabun', sans-serif;
            }

            .print-action-bar {
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                background: linear-gradient(135deg, #742C81 0%, #531B5E 100%);
                padding: 11px 22px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                z-index: 9999;
                box-shadow: 0 4px 15px rgba(0,0,0,0.22);
            }
            .print-action-info {
                color: white;
                font-size: 13px;
            }
            .print-action-info strong {
                font-family: 'Prompt', sans-serif;
                font-size: 14.5px;
                margin-right: 8px;
            }
            .print-action-buttons {
                display: flex;
                gap: 10px;
                flex-wrap: wrap;
            }
            .btn-print-action {
                padding: 7px 16px;
                border-radius: 7px;
                font-family: 'Prompt', sans-serif;
                font-size: 12.5px;
                font-weight: 600;
                cursor: pointer;
                border: none;
                display: inline-flex;
                align-items: center;
                gap: 7px;
            }
            .btn-print-primary { background: white; color: #742C81; }
            .btn-print-dl { background: #10B981; color: #FFFFFF; }
            .btn-print-close { background: rgba(255,255,255,0.2); color: white; border: 1px solid rgba(255,255,255,0.3); }

            /* Discrete A4 Sheet Box */
            .wr-a4-sheet {
                width: ${sheetWidthPx}px;
                min-height: ${sheetMinHeightPx}px;
                background: #FFFFFF;
                color: #1E293B;
                padding: 14px 16px 12px 16px;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                box-sizing: border-box;
                position: relative;
            }
            .wr-sheet-body {
                display: flex;
                flex-direction: column;
                flex: 1;
            }

            /* Page 1 Official Header */
            .report-header {
                display: flex;
                justify-content: space-between;
                align-items: flex-start;
                gap: 12px;
                padding-bottom: 9px;
                border-bottom: 2.5px solid #742C81;
                margin-bottom: 10px;
            }
            .report-header-left {
                display: flex;
                align-items: center;
                gap: 11px;
                flex: 1;
                min-width: 0;
            }
            .pea-emblem-badge {
                width: 40px;
                height: 40px;
                background: linear-gradient(135deg, #742C81 0%, #531B5E 100%);
                color: #FBBF24;
                border-radius: 9px;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 19px;
                flex-shrink: 0;
            }
            .report-title-block h1 {
                font-size: 15px;
                color: #742C81;
                font-weight: 700;
                line-height: 1.25;
                margin: 0;
            }
            .report-title-block .doc-subtitle {
                font-size: 10px;
                color: #334155;
                font-weight: 600;
                margin-top: 2px;
                line-height: 1.3;
            }
            .report-title-block .doc-subtitle-org {
                font-size: 9.8px;
                color: #64748B;
                margin-top: 1px;
                line-height: 1.3;
            }
            .report-header-right {
                text-align: right;
                flex-shrink: 0;
            }
            .brand-pcts {
                font-family: 'Prompt', sans-serif;
                font-size: 15px;
                font-weight: 800;
                color: #742C81;
                letter-spacing: 0.8px;
                line-height: 1.1;
            }
            .brand-sub {
                font-size: 8.8px;
                color: #64748B;
            }
            .report-meta-tag {
                display: inline-block;
                background: #F1F5F9;
                color: #475569;
                padding: 2px 7px;
                border-radius: 4px;
                font-size: 9px;
                margin-top: 3px;
                border: 1px solid #E2E8F0;
            }

            /* Continuation Header on Page 2+ */
            .continuation-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding-bottom: 7px;
                margin-bottom: 11px;
                border-bottom: 2px solid #742C81;
            }
            .cont-left {
                display: flex;
                align-items: center;
                gap: 9px;
                min-width: 0;
            }
            .cont-badge {
                background: #742C81;
                color: #FFFFFF;
                font-family: 'Prompt', sans-serif;
                font-weight: 700;
                font-size: 10px;
                padding: 3px 8px;
                border-radius: 5px;
                letter-spacing: 0.5px;
                flex-shrink: 0;
            }
            .cont-title {
                font-family: 'Prompt', sans-serif;
                font-size: 11.5px;
                font-weight: 700;
                color: #1E293B;
                line-height: 1.25;
            }
            .cont-sub {
                font-size: 9.5px;
                color: #64748B;
            }
            .cont-right {
                font-family: 'Prompt', sans-serif;
                font-size: 10px;
                font-weight: 600;
                color: #742C81;
                background: #F5EFF7;
                border: 1px solid #E2D1E8;
                padding: 3px 9px;
                border-radius: 999px;
                flex-shrink: 0;
            }

            /* Project Info Table */
            .info-table {
                width: 100%;
                border-collapse: collapse;
                border: 1px solid #CBD5E1;
                font-size: 10.5px;
                margin-bottom: 10px;
            }
            .info-table td {
                padding: 4.5px 9px;
                border: 1px solid #E2E8F0;
                vertical-align: middle;
            }
            .info-table .label-cell {
                background: #F8FAFC;
                color: #475569;
                font-weight: 700;
                width: 130px;
                white-space: nowrap;
            }
            .info-table .value-cell {
                color: #0F172A;
            }

            /* KPI Strip */
            .kpi-summary-strip {
                display: grid;
                grid-template-columns: repeat(3, 1fr);
                gap: 9px;
                margin-bottom: 11px;
            }
            .kpi-summary-box {
                background: #F8FAFC;
                border: 1px solid #E2E8F0;
                border-left: 3.5px solid #742C81;
                border-radius: 6px;
                padding: 6px 11px;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
            .kpi-summary-box .kpi-label {
                font-size: 10px;
                color: #475569;
                font-weight: 600;
            }
            .kpi-summary-box .kpi-val {
                font-family: 'Prompt', sans-serif;
                font-size: 14.5px;
                font-weight: 700;
                color: #742C81;
            }

            /* Section Header */
            .print-section-header {
                display: flex;
                align-items: center;
                gap: 7px;
                border-bottom: 1.5px solid #E2E8F0;
                padding-bottom: 4px;
                margin-bottom: 9px;
            }
            .section-icon {
                color: #742C81;
                font-size: 13px;
            }
            .print-section-title {
                font-size: 12.5px;
                color: #742C81;
                font-weight: 700;
            }

            /* Items Grid / Stack */
            .wr-items-grid.portrait-stack {
                display: flex;
                flex-direction: column;
                gap: 10px;
            }
            .wr-items-grid.landscape-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 10px;
                align-items: stretch;
            }

            /* Individual Work Report Card */
            .work-report-item-card {
                border: 1px solid #CBD5E1;
                border-radius: 8px;
                overflow: hidden;
                background: #FFFFFF;
                display: flex;
                flex-direction: column;
                page-break-inside: avoid;
                break-inside: avoid;
            }
            .work-report-item-header {
                background: linear-gradient(90deg, #F8F4FA 0%, #F8FAFC 100%);
                padding: 5px 10px;
                border-bottom: 1px solid #E2E8F0;
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 8px;
                font-size: 10.5px;
            }
            .work-report-item-header-left {
                display: flex;
                align-items: center;
                gap: 7px;
                flex-shrink: 0;
            }
            .report-item-num {
                background: #742C81;
                color: #FFFFFF;
                font-family: 'Prompt', sans-serif;
                font-size: 9.5px;
                font-weight: 700;
                padding: 1px 6px;
                border-radius: 4px;
            }
            .report-item-date {
                color: #1E293B;
                font-weight: 700;
            }
            .work-report-item-header-right {
                display: flex;
                align-items: center;
                gap: 5px;
                min-width: 0;
                flex-wrap: wrap;
                justify-content: flex-end;
            }
            .badge-report-task {
                background: #EFE5F4;
                color: #6B21A8;
                padding: 1.5px 8px;
                border-radius: 999px;
                font-size: 9.8px;
                font-weight: 700;
                max-width: 250px;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }
            .badge-report-actual {
                background: #DCFCE7;
                color: #166534;
                border: 1px solid #BBF7D0;
                padding: 1.5px 7px;
                border-radius: 999px;
                font-size: 9.5px;
                font-weight: 700;
                white-space: nowrap;
            }

            .work-report-item-body {
                display: flex;
                gap: 11px;
                padding: 9px 10px;
                align-items: stretch;
                flex: 1;
            }
            .work-report-photo-col {
                width: ${isLandscape ? '205px' : '228px'};
                flex-shrink: 0;
                display: flex;
                flex-direction: column;
            }
            .work-report-img-wrapper {
                width: 100%;
                height: ${isLandscape ? '152px' : '162px'};
                background: #0F172A;
                border-radius: 6px;
                overflow: hidden;
                border: 1px solid #CBD5E1;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .work-report-img-wrapper img {
                max-width: 100%;
                max-height: 100%;
                width: auto;
                height: auto;
                object-fit: contain;
                display: block;
            }
            .work-report-desc-col {
                flex: 1;
                min-width: 0;
                display: flex;
                flex-direction: column;
            }
            .work-report-desc-col.full-width {
                width: 100%;
            }
            .desc-title {
                font-weight: 700;
                color: #742C81;
                font-size: 10.5px;
                margin-bottom: 4px;
            }
            .desc-title.text-only-title {
                color: #1D4ED8;
            }
            .desc-box {
                background: #F8FAFC;
                border: 1px solid #E2E8F0;
                border-left: 3px solid #742C81;
                border-radius: 5px;
                padding: 7px 10px;
                font-size: 10.8px;
                color: #1E293B;
                line-height: 1.5;
                flex: 1;
                min-height: 58px;
                white-space: pre-wrap;
                word-break: break-word;
            }
            .desc-box.text-only-box {
                border-left-color: #2563EB;
                min-height: 44px;
            }
            .desc-meta {
                margin-top: 5px;
                font-size: 9.5px;
                color: #64748B;
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 8px;
            }

            /* 3-Party Signatures */
            .signatures-section {
                margin-top: 12px;
                padding-top: 4px;
                page-break-inside: avoid;
                break-inside: avoid;
            }
            .sig-cert-note {
                font-size: 10px;
                color: #64748B;
                margin-bottom: 9px;
                font-style: italic;
            }
            .signatures-grid {
                display: grid;
                grid-template-columns: repeat(3, 1fr);
                gap: 11px;
            }
            .signature-card {
                border: 1px solid #CBD5E1;
                border-radius: 7px;
                padding: 10px 10px 9px 10px;
                text-align: center;
                background: #FFFFFF;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                min-height: 148px;
            }
            .sig-title {
                font-weight: 700;
                color: #742C81;
                font-size: 10.8px;
                border-bottom: 1px solid #E2E8F0;
                padding-bottom: 4px;
                margin-bottom: 8px;
            }
            .sig-space {
                height: 40px;
            }
            .sig-img-box {
                height: 42px;
                display: flex;
                align-items: center;
                justify-content: center;
                margin-bottom: 2px;
            }
            .sig-img-box img {
                max-height: 38px;
                max-width: 130px;
                object-fit: contain;
            }
            .sig-dots {
                color: #64748B;
                letter-spacing: 1.4px;
                font-size: 9.5px;
                margin-bottom: 3px;
            }
            .sig-name {
                font-size: 10.5px;
                font-weight: 600;
                color: #0F172A;
                margin-bottom: 2px;
            }
            .sig-position {
                font-size: 9.5px;
                color: #64748B;
                margin-bottom: 2px;
            }
            .sig-date {
                font-size: 9.2px;
                color: #64748B;
            }

            /* Official Page Footer (Pinned to bottom of every A4 sheet) */
            .report-footer {
                margin-top: auto;
                padding-top: 7px;
                border-top: 1px solid #CBD5E1;
                display: flex;
                justify-content: space-between;
                align-items: center;
                font-size: 9.2px;
                color: #64748B;
            }
            .report-footer strong {
                color: #742C81;
                font-family: 'Prompt', sans-serif;
            }

            @media print {
                .print-action-bar { display: none !important; }
                body { padding: 0 !important; margin: 0 !important; background: #FFFFFF !important; }
                .report-page-container { display: block !important; padding: 0 !important; margin: 0 !important; background: transparent !important; }
                .wr-a4-sheet {
                    width: 100% !important;
                    min-height: ${isLandscape ? '184mm' : '268mm'} !important;
                    padding: 1.5mm 2mm !important;
                    box-shadow: none !important;
                    margin: 0 !important;
                    border: none !important;
                }
                .wr-a4-sheet.has-page-break {
                    page-break-after: always !important;
                    break-after: page !important;
                }
            }

            @media screen {
                body {
                    padding-top: 58px;
                    background-color: #E2E8F0;
                }
                .report-page-container {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 20px;
                    padding: 22px 16px 36px 16px;
                }
                .wr-a4-sheet {
                    box-shadow: 0 8px 28px rgba(15, 23, 42, 0.14);
                    border-radius: 6px;
                }
            }
        `;

        const bodyContainerHtml = sheetHtmlList.join('\n');
        const cleanProjectNameForPopup = (p.name || 'Project').replace(/[\\/:*?"<>|]/g, '_').trim();
        const dateTagForPopup = new Date().toISOString().split('T')[0];

        const fullDocHtml = `
            <!DOCTYPE html>
            <html lang="th">
            <head>
                <meta charset="UTF-8">
                <title>รายงานผลการปฏิบัติงาน_${escapeHtmlForReport(p.name)}_${escapeHtmlForReport(datePeriodText)}</title>
                <link href="https://fonts.googleapis.com/css2?family=Prompt:wght@400;500;600;700&family=Sarabun:wght@300;400;500;600;700&display=swap" rel="stylesheet">
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
                <style data-report-style="true">
                    ${reportStyles}
                </style>
            </head>
            <body>
                <div class="print-action-bar">
                    <div class="print-action-info">
                        <strong>รายงานผลการปฏิบัติงาน (${escapeHtmlForReport(p.name)})</strong>
                        <span>${escapeHtmlForReport(datePeriodText)} &bull; ${selectedItems.length} รายการ (${totalPages} หน้า A4)</span>
                    </div>
                    <div class="print-action-buttons">
                        <button class="btn-print-action btn-print-primary" onclick="window.print()">
                            <i class="fa-solid fa-print"></i> พิมพ์ (Print)
                        </button>
                        <button class="btn-print-action btn-print-close" onclick="window.close()">
                            <i class="fa-solid fa-xmark"></i> ปิดหน้าต่าง
                        </button>
                    </div>
                </div>

                <div class="report-page-container" id="workReportMainContainer">
                    ${bodyContainerHtml}
                </div>

                <script>
                    (function() {
                        var imgs = Array.prototype.slice.call(document.images || []);
                        var waitImgs = Promise.all(imgs.map(function(im) {
                            if (im.complete && im.naturalWidth > 0) return Promise.resolve();
                            return new Promise(function(res) {
                                im.onload = res;
                                im.onerror = function() {
                                    if (im.src.indexOf('mascot.jpg') === -1) im.src = 'mascot.jpg';
                                    res();
                                };
                                setTimeout(res, 3500);
                            });
                        }));
                        var waitFonts = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
                        Promise.all([waitImgs, waitFonts]).then(function() {
                            setTimeout(function() { window.print(); }, 250);
                        });
                    })();
                <\/script>
            </body>
            </html>
        `;

        return {
            project: p,
            datePeriodText,
            orientation,
            isLandscape,
            sheetWidthPx,
            sheetMinHeightPx,
            sheetHtmlList,
            totalPages,
            cleanProjectName: cleanProjectNameForPopup,
            dateTag: dateTagForPopup,
            stylesCss: reportStyles,
            bodyContainerHtml,
            fullDocHtml
        };
    };

    function printHtmlViaHiddenIframe(fullDocHtml) {
        let frame = document.getElementById('pctsWorkReportPrintFrame');
        if (frame && frame.parentNode) frame.parentNode.removeChild(frame);
        frame = document.createElement('iframe');
        frame.id = 'pctsWorkReportPrintFrame';
        frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
        document.body.appendChild(frame);
        const doc = frame.contentWindow.document;
        doc.open();
        // Strip auto-print inside iframe so we control focus + print cleanly
        doc.write(fullDocHtml.replace('window.print();', ''));
        doc.close();
        const imgs = Array.from(doc.images || []);
        const waitImgs = Promise.all(imgs.map(im => {
            if (im.complete && im.naturalWidth > 0) return Promise.resolve();
            return new Promise(res => { im.onload = res; im.onerror = res; setTimeout(res, 3500); });
        }));
        waitImgs.then(() => {
            setTimeout(() => {
                try {
                    frame.contentWindow.focus();
                    frame.contentWindow.print();
                } catch (e) {
                    console.error('Iframe print error:', e);
                }
            }, 300);
        });
    }

    window.printWorkReport = function () {
        // Open popup synchronously on click gesture so browsers do not block it
        let printWindow = null;
        try { printWindow = window.open('', '_blank', 'width=1120,height=880'); } catch (_) { printWindow = null; }

        const payload = window.buildWorkReportPayload();
        if (!payload) {
            if (printWindow && !printWindow.closed) try { printWindow.close(); } catch (_) { }
            return;
        }

        window.closeWorkReportModal();

        if (typeof window.openPctsPrintDocument === 'function') {
            window.openPctsPrintDocument(payload.fullDocHtml, `รายงานผลการปฏิบัติงาน - ${payload.project?.name || ''}`, printWindow);
            return;
        }
        if (printWindow && !printWindow.closed) {
            printWindow.document.open();
            printWindow.document.write(payload.fullDocHtml);
            printWindow.document.close();
            printWindow.focus();
            return;
        }
        printHtmlViaHiddenIframe(payload.fullDocHtml);
    };

    // Route legacy PDF call directly to native Print
    window.downloadWorkReportPDF = window.printWorkReport;
    window._legacyDownloadWorkReportPDF = function () {
        const payload = window.buildWorkReportPayload();
        if (!payload) return;

        const loadingModal = document.getElementById('pdfLoadingModal');
        const loadingSubEl = loadingModal ? loadingModal.querySelector('p') : null;
        const origLoadingSub = loadingSubEl ? loadingSubEl.textContent : '';
        const setProgressText = (txt) => {
            if (loadingSubEl && txt) loadingSubEl.textContent = txt;
        };
        if (loadingModal) loadingModal.style.display = 'flex';

        const prevScrollX = window.scrollX || 0;
        const prevScrollY = window.scrollY || 0;
        const mainContentEl = document.querySelector('.main-content');
        const prevMainScrollTop = mainContentEl ? mainContentEl.scrollTop : 0;

        requestAnimationFrame(() => setTimeout(async () => {
            try {
                if (typeof window.ensureHtml2Pdf === 'function') {
                    await window.ensureHtml2Pdf();
                }
                if (typeof html2pdf === 'undefined') {
                    throw new Error('ไม่สามารถโหลดไลบรารีสร้าง PDF ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่');
                }
                window.scrollTo(0, 0);
                if (mainContentEl) mainContentEl.scrollTop = 0;

                const { isLandscape, sheetWidthPx, sheetHtmlList, totalPages, stylesCss, cleanProjectName, dateTag } = payload;

                // Batch discrete A4 sheets (3 sheets per canvas capture) with <style data-report-style="true"> embedded INSIDE each batch!
                const BATCH_SIZE = 3;
                const pageBatches = [];
                for (let i = 0; i < sheetHtmlList.length; i += BATCH_SIZE) {
                    pageBatches.push(sheetHtmlList.slice(i, i + BATCH_SIZE));
                }

                const sandbox = document.createElement('div');
                sandbox.id = 'work-report-pdf-sandbox';
                sandbox.style.cssText = `position:fixed;left:-15000px;top:0;width:${sheetWidthPx}px;z-index:-1;pointer-events:none;background:#ffffff;overflow:visible;`;

                const batchScopedCss = `
                    ${stylesCss}
                    .wr-pdf-batch {
                        width: ${sheetWidthPx}px !important;
                        background: #ffffff !important;
                        margin: 0 !important;
                        padding: 0 !important;
                    }
                    .wr-pdf-batch .wr-a4-sheet {
                        box-shadow: none !important;
                        border-radius: 0 !important;
                        margin: 0 !important;
                    }
                `;

                sandbox.innerHTML = pageBatches.map((batchPages, bIdx) => `
                    <div class="wr-pdf-batch" data-batch-idx="${bIdx}">
                        <style data-report-style="true">${batchScopedCss}</style>
                        ${batchPages.join('\n')}
                    </div>
                `).join('\n');

                document.body.appendChild(sandbox);

                // Wait for all images across all sheets to finish loading before capture
                setProgressText(`กำลังเตรียมรูปภาพประกอบ (${totalPages} หน้า)...`);
                const images = sandbox.querySelectorAll('img');
                if (images.length > 0) {
                    await Promise.all(Array.from(images).map(img => {
                        if (img.complete && img.naturalWidth > 0) return Promise.resolve();
                        return new Promise(resolve => {
                            img.onload = resolve;
                            img.onerror = () => {
                                if (!img.src.endsWith('mascot.jpg')) {
                                    img.src = 'mascot.jpg';
                                }
                                resolve();
                            };
                            setTimeout(resolve, 4000);
                        });
                    }));
                }

                // Obtain jsPDF constructor cleanly via html2pdf worker
                const seedWorker = html2pdf().set({
                    margin: [0, 0, 0, 0],
                    jsPDF: { unit: 'mm', format: 'a4', orientation: payload.orientation }
                }).from(document.createElement('div'));
                const pdf = await seedWorker.toPdf().get('pdf');
                while (pdf.internal.getNumberOfPages() > 1) {
                    pdf.deletePage(pdf.internal.getNumberOfPages());
                }

                const marginLeftMm = 8;
                const marginTopMm = 7;
                const maxDrawWidthMm = isLandscape ? (297 - 16) : (210 - 16);   // 281mm or 194mm
                const maxDrawHeightMm = isLandscape ? (210 - 14) : (297 - 14);  // 196mm or 283mm
                const sliceCanvas = document.createElement('canvas');
                const sliceCtx = sliceCanvas.getContext('2d');
                let addedPageCount = 0;

                // Fast DOM/CSS pruner that ALWAYS preserves elements inside .html2pdf__overlay (including our embedded <style data-report-style="true">)
                const fastIgnoreElements = (el) => {
                    if (!el || !el.tagName) return false;
                    if (el === document.documentElement || el === document.head || el === document.body) return false;
                    if (el.closest && el.closest('.html2pdf__overlay')) return false;
                    if (el.classList && el.classList.contains('html2pdf__overlay')) return false;
                    if (el.hasAttribute && el.hasAttribute('data-report-style')) return false;
                    const tag = el.tagName;
                    if (tag === 'SCRIPT' || tag === 'NOSCRIPT' || tag === 'STYLE') return true;
                    if (tag === 'LINK') {
                        const rel = (el.getAttribute('rel') || '').toLowerCase();
                        const href = el.getAttribute('href') || '';
                        if (rel === 'stylesheet' && !href.includes('fonts.googleapis.com') && !href.includes('font-awesome')) return true;
                        return false;
                    }
                    if (
                        el.id === 'work-report-pdf-sandbox' ||
                        el.id === 'pdfLoadingModal' ||
                        el.id === 'aiFabBtn' ||
                        (el.classList && (
                            el.classList.contains('app-container') ||
                            el.classList.contains('modal') ||
                            el.classList.contains('modal-overlay') ||
                            el.classList.contains('toast-container') ||
                            el.classList.contains('sidebar-backdrop') ||
                            el.classList.contains('mascot-widget') ||
                            el.classList.contains('chatbox-container')
                        ))
                    ) {
                        return true;
                    }
                    return false;
                };

                const batchElements = Array.from(sandbox.querySelectorAll('.wr-pdf-batch'));

                for (let bIdx = 0; bIdx < batchElements.length; bIdx++) {
                    const startPage = bIdx * BATCH_SIZE + 1;
                    const endPage = Math.min(totalPages, startPage + pageBatches[bIdx].length - 1);
                    setProgressText(`กำลังจัดหน้า PDF (หน้า ${startPage}–${endPage} จาก ${totalPages} หน้า)...`);
                    await new Promise(r => requestAnimationFrame(r));

                    let measuredFracs = [];
                    const captureOpt = {
                        margin: [0, 0, 0, 0],
                        image: { type: 'jpeg', quality: 0.93 },
                        html2canvas: {
                            scale: 1.8,
                            logging: false,
                            useCORS: true,
                            allowTaint: true,
                            backgroundColor: '#ffffff',
                            scrollX: 0,
                            scrollY: 0,
                            ignoreElements: fastIgnoreElements,
                            onclone: (clonedDoc) => {
                                const batchNode = clonedDoc.querySelector('.html2pdf__overlay .wr-pdf-batch') || clonedDoc.querySelector('.wr-pdf-batch');
                                if (!batchNode) return;
                                const totH = batchNode.offsetHeight || 1;
                                const sheets = Array.from(batchNode.querySelectorAll('.wr-a4-sheet'));
                                measuredFracs = sheets.map(sh => ({
                                    topFrac: sh.offsetTop / totH,
                                    heightFrac: sh.offsetHeight / totH
                                }));
                            }
                        },
                        jsPDF: { unit: 'mm', format: 'a4', orientation: payload.orientation },
                        pagebreak: { mode: [] }
                    };

                    const batchCanvas = await html2pdf().set(captureOpt).from(batchElements[bIdx]).toCanvas().get('canvas');
                    if (!batchCanvas || batchCanvas.width <= 0 || batchCanvas.height <= 0) continue;

                    const rects = measuredFracs.length === pageBatches[bIdx].length
                        ? measuredFracs
                        : pageBatches[bIdx].map((_, idx, arr) => ({ topFrac: idx / arr.length, heightFrac: 1 / arr.length }));

                    for (let sIdx = 0; sIdx < rects.length; sIdx++) {
                        const sy = Math.max(0, Math.round(rects[sIdx].topFrac * batchCanvas.height));
                        const sh = Math.min(batchCanvas.height - sy, Math.max(1, Math.round(rects[sIdx].heightFrac * batchCanvas.height)));
                        if (sh <= 4) continue;

                        sliceCanvas.width = batchCanvas.width;
                        sliceCanvas.height = sh;
                        sliceCtx.fillStyle = '#ffffff';
                        sliceCtx.fillRect(0, 0, sliceCanvas.width, sh);
                        sliceCtx.drawImage(batchCanvas, 0, sy, batchCanvas.width, sh, 0, 0, batchCanvas.width, sh);

                        if (addedPageCount > 0) pdf.addPage();
                        addedPageCount++;

                        let drawW = maxDrawWidthMm;
                        let drawH = (sh * maxDrawWidthMm) / sliceCanvas.width;
                        if (drawH > maxDrawHeightMm) {
                            const ratio = maxDrawHeightMm / drawH;
                            drawH = maxDrawHeightMm;
                            drawW = maxDrawWidthMm * ratio;
                        }
                        const posX = marginLeftMm + (maxDrawWidthMm - drawW) / 2;
                        const posY = marginTopMm;
                        const jpegUrl = sliceCanvas.toDataURL('image/jpeg', 0.93);
                        pdf.addImage(jpegUrl, 'JPEG', posX, posY, drawW, drawH);
                    }
                }

                setProgressText('กำลังบันทึกไฟล์ PDF...');
                pdf.save(`รายงานผลการปฏิบัติงาน_${cleanProjectName}_${dateTag}.pdf`);
            } catch (err) {
                console.error('Error generating Work Report PDF:', err);
                alert('เกิดข้อผิดพลาดในการสร้างไฟล์ PDF: ' + (err.message || err));
            } finally {
                const sb = document.getElementById('work-report-pdf-sandbox');
                if (sb && sb.parentNode) {
                    sb.parentNode.removeChild(sb);
                }
                if (loadingSubEl) loadingSubEl.textContent = origLoadingSub;
                window.scrollTo(prevScrollX, prevScrollY);
                if (mainContentEl) mainContentEl.scrollTop = prevMainScrollTop;
                if (loadingModal) loadingModal.style.display = 'none';
            }
        }, 30));
    };
})();

