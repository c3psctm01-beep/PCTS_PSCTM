/**
 * ==============================================================================
 * PCTS (PEA Construction Tracking System)
 * Module: realtime-sync.js - Supabase Realtime Database Synchronization
 * ==============================================================================
 */

(function () {
    'use strict';

    let realtimeChannel = null;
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
                        const idx = window.projects.findIndex(p => String(p.id) === String(newRecord.id));
                        if (idx !== -1) {
                            // อัปเดตข้อมูลโครงการในหน่วยความจำ
                            window.projects[idx].name = newRecord.name || window.projects[idx].name;
                            window.projects[idx].status = newRecord.status || window.projects[idx].status;
                            window.projects[idx].tasks = newRecord.tasks || window.projects[idx].tasks;
                            window.projects[idx].gallery = newRecord.gallery || window.projects[idx].gallery;
                            window.projects[idx].disbursement = newRecord.disbursement || window.projects[idx].disbursement;
                            if (newRecord.work_type) window.projects[idx].workType = newRecord.work_type;
                            if (newRecord.contractor !== undefined) window.projects[idx].contractor = newRecord.contractor;
                            if (newRecord.supervisor !== undefined) window.projects[idx].supervisor = newRecord.supervisor;
                            if (newRecord.duration !== undefined) window.projects[idx].duration = newRecord.duration;
                            if (newRecord.start_date) window.projects[idx].startDate = newRecord.start_date;
                            if (newRecord.end_date) window.projects[idx].endDate = newRecord.end_date;
                            if (Array.isArray(newRecord.eot)) window.projects[idx].eot = newRecord.eot;
                            if (Array.isArray(newRecord.punch_list)) window.projects[idx].punchList = newRecord.punch_list;
                            if (Array.isArray(newRecord.before_after)) window.projects[idx].beforeAfter = newRecord.before_after;
                            if (Array.isArray(newRecord.towers)) window.projects[idx].towers = newRecord.towers;
                            if (newRecord.latitude) window.projects[idx].latitude = parseFloat(newRecord.latitude);
                            if (newRecord.longitude) window.projects[idx].longitude = parseFloat(newRecord.longitude);
                            if (newRecord.details) {
                                const latM = newRecord.details.match(/\[LAT:(.*?)\]/);
                                if (latM && latM[1]) window.projects[idx].latitude = parseFloat(latM[1]);
                                const lngM = newRecord.details.match(/\[LNG:(.*?)\]/);
                                if (lngM && lngM[1]) window.projects[idx].longitude = parseFloat(lngM[1]);

                                if (!Array.isArray(newRecord.punch_list) && newRecord.details.includes('[PUNCH:')) {
                                    try {
                                        const mP = newRecord.details.match(/\[PUNCH:([\s\S]*?)\]/);
                                        if (mP && mP[1]) window.projects[idx].punchList = JSON.parse(decodeURIComponent(mP[1]));
                                    } catch (_) {}
                                }
                                if (!Array.isArray(newRecord.before_after) && newRecord.details.includes('[BA:')) {
                                    try {
                                        const mB = newRecord.details.match(/\[BA:([\s\S]*?)\]/);
                                        if (mB && mB[1]) window.projects[idx].beforeAfter = JSON.parse(decodeURIComponent(mB[1]));
                                    } catch (_) {}
                                }
                                if (!Array.isArray(newRecord.eot) && newRecord.details.includes('[EOT:')) {
                                    try {
                                        const mE = newRecord.details.match(/\[EOT:([\s\S]*?)\]/);
                                        if (mE && mE[1]) window.projects[idx].eot = JSON.parse(decodeURIComponent(mE[1]));
                                    } catch (_) {}
                                }
                                if (!Array.isArray(newRecord.towers) && newRecord.details.includes('[TOWERS:')) {
                                    try {
                                        const mT = newRecord.details.match(/\[TOWERS:([\s\S]*?)\]/);
                                        if (mT && mT[1]) window.projects[idx].towers = JSON.parse(decodeURIComponent(mT[1]));
                                    } catch (_) {}
                                }
                            }

                            // ซิงค์ต่อไปยังหน้าต่างแสดงผลปัจจุบัน หากเปิดดูโครงการนี้อยู่
                            if (window.currentProjectViewData && String(window.currentProjectViewData.id) === String(newRecord.id)) {
                                window.currentProjectViewData.punchList = window.projects[idx].punchList;
                                window.currentProjectViewData.beforeAfter = window.projects[idx].beforeAfter;
                                window.currentProjectViewData.eot = window.projects[idx].eot;
                                window.currentProjectViewData.towers = window.projects[idx].towers;
                            }
                            if (newRecord.updated_at) window.projects[idx].updatedAt = newRecord.updated_at;
                            if (typeof window.captureProjectSyncSnapshot === 'function') {
                                window.captureProjectSyncSnapshot(window.projects[idx]);
                            }
                            updatedProject = window.projects[idx];
                        }

                        // ตรวจสอบว่าเป็นการบันทึกจากอุปกรณ์/แท็บนี้เองหรือไม่
                        const lastSave = window._pctsLastLocalSave;
                        const isSelfSave = lastSave &&
                            (String(lastSave.projectId) === String(newRecord.id) || lastSave.projectId === null) &&
                            (Date.now() - lastSave.timestamp < 5000);

                        // หากไม่ใช่การเซฟจากตนเอง จึงจะแจ้งเตือนการอัปเดตข้อมูลสด
                        if (!isSelfSave) {
                            scheduleRealtimeToast(newRecord.name || 'โครงการ', 'info');
                        }
                    } else if (eventType === 'INSERT' && newRecord) {
                        const lastSave = window._pctsLastLocalSave;
                        const isSelfSave = lastSave && (Date.now() - lastSave.timestamp < 5000);
                        if (!isSelfSave) {
                            showRealtimeToast(`✨ มีการเพิ่มโครงการใหม่: "${newRecord.name}"`, 'success');
                        }
                        if (typeof window.loadProjects === 'function') {
                            await window.loadProjects();
                        }
                    } else if (eventType === 'DELETE' && oldRecord) {
                        window.projects = window.projects.filter(p => String(p.id) !== String(oldRecord.id));
                        showRealtimeToast(`🗑️ มีการลบโครงการออกจากระบบ`, 'info');
                    }

                    // ดีบาวน์การรีเฟรชมุมมองเพื่อประสิทธิภาพ ไม่กระตุกหรือทำงานซ้ำซ้อน
                    clearTimeout(renderDebounceTimer);
                    renderDebounceTimer = setTimeout(() => {
                        if (typeof window.renderTables === 'function') window.renderTables();
                        if (typeof window.syncPsctmWithLiveProjects === 'function') {
                            window.syncPsctmWithLiveProjects({ render: true, force: true });
                        }
                        if (typeof window.renderAdminProjects === 'function') window.renderAdminProjects();
                        if (typeof window.renderGisMap === 'function' && window.currentProjectViewMode === 'gis') {
                            window.renderGisMap();
                        }
                        if (window.currentProjectViewData && newRecord && String(window.currentProjectViewData.id) === String(newRecord.id)) {
                            const currentTarget = updatedProject || window.projects.find(p => String(p.id) === String(newRecord.id)) || window.currentProjectViewData;
                            if (typeof window.renderPunchListTab === 'function') window.renderPunchListTab(currentTarget);
                            if (typeof window.renderBeforeAfterTab === 'function') window.renderBeforeAfterTab(currentTarget);
                            if (typeof window.renderTowerMatrixTab === 'function' && (typeof window.isTransmissionLineProject !== 'function' || window.isTransmissionLineProject(currentTarget))) {
                                window.renderTowerMatrixTab(currentTarget);
                            }
                            if (typeof window.renderGalleryTab === 'function') {
                                window.renderGalleryTab(currentTarget, window.currentGalleryFilterTaskId || 'all');
                            }
                        }
                    }, 200);
                }
            )
            .subscribe((status) => {
                console.log('[Realtime] สถานะการเชื่อมต่อ:', status);
            });
    };

})();
