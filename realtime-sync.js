/**
 * ==============================================================================
 * PCTS (PEA Construction Tracking System)
 * Module: realtime-sync.js - Supabase Realtime Database Synchronization
 * ==============================================================================
 */

(function () {
    'use strict';

    let realtimeChannel = null;
    let realtimeStatus = 'IDLE';
    let wakeListenersBound = false;
    let toastDebounceTimer = null;
    let pendingToastNames = new Set();
    let renderDebounceTimer = null;

    /**
     * แสดง Toastify Notification สไตล์ PEA
     */
    function showRealtimeToast(message, type = 'info') {
        if (typeof Toastify === 'function') {
            const bgGradient = type === 'success' 
                ? 'linear-gradient(135deg, #10B981, #059669)' 
                : 'linear-gradient(135deg, #742C81, #5B2166)';

            Toastify({
                text: message,
                duration: 4000,
                close: true,
                gravity: 'top',
                position: 'right',
                style: {
                    background: bgGradient,
                    borderRadius: '8px',
                    fontFamily: "'Prompt', 'Sarabun', sans-serif",
                    fontSize: '13px',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
                }
            }).showToast();
        } else {
            console.log('[Realtime Notification]', message);
        }
    }

    /**
     * ดีบาวน์และรวบกลุ่มการแจ้งเตือน Realtime เพื่อป้องกันไม่ให้ Toast เด้งซ้อนกันรัวๆ
     */
    function scheduleRealtimeToast(projectName, type = 'info') {
        if (projectName) pendingToastNames.add(projectName);

        clearTimeout(toastDebounceTimer);
        toastDebounceTimer = setTimeout(() => {
            if (pendingToastNames.size === 0) return;
            if (pendingToastNames.size === 1) {
                const name = Array.from(pendingToastNames)[0];
                showRealtimeToast(`🔄 โครงการ "${name}" มีการอัปเดตข้อมูลสด`, type);
            } else {
                showRealtimeToast(`🔄 มีการอัปเดตข้อมูลสด ${pendingToastNames.size} โครงการ`, type);
            }
            pendingToastNames.clear();
        }, 700);
    }

    /**
     * เริ่มต้น Realtime Subscription กับ Supabase
     */
    window.initPctsRealtimeSync = function () {
        if (!window.supabase || !window.db) {
            console.warn('[Realtime] ไม่พบคอนฟิก Supabase DB ข้ามการซิงค์เรียลไทม์');
            return;
        }

        if (realtimeChannel) {
            try {
                realtimeChannel.unsubscribe();
                if (typeof window.db.removeChannel === 'function') {
                    window.db.removeChannel(realtimeChannel);
                }
            } catch (_) {}
        }

        realtimeChannel = window.db.channel('pcts-projects-realtime')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'projects' },
                async (payload) => {
                    console.log('[Realtime] ตรวจพบการเปลี่ยนแปลงใน projects:', payload);
                    const eventType = payload.eventType; // 'INSERT', 'UPDATE', 'DELETE'
                    const newRecord = payload.new;
                    const oldRecord = payload.old;

                    let updatedProject = null;

                    if (eventType === 'UPDATE' && newRecord) {
                        // ตรวจสอบว่าเป็นการบันทึกจากอุปกรณ์/แท็บนี้เองหรือไม่
                        const lastSave = window._pctsLastLocalSave;
                        const isSelfSave = lastSave &&
                            (String(lastSave.projectId) === String(newRecord.id) || lastSave.projectId === null) &&
                            (Date.now() - lastSave.timestamp < 5000);

                        const idx = Array.isArray(window.projects)
                            ? window.projects.findIndex(p => String(p.id) === String(newRecord.id))
                            : -1;
                        if (idx !== -1) {
                            if (!isSelfSave) {
                                // อัปเดตข้อมูลโครงการในหน่วยความจำเมื่อมีการแก้ไขจากผู้ใช้อื่น/อุปกรณ์อื่น
                                const proj = window.projects[idx];
                                proj.name = newRecord.name || proj.name;
                                proj.status = newRecord.status || proj.status;
                                if (Array.isArray(newRecord.tasks)) proj.tasks = newRecord.tasks;
                                if (Array.isArray(newRecord.gallery)) proj.gallery = newRecord.gallery;
                                if (newRecord.disbursement !== undefined && newRecord.disbursement !== null) proj.disbursement = newRecord.disbursement;
                                if (newRecord.work_type) proj.workType = newRecord.work_type;
                                if (newRecord.project_year) proj.projectYear = newRecord.project_year;
                                if (newRecord.type) proj.type = newRecord.type;
                                if (newRecord.contractor !== undefined) proj.contractor = newRecord.contractor;
                                if (newRecord.supervisor !== undefined) proj.supervisor = newRecord.supervisor;
                                if (newRecord.committee !== undefined) proj.committee = newRecord.committee;
                                if (newRecord.committee1 !== undefined) proj.committee1 = newRecord.committee1;
                                if (newRecord.committee2 !== undefined) proj.committee2 = newRecord.committee2;
                                if (newRecord.committee3 !== undefined) proj.committee3 = newRecord.committee3;
                                if (newRecord.duration !== undefined) proj.duration = newRecord.duration;
                                if (newRecord.start_date) proj.startDate = newRecord.start_date;
                                if (newRecord.end_date) proj.endDate = newRecord.end_date;
                                if (Array.isArray(newRecord.eot)) proj.eot = newRecord.eot;
                                if (Array.isArray(newRecord.punch_list)) proj.punchList = newRecord.punch_list;
                                if (Array.isArray(newRecord.before_after)) proj.beforeAfter = newRecord.before_after;
                                if (Array.isArray(newRecord.towers)) proj.towers = newRecord.towers;
                                if (newRecord.latitude !== undefined && newRecord.latitude !== null && newRecord.latitude !== '') {
                                    proj.latitude = parseFloat(newRecord.latitude);
                                }
                                if (newRecord.longitude !== undefined && newRecord.longitude !== null && newRecord.longitude !== '') {
                                    proj.longitude = parseFloat(newRecord.longitude);
                                }
                                if (newRecord.end_latitude !== undefined) {
                                    proj.endLatitude = (newRecord.end_latitude !== null && newRecord.end_latitude !== '') ? parseFloat(newRecord.end_latitude) : null;
                                }
                                if (newRecord.end_longitude !== undefined) {
                                    proj.endLongitude = (newRecord.end_longitude !== null && newRecord.end_longitude !== '') ? parseFloat(newRecord.end_longitude) : null;
                                }
                                if (newRecord.line_route !== undefined) {
                                    proj.lineRoute = (newRecord.line_route && typeof newRecord.line_route === 'object') ? newRecord.line_route : null;
                                }
                                if (newRecord.details) {
                                    const wtM = newRecord.details.match(/\[WORKTYPE:(.*?)\]/);
                                    if (wtM && wtM[1] && !newRecord.work_type) proj.workType = wtM[1].trim();
                                    const typeM = newRecord.details.match(/\[TYPE:(.*?)\]/);
                                    if (typeM && typeM[1]) {
                                        const tagType = typeM[1].trim();
                                        if (tagType && (!newRecord.type || (newRecord.type === 'จ้างเหมา' && tagType !== 'จ้างเหมา'))) {
                                            proj.type = tagType;
                                        }
                                    }
                                    const yrM = newRecord.details.match(/\[YEAR:(.*?)\]/);
                                    if (yrM && yrM[1] && !newRecord.project_year) proj.projectYear = yrM[1].trim();
                                    const progM = newRecord.details.match(/\[PROG:(.*?)\]/);
                                    proj.dashboardProgram = (progM && progM[1]) ? progM[1].trim() : '';
                                    const wbsM = newRecord.details.match(/\[WBS:(.*?)\]/);
                                    proj.wbs = (wbsM && wbsM[1]) ? wbsM[1].trim() : (newRecord.wbs || '');
                                    const kmM = newRecord.details.match(/\[KM:(.*?)\]/);
                                    proj.circuitKm = (kmM && kmM[1] !== '' && !isNaN(parseFloat(kmM[1]))) ? parseFloat(kmM[1]) : null;
                                    const dsyncM = newRecord.details.match(/\[DSYNC:(.*?)\]/);
                                    proj.syncToDashboard = (dsyncM && dsyncM[1].trim() === '0') ? false : true;
                                    const latM = newRecord.details.match(/\[LAT:(.*?)\]/);
                                    if (latM && latM[1] && (newRecord.latitude === undefined || newRecord.latitude === null)) proj.latitude = parseFloat(latM[1]);
                                    const lngM = newRecord.details.match(/\[LNG:(.*?)\]/);
                                    if (lngM && lngM[1] && (newRecord.longitude === undefined || newRecord.longitude === null)) proj.longitude = parseFloat(lngM[1]);
                                    const endLatM = newRecord.details.match(/\[ENDLAT:(.*?)\]/);
                                    if (endLatM && newRecord.end_latitude === undefined) proj.endLatitude = endLatM[1] !== '' ? parseFloat(endLatM[1]) : null;
                                    const endLngM = newRecord.details.match(/\[ENDLNG:(.*?)\]/);
                                    if (endLngM && newRecord.end_longitude === undefined) proj.endLongitude = endLngM[1] !== '' ? parseFloat(endLngM[1]) : null;
                                    if (newRecord.line_route === undefined && newRecord.details.includes('[ROUTE:')) {
                                        try {
                                            const mR = newRecord.details.match(/\[ROUTE:([\s\S]*?)\]/);
                                            if (mR && mR[1]) proj.lineRoute = JSON.parse(decodeURIComponent(mR[1]));
                                        } catch (_) {}
                                    }

                                    if (!Array.isArray(newRecord.punch_list) && newRecord.details.includes('[PUNCH:')) {
                                        try {
                                            const mP = newRecord.details.match(/\[PUNCH:([\s\S]*?)\]/);
                                            if (mP && mP[1]) proj.punchList = JSON.parse(decodeURIComponent(mP[1]));
                                        } catch (_) {}
                                    }
                                    if (!Array.isArray(newRecord.before_after) && newRecord.details.includes('[BA:')) {
                                        try {
                                            const mB = newRecord.details.match(/\[BA:([\s\S]*?)\]/);
                                            if (mB && mB[1]) proj.beforeAfter = JSON.parse(decodeURIComponent(mB[1]));
                                        } catch (_) {}
                                    }
                                    if (!Array.isArray(newRecord.eot) && newRecord.details.includes('[EOT:')) {
                                        try {
                                            const mE = newRecord.details.match(/\[EOT:([\s\S]*?)\]/);
                                            if (mE && mE[1]) proj.eot = JSON.parse(decodeURIComponent(mE[1]));
                                        } catch (_) {}
                                    }
                                    if (!Array.isArray(newRecord.towers) && newRecord.details.includes('[TOWERS:')) {
                                        try {
                                            const mT = newRecord.details.match(/\[TOWERS:([\s\S]*?)\]/);
                                            if (mT && mT[1]) proj.towers = JSON.parse(decodeURIComponent(mT[1]));
                                        } catch (_) {}
                                    }
                                    if (typeof window.cleanProjectDetails === 'function') {
                                        proj.details = window.cleanProjectDetails(newRecord.details);
                                    }
                                }
                            }

                            if (newRecord.updated_at) window.projects[idx].updatedAt = newRecord.updated_at;
                            if (!isSelfSave && typeof window.captureProjectSyncSnapshot === 'function') {
                                window.captureProjectSyncSnapshot(window.projects[idx]);
                            }
                            if (window.currentProjectViewData && String(window.currentProjectViewData.id) === String(newRecord.id)) {
                                window.currentProjectViewData = window.projects[idx];
                            }
                            updatedProject = window.projects[idx];
                        }

                        // หากไม่ใช่การเซฟจากตนเอง จึงจะแจ้งเตือนการอัปเดตข้อมูลสด
                        if (!isSelfSave) {
                            scheduleRealtimeToast(newRecord.name || 'โครงการ', 'info');
                        }
                    } else if (eventType === 'INSERT' && newRecord) {
                        const lastSave = window._pctsLastLocalSave;
                        const isSelfSave = lastSave && (Date.now() - lastSave.timestamp < 5000);
                        if (!isSelfSave) {
                            showRealtimeToast(`✨ มีการเพิ่มโครงการใหม่: "${newRecord.name}"`, 'success');
                            if (typeof window.loadProjects === 'function') {
                                await window.loadProjects();
                            }
                        } else if (Array.isArray(window.projects)) {
                            const insIdx = window.projects.findIndex(p => String(p.id) === String(newRecord.id));
                            if (insIdx !== -1 && newRecord.updated_at) {
                                window.projects[insIdx].updatedAt = newRecord.updated_at;
                            }
                        }
                    } else if (eventType === 'DELETE' && oldRecord) {
                        if (Array.isArray(window.projects)) {
                            const delIdx = window.projects.findIndex(p => String(p.id) === String(oldRecord.id));
                            if (delIdx !== -1) {
                                window.projects.splice(delIdx, 1);
                            }
                        }
                        const lastSave = window._pctsLastLocalSave;
                        const isSelfDelete = lastSave && (Date.now() - lastSave.timestamp < 5000);
                        if (!isSelfDelete) {
                            showRealtimeToast(`🗑️ มีการลบโครงการออกจากระบบ`, 'info');
                        }
                    }

                    if (Array.isArray(window.projects) && typeof window.saveProjectsLocalCache === 'function') {
                        window.saveProjectsLocalCache(window.projects);
                    }

                    // ดีบาวน์การรีเฟรชมุมมองเพื่อประสิทธิภาพ ไม่กระตุกหรือทำงานซ้ำซ้อน
                    clearTimeout(renderDebounceTimer);
                    renderDebounceTimer = setTimeout(() => {
                        if (typeof window.refreshActivePctsViews === 'function') {
                            window.refreshActivePctsViews(newRecord ? newRecord.id : null);
                        } else {
                            if (typeof window.renderTables === 'function') window.renderTables();
                            if (typeof window.syncPsctmWithLiveProjects === 'function') {
                                window.syncPsctmWithLiveProjects({ projects: window.projects, render: true, force: true });
                            }
                            if (typeof window.renderAdminProjects === 'function') window.renderAdminProjects();
                            if (typeof window.renderGisMap === 'function' && window.currentProjectViewMode === 'gis') {
                                window.renderGisMap();
                            }
                            if (window.currentProjectViewData && newRecord && String(window.currentProjectViewData.id) === String(newRecord.id)) {
                                const currentTarget = updatedProject || window.projects.find(p => String(p.id) === String(newRecord.id)) || window.currentProjectViewData;
                                const detailSection = document.getElementById('project-detail-view');
                                if (detailSection && detailSection.classList.contains('active')) {
                                    const activeTabPane = detailSection.querySelector('.tabcontent[style*="block"], .tabcontent.active');
                                    const activeTabId = activeTabPane ? activeTabPane.id : 'tabWBS';
                                    if (typeof window.viewProjectDetails === 'function') {
                                        window.viewProjectDetails(currentTarget.id);
                                        if (activeTabId && activeTabId !== 'tabWBS' && typeof window.openProjectTab === 'function') {
                                            const tabBtn = detailSection.querySelector(`.project-tabs .tablinks[onclick*="${activeTabId}"]`);
                                            window.openProjectTab({ currentTarget: tabBtn }, activeTabId);
                                        }
                                    }
                                }
                            }
                        }
                    }, 200);
                }
            )
            .subscribe((status) => {
                realtimeStatus = status;
                console.log('[Realtime] สถานะการเชื่อมต่อ:', status);
            });

        // Mobile wake-up / network recovery: iOS Safari & Android Chrome kill WebSockets in background
        if (!wakeListenersBound) {
            wakeListenersBound = true;
            const handleMobileWake = (forceCheck = false) => {
                if (realtimeStatus !== 'SUBSCRIBED') {
                    try { window.initPctsRealtimeSync(); } catch (_) {}
                }
                if (typeof window.checkPctsLiveSyncNow === 'function') {
                    window.checkPctsLiveSyncNow(forceCheck);
                }
            };
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible') handleMobileWake(false);
            });
            window.addEventListener('pageshow', (evt) => {
                if (evt && evt.persisted) handleMobileWake(true);
            });
            window.addEventListener('online', () => handleMobileWake(true));
        }
    };

})();
