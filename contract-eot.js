/**
 * ==============================================================================
 * PCTS (PEA Construction Tracking System)
 * Module: contract-eot.js - Contract Countdown, Extension of Time (EOT) & Penalty Engine
 * ==============================================================================
 */

(function () {
    'use strict';

    window.currentEotActiveTab = 'records';
    window.currentSimulatedEotDays = 0;

    /**
     * คำนวณวันสิ้นสุดสัญญาใหม่หลังรวมการขยายเวลา (EOT), ค่าปรับ และจำนวนวันคงเหลือ
     * @param {Object} project
     * @param {number} simulatedEotDays - จำนวนวันขยายสัญญาจำลอง (สำหรับ Simulator)
     * @returns {Object}
     */
    window.calculateProjectContractInfo = function (project, simulatedEotDays = 0) {
        if (!project) return null;

        const originalEndDateStr = project.endDate || '';
        const eotList = Array.isArray(project.eot) ? project.eot : [];

        // รวมจำนวนวันที่ได้รับการขยายสัญญาจริง
        const approvedEotDays = eotList.reduce((sum, item) => sum + (parseInt(item.days, 10) || 0), 0);
        const totalEotDays = approvedEotDays + (parseInt(simulatedEotDays, 10) || 0);

        // วงเงินสัญญา (Contract Value)
        const contractValue = parseFloat(project.contractValue) || 
                              parseFloat(project.budget) || 
                              (project.disbursement && project.disbursement.budget ? parseFloat(project.disbursement.budget) : 50000000);

        // อัตราค่าปรับตามสัญญา (PEA Regulation / พ.ร.บ. จัดซื้อจัดจ้างฯ ม.103: งานก่อสร้างปกติ 0.05% - 0.10% ต่อวัน)
        const penaltyRatePercent = parseFloat(project.penaltyRatePercent) || 0.05;
        const penaltyRateType = project.penaltyRateType || 'percent'; // 'percent' หรือ 'fixed'
        const dailyPenaltyFixed = parseFloat(project.dailyPenaltyFixed) || 0;

        // คำนวณค่าปรับรายวัน (Daily Penalty Rate)
        const dailyPenalty = (penaltyRateType === 'fixed' && dailyPenaltyFixed > 0)
            ? dailyPenaltyFixed
            : Math.round(contractValue * (penaltyRatePercent / 100));

        if (!originalEndDateStr) {
            return {
                originalEndDate: '-',
                revisedEndDate: '-',
                approvedEotDays: 0,
                totalEotDays: 0,
                daysRemaining: null,
                overdueDays: 0,
                contractValue,
                penaltyRatePercent,
                dailyPenalty,
                totalPenalty: 0,
                penaltyPercentage: 0,
                isCriticalPenalty: false,
                penaltySaved: 0,
                statusType: 'unknown',
                statusText: 'ไม่ระบุวันสิ้นสุด',
                badgeHtml: ''
            };
        }

        const origDate = new Date(originalEndDateStr);
        let revisedDate = new Date(origDate.getTime());
        if (totalEotDays > 0) {
            revisedDate.setDate(revisedDate.getDate() + totalEotDays);
        }

        // คำนวณวันสิ้นสุดหลังอนุมัติจริง (Approved Only)
        let approvedRevisedDate = new Date(origDate.getTime());
        if (approvedEotDays > 0) {
            approvedRevisedDate.setDate(approvedRevisedDate.getDate() + approvedEotDays);
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const checkDate = new Date(revisedDate.getTime());
        checkDate.setHours(0, 0, 0, 0);

        const diffTime = checkDate.getTime() - today.getTime();
        const daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        // คำนวณวันคงเหลือตาม EOT ที่อนุมัติจริง (Base Days Remaining)
        const approvedCheckDate = new Date(approvedRevisedDate.getTime());
        approvedCheckDate.setHours(0, 0, 0, 0);
        const approvedDiffTime = approvedCheckDate.getTime() - today.getTime();
        const approvedDaysRemaining = Math.ceil(approvedDiffTime / (1000 * 60 * 60 * 24));

        // จำนวนวันที่เกินกำหนดสัญญา
        const overdueDays = (project.status === 'แล้วเสร็จ') ? 0 : Math.max(0, -daysRemaining);
        const approvedOverdueDays = (project.status === 'แล้วเสร็จ') ? 0 : Math.max(0, -approvedDaysRemaining);

        // คำนวณยอดค่าปรับสะสม (Total Accumulated Penalty)
        const totalPenalty = overdueDays * dailyPenalty;
        const basePenalty = approvedOverdueDays * dailyPenalty;
        const penaltySaved = Math.max(0, basePenalty - totalPenalty);

        // สัดส่วนค่าปรับเทียบกับมูลค่าสัญญา
        const penaltyPercentage = contractValue > 0 ? ((totalPenalty / contractValue) * 100) : 0;
        const isCriticalPenalty = penaltyPercentage >= 10.0; // ค่าปรับเกิน 10% ตามระเบียบ กฟภ.

        const formatThaiDate = (d) => {
            if (!d || isNaN(d.getTime())) return '-';
            if (typeof window.formatDateBE === 'function') return window.formatDateBE(d);
            return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear() + 543}`;
        };

        const origThai = formatThaiDate(origDate);
        const revisedThai = formatThaiDate(revisedDate);
        const approvedRevisedThai = formatThaiDate(approvedRevisedDate);

        let statusType = 'normal'; // normal, warning, danger, completed
        let statusText = '';
        let badgeClass = 'badge-contract-normal';

        if (project.status === 'แล้วเสร็จ') {
            statusType = 'completed';
            statusText = `ก่อสร้างแล้วเสร็จ (สิ้นสุดสัญญา: ${revisedThai})`;
            badgeClass = 'badge-contract-completed';
        } else if (daysRemaining < 0) {
            statusType = 'danger';
            const penaltyText = totalPenalty > 0 ? ` (ค่าปรับ: ฿${totalPenalty.toLocaleString()})` : '';
            statusText = `เกินสัญญา ${overdueDays} วัน${penaltyText}`;
            badgeClass = isCriticalPenalty ? 'badge-contract-critical' : 'badge-contract-danger';
        } else if (daysRemaining <= 30) {
            statusType = 'warning';
            statusText = `ใกล้สิ้นสุดสัญญา เหลือ ${daysRemaining} วัน (สิ้นสุด ${revisedThai})`;
            badgeClass = 'badge-contract-warning';
        } else {
            statusType = 'normal';
            statusText = `เหลือเวลาตามสัญญา ${daysRemaining} วัน (สิ้นสุด ${revisedThai})`;
            badgeClass = 'badge-contract-normal';
        }

        let eotTagHtml = '';
        if (approvedEotDays > 0) {
            eotTagHtml = `<span class="eot-tag-pill" title="ขยายเวลาสัญญาแล้ว ${eotList.length} ครั้ง (+${approvedEotDays} วัน)"><i class="fa-solid fa-clock-rotate-left"></i> EOT +${approvedEotDays} วัน</span>`;
        }

        let penaltyTagHtml = '';
        if (overdueDays > 0) {
            penaltyTagHtml = `
                <span class="penalty-tag-pill ${isCriticalPenalty ? 'penalty-critical' : ''}" title="ค่าปรับรายวัน ฿${dailyPenalty.toLocaleString()}/วัน สะสม ${overdueDays} วัน">
                    <i class="fa-solid fa-triangle-exclamation"></i> ค่าปรับ ฿${totalPenalty.toLocaleString()} (${penaltyPercentage.toFixed(2)}%)
                </span>
            `;
        }

        const badgeHtml = `
            <div class="contract-countdown-badge ${badgeClass}" onclick="window.openEotModal('${project.id}')" title="คลิกเพื่อจัดการ EOT และคำนวณค่าปรับสัญญา">
                <i class="fa-solid ${daysRemaining < 0 ? (isCriticalPenalty ? 'fa-circle-radiation' : 'fa-triangle-exclamation') : (daysRemaining <= 30 ? 'fa-hourglass-half' : 'fa-calendar-check')}"></i>
                <span class="countdown-text">${statusText}</span>
                ${eotTagHtml}
                ${penaltyTagHtml}
                <button type="button" class="btn-eot-quick" onclick="event.stopPropagation(); window.openEotModal('${project.id}');" title="จัดการ EOT และคำนวณค่าปรับ">
                    <i class="fa-solid fa-calculator"></i> EOT & ค่าปรับ
                </button>
            </div>
        `;

        return {
            originalEndDate: origThai,
            revisedEndDate: revisedThai,
            approvedRevisedEndDate: approvedRevisedThai,
            approvedEotDays,
            totalEotDays,
            simulatedEotDays,
            daysRemaining,
            overdueDays,
            contractValue,
            penaltyRatePercent,
            dailyPenalty,
            totalPenalty,
            penaltyPercentage,
            isCriticalPenalty,
            penaltySaved,
            statusType,
            statusText,
            badgeHtml
        };
    };

    /**
     * เปิดหน้าต่างจัดการ EOT และคำนวณค่าปรับสัญญา (Modal)
     */
    window.openEotModal = function (projectId, initialTab = 'records') {
        const targetProj = window.projects ? window.projects.find(p => p.id === projectId) : null;
        if (!targetProj) return;

        window.currentEotProjectId = projectId;
        window.currentSimulatedEotDays = 0;
        window.currentEotActiveTab = initialTab;

        const modal = document.getElementById('eotModal');
        if (!modal) return;

        const titleEl = document.getElementById('eotProjectTitle');
        if (titleEl) {
            titleEl.textContent = `${targetProj.name} (${targetProj.contractor || 'กฟภ.'})`;
        }

        window.switchEotModalTab(initialTab);
        modal.style.display = 'flex';
    };

    /**
     * ปิดหน้าต่าง EOT Modal
     */
    window.closeEotModal = function () {
        const modal = document.getElementById('eotModal');
        if (modal) modal.style.display = 'none';
    };

    /**
     * สลับแท็บในหน้าต่าง EOT Modal
     */
    window.switchEotModalTab = function (tabName) {
        window.currentEotActiveTab = tabName;
        const targetProj = window.projects ? window.projects.find(p => p.id === window.currentEotProjectId) : null;
        if (!targetProj) return;

        // ปรับปุ่ม Tab Navigation
        const tabs = ['records', 'penalty', 'summary'];
        tabs.forEach(t => {
            const btn = document.getElementById(`btnEotTab_${t}`);
            const pane = document.getElementById(`eotPane_${t}`);
            if (btn) btn.classList.toggle('active', t === tabName);
            if (pane) pane.style.display = (t === tabName) ? 'block' : 'none';
        });

        if (tabName === 'records') {
            window.renderEotRecordsTab(targetProj);
        } else if (tabName === 'penalty') {
            window.renderEotPenaltyTab(targetProj);
        } else if (tabName === 'summary') {
            window.renderEotSummaryTab(targetProj);
        }
    };

    /**
     * แท็บ 1: เรนเดอร์ตารางประวัติ EOT
     */
    window.renderEotRecordsTab = function (project) {
        const tbody = document.getElementById('eotTableBody');
        const summaryBox = document.getElementById('eotSummaryBox');
        if (!tbody) return;

        const info = window.calculateProjectContractInfo(project, 0);
        const eotList = Array.isArray(project.eot) ? project.eot : [];

        if (summaryBox) {
            summaryBox.innerHTML = `
                <div class="eot-summary-grid">
                    <div class="eot-sum-item">
                        <span class="label"><i class="fa-regular fa-calendar"></i> สิ้นสุดสัญญาเดิม:</span>
                        <strong class="val">${info.originalEndDate}</strong>
                    </div>
                    <div class="eot-sum-item">
                        <span class="label"><i class="fa-solid fa-clock-rotate-left"></i> ขยายเวลาที่อนุมัติแล้ว:</span>
                        <strong class="val" style="color: var(--pea-purple);">${info.approvedEotDays > 0 ? `+${info.approvedEotDays} วัน (${eotList.length} ครั้ง)` : 'ยังไม่มีการขยายเวลา'}</strong>
                    </div>
                    <div class="eot-sum-item">
                        <span class="label"><i class="fa-solid fa-calendar-check"></i> วันสิ้นสุดสัญญาใหม่:</span>
                        <strong class="val" style="color: ${info.statusType === 'danger' ? '#ef4444' : '#10b981'};">${info.approvedRevisedEndDate}</strong>
                    </div>
                    <div class="eot-sum-item">
                        <span class="label"><i class="fa-solid fa-hourglass-half"></i> สถานะเวลาสัญญา:</span>
                        <strong class="val">
                            ${info.daysRemaining !== null ? (info.daysRemaining < 0 ? `<span style="color:#ef4444;">เกิน ${info.overdueDays} วัน</span>` : `<span style="color:#10b981;">เหลือ ${info.daysRemaining} วัน</span>`) : '-'}
                        </strong>
                    </div>
                </div>
            `;
        }

        tbody.innerHTML = '';
        if (eotList.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" style="text-align: center; color: #94a3b8; padding: 25px;">
                        <i class="fa-regular fa-clock" style="font-size: 24px; display: block; margin-bottom: 8px;"></i>
                        ยังไม่มีประวัติการขอขยายระยะเวลาสัญญา (EOT)
                    </td>
                </tr>
            `;
            return;
        }

        eotList.forEach((item, idx) => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="text-align: center; font-weight: 600;">ครั้งที่ ${idx + 1}</td>
                <td style="color: var(--pea-purple); font-weight: 700; text-align: center;">+${item.days} วัน</td>
                <td><strong>${item.reason || '-'}</strong></td>
                <td><span style="font-size: 11.5px; color: #64748b;">${item.docNo || '-'}</span></td>
                <td>${typeof window.formatDateBE === 'function' ? window.formatDateBE(item.approvedDate) : (item.approvedDate || '-')}</td>
                <td style="text-align: center;">
                    <button type="button" class="btn-icon-danger role-editor" onclick="window.deleteEotRecord(${idx})" title="ลบรายการนี้">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    };

    /**
     * แท็บ 2: เรนเดอร์เครื่องมือคำนวณค่าปรับ & จำลอง EOT (Penalty & Simulator)
     */
    window.renderEotPenaltyTab = function (project) {
        const container = document.getElementById('eotPenaltyContainer');
        if (!container) return;

        const simDays = parseInt(window.currentSimulatedEotDays, 10) || 0;
        const info = window.calculateProjectContractInfo(project, simDays);
        const baseInfo = window.calculateProjectContractInfo(project, 0);

        const isOverdue = baseInfo.overdueDays > 0;
        const isSimOverdue = info.overdueDays > 0;

        container.innerHTML = `
            <!-- Penalty Dashboard Cards -->
            <div class="penalty-dashboard-grid">
                <div class="penalty-card ${baseInfo.overdueDays > 0 ? (baseInfo.isCriticalPenalty ? 'card-critical' : 'card-warning') : 'card-success'}">
                    <div class="card-icon"><i class="fa-solid fa-scale-unbalanced-flip"></i></div>
                    <div class="card-content">
                        <span class="card-title">สถานะค่าปรับสัญญาปัจจุบัน</span>
                        <div class="card-main-val">
                            ${baseInfo.overdueDays > 0 ? `฿${baseInfo.totalPenalty.toLocaleString()}` : '฿0 (ไม่มีค่าปรับ)'}
                        </div>
                        <span class="card-sub-text">
                            ${baseInfo.overdueDays > 0 ? `เกินสัญญา ${baseInfo.overdueDays} วัน (คิดอัตรา ${baseInfo.penaltyRatePercent}%/วัน = ฿${baseInfo.dailyPenalty.toLocaleString()}/วัน)` : 'ยังอยู่ภายในกำหนดสัญญา'}
                        </span>
                    </div>
                </div>

                <div class="penalty-card card-info">
                    <div class="card-icon"><i class="fa-solid fa-file-invoice-dollar"></i></div>
                    <div class="card-content">
                        <span class="card-title">วงเงินสัญญา & ค่าปรับต่อวัน</span>
                        <div class="card-main-val">฿${baseInfo.contractValue.toLocaleString()}</div>
                        <span class="card-sub-text">
                            ค่าปรับวันละ <strong>฿${baseInfo.dailyPenalty.toLocaleString()}</strong> (${baseInfo.penaltyRatePercent}% ต่อวัน)
                        </span>
                    </div>
                </div>

                <div class="penalty-card ${baseInfo.isCriticalPenalty ? 'card-critical' : 'card-neutral'}">
                    <div class="card-icon"><i class="fa-solid fa-triangle-exclamation"></i></div>
                    <div class="card-content">
                        <span class="card-title">สัดส่วนค่าปรับต่อมูลค่าสัญญา</span>
                        <div class="card-main-val" style="color: ${baseInfo.isCriticalPenalty ? '#dc2626' : (baseInfo.penaltyPercentage > 0 ? '#d97706' : '#10b981')};">
                            ${baseInfo.penaltyPercentage.toFixed(2)}%
                        </div>
                        <span class="card-sub-text">
                            ${baseInfo.isCriticalPenalty ? '⚠️ เกินเกณฑ์ 10% (พิจารณาบอกเลิกสัญญาตาม ม.103)' : 'เกณฑ์สูงสุดตามระเบียบ กฟภ. ไม่เกิน 10.00%'}
                        </span>
                    </div>
                </div>
            </div>

            <!-- Progress Bar of Penalty Ratio -->
            <div class="penalty-meter-box">
                <div style="display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 5px;">
                    <span><strong>ระดับความเสี่ยงค่าปรับสะสม:</strong> ${baseInfo.penaltyPercentage.toFixed(2)}% ของมูลค่าสัญญา</span>
                    <span style="color: ${baseInfo.isCriticalPenalty ? '#dc2626' : '#64748b'}; font-weight: 600;">เกณฑ์วิกฤต: 10.00%</span>
                </div>
                <div class="penalty-progress-track">
                    <div class="penalty-progress-fill ${baseInfo.isCriticalPenalty ? 'fill-critical' : (baseInfo.penaltyPercentage > 5 ? 'fill-warning' : 'fill-normal')}" 
                         style="width: ${Math.min(100, (baseInfo.penaltyPercentage / 10) * 100)}%;"></div>
                </div>
            </div>

            <!-- Interactive EOT & Penalty Reduction Simulator -->
            <div class="eot-simulator-box">
                <div class="sim-header">
                    <h4><i class="fa-solid fa-wand-magic-sparkles"></i> เครื่องมือจำลองสถานการณ์ EOT & ลดค่าปรับ (Interactive Simulator)</h4>
                    <span class="sim-tag">ทดลองคำนวณแบบ Real-time</span>
                </div>
                <p style="font-size: 12px; color: #64748b; margin-top: 2px;">
                    ทดลองปรับเพิ่มจำนวนวันขอขยายสัญญา (EOT) เพื่อดูวันสิ้นสุดสัญญาใหม่และมูลค่าค่าปรับที่สามารถลดหย่อนหรือปลดเปลื้องได้
                </p>

                <div class="sim-control-row">
                    <div style="flex: 2;">
                        <label style="font-size: 12.5px; font-weight: 600; display: block; margin-bottom: 6px;">
                            ขยายเวลาสัญญาเพิ่มจำลอง: <span id="simDaysDisplay" style="color: var(--pea-purple); font-size: 16px; font-weight: 700;">+${simDays} วัน</span>
                        </label>
                        <input type="range" min="0" max="180" step="1" value="${simDays}" id="simDaysSlider" 
                               oninput="window.onSimulatedEotSliderChange(this.value)" style="width: 100%; accent-color: var(--pea-purple);">
                        <div style="display: flex; justify-content: space-between; font-size: 11px; color: #94a3b8; margin-top: 3px;">
                            <span>+0 วัน</span>
                            <span>+30 วัน</span>
                            <span>+60 วัน</span>
                            <span>+90 วัน</span>
                            <span>+180 วัน</span>
                        </div>
                    </div>

                    <div style="flex: 1; min-width: 130px;">
                        <label style="font-size: 11.5px; color: #64748b;">หรือระบุจำนวนวัน:</label>
                        <input type="number" min="0" max="365" value="${simDays}" id="simDaysNumberInput" 
                               onchange="window.onSimulatedEotSliderChange(this.value)" 
                               style="font-size: 14px; font-weight: 700; text-align: center; width: 100%; padding: 6px; border: 1px solid var(--border-color); border-radius: 6px;">
                    </div>
                </div>

                <!-- Simulator Impact Cards -->
                <div class="sim-impact-grid">
                    <div class="sim-impact-card">
                        <span class="impact-label">วันสิ้นสุดสัญญาใหม่หลังจำลอง:</span>
                        <strong class="impact-val" style="color: var(--pea-purple);">${info.revisedEndDate}</strong>
                    </div>
                    <div class="sim-impact-card">
                        <span class="impact-label">จำนวนวันที่เกินสัญญาใหม่:</span>
                        <strong class="impact-val" style="color: ${info.overdueDays > 0 ? '#ef4444' : '#10b981'};">
                            ${info.overdueDays > 0 ? `เกิน ${info.overdueDays} วัน` : 'ไม่เกินสัญญา (0 วัน)'}
                        </strong>
                    </div>
                    <div class="sim-impact-card highlight-green">
                        <span class="impact-label">ค่าปรับที่ประหยัดได้ (Saved):</span>
                        <strong class="impact-val" style="color: #059669; font-size: 16px;">
                            ฿${info.penaltySaved.toLocaleString()}
                        </strong>
                    </div>
                    <div class="sim-impact-card">
                        <span class="impact-label">ค่าปรับสะสมหลังได้รับ EOT:</span>
                        <strong class="impact-val" style="color: ${info.totalPenalty > 0 ? '#ef4444' : '#10b981'};">
                            ฿${info.totalPenalty.toLocaleString()} (${info.penaltyPercentage.toFixed(2)}%)
                        </strong>
                    </div>
                </div>

                ${simDays > 0 ? `
                    <div style="margin-top: 12px; text-align: right;">
                        <button type="button" class="btn btn-sm btn-primary" onclick="window.applySimulatedDaysToForm(${simDays})" title="นำจำนวนวันนี้ไปกรอกในฟอร์มขออนุมัติ EOT ทันที">
                            <i class="fa-solid fa-arrow-down-long"></i> นำ ${simDays} วันนี้ไปกรอกในคำขอขยายสัญญา
                        </button>
                    </div>
                ` : ''}
            </div>

            <!-- Contract Penalty Settings Accordion (Admin/Editor) -->
            <div class="role-editor contract-settings-box">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                    <h5 style="margin: 0; font-size: 13px; color: #334155;">
                        <i class="fa-solid fa-sliders"></i> ตั้งค่าวงเงินสัญญาและอัตราค่าปรับเฉพาะโครงการนี้
                    </h5>
                    <span style="font-size: 11px; color: #94a3b8;">(เฉพาะผู้ดูแลระบบ/ผู้ควบคุมงาน)</span>
                </div>
                <form id="contractSettingsForm" onsubmit="window.saveContractSettings(event)" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; align-items: flex-end;">
                    <div class="form-group" style="margin: 0;">
                        <label style="font-size: 11px;">วงเงินสัญญา (บาท):</label>
                        <input type="number" min="0" step="1" id="cfgContractValue" value="${baseInfo.contractValue}" required style="font-size: 12.5px; padding: 6px;">
                    </div>
                    <div class="form-group" style="margin: 0;">
                        <label style="font-size: 11px;">อัตราค่าปรับ (% ต่อวัน):</label>
                        <select id="cfgPenaltyRatePercent" style="font-size: 12.5px; padding: 6px;">
                            <option value="0.05" ${baseInfo.penaltyRatePercent === 0.05 ? 'selected' : ''}>0.05% ต่อวัน (งานก่อสร้างทั่วไป)</option>
                            <option value="0.10" ${baseInfo.penaltyRatePercent === 0.10 ? 'selected' : ''}>0.10% ต่อวัน (งานก่อสร้างมีผลกระทบจราจร/ระบบไฟฟ้า)</option>
                            <option value="0.01" ${baseInfo.penaltyRatePercent === 0.01 ? 'selected' : ''}>0.01% ต่อวัน</option>
                            <option value="0.02" ${baseInfo.penaltyRatePercent === 0.02 ? 'selected' : ''}>0.02% ต่อวัน</option>
                        </select>
                    </div>
                    <button type="submit" class="btn btn-secondary" style="padding: 7px 12px; font-size: 12px; height: 35px;">
                        <i class="fa-solid fa-save"></i> บันทึกค่าสัญญา
                    </button>
                </form>
            </div>
        `;
    };

    /**
     * เปลี่ยนค่าใน Slider จำลอง EOT
     */
    window.onSimulatedEotSliderChange = function (val) {
        window.currentSimulatedEotDays = parseInt(val, 10) || 0;
        const targetProj = window.projects ? window.projects.find(p => p.id === window.currentEotProjectId) : null;
        if (!targetProj) return;

        window.renderEotPenaltyTab(targetProj);
    };

    /**
     * นำค่าจำลองไปใส่ในฟอร์มบันทึก EOT
     */
    window.applySimulatedDaysToForm = function (days) {
        window.switchEotModalTab('records');
        const daysInput = document.getElementById('eotDaysInput');
        if (daysInput) {
            daysInput.value = days;
            daysInput.focus();
        }
    };

    /**
     * บันทึกการตั้งค่าวงเงินสัญญาและอัตราค่าปรับ
     */
    window.saveContractSettings = async function (e) {
        if (e) e.preventDefault();
        const projId = window.currentEotProjectId;
        const project = window.projects ? window.projects.find(p => p.id === projId) : null;
        if (!project) return;

        const valInput = document.getElementById('cfgContractValue');
        const rateSelect = document.getElementById('cfgPenaltyRatePercent');

        project.contractValue = parseFloat(valInput?.value) || project.contractValue;
        project.penaltyRatePercent = parseFloat(rateSelect?.value) || 0.05;

        try {
            if (typeof window.saveProjects === 'function') {
                await window.saveProjects(project.id);
            }
            if (typeof Toastify === 'function') {
                Toastify({
                    text: 'บันทึกการตั้งค่าสัญญาและอัตราค่าปรับเรียบร้อยแล้ว',
                    duration: 3000,
                    style: { background: 'linear-gradient(135deg, #10B981, #059669)', borderRadius: '8px' }
                }).showToast();
            }
            window.renderEotPenaltyTab(project);
            if (typeof window.openProjectDetail === 'function') {
                window.openProjectDetail(project.id);
            }
        } catch (err) {
            alert('เกิดข้อผิดพลาด: ' + err.message);
        }
    };

    /**
     * แท็บ 3: เอกสารสรุปข้อสัญญาและการคำนวณทางการ (Contract Summary Sheet)
     */
    window.renderEotSummaryTab = function (project) {
        const container = document.getElementById('eotSummaryContainer');
        if (!container) return;

        const info = window.calculateProjectContractInfo(project, 0);
        const eotList = Array.isArray(project.eot) ? project.eot : [];

        const escEot = (s) => (typeof window.escapeHtml === 'function')
            ? window.escapeHtml(s)
            : String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
        let eotRowsHtml = '';
        if (eotList.length > 0) {
            eotRowsHtml = eotList.map((item, idx) => `
                <tr>
                    <td style="text-align: center;">ครั้งที่ ${idx + 1}</td>
                    <td style="text-align: center; font-weight: 700; color: #742C81;">+${escEot(item.days)} วัน</td>
                    <td>${escEot(item.reason || '-')}</td>
                    <td>${escEot(item.docNo || '-')}</td>
                    <td>${escEot(typeof window.formatDateBE === 'function' ? window.formatDateBE(item.approvedDate) : (item.approvedDate || '-'))}</td>
                </tr>
            `).join('');
        } else {
            eotRowsHtml = '<tr><td colspan="5" style="text-align: center; color: #94a3b8;">ยังไม่มีประวัติการขยายระยะเวลาสัญญา</td></tr>';
        }

        container.innerHTML = `
            <div class="contract-official-sheet" id="printableContractSheet">
                <div class="sheet-header">
                    <div style="display: flex; align-items: center; gap: 12px;">
                        <div class="pea-emblem-badge" style="width:44px;height:44px;flex-shrink:0;background:linear-gradient(135deg,#742C81,#531B5E);color:#FBBF24;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:20px;box-shadow:0 3px 8px rgba(116,44,129,0.22);">
                            <i class="fa-solid fa-bolt"></i>
                        </div>
                        <div>
                            <h3 style="margin: 0; font-size: 15px; color: #742C81;">การไฟฟ้าส่วนภูมิภาค (PROVINCIAL ELECTRICITY AUTHORITY)</h3>
                            <p style="margin: 2px 0 0 0; font-size: 12px; color: #64748b;">บันทึกสรุปสถานะสัญญา การขยายระยะเวลา (EOT) และการคำนวณค่าปรับ</p>
                        </div>
                    </div>
                    <div style="text-align: right; font-size: 11px; color: #64748b;">
                        วันที่ออกรายงาน: ${escEot(typeof window.formatDateBE === 'function' ? window.formatDateBE(new Date()) : new Date().toLocaleDateString('th-TH'))}<br>
                        ระบบ PCTS ${escEot(window.PCTS_APP_VERSION || 'v8.29')}
                    </div>
                </div>

                <div class="sheet-body" style="margin-top: 15px;">
                    <table class="sheet-table">
                        <tr>
                            <td class="col-head" style="width: 25%;">ชื่อโครงการ:</td>
                            <td colspan="3"><strong>${escEot(project.name)}</strong></td>
                        </tr>
                        <tr>
                            <td class="col-head">ผู้รับจ้าง / ผู้ดำเนินงาน:</td>
                            <td>${escEot(project.contractor || 'กฟภ.')}</td>
                            <td class="col-head" style="width: 20%;">วงเงินสัญญา:</td>
                            <td><strong>฿${info.contractValue.toLocaleString()} บาท</strong></td>
                        </tr>
                        <tr>
                            <td class="col-head">วันเริ่มสัญญา:</td>
                            <td>${typeof window.formatDateBE === 'function' ? window.formatDateBE(project.startDate) : (project.startDate || '-')}</td>
                            <td class="col-head">วันสิ้นสุดสัญญาเดิม:</td>
                            <td><strong>${info.originalEndDate}</strong></td>
                        </tr>
                        <tr>
                            <td class="col-head">รวมระยะเวลาขยายสัญญา (EOT):</td>
                            <td style="color: #742C81; font-weight: 700;">+${info.approvedEotDays} วัน (${eotList.length} ครั้ง)</td>
                            <td class="col-head">วันสิ้นสุดสัญญาใหม่:</td>
                            <td style="color: ${info.statusType === 'danger' ? '#dc2626' : '#059669'}; font-weight: 700;"><strong>${info.approvedRevisedEndDate}</strong></td>
                        </tr>
                        <tr>
                            <td class="col-head">สถานะการส่งมอบงาน:</td>
                            <td><span class="sheet-badge ${info.statusType}">${info.statusText}</span></td>
                            <td class="col-head">อัตราค่าปรับต่อวัน:</td>
                            <td>฿${info.dailyPenalty.toLocaleString()} บาท/วัน (${info.penaltyRatePercent}% ต่อวัน)</td>
                        </tr>
                        <tr>
                            <td class="col-head">จำนวนวันเกินสัญญา:</td>
                            <td style="color: ${info.overdueDays > 0 ? '#dc2626' : '#10b981'}; font-weight: 700;">${info.overdueDays} วัน</td>
                            <td class="col-head">ยอดค่าปรับสะสมทั้งสิ้น:</td>
                            <td style="color: ${info.totalPenalty > 0 ? '#dc2626' : '#10b981'}; font-weight: 700; font-size: 15px;">
                                ฿${info.totalPenalty.toLocaleString()} บาท (${info.penaltyPercentage.toFixed(2)}%)
                            </td>
                        </tr>
                    </table>

                    <h5 style="margin: 15px 0 6px 0; font-size: 12.5px; color: #334155;"><i class="fa-solid fa-list-check"></i> ประวัติการขอขยายระยะเวลาสัญญา (EOT)</h5>
                    <table class="pea-table" style="font-size: 11.5px; margin-bottom: 12px;">
                        <thead>
                            <tr>
                                <th style="width: 60px; text-align: center;">ครั้งที่</th>
                                <th style="width: 90px; text-align: center;">จำนวนวัน</th>
                                <th>เหตุผลการขอขยายสัญญา</th>
                                <th>หนังสือ/มติอ้างอิง</th>
                                <th style="width: 100px;">วันที่อนุมัติ</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${eotRowsHtml}
                        </tbody>
                    </table>

                    ${info.isCriticalPenalty ? `
                        <div class="sheet-alert-critical">
                            <i class="fa-solid fa-triangle-exclamation"></i> <strong>ข้อสังเกตทางสัญญา:</strong> ค่าปรับสะสมเกินร้อยละ 10 ของมูลค่าสัญญาแล้ว เข้าเกณฑ์ที่ กฟภ. มีสิทธิพิจารณาบอกเลิกสัญญาตามมาตรา 103 แห่ง พ.ร.บ. การจัดซื้อจัดจ้างและการบริหารพัสดุภาครัฐ พ.ศ. 2560
                        </div>
                    ` : ''}

                    <div class="sheet-signatures-grid" style="margin-top: 26px; display: grid; grid-template-columns: 1fr 1fr; gap: 20px; text-align: center; font-size: 12px;">
                        <div>
                            <div style="font-weight: 700; color: #742C81; margin-bottom: 28px;">ผู้ควบคุมงาน</div>
                            <div style="color: #64748B;">ลงชื่อ............................................................</div>
                            <div style="font-weight: 600; margin-top: 3px;">( ${escEot(project.supervisor || 'ผู้ควบคุมงาน กฟภ.')} )</div>
                            <div style="font-size: 10.5px; color: #64748b;">ผู้ควบคุมงาน การไฟฟ้าส่วนภูมิภาค</div>
                            <div style="font-size: 10px; color: #64748b; margin-top: 4px;">วันที่ ......... / ................... / พ.ศ. ............</div>
                        </div>
                        <div>
                            <div style="font-weight: 700; color: #742C81; margin-bottom: 28px;">ประธานกรรมการตรวจรับพัสดุ</div>
                            <div style="color: #64748B;">ลงชื่อ............................................................</div>
                            <div style="font-weight: 600; margin-top: 3px;">( ${escEot(project.committee1 || 'ประธานกรรมการตรวจรับพัสดุ')} )</div>
                            <div style="font-size: 10.5px; color: #64748b;">ประธานกรรมการตรวจรับพัสดุ</div>
                            <div style="font-size: 10px; color: #64748b; margin-top: 4px;">วันที่ ......... / ................... / พ.ศ. ............</div>
                        </div>
                    </div>
                </div>
            </div>

            <div style="margin-top: 15px; display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap;">
                <button type="button" class="btn btn-secondary" onclick="window.copyEotPenaltySummary()" title="คัดลอกสรุปข้อความ">
                    <i class="fa-solid fa-copy"></i> คัดลอกสรุปข้อความ
                </button>
                <button type="button" class="btn btn-primary" onclick="window.printEotPenaltyReport()" title="เปิดหน้าพิมพ์รายงาน">
                    <i class="fa-solid fa-print"></i> พิมพ์เอกสารสรุป (Print)
                </button>
            </div>
        `;
    };

    /**
     * คัดลอกสรุป EOT & ค่าปรับ ไปยัง Clipboard
     */
    window.copyEotPenaltySummary = function () {
        const targetProj = window.projects ? window.projects.find(p => p.id === window.currentEotProjectId) : null;
        if (!targetProj) return;

        const info = window.calculateProjectContractInfo(targetProj, 0);
        const text = `[สรุปสถานะสัญญา & ค่าปรับ PCTS ${window.PCTS_APP_VERSION || 'v8.1'}]
โครงการ: ${targetProj.name}
ผู้รับจ้าง: ${targetProj.contractor || 'กฟภ.'}
วงเงินสัญญา: ฿${info.contractValue.toLocaleString()} บาท
วันสิ้นสุดสัญญาเดิม: ${info.originalEndDate}
รวมขยายสัญญา (EOT): +${info.approvedEotDays} วัน
วันสิ้นสุดสัญญาใหม่: ${info.approvedRevisedEndDate}
สถานะ: ${info.statusText}
อัตราค่าปรับต่อวัน: ฿${info.dailyPenalty.toLocaleString()} บาท/วัน (${info.penaltyRatePercent}%/วัน)
จำนวนวันเกินกำหนด: ${info.overdueDays} วัน
ยอดค่าปรับสะสม: ฿${info.totalPenalty.toLocaleString()} บาท (${info.penaltyPercentage.toFixed(2)}% ของมูลค่าสัญญา)`;

        navigator.clipboard.writeText(text).then(() => {
            if (typeof Toastify === 'function') {
                Toastify({
                    text: 'คัดลอกสรุปข้อมูลสัญญาไปยัง Clipboard เรียบร้อยแล้ว',
                    duration: 3000,
                    style: { background: 'linear-gradient(135deg, #10B981, #059669)', borderRadius: '8px' }
                }).showToast();
            } else {
                alert('คัดลอกเรียบร้อยแล้ว');
            }
        });
    };

    /**
     * ดาวน์โหลดรายงานสรุปสัญญา EOT เป็นไฟล์ PDF โดยตรง
     */
    window.downloadEotPenaltyPDF = async function () {
        const sheet = document.getElementById('printableContractSheet');
        if (!sheet) return;

        const targetProj = window.projects ? window.projects.find(p => p.id === window.currentEotProjectId) : null;
        const cleanProjName = ((targetProj && targetProj.name) ? targetProj.name : 'Project').replace(/[\\/:*?"<>|]/g, '_').trim();
        const loadingModal = document.getElementById('pdfLoadingModal');
        if (loadingModal) loadingModal.style.display = 'flex';

        try {
            if (typeof window.ensureHtml2Pdf === 'function') {
                await window.ensureHtml2Pdf();
            }
        } catch (_) { }

        if (typeof html2pdf === 'undefined') {
            if (loadingModal) loadingModal.style.display = 'none';
            window.printEotPenaltyReport();
            return;
        }

        setTimeout(async () => {
            try {
                const container = document.createElement('div');
                container.id = 'eot-pdf-sandbox';
                container.style.position = 'fixed';
                container.style.left = '-15000px';
                container.style.top = '0';
                container.style.width = '780px';
                container.style.zIndex = '-1';
                container.style.backgroundColor = '#ffffff';
                container.style.color = '#1e293b';
                container.style.padding = '20px';
                container.innerHTML = `
                    <style>
                        #eot-pdf-sandbox, #eot-pdf-sandbox * {
                            font-family: 'Sarabun', 'Prompt', sans-serif !important;
                            box-sizing: border-box !important;
                            color: #1e293b;
                        }
                        #eot-pdf-sandbox .sheet-table { width: 100%; border-collapse: collapse; margin-bottom: 15px; font-size: 12.5px; }
                        #eot-pdf-sandbox .sheet-table td { border: 1px solid #cbd5e1; padding: 7px 10px; }
                        #eot-pdf-sandbox .sheet-table .col-head { background: #f8fafc; font-weight: 600; color: #475569; width: 22%; }
                        #eot-pdf-sandbox .pea-table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
                        #eot-pdf-sandbox .pea-table th, #eot-pdf-sandbox .pea-table td { border: 1px solid #cbd5e1; padding: 6px 8px; }
                        #eot-pdf-sandbox .pea-table th { background: #f1f5f9; font-weight: 600; }
                    </style>
                    ${sheet.innerHTML}
                `;
                document.body.appendChild(container);

                const opt = {
                    margin: [10, 12, 10, 12],
                    filename: `รายงานสรุปสัญญาและค่าปรับ_${cleanProjName}.pdf`,
                    image: { type: 'jpeg', quality: 0.95 },
                    html2canvas: {
                        scale: 2,
                        useCORS: true,
                        allowTaint: true,
                        backgroundColor: '#ffffff',
                        scrollY: 0,
                        scrollX: 0,
                        windowWidth: 820
                    },
                    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
                    pagebreak: { mode: ['css', 'legacy'], avoid: ['.sheet-signatures-grid', 'tr'] }
                };

                await html2pdf().set(opt).from(container).save();
            } catch (err) {
                console.error('Error generating EOT PDF:', err);
                alert('เกิดข้อผิดพลาดในการสร้างไฟล์ PDF: ' + (err.message || err));
            } finally {
                const sb = document.getElementById('eot-pdf-sandbox');
                if (sb && sb.parentNode) sb.parentNode.removeChild(sb);
                if (loadingModal) loadingModal.style.display = 'none';
            }
        }, 120);
    };

    /**
     * พิมพ์รายงานสรุปสัญญา EOT
     */
    window.printEotPenaltyReport = function () {
        const sheet = document.getElementById('printableContractSheet');
        if (!sheet) return;

        let printWin = null;
        try { printWin = window.open('', '_blank', 'width=960,height=820'); } catch (_) { printWin = null; }

        const targetProj = window.projects ? window.projects.find(p => p.id === window.currentEotProjectId) : null;
        const escEot = (s) => (typeof window.escapeHtml === 'function')
            ? window.escapeHtml(s)
            : String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
        const projNameSafe = escEot(targetProj ? targetProj.name : 'PCTS PEA');

        const fullDocHtml = `<!DOCTYPE html>
            <html lang="th">
                <head>
                    <meta charset="UTF-8">
                    <title>รายงานสรุปสัญญาและค่าปรับ - ${projNameSafe}</title>
                    <link href="https://fonts.googleapis.com/css2?family=Prompt:wght@400;500;600;700&family=Sarabun:wght@300;400;500;600;700&display=swap" rel="stylesheet">
                    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
                    <style>
                        @page { size: A4 portrait; margin: 12mm 13mm 14mm 13mm; }
                        * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                        body { font-family: 'Sarabun', 'Prompt', sans-serif; margin: 0; padding: 66px 20px 30px; color: #1e293b; background: #e2e8f0; font-variant-numeric: tabular-nums; line-height: 1.5; }
                        .print-action-bar {
                            position: fixed; top: 0; left: 0; right: 0;
                            background: linear-gradient(135deg, #742C81 0%, #531B5E 100%);
                            padding: 10px 20px; display: flex; justify-content: space-between; align-items: center;
                            color: white; z-index: 9999; box-shadow: 0 4px 14px rgba(15,23,42,0.22);
                        }
                        .btn-bar { padding: 7px 14px; border-radius: 7px; border: none; font-family: 'Prompt', sans-serif; font-size: 12.5px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
                        .sheet-container { max-width: 820px; margin: 0 auto; background: white; padding: 26px 28px; border-radius: 10px; box-shadow: 0 10px 28px rgba(15,23,42,0.12); }
                        .sheet-header { display: flex; justify-content: space-between; align-items: center; gap: 12px; border-bottom: 2.5px solid #742C81; padding-bottom: 10px; margin-bottom: 14px; }
                        .sheet-table { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 12px; page-break-inside: avoid; break-inside: avoid; }
                        .sheet-table td { border: 1px solid #cbd5e1; padding: 7px 10px; vertical-align: top; }
                        .sheet-table .col-head { background: #f8fafc; font-family: 'Prompt', sans-serif; font-weight: 600; color: #334155; width: 22%; }
                        h5 { font-family: 'Prompt', sans-serif; color: #742C81 !important; border-bottom: 1.5px solid #e2e8f0; padding-bottom: 4px; page-break-after: avoid; break-after: avoid; }
                        .pea-table { width: 100%; border-collapse: collapse; font-size: 11.5px; border: 1px solid #cbd5e1; }
                        .pea-table thead { display: table-header-group; }
                        .pea-table tr { page-break-inside: avoid; break-inside: avoid; }
                        .pea-table th { background: #742C81; color: #ffffff; font-family: 'Prompt', sans-serif; font-weight: 600; border: 1px solid rgba(255,255,255,0.2); padding: 6.5px 9px; }
                        .pea-table td { border: 1px solid #e2e8f0; padding: 6px 9px; vertical-align: top; }
                        .pea-table tbody tr:nth-child(even) { background: #f8fafc; }
                        .sheet-badge { display: inline-block; padding: 2px 9px; border-radius: 999px; font-weight: 700; font-size: 11px; }
                        .sheet-badge.success { background: #dcfce7; color: #166534; }
                        .sheet-badge.warning { background: #fef3c7; color: #92400e; }
                        .sheet-badge.danger { background: #fee2e2; color: #991b1b; }
                        .sheet-alert-critical { margin: 12px 0; padding: 10px 12px; background: #fef2f2; border: 1px solid #fca5a5; border-left: 4px solid #dc2626; border-radius: 6px; font-size: 11.5px; color: #991b1b; page-break-inside: avoid; break-inside: avoid; }
                        .sheet-signatures-grid { page-break-inside: avoid; break-inside: avoid; margin-top: 26px !important; }
                        .sheet-signatures-grid > div { border: 1px solid #cbd5e1; border-radius: 8px; padding: 14px 12px; line-height: 1.75; }
                        @media print {
                            body { padding: 0; background: white; }
                            .print-action-bar { display: none !important; }
                            .sheet-container { max-width: 100%; padding: 0; border-radius: 0; box-shadow: none; }
                        }
                    </style>
                </head>
                <body>
                    <div class="print-action-bar">
                        <div><strong style="font-family:'Prompt',sans-serif;"><i class="fa-solid fa-file-contract"></i> รายงานสรุปสถานะสัญญา ขยายเวลา (EOT) และค่าปรับ</strong></div>
                        <div style="display: flex; gap: 8px;">
                            <button class="btn-bar" style="background: #F59E0B; color: #1e293b;" onclick="window.print()"><i class="fa-solid fa-print"></i> พิมพ์ (Print)</button>
                            <button class="btn-bar" style="background: rgba(255,255,255,0.2); color: white; border: 1px solid rgba(255,255,255,0.35);" onclick="window.close()"><i class="fa-solid fa-xmark"></i> ปิดหน้าต่าง</button>
                        </div>
                    </div>
                    <div class="sheet-container" id="eotSheetMain">
                        ${sheet.innerHTML}
                    </div>
                    <script>
                        (function() {
                            var imgs = Array.prototype.slice.call(document.images || []);
                            var waitImgs = Promise.all(imgs.map(function(im) {
                                if (im.complete && im.naturalWidth > 0) return Promise.resolve();
                                return new Promise(function(res) { im.onload = res; im.onerror = res; setTimeout(res, 2500); });
                            }));
                            var waitFonts = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
                            Promise.all([waitImgs, waitFonts]).then(function() {
                                setTimeout(function() { window.print(); }, 280);
                            });
                        })();
                    <\/script>
                </body>
            </html>`;

        if (typeof window.openPctsPrintDocument === 'function') {
            window.openPctsPrintDocument(fullDocHtml, `รายงานสรุปสัญญาและค่าปรับ - ${targetProj ? targetProj.name : 'PCTS PEA'}`, printWin);
        } else if (printWin && !printWin.closed) {
            printWin.document.open();
            printWin.document.write(fullDocHtml);
            printWin.document.close();
            printWin.focus();
        }
    };

    /**
     * เพิ่มบันทึกการขอขยายระยะเวลาสัญญา (EOT)
     */
    window.saveNewEotRecord = async function (event) {
        if (event) event.preventDefault();
        const projId = window.currentEotProjectId;
        const project = window.projects ? window.projects.find(p => p.id === projId) : null;
        if (!project) return;

        const daysInput = document.getElementById('eotDaysInput');
        const reasonInput = document.getElementById('eotReasonInput');
        const docNoInput = document.getElementById('eotDocNoInput');
        const approveDateInput = document.getElementById('eotApproveDateInput');

        const days = parseInt(daysInput ? daysInput.value : 0, 10);
        if (!days || days <= 0) {
            alert('กรุณาระบุจำนวนวันที่ขอขยายสัญญาเป็นตัวเลขมากกว่า 0 วัน');
            return;
        }

        const reason = reasonInput ? reasonInput.value.trim() : '';
        const docNo = docNoInput ? docNoInput.value.trim() : '';
        const approvedDate = approveDateInput ? approveDateInput.value : new Date().toISOString().split('T')[0];

        if (!Array.isArray(project.eot)) project.eot = [];

        project.eot.push({
            id: Date.now(),
            days,
            reason: reason || 'ขอขยายสัญญาตามมติ กฟภ.',
            docNo,
            approvedDate
        });

        // บันทึกลงฐานข้อมูลและ localStorage
        try {
            if (typeof window.saveProjects === 'function') {
                await window.saveProjects(project.id);
            }
            if (typeof Toastify === 'function') {
                Toastify({
                    text: `บันทึกการขอขยายเวลาสัญญา (+${days} วัน) เรียบร้อยแล้ว`,
                    duration: 3500,
                    style: { background: 'linear-gradient(135deg, #10B981, #059669)', borderRadius: '8px' }
                }).showToast();
            }

            // ล้างฟอร์ม
            if (daysInput) daysInput.value = '';
            if (reasonInput) reasonInput.value = '';
            if (docNoInput) docNoInput.value = '';

            // อัปเดตตารางและ Header โครงการ
            window.renderEotRecordsTab(project);
            if (window.currentProjectViewData && window.currentProjectViewData.id === project.id) {
                if (typeof window.openProjectDetail === 'function') {
                    window.openProjectDetail(project.id);
                }
            }
        } catch (err) {
            console.error('Error saving EOT:', err);
            alert('เกิดข้อผิดพลาดในการบันทึก EOT: ' + err.message);
        }
    };

    /**
     * ลบบันทึก EOT
     */
    window.deleteEotRecord = async function (index) {
        const projId = window.currentEotProjectId;
        const project = window.projects ? window.projects.find(p => p.id === projId) : null;
        if (!project || !Array.isArray(project.eot) || !project.eot[index]) return;

        if (!confirm(`คุณแน่ใจหรือไม่ว่าต้องการลบรายการขอขยายสัญญาครั้งที่ ${index + 1}?`)) {
            return;
        }

        project.eot.splice(index, 1);

        try {
            if (typeof window.saveProjects === 'function') {
                await window.saveProjects(project.id);
            }
            window.renderEotRecordsTab(project);
            if (window.currentProjectViewData && window.currentProjectViewData.id === project.id) {
                if (typeof window.openProjectDetail === 'function') {
                    window.openProjectDetail(project.id);
                }
            }
        } catch (err) {
            console.error('Error deleting EOT:', err);
            alert('เกิดข้อผิดพลาดในการลบ EOT: ' + err.message);
        }
    };

})();
