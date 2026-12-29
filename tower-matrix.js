/**
 * ==============================================================================
 * PCTS (PEA Construction Tracking System)
 * Module: tower-matrix.js - Transmission Line 115 kV Pole-by-Pole Matrix Engine
 * ==============================================================================
 */

(function () {
    'use strict';

    window.currentTowerFilterStatus = 'all';
    window.currentTowerSearch = '';
    window.currentEditingTowerId = null;

    function escHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function escJsArg(str) {
        if (!str) return '';
        return String(str)
            .replace(/\\/g, '\\\\')
            .replace(/'/g, "\\'")
            .replace(/"/g, '&quot;')
            .replace(/\r?\n/g, ' ');
    }

    function compareTowerNoAsc(a, b) {
        const strA = String(a?.towerNo || a?.id || '').trim().toUpperCase();
        const strB = String(b?.towerNo || b?.id || '').trim().toUpperCase();
        const mA = strA.match(/^([A-Z]*)(\d+)(.*)$/);
        const mB = strB.match(/^([A-Z]*)(\d+)(.*)$/);
        if (mA && mB) {
            if (mA[1] !== mB[1]) return mA[1].localeCompare(mB[1]);
            const numDiff = parseInt(mA[2], 10) - parseInt(mB[2], 10);
            if (numDiff !== 0) return numDiff;
            return (mA[3] || '').localeCompare(mB[3] || '');
        }
        return strA.localeCompare(strB, undefined, { numeric: true, sensitivity: 'base' });
    }

    function sortTowersAsc(list) {
        if (!Array.isArray(list)) return [];
        list.sort(compareTowerNoAsc);
        return list;
    }
    window.sortTowersAsc = sortTowersAsc;

    /**
     * คืนค่ารายการต้นเสาของโครงการ (ไม่สร้างข้อมูลจำลองอัตโนมัติลงฐานข้อมูลเว้นแต่ผู้ใช้กดสร้างเอง)
     * @param {Object} project
     * @param {boolean} forceCreateDefaults
     */
    window.initProjectTowers = function (project, forceCreateDefaults = false) {
        if (!project) return [];
        if (typeof window.isTransmissionLineProject === 'function' && !window.isTransmissionLineProject(project)) {
            return [];
        }
        if (Array.isArray(project.towers) && !forceCreateDefaults) {
            // ปรับปรุงหมายเลขเสาเดิมที่เคยใช้ T นำหน้า ให้เป็น P นำหน้าทั้งหมดอัตโนมัติ
            project.towers.forEach(t => {
                if (t.towerNo && /^[Tt]\d+/.test(t.towerNo)) {
                    t.towerNo = 'P' + t.towerNo.substring(1);
                }
                if (t.id && /^[Tt]\d+/.test(t.id)) {
                    t.id = 'P' + t.id.substring(1);
                }
            });
            return sortTowersAsc(project.towers);
        }

        if (!forceCreateDefaults) {
            project.towers = [];
            return project.towers;
        }

        const baseLat = project.latitude || 13.547530;
        const baseLng = project.longitude || 100.274410;
        const totalTowers = 24; // มาตรฐานช่วงสายส่ง 115 kV เข้าสถานีไฟฟ้า ~6-8 กม.
        const todayStr = new Date().toISOString().split('T')[0];

        const towerTypes = ['Terminal', 'Tension', 'Suspension', 'Suspension', 'Angle', 'Suspension', 'Suspension', 'Tension'];
        const towers = [];

        // หากโครงการมีแนวเส้นทางสายส่งตามแนวถนน (lineRoute.path) หรือมีจุดเริ่มต้น-จุดสิ้นสุด ให้กระจายพิกัดเสาตามแนวเส้นทางจริง
        let routePts = null;
        if (project.lineRoute && Array.isArray(project.lineRoute.path) && project.lineRoute.path.length >= 2) {
            routePts = project.lineRoute.path;
        } else if (project.latitude && project.longitude && project.endLatitude && project.endLongitude) {
            routePts = [[parseFloat(project.latitude), parseFloat(project.longitude)], [parseFloat(project.endLatitude), parseFloat(project.endLongitude)]];
        }

        let segDists = [];
        let totalRouteKm = 0;
        if (routePts && routePts.length >= 2) {
            const calcSegKm = (a, b) => {
                const R = 6371;
                const dLat = (b[0] - a[0]) * Math.PI / 180;
                const dLng = (b[1] - a[1]) * Math.PI / 180;
                const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * Math.PI / 180) * Math.cos(b[0] * Math.PI / 180) * (Math.sin(dLng / 2) ** 2);
                return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
            };
            for (let s = 1; s < routePts.length; s++) {
                const d = calcSegKm(routePts[s - 1], routePts[s]);
                segDists.push(d);
                totalRouteKm += d;
            }
        }

        const pointAtKm = (targetKm) => {
            if (!routePts || routePts.length < 2 || totalRouteKm <= 0) return null;
            let acc = 0;
            for (let s = 0; s < segDists.length; s++) {
                const segLen = segDists[s];
                if (acc + segLen >= targetKm || s === segDists.length - 1) {
                    const ratio = segLen > 0 ? Math.min(1, Math.max(0, (targetKm - acc) / segLen)) : 0;
                    const pA = routePts[s];
                    const pB = routePts[s + 1];
                    return [
                        parseFloat((pA[0] + (pB[0] - pA[0]) * ratio).toFixed(6)),
                        parseFloat((pA[1] + (pB[1] - pA[1]) * ratio).toFixed(6))
                    ];
                }
                acc += segLen;
            }
            const last = routePts[routePts.length - 1];
            return [parseFloat(Number(last[0]).toFixed(6)), parseFloat(Number(last[1]).toFixed(6))];
        };

        const spanStepKm = (totalRouteKm > 0 && totalTowers > 1) ? (totalRouteKm / (totalTowers - 1)) : 0.35;

        for (let i = 1; i <= totalTowers; i++) {
            const towerNo = `P${String(i).padStart(2, '0')}`;
            const typeIndex = (i - 1) % towerTypes.length;
            const type = (i === 1 || i === totalTowers) ? 'Terminal' : towerTypes[typeIndex];

            let lat, lng;
            const kmAtTower = (i - 1) * spanStepKm;
            const interp = pointAtKm(kmAtTower);
            if (interp) {
                lat = interp[0];
                lng = interp[1];
            } else {
                const offset = (i - 1) * 0.0025;
                lat = parseFloat((baseLat + offset * 0.8).toFixed(6));
                lng = parseFloat((baseLng + offset * 1.1).toFixed(6));
            }
            const nextKm = Math.min(totalRouteKm > 0 ? totalRouteKm : i * spanStepKm, i * spanStepKm);

            towers.push({
                id: towerNo,
                towerNo: towerNo,
                type: type,
                span: `กม. ${kmAtTower.toFixed(2)} - ${nextKm.toFixed(2)}`,
                latitude: lat,
                longitude: lng,
                foundation: 'pending',
                erection: 'pending',
                stringing: 'pending',
                testing: 'pending',
                obstacle: '',
                updatedAt: todayStr
            });
        }

        project.towers = towers;
        if (Array.isArray(window.projects)) {
            const match = window.projects.find(proj => String(proj.id) === String(project.id));
            if (match) match.towers = towers;
        }
        return towers;
    };

    /**
     * เรนเดอร์แท็บ Tower-by-Tower Matrix ของสายส่ง 115 kV
     */
    window.renderTowerMatrixTab = function (project = null) {
        const p = project || window.currentProjectViewData;
        if (!p) return;

        const container = document.getElementById('towerMatrixContainer');
        if (typeof window.isTransmissionLineProject === 'function' && !window.isTransmissionLineProject(p)) {
            if (container) container.innerHTML = '';
            return;
        }

        const towers = window.initProjectTowers(p);
        if (!container) return;

        const effectiveRole = String(window.currentRole || window.authenticatedRole || 'viewer').toLowerCase();
        const canEdit = (effectiveRole === 'admin' || effectiveRole === 'editor');
        const isAdmin = (effectiveRole === 'admin');

        // คำนวณสถิติความคืบหน้ารายเฟส
        const total = towers.length;
        const countPhase = (phase, status) => towers.filter(t => t[phase] === status).length;

        const foundDone = countPhase('foundation', 'done');
        const erectDone = countPhase('erection', 'done');
        const stringDone = countPhase('stringing', 'done');
        const testDone = countPhase('testing', 'done');

        const blockedTowers = towers.filter(t => 
            t.foundation === 'blocked' || t.erection === 'blocked' || 
            t.stringing === 'blocked' || t.testing === 'blocked' || (t.obstacle && t.obstacle.trim().length > 0)
        );

        // Header & KPI Summary Ribbon
        let html = `
            <!-- Top Action Toolbar -->
            <div class="tower-toolbar card" style="margin-bottom: 15px; padding: 12px 18px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
                <div>
                    <h3 style="margin: 0; font-size: 16px; color: var(--pea-purple); display: flex; align-items: center; gap: 8px;">
                        <i class="fa-solid fa-tower-broadcast"></i> แดชบอร์ดความคืบหน้ารายต้นเสา สายส่ง 115 kV (Pole-by-Pole Matrix)
                    </h3>
                    <p style="margin: 2px 0 0 0; font-size: 12px; color: var(--text-secondary);">
                        เจาะลึก 4 ขั้นตอนก่อสร้างรายต้น (ฐานราก ➔ ตั้งเสา ➔ พาดสาย ➔ ตรวจรับ) จัดการคอขวดและกรรมสิทธิ์ที่ดิน (ROW)
                    </p>
                </div>
                <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                    ${canEdit ? `
                        <button type="button" class="btn btn-primary btn-sm role-editor" onclick="window.openDrawingUploadModal()" title="อัปโหลดแบบผังสายส่ง (PDF / รูปภาพ) ให้ AI อ่านจำนวนเสาและชนิดแบบเสาอัตโนมัติ" style="background: linear-gradient(135deg, #742C81 0%, #2563eb 100%); border: none;">
                            <i class="fa-solid fa-file-pdf"></i> อัปโหลดแบบสายส่ง (AI อ่านเสา)
                        </button>
                    ` : ''}
                    <button type="button" class="btn btn-secondary btn-sm" onclick="window.exportTowerMatrixExcel()" title="ส่งออกตารางเป็นไฟล์ Excel (.xlsx)">
                        <i class="fa-solid fa-file-excel" style="color: #10b981;"></i> ส่งออก Excel
                    </button>
                    ${canEdit ? `
                        <button type="button" class="btn btn-primary btn-sm role-editor" onclick="window.openAddNewTowerModal()" title="เพิ่มข้อมูลต้นเสาใหม่ (Add Pole)">
                            <i class="fa-solid fa-plus"></i> เพิ่มต้นเสา (Add Pole)
                        </button>
                    ` : ''}
                    ${total > 0 ? (isAdmin ? `
                        <button type="button" class="btn btn-sm role-admin" onclick="window.deleteAllTowers()" title="ลบข้อมูลต้นเสาทั้งหมดในโครงการนี้" style="background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); color: white; border: none; padding: 6px 12px; font-weight: 500; border-radius: 6px; display: inline-flex; align-items: center; gap: 6px;">
                            <i class="fa-solid fa-trash-can"></i> ลบเสาทั้งหมด
                        </button>
                    ` : '') : (canEdit ? `
                        <button type="button" class="btn btn-sm btn-outline role-editor" onclick="window.resetDefaultTowers()" title="สร้างชุดเสามาตรฐานเริ่มต้น 24 ต้น (P01 - P24)" style="border: 1px dashed var(--pea-purple); color: var(--pea-purple); padding: 6px 12px; font-weight: 500; border-radius: 6px; display: inline-flex; align-items: center; gap: 6px;">
                            <i class="fa-solid fa-rotate-right"></i> สร้างชุดเสาเริ่มต้น (24 ต้น)
                        </button>
                    ` : '')}
                </div>
            </div>

            <!-- KPI Ribbon -->
            <div class="tower-kpi-grid">
                <div class="tower-kpi-card">
                    <div class="kpi-icon" style="background: rgba(116, 44, 129, 0.1); color: var(--pea-purple);"><i class="fa-solid fa-tower-broadcast"></i></div>
                    <div class="kpi-info">
                        <span class="label">จำนวนเสาทั้งหมด</span>
                        <strong class="val">${total} <span class="unit">ต้น</span></strong>
                        <span class="sub">สายส่ง 115 kV</span>
                    </div>
                </div>

                <div class="tower-kpi-card">
                    <div class="kpi-icon" style="background: rgba(16, 185, 129, 0.1); color: #10b981;"><i class="fa-solid fa-cubes-stacked"></i></div>
                    <div class="kpi-info">
                        <span class="label">1. งานฐานราก</span>
                        <strong class="val">${foundDone}/${total} <span class="unit">ต้น</span></strong>
                        <span class="sub" style="color: #10b981;">${total > 0 ? ((foundDone / total) * 100).toFixed(1) : '0.0'}% แล้วเสร็จ</span>
                    </div>
                </div>

                <div class="tower-kpi-card">
                    <div class="kpi-icon" style="background: rgba(59, 130, 246, 0.1); color: #3b82f6;"><i class="fa-solid fa-arrows-up-to-line"></i></div>
                    <div class="kpi-info">
                        <span class="label">2. งานตั้งเสา</span>
                        <strong class="val">${erectDone}/${total} <span class="unit">ต้น</span></strong>
                        <span class="sub" style="color: #3b82f6;">${total > 0 ? ((erectDone / total) * 100).toFixed(1) : '0.0'}% แล้วเสร็จ</span>
                    </div>
                </div>

                <div class="tower-kpi-card">
                    <div class="kpi-icon" style="background: rgba(245, 158, 11, 0.1); color: #f59e0b;"><i class="fa-solid fa-bolt"></i></div>
                    <div class="kpi-info">
                        <span class="label">3. งานพาดสาย</span>
                        <strong class="val">${stringDone}/${total} <span class="unit">ต้น</span></strong>
                        <span class="sub" style="color: #f59e0b;">${total > 0 ? ((stringDone / total) * 100).toFixed(1) : '0.0'}% แล้วเสร็จ</span>
                    </div>
                </div>

                <div class="tower-kpi-card ${blockedTowers.length > 0 ? 'kpi-blocked' : ''}">
                    <div class="kpi-icon" style="background: rgba(239, 68, 68, 0.1); color: #ef4444;"><i class="fa-solid fa-triangle-exclamation"></i></div>
                    <div class="kpi-info">
                        <span class="label">จุดติดปัญหา/คอขวด</span>
                        <strong class="val" style="color: ${blockedTowers.length > 0 ? '#ef4444' : '#10b981'};">${blockedTowers.length} <span class="unit">จุด</span></strong>
                        <span class="sub">${blockedTowers.length > 0 ? '⚠️ ต้องเร่งรัดแก้ ROW' : 'ราบรื่นทุกจุด'}</span>
                    </div>
                </div>
            </div>
        `;

        // Bottlenecks Spotlight Banner (หากมีจุดติดปัญหา)
        if (blockedTowers.length > 0) {
            html += `
                <div class="tower-bottleneck-banner card">
                    <div class="banner-title">
                        <i class="fa-solid fa-circle-exclamation"></i> 
                        <strong>จุดเฝ้าระวังคอขวดงานก่อสร้าง & กรรมสิทธิ์ที่ดิน (Bottleneck & ROW Action Required)</strong>
                    </div>
                    <div class="banner-items-list">
                        ${blockedTowers.map(t => `
                            <div class="bottleneck-pill" ${canEdit ? `onclick="window.openEditTowerModal('${escJsArg(t.id)}')"` : 'style="cursor: default;"'}>
                                <span class="t-badge">${escHtml(t.towerNo)}</span>
                                <span class="t-obs">${escHtml(t.obstacle || 'ติดปัญหาคอขวดในขั้นตอนก่อสร้าง')}</span>
                                ${canEdit ? `<button type="button" class="btn-quick-view"><i class="fa-solid fa-pen-to-square"></i> แก้ไข</button>` : ''}
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        }

        // Pole Type Breakdown Strip (สรุปจำนวนเสาตามชนิดแบบเสา กฟภ.)
        if (total > 0) {
            const typeMap = {};
            towers.forEach(t => {
                const k = (t.type || 'ไม่ระบุ').trim();
                typeMap[k] = (typeMap[k] || 0) + 1;
            });
            const typeSummaryChips = Object.entries(typeMap)
                .sort((a, b) => b[1] - a[1])
                .map(([k, cnt]) => {
                    const isActive = (window.currentTowerSearch || '').trim().toLowerCase() === k.toLowerCase();
                    return `<button type="button" class="drawing-type-chip ${isActive ? 'active' : ''}" onclick="window.onTowerSearchChange(${isActive ? "''" : `'${escJsArg(k)}'`})" title="คลิกเพื่อกรองเฉพาะเสาแบบ ${escHtml(k)}"><strong>${escHtml(k)}</strong> (${cnt})</button>`;
                }).join('');
            const drawingRef = towers.find(t => t.drawingNo)?.drawingNo || '';
            html += `
                <div class="card" style="margin-bottom: 12px; padding: 10px 15px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
                    <div style="display: flex; align-items: center; flex-wrap: wrap; gap: 6px;">
                        <span style="font-size: 12px; font-weight: 700; color: var(--pea-purple); margin-right: 4px;">
                            <i class="fa-solid fa-layer-group"></i> สรุปชนิดแบบเสา (${total} ต้น):
                        </span>
                        ${typeSummaryChips}
                    </div>
                    ${drawingRef ? `<span style="font-size: 11.5px; color: #64748b;"><i class="fa-solid fa-file-lines"></i> แบบเลขที่: <strong>${escHtml(drawingRef)}</strong></span>` : ''}
                </div>
            `;
        }

        // Search & Filter Bar
        html += `
            <div class="tower-filter-bar card" style="margin-bottom: 12px; padding: 10px 15px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
                <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
                    <span style="font-size: 12px; color: var(--text-secondary); margin-right: 4px;">ตัวกรอง:</span>
                    <button type="button" class="btn-tower-chip ${window.currentTowerFilterStatus === 'all' ? 'active' : ''}" onclick="window.filterTowerMatrix('all')">ทั้งหมด (${total})</button>
                    <button type="button" class="btn-tower-chip chip-blocked ${window.currentTowerFilterStatus === 'blocked' ? 'active' : ''}" onclick="window.filterTowerMatrix('blocked')">
                        <i class="fa-solid fa-triangle-exclamation"></i> ติดปัญหา (${blockedTowers.length})
                    </button>
                    <button type="button" class="btn-tower-chip ${window.currentTowerFilterStatus === 'in_progress' ? 'active' : ''}" onclick="window.filterTowerMatrix('in_progress')">
                        <i class="fa-solid fa-spinner"></i> กำลังก่อสร้าง
                    </button>
                    <button type="button" class="btn-tower-chip ${window.currentTowerFilterStatus === 'done' ? 'active' : ''}" onclick="window.filterTowerMatrix('done')">
                        <i class="fa-solid fa-circle-check"></i> เสร็จสมบูรณ์ (${testDone})
                    </button>
                </div>

                <div style="display: flex; gap: 8px; align-items: center;">
                    <div class="search-input-wrap" style="position: relative;">
                        <i class="fa-solid fa-magnifying-glass" style="position: absolute; left: 10px; top: 9px; font-size: 12px; color: #94a3b8;"></i>
                        <input type="search" id="towerSearchInput" name="pcts_tower_pole_search"
                               autocomplete="off" spellcheck="false" data-lpignore="true" data-1p-ignore="true" data-form-type="other"
                               readonly onfocus="this.removeAttribute('readonly')"
                               onkeydown="this.dataset.userTyped='1'" onpaste="this.dataset.userTyped='1'"
                               placeholder="ค้นหาเบอร์เสา เช่น P05..." 
                               value="${escHtml(window.currentTowerSearch)}" 
                               oninput="window.onTowerSearchChange(this.value, this)"
                               style="padding: 6px 10px 6px 30px; font-size: 12px; border: 1px solid var(--border-color); border-radius: 6px; width: 170px;">
                    </div>
                </div>
            </div>
        `;

        // Filter and Search logic (เรียง Pxx จากน้อยไปมากทุกครั้ง)
        let filteredTowers = [...towers].sort(compareTowerNoAsc);
        if (window.currentTowerFilterStatus === 'blocked') {
            filteredTowers = filteredTowers.filter(t => 
                t.foundation === 'blocked' || t.erection === 'blocked' || 
                t.stringing === 'blocked' || t.testing === 'blocked' || (t.obstacle && t.obstacle.trim().length > 0)
            );
        } else if (window.currentTowerFilterStatus === 'in_progress') {
            filteredTowers = filteredTowers.filter(t => 
                (t.foundation === 'in_progress' || t.erection === 'in_progress' || t.stringing === 'in_progress' || t.testing === 'in_progress') &&
                t.testing !== 'done'
            );
        } else if (window.currentTowerFilterStatus === 'done') {
            filteredTowers = filteredTowers.filter(t => t.testing === 'done');
        }

        // Never allow browser password-manager autofilled email to hide all poles in Pole Matrix
        const rawTowerSearch = String(window.currentTowerSearch || '').trim();
        if (rawTowerSearch) {
            const vLower = rawTowerSearch.toLowerCase();
            const userEmail = String(window.currentUserEmail || window.currentUser?.email || '').trim().toLowerCase();
            if ((userEmail && vLower === userEmail) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vLower)) {
                window.currentTowerSearch = '';
            }
        }
        const q = (window.currentTowerSearch || '').toLowerCase().trim();
        if (q) {
            filteredTowers = filteredTowers.filter(t => 
                t.towerNo.toLowerCase().includes(q) || 
                t.type.toLowerCase().includes(q) || 
                (t.obstacle && t.obstacle.toLowerCase().includes(q))
            );
        }

        // Matrix Table View
        html += `
            <div class="table-responsive card" style="padding: 0; overflow: hidden; border-radius: 10px; margin-bottom: 25px;">
                <table class="pea-table tower-matrix-table" style="width: 100%; border-collapse: collapse; font-size: 12.5px;">
                    <thead>
                        <tr>
                            <th style="width: 80px; text-align: center;">ต้นที่ (Pole No.)</th>
                            <th style="width: 110px;">ประเภทเสา (Pole Type)</th>
                            <th style="width: 130px;">ช่วงสแปน / พิกัด</th>
                            <th style="width: 140px; text-align: center;">1. ฐานราก (Foundation)</th>
                            <th style="width: 140px; text-align: center;">2. ตั้งเสา (Erection)</th>
                            <th style="width: 140px; text-align: center;">3. พาดสาย (Stringing)</th>
                            <th style="width: 140px; text-align: center;">4. ตรวจรับ (Testing)</th>
                            <th>ข้อสังเกต / คอขวด (ROW)</th>
                            <th style="width: 80px; text-align: center;">จัดการ</th>
                        </tr>
                    </thead>
                    <tbody>
        `;

        if (filteredTowers.length === 0) {
            html += `
                <tr>
                    <td colspan="9" style="text-align: center; padding: 45px 20px; color: var(--text-secondary);">
                        <i class="fa-solid fa-tower-observation" style="font-size: 38px; opacity: 0.35; margin-bottom: 10px; display: inline-block;"></i>
                        <h4 style="margin: 0 0 6px 0; font-size: 15px; color: var(--text-primary);">
                            ${total === 0 ? 'ยังไม่มีข้อมูลต้นเสาในโครงการนี้' : 'ไม่พบข้อมูลต้นเสาตามเงื่อนไขที่เลือก'}
                        </h4>
                        <p style="margin: 0 0 ${total === 0 ? '16px' : '0'} 0; font-size: 12.5px; color: #94a3b8;">
                            ${total === 0 ? 'สามารถเพิ่มข้อมูลต้นเสาเองทีละต้น หรือสร้างชุดข้อมูลเสาสายส่ง 115 kV มาตรฐานเริ่มต้น (24 ต้น)' : 'ลองปรับเปลี่ยนเงื่อนไขตัวกรองสถานะหรือคำค้นหา'}
                        </p>
                        ${(total === 0 && canEdit) ? `
                            <div style="display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
                                <button type="button" class="btn btn-primary btn-sm role-editor" onclick="window.openDrawingUploadModal()" style="background: linear-gradient(135deg, #742C81 0%, #2563eb 100%); border: none;">
                                    <i class="fa-solid fa-file-pdf"></i> อัปโหลดแบบสายส่ง PDF / รูปภาพ (AI อ่านเสาอัตโนมัติ)
                                </button>
                                <button type="button" class="btn btn-primary btn-sm role-editor" onclick="window.openAddNewTowerModal()">
                                    <i class="fa-solid fa-plus"></i> เพิ่มต้นเสาใหม่
                                </button>
                                <button type="button" class="btn btn-secondary btn-sm role-editor" onclick="window.resetDefaultTowers()">
                                    <i class="fa-solid fa-rotate-right"></i> สร้างชุดเสาเริ่มต้น 24 ต้น (P01 - P24)
                                </button>
                            </div>
                        ` : ''}
                    </td>
                </tr>
            `;
        } else {
            const badgeMap = {
                done: { label: 'แล้วเสร็จ', class: 'status-done', icon: 'fa-check' },
                in_progress: { label: 'กำลังทำ', class: 'status-progress', icon: 'fa-spinner fa-spin' },
                pending: { label: 'รอดำเนินการ', class: 'status-pending', icon: 'fa-clock' },
                blocked: { label: 'ติดปัญหา', class: 'status-blocked', icon: 'fa-triangle-exclamation' }
            };

            const renderBadge = (phaseStatus, towerId, phaseName) => {
                const b = badgeMap[phaseStatus] || badgeMap.pending;
                if (!canEdit) {
                    return `
                        <span class="tower-phase-badge ${b.class}" style="cursor: default;">
                            <i class="fa-solid ${b.icon}"></i> ${b.label}
                        </span>
                    `;
                }
                return `
                    <span class="tower-phase-badge ${b.class} role-editor" 
                          onclick="window.cycleTowerPhaseStatus('${escJsArg(towerId)}', '${phaseName}')" 
                          title="คลิกเพื่อเปลี่ยนสถานะด่วน">
                        <i class="fa-solid ${b.icon}"></i> ${b.label}
                    </span>
                `;
            };

            filteredTowers.forEach(t => {
                const hasBlock = (t.foundation === 'blocked' || t.erection === 'blocked' || t.stringing === 'blocked' || t.testing === 'blocked');
                const rowClass = hasBlock ? 'row-blocked' : (t.testing === 'done' ? 'row-completed' : '');

                html += `
                    <tr class="${rowClass}">
                        <td style="text-align: center; font-weight: 700;">
                            <span class="tower-code-pill">${escHtml(t.towerNo)}</span>
                        </td>
                        <td>
                            <span class="tower-type-pill ${escHtml((t.type || '').toLowerCase())}">${escHtml(t.type)}</span>
                            ${(t.poleSpec || t.foundationType) ? `
                                <div style="font-size: 10.5px; color: #64748b; margin-top: 3px; line-height: 1.3;">
                                    ${t.poleSpec ? `<span>${escHtml(t.poleSpec)}</span>` : ''}${t.poleSpec && t.foundationType ? ' • ' : ''}${t.foundationType ? `<strong>${escHtml(t.foundationType)}</strong>` : ''}
                                </div>
                            ` : ''}
                        </td>
                        <td>
                            <div style="font-size: 11.5px; color: #475569;">${escHtml(t.span || '-')}</div>
                            <a href="javascript:void(0)" onclick="window.viewTowerGis(${Number(t.latitude) || 0}, ${Number(t.longitude) || 0}, '${escJsArg(t.towerNo)}')" class="tower-gis-link" title="ดูตำแหน่งบนแผนที่ GIS">
                                <i class="fa-solid fa-location-dot"></i> ${t.latitude ? `${Number(t.latitude).toFixed(4)}, ${Number(t.longitude).toFixed(4)}` : 'แผนที่'}
                            </a>
                        </td>
                        <td style="text-align: center;">${renderBadge(t.foundation, t.id, 'foundation')}</td>
                        <td style="text-align: center;">${renderBadge(t.erection, t.id, 'erection')}</td>
                        <td style="text-align: center;">${renderBadge(t.stringing, t.id, 'stringing')}</td>
                        <td style="text-align: center;">${renderBadge(t.testing, t.id, 'testing')}</td>
                        <td>
                            ${t.obstacle ? `
                                <div class="obstacle-text-box">
                                    <i class="fa-solid fa-triangle-exclamation"></i> ${escHtml(t.obstacle)}
                                </div>
                            ` : '<span style="color: #94a3b8; font-size: 11.5px;">- ปกติ -</span>'}
                        </td>
                        <td style="text-align: center;">
                            ${canEdit ? `
                                <div style="display: flex; gap: 4px; justify-content: center;">
                                    <button type="button" class="btn-icon-edit role-editor" onclick="window.openEditTowerModal('${escJsArg(t.id)}')" title="แก้ไขข้อมูลต้นนี้">
                                        <i class="fa-solid fa-pen-to-square"></i>
                                    </button>
                                    ${isAdmin ? `
                                        <button type="button" class="btn-icon-danger role-admin" onclick="window.deleteTowerItem('${escJsArg(t.id)}')" title="ลบต้นนี้">
                                            <i class="fa-solid fa-trash-can"></i>
                                        </button>
                                    ` : ''}
                                </div>
                            ` : '<span style="color:#94a3b8;font-size:11px;">ดูอย่างเดียว</span>'}
                        </td>
                    </tr>
                `;
            });
        }

        html += `
                    </tbody>
                </table>
            </div>
        `;

        container.innerHTML = html;
    };

    /**
     * เปลี่ยนตัวกรองสถานะต้นเสา
     */
    window.filterTowerMatrix = function (status) {
        window.currentTowerFilterStatus = status;
        window.renderTowerMatrixTab();
    };

    /**
     * ค้นหาต้นเสา
     */
    window.onTowerSearchChange = function (val, inputEl) {
        const str = String(val || '');
        const trimmed = str.trim().toLowerCase();
        const userEmail = String(window.currentUserEmail || window.currentUser?.email || '').trim().toLowerCase();
        const isAutofilledEmail = (!inputEl || inputEl.dataset.userTyped !== '1') &&
            ((userEmail && trimmed === userEmail) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed));
        if (isAutofilledEmail) {
            window.currentTowerSearch = '';
            if (inputEl) inputEl.value = '';
            return;
        }
        const selStart = inputEl && typeof inputEl.selectionStart === 'number' ? inputEl.selectionStart : str.length;
        window.currentTowerSearch = str;
        window.renderTowerMatrixTab();
        const nextEl = document.getElementById('towerSearchInput');
        if (nextEl) {
            nextEl.removeAttribute('readonly');
            nextEl.dataset.userTyped = str ? '1' : '';
            nextEl.focus();
            try { nextEl.setSelectionRange(selStart, selStart); } catch (_) { }
        }
    };

    /**
     * เปลี่ยนสถานะแบบคลิกเดียววนรอบ (Cycle: pending -> in_progress -> done -> blocked -> pending)
     */
    window.cycleTowerPhaseStatus = async function (towerId, phase) {
        const p = window.currentProjectViewData;
        if (!p || !Array.isArray(p.towers)) return;

        const tower = p.towers.find(t => t.id === towerId);
        if (!tower) return;

        const cycleOrder = ['pending', 'in_progress', 'done', 'blocked'];
        const currentIdx = cycleOrder.indexOf(tower[phase] || 'pending');
        const nextStatus = cycleOrder[(currentIdx + 1) % cycleOrder.length];

        tower[phase] = nextStatus;
        tower.updatedAt = new Date().toISOString().split('T')[0];
        tower.updatedAtMs = Date.now();

        // Sort Pxx ascending before syncing & saving
        sortTowersAsc(p.towers);

        // Synchronize immediately to window.projects
        if (Array.isArray(window.projects)) {
            const match = window.projects.find(proj => String(proj.id) === String(p.id));
            if (match) match.towers = p.towers;
        }

        window._pctsSuppressLineForPoleMatrix = true;
        try {
            if (typeof window.saveProjects === 'function') {
                await window.saveProjects(p.id);
            }
            window.renderTowerMatrixTab(p);
        } catch (e) {
            console.error('Error updating tower status:', e);
        } finally {
            window._pctsSuppressLineForPoleMatrix = false;
        }
    };

    /**
     * เปิดหน้าต่างแก้ไขต้นเสาแบบละเอียด
     */
    window.openEditTowerModal = function (towerId) {
        const p = window.currentProjectViewData;
        if (!p || !Array.isArray(p.towers)) return;

        const tower = p.towers.find(t => t.id === towerId);
        if (!tower) return;

        window.currentEditingTowerId = towerId;
        const modal = document.getElementById('editTowerModal');
        if (!modal) return;

        document.getElementById('editTowerModalTitle').textContent = `แก้ไขข้อมูลต้นเสาสายส่ง (Pole): ${tower.towerNo}`;
        document.getElementById('towerNoInput').value = tower.towerNo || '';
        document.getElementById('towerTypeSelect').value = tower.type || 'SS-TG-2';
        if (document.getElementById('towerSpecInput')) document.getElementById('towerSpecInput').value = tower.poleSpec || '';
        if (document.getElementById('towerFoundationTypeInput')) document.getElementById('towerFoundationTypeInput').value = tower.foundationType || '';
        document.getElementById('towerSpanInput').value = tower.span || '';
        document.getElementById('towerLatInput').value = tower.latitude || '';
        document.getElementById('towerLngInput').value = tower.longitude || '';

        document.getElementById('towerPhaseFoundation').value = tower.foundation || 'pending';
        document.getElementById('towerPhaseErection').value = tower.erection || 'pending';
        document.getElementById('towerPhaseStringing').value = tower.stringing || 'pending';
        document.getElementById('towerPhaseTesting').value = tower.testing || 'pending';

        document.getElementById('towerObstacleInput').value = tower.obstacle || '';

        modal.style.display = 'flex';
    };

    /**
     * เปิดหน้าต่างเพิ่มต้นเสาใหม่
     */
    window.openAddNewTowerModal = function () {
        const p = window.currentProjectViewData;
        if (!p) return;

        window.currentEditingTowerId = null;
        const modal = document.getElementById('editTowerModal');
        if (!modal) return;

        const nextNum = (p.towers && p.towers.length > 0) ? p.towers.length + 1 : 1;
        document.getElementById('editTowerModalTitle').textContent = 'เพิ่มต้นเสาสายส่ง 115 kV ใหม่ (Add Pole)';
        document.getElementById('towerNoInput').value = `P${String(nextNum).padStart(2, '0')}`;
        document.getElementById('towerTypeSelect').value = 'SS-TG-2';
        if (document.getElementById('towerSpecInput')) document.getElementById('towerSpecInput').value = 'คอร. 22 ม.';
        if (document.getElementById('towerFoundationTypeInput')) document.getElementById('towerFoundationTypeInput').value = 'F1/1';
        document.getElementById('towerSpanInput').value = `กม. ${((nextNum - 1) * 0.35).toFixed(2)} - ${(nextNum * 0.35).toFixed(2)}`;
        document.getElementById('towerLatInput').value = p.latitude || '';
        document.getElementById('towerLngInput').value = p.longitude || '';

        document.getElementById('towerPhaseFoundation').value = 'pending';
        document.getElementById('towerPhaseErection').value = 'pending';
        document.getElementById('towerPhaseStringing').value = 'pending';
        document.getElementById('towerPhaseTesting').value = 'pending';

        document.getElementById('towerObstacleInput').value = '';

        modal.style.display = 'flex';
    };

    /**
     * ปิดหน้าต่างแก้ไขต้นเสา
     */
    window.closeEditTowerModal = function () {
        const modal = document.getElementById('editTowerModal');
        if (modal) modal.style.display = 'none';
    };

    /**
     * บันทึกข้อมูลต้นเสา
     */
    window.saveTowerFormData = async function (e) {
        if (e) e.preventDefault();
        const p = window.currentProjectViewData;
        if (!p) return;

        if (!Array.isArray(p.towers)) p.towers = [];

        let towerNo = document.getElementById('towerNoInput').value.trim();
        if (/^[Tt]\d+/.test(towerNo)) {
            towerNo = 'P' + towerNo.substring(1);
        }
        const type = (document.getElementById('towerTypeSelect').value || '').trim() || 'SS-TG-2';
        const poleSpec = (document.getElementById('towerSpecInput')?.value || '').trim();
        const foundationType = (document.getElementById('towerFoundationTypeInput')?.value || '').trim();
        const span = document.getElementById('towerSpanInput').value.trim();
        const lat = parseFloat(document.getElementById('towerLatInput').value) || p.latitude;
        const lng = parseFloat(document.getElementById('towerLngInput').value) || p.longitude;

        const foundation = document.getElementById('towerPhaseFoundation').value;
        const erection = document.getElementById('towerPhaseErection').value;
        const stringing = document.getElementById('towerPhaseStringing').value;
        const testing = document.getElementById('towerPhaseTesting').value;
        const obstacle = document.getElementById('towerObstacleInput').value.trim();

        if (window.currentEditingTowerId) {
            // Edit existing
            const target = p.towers.find(t => t.id === window.currentEditingTowerId);
            if (target) {
                target.towerNo = towerNo;
                target.type = type;
                target.poleSpec = poleSpec;
                target.foundationType = foundationType;
                target.span = span;
                target.latitude = lat;
                target.longitude = lng;
                target.foundation = foundation;
                target.erection = erection;
                target.stringing = stringing;
                target.testing = testing;
                target.obstacle = obstacle;
                target.updatedAt = new Date().toISOString().split('T')[0];
                target.updatedAtMs = Date.now();
            }
        } else {
            // Add new
            p.towers.push({
                id: towerNo,
                towerNo: towerNo,
                type: type,
                poleSpec: poleSpec,
                foundationType: foundationType,
                span: span,
                latitude: lat,
                longitude: lng,
                foundation: foundation,
                erection: erection,
                stringing: stringing,
                testing: testing,
                obstacle: obstacle,
                updatedAt: new Date().toISOString().split('T')[0],
                updatedAtMs: Date.now()
            });
        }

        // Sort Pxx ascending before syncing & saving
        sortTowersAsc(p.towers);

        // Synchronize immediately to window.projects
        if (Array.isArray(window.projects)) {
            const match = window.projects.find(proj => String(proj.id) === String(p.id));
            if (match) match.towers = p.towers;
        }

        window._pctsSuppressLineForPoleMatrix = true;
        try {
            if (typeof window.saveProjects === 'function') {
                await window.saveProjects(p.id);
            }
            if (typeof Toastify === 'function') {
                Toastify({
                    text: `บันทึกข้อมูลต้นเสา ${towerNo} เรียบร้อยแล้ว`,
                    duration: 3000,
                    style: { background: 'linear-gradient(135deg, #10B981, #059669)', borderRadius: '8px' }
                }).showToast();
            }
            window.closeEditTowerModal();
            window.renderTowerMatrixTab(p);
        } catch (err) {
            alert('เกิดข้อผิดพลาดในการบันทึก: ' + err.message);
        } finally {
            window._pctsSuppressLineForPoleMatrix = false;
        }
    };

    /**
     * ลบต้นเสา
     */
    window.deleteTowerItem = async function (towerId) {
        const p = window.currentProjectViewData;
        if (!p || !Array.isArray(p.towers)) return;

        const idx = p.towers.findIndex(t => t.id === towerId);
        if (idx === -1) return;

        const towerNo = p.towers[idx].towerNo;
        if (!confirm(`ยืนยันการลบต้นเสา ${towerNo}?`)) return;

        p.towers.splice(idx, 1);

        // Sort Pxx ascending before syncing & saving
        sortTowersAsc(p.towers);

        // Synchronize immediately to window.projects
        if (Array.isArray(window.projects)) {
            const match = window.projects.find(proj => String(proj.id) === String(p.id));
            if (match) match.towers = p.towers;
        }

        window._pctsSuppressLineForPoleMatrix = true;
        try {
            let saved = true;
            if (typeof window.saveProjects === 'function') {
                saved = await window.saveProjects(p.id);
            }
            window.renderTowerMatrixTab(p);
            if (typeof Toastify === 'function') {
                if (saved === false) {
                    Toastify({
                        text: `ลบต้นเสา ${towerNo} ในเครื่องแล้ว แต่การซิงค์ข้อมูลกับคลาวด์ขัดข้อง`,
                        duration: 4000,
                        style: { background: 'linear-gradient(135deg, #d97706, #b45309)', borderRadius: '8px' }
                    }).showToast();
                } else {
                    Toastify({
                        text: `🗑️ ลบต้นเสา ${towerNo} เรียบร้อยแล้ว`,
                        duration: 3000,
                        style: { background: 'linear-gradient(135deg, #ef4444, #b91c1c)', borderRadius: '8px' }
                    }).showToast();
                }
            }
        } catch (err) {
            console.error('Error deleting tower:', err);
            window.renderTowerMatrixTab(p);
        } finally {
            window._pctsSuppressLineForPoleMatrix = false;
        }
    };

    /**
     * ลบข้อมูลต้นเสาทั้งหมดในโครงการ
     */
    window.deleteAllTowers = async function () {
        const p = window.currentProjectViewData;
        if (!p) return;
        const currentCount = Array.isArray(p.towers) ? p.towers.length : 0;
        if (currentCount === 0) {
            alert('ไม่มีรายการต้นเสาให้ลบ');
            return;
        }

        if (!confirm(`⚠️ คุณแน่ใจหรือไม่ว่าต้องการลบข้อมูลต้นเสาทั้งหมด (${currentCount} ต้น) ของโครงการ "${p.name}"?\n\nการดำเนินการนี้จะลบรายการเสา สถานะ และคอขวดทั้งหมดในโครงการนี้ออกจากระบบ`)) {
            return;
        }

        p.towers = [];

        // Synchronize immediately to window.projects
        if (Array.isArray(window.projects)) {
            const match = window.projects.find(proj => String(proj.id) === String(p.id));
            if (match) match.towers = [];
        }

        window._pctsSuppressLineForPoleMatrix = true;
        try {
            let saved = true;
            if (typeof window.saveProjects === 'function') {
                saved = await window.saveProjects(p.id);
            }
            window.renderTowerMatrixTab(p);
            if (typeof Toastify === 'function') {
                if (saved === false) {
                    Toastify({
                        text: 'ลบข้อมูลเสาทั้งหมดในเครื่องแล้ว แต่การซิงค์ข้อมูลกับคลาวด์ขัดข้อง',
                        duration: 4000,
                        style: { background: 'linear-gradient(135deg, #d97706, #b45309)', borderRadius: '8px' }
                    }).showToast();
                } else {
                    Toastify({
                        text: `🗑️ ลบข้อมูลต้นเสาทั้งหมด (${currentCount} ต้น) เรียบร้อยแล้ว`,
                        duration: 3500,
                        style: { background: 'linear-gradient(135deg, #ef4444, #b91c1c)', borderRadius: '8px' }
                    }).showToast();
                }
            }
        } catch (err) {
            console.error('Error deleting all towers:', err);
            window.renderTowerMatrixTab(p);
        } finally {
            window._pctsSuppressLineForPoleMatrix = false;
        }
    };

    /**
     * สร้างชุดเสาเริ่มต้น 24 ต้นใหม่ (Reset Default Towers)
     */
    window.resetDefaultTowers = async function () {
        const p = window.currentProjectViewData;
        if (!p) return;
        if (!confirm(`คุณต้องการสร้างชุดข้อมูลต้นเสาเริ่มต้น 24 ต้น (P01 - P24) ให้กับโครงการนี้ใช่หรือไม่?`)) return;

        const newTowers = window.initProjectTowers(p, true);

        if (Array.isArray(window.projects)) {
            const match = window.projects.find(proj => String(proj.id) === String(p.id));
            if (match) match.towers = newTowers;
        }

        window._pctsSuppressLineForPoleMatrix = true;
        try {
            if (typeof window.saveProjects === 'function') {
                await window.saveProjects(p.id);
            }
            window.renderTowerMatrixTab(p);
            if (typeof Toastify === 'function') {
                Toastify({
                    text: '✨ สร้างชุดข้อมูลเสาเริ่มต้น 24 ต้นเรียบร้อยแล้ว',
                    duration: 3000,
                    style: { background: 'linear-gradient(135deg, #10B981, #059669)', borderRadius: '8px' }
                }).showToast();
            }
        } catch (err) {
            console.error('Error resetting towers:', err);
            window.renderTowerMatrixTab(p);
        } finally {
            window._pctsSuppressLineForPoleMatrix = false;
        }
    };

    /**
     * ดูพิกัดต้นเสาบนแผนที่ GIS
     */
    window.viewTowerGis = function (lat, lng, towerNo) {
        if (!lat || !lng) {
            alert(`ไม่พบพิกัด GPS ของต้นเสา ${towerNo}`);
            return;
        }

        // สลับไปแท็บแผนที่ GIS
        if (typeof window.openProjectTab === 'function') {
            const btnMap = document.querySelector('button[onclick*="tabMap"]');
            if (btnMap) {
                window.openProjectTab({ currentTarget: btnMap }, 'tabMap');
            }
        }

        // Center Leaflet map if available
        setTimeout(() => {
            if (window.projectMap && typeof window.projectMap.setView === 'function') {
                window.projectMap.setView([lat, lng], 17);
                if (typeof L !== 'undefined') {
                    L.popup()
                        .setLatLng([lat, lng])
                        .setContent(`<strong>เสาสายส่ง ${towerNo}</strong><br>พิกัด: ${lat.toFixed(6)}, ${lng.toFixed(6)}`)
                        .openOn(window.projectMap);
                }
            }
        }, 300);
    };

    /**
     * ส่งออกข้อมูล Pole-by-Pole Matrix เป็นไฟล์ Excel (.xlsx) ผ่าน SheetJS
     */
    window.exportTowerMatrixExcel = async function () {
        const p = window.currentProjectViewData;
        if (!p || !Array.isArray(p.towers)) return;

        try {
            if (typeof window.ensureXLSX === 'function') {
                await window.ensureXLSX();
            }
        } catch (err) {
            alert(err.message || 'ไม่สามารถโหลดไลบรารี Excel ได้');
            return;
        }

        if (typeof XLSX === 'undefined') {
            alert('กำลังโหลดไลบรารี Excel กรุณารอสักครู่');
            return;
        }

        const statusText = {
            done: 'แล้วเสร็จ (Done)',
            in_progress: 'กำลังก่อสร้าง (In Progress)',
            pending: 'รอดำเนินการ (Pending)',
            blocked: 'ติดปัญหา (Blocked)'
        };

        const exportDateTxt = typeof window.formatDateBE === 'function'
            ? window.formatDateBE(new Date())
            : new Date().toLocaleDateString('th-TH');
        const rows = [
            ['รายงานความคืบหน้ารายต้นเสา สายส่ง 115 kV (Pole-by-Pole Matrix)'],
            [`โครงการ: ${p.name}`],
            [`ผู้รับจ้าง: ${p.contractor || 'กฟภ.'} | วันที่ส่งออก: ${exportDateTxt}`],
            [],
            ['ลำดับ', 'เบอร์ต้นเสา (Pole No.)', 'ชนิดแบบเสา (Structure)', 'ชนิด/ความสูงเสา', 'แบบฐานราก', 'ช่วงสแปน', 'ละติจูด (Lat)', 'ลองจิจูด (Lng)', '1. ฐานราก (Foundation)', '2. ตั้งเสา (Erection)', '3. พาดสาย (Stringing)', '4. ตรวจรับ (Testing)', 'ข้อสังเกต / คอขวด (ROW)']
        ];

        [...p.towers].sort(compareTowerNoAsc).forEach((t, i) => {
            rows.push([
                i + 1,
                t.towerNo,
                t.type,
                t.poleSpec || '-',
                t.foundationType || '-',
                t.span || '-',
                t.latitude || '-',
                t.longitude || '-',
                statusText[t.foundation] || t.foundation,
                statusText[t.erection] || t.erection,
                statusText[t.stringing] || t.stringing,
                statusText[t.testing] || t.testing,
                t.obstacle || '-'
            ]);
        });

        const ws = XLSX.utils.aoa_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Pole_Matrix_115kV');

        const cleanProj = p.name.replace(/[\\/:*?"<>|]/g, '_').substring(0, 30);
        XLSX.writeFile(wb, `PCTS_Pole_Matrix_${cleanProj}.xlsx`);

        if (typeof Toastify === 'function') {
            Toastify({
                text: 'ส่งออกไฟล์ Excel Pole-by-Pole Matrix สำเร็จแล้ว',
                duration: 3500,
                style: { background: 'linear-gradient(135deg, #10B981, #059669)', borderRadius: '8px' }
            }).showToast();
        }
    };

})();
