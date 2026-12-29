/**
 * ==============================================================================
 * PCTS (PEA Construction Tracking System)
 * Module: mobile-nav.js - Mobile Bottom Navigation & Quick Action Controller
 * ==============================================================================
 */

(function () {
    'use strict';

    // 1. Update Mobile Bottom Nav based on User Role (Available for ALL roles on mobile!)
    window.updateMobileBottomNav = function (role) {
        const bottomNav = document.getElementById('mobileBottomNav');
        const btnProjects = document.getElementById('btnMobileNavProjects');
        const btnReport = document.getElementById('btnMobileNavReport');
        const uploadWrap = document.getElementById('mobileNavUploadWrap');
        const btnClosing = document.getElementById('btnMobileNavClosing');
        const adminBtn = document.getElementById('btnMobileNavAdmin');
        const btnProfile = document.getElementById('btnMobileNavProfile');
        const btnMenu = document.getElementById('btnMobileNavMenu');
        const profileDot = document.getElementById('mobileProfileDot');
        const adminSection = document.getElementById('mobileProfileAdminSection');
        if (!bottomNav) return;

        const effectiveRole = role || window.currentRole || window.authenticatedRole || 'viewer';
        const isEditorOrAdmin = (effectiveRole === 'admin' || effectiveRole === 'editor');

        // Always enable convenient thumb navigation bar on mobile screens
        bottomNav.classList.add('nav-visible');
        document.body.classList.add('has-mobile-nav');

        if (btnProjects) btnProjects.style.display = isEditorOrAdmin ? 'none' : 'flex';
        if (btnReport) btnReport.style.display = isEditorOrAdmin ? 'flex' : 'none';
        if (uploadWrap) uploadWrap.style.display = isEditorOrAdmin ? 'flex' : 'none';
        if (btnClosing) btnClosing.style.display = (effectiveRole === 'admin') ? 'none' : 'flex';
        if (adminBtn) adminBtn.style.display = (effectiveRole === 'admin') ? 'flex' : 'none';
        if (btnProfile) btnProfile.style.display = isEditorOrAdmin ? 'flex' : 'none';
        if (btnMenu) btnMenu.style.display = isEditorOrAdmin ? 'none' : 'flex';

        if (adminSection) {
            adminSection.style.display = (window.authenticatedRole === 'admin' || window.location.hostname === 'localhost' || window.location.protocol === 'file:') ? 'block' : 'none';
        }

        // Role dot indicator color on Profile icon
        if (profileDot) {
            profileDot.style.background = (effectiveRole === 'admin') ? '#F39C12' : '#27ae60';
        }

        // Update active nav tab
        window.syncMobileNavActiveTab();
        window.syncQuickModulesActiveState();
    };

    // 2. Mobile Nav Tab Switcher
    window.mobileNavSwitch = function (tab) {
        window.closeMobileUploadSheet();

        if (tab === 'status') {
            const effectiveRole = window.currentRole || window.authenticatedRole || 'viewer';
            const isEditorOrAdmin = (effectiveRole === 'admin' || effectiveRole === 'editor');
            const psctmView = document.getElementById('psctm-dashboard-view');
            const detailView = document.getElementById('project-detail-view');

            if (!isEditorOrAdmin) {
                window.switchToViewSection('psctm-dashboard-view');
            } else if (detailView && detailView.classList.contains('active')) {
                const returnTarget = window.lastViewBeforeDetail || 'psctm-dashboard-view';
                window.switchToViewSection(returnTarget);
            } else if (psctmView && psctmView.classList.contains('active')) {
                window.switchToViewSection('dashboard-view');
            } else {
                window.switchToViewSection('psctm-dashboard-view');
            }
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else if (tab === 'projects') {
            window.switchToViewSection('dashboard-view');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else if (tab === 'closing') {
            window.switchToViewSection('clsd-closing-view');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else if (tab === 'menu') {
            if (typeof window.toggleSidebar === 'function') {
                window.toggleSidebar();
            }
        } else if (tab === 'report') {
            // Switch to Editor View (รายงานความก้าวหน้า)
            window.switchToViewSection('editor-view');
            if (typeof window.syncUploaderIdentityFields === 'function') {
                window.syncUploaderIdentityFields(true);
            }
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else if (tab === 'upload') {
            // Open Mobile Quick Photo Upload Action Sheet
            window.openMobileUploadSheet();
        } else if (tab === 'admin') {
            // Security check
            if (window.authenticatedRole !== 'admin') {
                alert('เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถเข้าถึงส่วนนี้ได้');
                return;
            }
            window.switchToViewSection('admin-view');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else if (tab === 'profile') {
            // Open Personal Profile Modal
            window.openMobileProfileModal();
        }

        window.syncMobileNavActiveTab();
        window.syncQuickModulesActiveState();
    };

    // 3. Switch View Section Helper
    window.switchToViewSection = function (targetId) {
        if (targetId === 'employee-work-view') {
            const effRole = String(window.currentRole || window.authenticatedRole || 'viewer').toLowerCase();
            if (effRole !== 'admin' && effRole !== 'editor') {
                if (typeof window.promptLoginForProtectedModule === 'function') {
                    window.promptLoginForProtectedModule('employee-work-view', 'บันทึกผลงานพนักงาน');
                }
                return;
            }
        }

        const viewSections = document.querySelectorAll('.view-section');
        const navItems = document.querySelectorAll('.sidebar-nav li, .top-nav li');

        // Deactivate PSCTM group in sidebar if navigating away
        const psctmGroup = document.getElementById('sidebarGroupPsctm');
        if (psctmGroup && targetId !== 'psctm-dashboard-view') {
            psctmGroup.classList.remove('active');
            document.querySelectorAll('.sidebar-subitem').forEach(sub => sub.classList.remove('active'));
        }

        // Hide all views
        viewSections.forEach(s => s.classList.remove('active'));

        // Show target view
        const targetEl = document.getElementById(targetId);
        if (targetEl) {
            targetEl.classList.add('active');
        }

        // Highlight sidebar nav
        navItems.forEach(n => {
            n.classList.toggle('active', n.getAttribute('data-target') === targetId);
        });

        // Lifecycle hooks for specific views
        if (targetId === 'editor-view') {
            if (typeof window.syncUploaderIdentityFields === 'function') {
                window.syncUploaderIdentityFields(true);
            }
            const reportDateInput = document.getElementById('reportDate');
            if (reportDateInput && !reportDateInput.value) {
                if (typeof window.setEditorDatePreset === 'function') {
                    window.setEditorDatePreset('today');
                } else {
                    reportDateInput.value = new Date().toLocaleDateString('en-CA');
                }
            }
            const edProjSelect = document.getElementById('editorProjectSelect');
            if (edProjSelect && (!edProjSelect.value || edProjSelect.value === "") && window.currentProjectViewData?.id) {
                edProjSelect.value = window.currentProjectViewData.id;
                edProjSelect.dispatchEvent(new Event('change'));
            }
            if (window.PCTSDraftManager && typeof window.PCTSDraftManager.restoreEditorDraft === 'function') {
                setTimeout(() => window.PCTSDraftManager.restoreEditorDraft(), 80);
            }
        } else if (targetId === 'psctm-dashboard-view') {
            if (typeof window.renderPsctmDashboard === 'function') {
                window.renderPsctmDashboard();
            }
            if (typeof window.checkPctsLiveSyncNow === 'function') {
                window.checkPctsLiveSyncNow(false);
            }
        } else if (targetId === 'dashboard-view') {
            if (typeof window.renderTables === 'function') {
                window.renderTables();
            }
            if (window.currentProjectViewMode === 'gis') {
                window.switchProjectView('cards');
            } else if (typeof window.switchProjectView === 'function') {
                window.switchProjectView(window.currentProjectViewMode || 'cards');
            }
        } else if (targetId === 'admin-view') {
            if (typeof window.renderTables === 'function') {
                window.renderTables();
            }
        } else if (targetId === 'clsd-closing-view') {
            if (window.CLSDClosing && typeof window.CLSDClosing.onActivate === 'function') {
                window.CLSDClosing.onActivate();
            }
        } else if (targetId === 'employee-work-view') {
            if (window.EmployeeWork && typeof window.EmployeeWork.onActivate === 'function') {
                window.EmployeeWork.onActivate();
            }
        }

        window.syncMobileNavActiveTab();
        window.syncQuickModulesActiveState();
    };

    window.quickModuleSwitch = function (targetId) {
        if (!targetId) return;
        if (targetId === 'psctm-dashboard-view' && typeof window.handlePsctmParentClick === 'function') {
            window.handlePsctmParentClick();
        } else {
            window.switchToViewSection(targetId);
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        window.syncQuickModulesActiveState();
    };

    window.syncQuickModulesActiveState = function () {
        const bar = document.getElementById('pctsMobileQuickModules');
        if (!bar) return;
        const activeSec = document.querySelector('.view-section.active');
        let secId = activeSec ? activeSec.id : 'psctm-dashboard-view';
        if (secId === 'project-detail-view') secId = 'dashboard-view';
        bar.querySelectorAll('.qmod-pill').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-qmod-target') === secId);
        });
    };

    // 4. Synchronize Active Bottom Nav Item with currently active view
    window.syncMobileNavActiveTab = function () {
        const btnStatus = document.getElementById('btnMobileNavStatus');
        const btnProjects = document.getElementById('btnMobileNavProjects');
        const btnReport = document.getElementById('btnMobileNavReport');
        const btnClosing = document.getElementById('btnMobileNavClosing');
        const btnAdmin = document.getElementById('btnMobileNavAdmin');
        const btnProfile = document.getElementById('btnMobileNavProfile');
        const btnMenu = document.getElementById('btnMobileNavMenu');

        if (!btnStatus) return;

        [btnStatus, btnProjects, btnReport, btnClosing, btnAdmin, btnProfile, btnMenu].forEach(b => {
            if (b) b.classList.remove('active');
        });

        const activeSec = document.querySelector('.view-section.active');
        const secId = activeSec ? activeSec.id : '';
        const isViewer = (btnProjects && btnProjects.style.display !== 'none');

        if (secId === 'editor-view' || secId === 'employee-work-view') {
            if (btnReport) btnReport.classList.add('active');
        } else if (secId === 'admin-view') {
            if (btnAdmin) btnAdmin.classList.add('active');
        } else if (secId === 'clsd-closing-view') {
            if (btnClosing && btnClosing.style.display !== 'none') btnClosing.classList.add('active');
            else btnStatus.classList.add('active');
        } else if (secId === 'dashboard-view' || secId === 'project-detail-view') {
            if (isViewer && btnProjects) btnProjects.classList.add('active');
            else btnStatus.classList.add('active');
        } else if (secId === 'psctm-dashboard-view') {
            btnStatus.classList.add('active');
        }
    };

    // 5. Quick Photo Upload Action Sheet
    window.openMobileUploadSheet = function () {
        const backdrop = document.getElementById('mobileUploadSheetBackdrop');
        if (!backdrop) return;

        // Update current inspector name in the sheet pill
        const curInfo = (typeof window.getCurrentUserInfo === 'function') ? window.getCurrentUserInfo() : {};
        const pillName = document.getElementById('sheetInspectorName');
        if (pillName) {
            pillName.textContent = curInfo.name || 'ผู้ตรวจงาน กฟภ.';
        }

        backdrop.classList.add('open');
    };

    window.closeMobileUploadSheet = function () {
        const backdrop = document.getElementById('mobileUploadSheetBackdrop');
        if (backdrop) backdrop.classList.remove('open');
    };

    // Trigger Camera directly
    window.openMobileCameraUpload = function () {
        window.closeMobileUploadSheet();
        window.switchToViewSection('editor-view');
        setTimeout(() => {
            const camInput = document.getElementById('cameraDirectInput');
            if (camInput) camInput.click();
            const queueEl = document.getElementById('photoQueueSection') || document.getElementById('imagePreviewArea');
            if (queueEl) queueEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 120);
    };

    // Trigger Gallery multi-picker directly
    window.openMobileGalleryUpload = function () {
        window.closeMobileUploadSheet();
        window.switchToViewSection('editor-view');
        setTimeout(() => {
            const galInput = document.getElementById('galleryMultiInput');
            if (galInput) galInput.click();
            const queueEl = document.getElementById('photoQueueSection') || document.getElementById('imagePreviewArea');
            if (queueEl) queueEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 120);
    };

    // Jump to Daily Report Form
    window.openMobileReportForm = function () {
        window.closeMobileUploadSheet();
        window.switchToViewSection('editor-view');
        setTimeout(() => {
            const edForm = document.getElementById('editorFormCard') || document.getElementById('editor-view');
            if (edForm) edForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
    };

    // Jump to Employee Work Performance Form (Admin & Editor only; prompts login if Viewer)
    window.openMobileEmployeeWork = function (openAddModal = false) {
        window.closeMobileUploadSheet();
        const effRole = String(window.currentRole || window.authenticatedRole || 'viewer').toLowerCase();
        if (effRole !== 'admin' && effRole !== 'editor') {
            if (typeof window.promptLoginForProtectedModule === 'function') {
                window.promptLoginForProtectedModule('employee-work-view', 'บันทึกผลงานพนักงาน');
            }
            return;
        }
        window.switchToViewSection('employee-work-view');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        if (openAddModal) {
            setTimeout(() => {
                if (window.EmployeeWork && typeof window.EmployeeWork.openAddWorkModal === 'function') {
                    window.EmployeeWork.openAddWorkModal();
                }
            }, 180);
        }
    };

    // 6. Personal Profile Modal / Bottom Sheet
    window.openMobileProfileModal = function () {
        const backdrop = document.getElementById('mobileProfileModalBackdrop');
        if (!backdrop) return;

        const info = (typeof window.getCurrentUserInfo === 'function') ? window.getCurrentUserInfo() : {};
        const curRole = window.currentRole || window.authenticatedRole || info.role || 'editor';

        // Pre-fill header
        const nameDisp = document.getElementById('mobileProfileDisplayName');
        const emailDisp = document.getElementById('mobileProfileEmail');
        const roleBadge = document.getElementById('mobileProfileRoleBadge');
        const roleIndicator = document.getElementById('mobileProfileRoleIndicator');

        if (nameDisp) nameDisp.textContent = info.name || 'ผู้ตรวจงาน กฟภ.';
        if (emailDisp) emailDisp.textContent = info.email || 'ยังไม่ได้เข้าสู่ระบบ';

        if (roleBadge) {
            roleBadge.className = (curRole === 'admin') ? 'user-role-badge role-badge-admin' : 'user-role-badge role-badge-editor';
            roleBadge.innerHTML = (curRole === 'admin')
                ? '<i class="fa-solid fa-shield-halved"></i> Admin (ผู้ดูแลระบบ)'
                : '<i class="fa-solid fa-user-gear"></i> Editor (ผู้ควบคุมงาน)';
        }

        if (roleIndicator) {
            roleIndicator.style.background = (curRole === 'admin') ? '#F39C12' : '#27ae60';
        }

        // Pre-fill form inputs
        const nameInput = document.getElementById('mobileProfName');
        const empInput = document.getElementById('mobileProfEmpId');
        const posInput = document.getElementById('mobileProfPos');

        if (nameInput) nameInput.value = info.name || '';
        if (empInput) empInput.value = info.employee_id || '';
        if (posInput) posInput.value = info.position || '';

        // Role pills for Admin test switching
        ['Admin', 'Editor', 'Viewer'].forEach(r => {
            const pill = document.getElementById('rolePill' + r);
            if (pill) {
                pill.classList.toggle('active', r.toLowerCase() === curRole.toLowerCase());
            }
        });

        // Theme text
        window.updateMobileProfileThemeText();

        backdrop.classList.add('open');
    };

    window.closeMobileProfileModal = function () {
        const backdrop = document.getElementById('mobileProfileModalBackdrop');
        if (backdrop) backdrop.classList.remove('open');
    };

    window.updateMobileProfileThemeText = function () {
        const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
        const themeVal = document.getElementById('mobileProfileThemeValue');
        if (themeVal) {
            themeVal.textContent = (currentTheme === 'dark') ? 'โหมดกลางคืน (Dark)' : 'โหมดกลางวัน (Light)';
        }
    };

    // Save Profile Info
    window.saveMobileProfileInfo = function () {
        const nameInput = document.getElementById('mobileProfName');
        const empInput = document.getElementById('mobileProfEmpId');
        const posInput = document.getElementById('mobileProfPos');

        const nameVal = nameInput ? nameInput.value.trim() : '';
        const empVal = empInput ? empInput.value.trim() : '';
        const posVal = posInput ? posInput.value.trim() : '';

        if (!nameVal) {
            alert('กรุณากรอกชื่อ - นามสกุล ผู้ตรวจงาน');
            if (nameInput) nameInput.focus();
            return;
        }

        const profileData = {
            name: nameVal,
            employee_id: empVal,
            position: posVal
        };

        // Persist to localStorage
        try {
            localStorage.setItem('pcts_custom_inspector_profile', JSON.stringify(profileData));
            const curInfo = (typeof window.getCurrentUserInfo === 'function') ? window.getCurrentUserInfo() : {};
            const curEmail = (curInfo.email || window.currentUserEmail || '').toLowerCase();
            if (curEmail) {
                localStorage.setItem('pcts_inspector_profile_' + curEmail, JSON.stringify(profileData));
            }
        } catch (e) {
            console.warn('LocalStorage save error:', e);
        }

        // Update global variables
        window.currentUserName = nameVal;
        window.currentUserEmpId = empVal;
        window.currentUserPosition = posVal;
        if (window.currentUser) {
            window.currentUser.name = nameVal;
            window.currentUser.employee_id = empVal;
            window.currentUser.position = posVal;
        }

        // Sync inputs in editor-view
        if (typeof window.syncUploaderIdentityFields === 'function') {
            window.syncUploaderIdentityFields(true);
        }

        // Update header preview in modal
        const nameDisp = document.getElementById('mobileProfileDisplayName');
        if (nameDisp) nameDisp.textContent = nameVal;

        // Show feedback notification
        if (typeof Toastify === 'function') {
            Toastify({
                text: "✓ บันทึกข้อมูลส่วนตัวเรียบร้อยแล้ว (อัปเดตลายน้ำภาพอัตโนมัติ)",
                duration: 3000,
                gravity: "top",
                position: "center",
                style: {
                    background: "linear-gradient(135deg, #742C81 0%, #27ae60 100%)",
                    borderRadius: "10px",
                    fontWeight: "600",
                    fontSize: "13px"
                }
            }).showToast();
        } else {
            alert('บันทึกข้อมูลส่วนตัวเรียบร้อยแล้ว');
        }

        // Close after a brief moment
        setTimeout(() => {
            window.closeMobileProfileModal();
        }, 600);
    };

    // Role switcher in profile sheet (for testing)
    window.mobileSwitchRole = function (role) {
        if (typeof window.updateRole === 'function') {
            window.updateRole(role, true);
        }
        window.openMobileProfileModal(); // Refresh sheet with updated role
    };

    // Handle logout from mobile sheet
    window.handleMobileLogout = function () {
        if (!confirm('ยืนยันออกจากระบบ PCTS?')) return;
        window.closeMobileProfileModal();
        if (typeof window.logout === 'function') {
            window.logout();
        }
    };

    // 7. Initialize listeners & observers on load
    window.initMobileBottomNav = function () {
        // Observe view switches to keep bottom nav active tab in sync
        const mainContent = document.querySelector('.content-area') || document.body;
        // PERF: only react to view-section class changes, coalesced to one sync per frame
        // (previously fired on every class toggle in the app, e.g. hover tilt on cards)
        let syncScheduled = false;
        const observer = new MutationObserver((mutations) => {
            if (syncScheduled) return;
            let relevant = false;
            for (const m of mutations) {
                const t = m.target;
                if (t && t.classList && t.classList.contains('view-section')) { relevant = true; break; }
            }
            if (!relevant) return;
            syncScheduled = true;
            requestAnimationFrame(() => {
                syncScheduled = false;
                window.syncMobileNavActiveTab();
                window.syncQuickModulesActiveState();
            });
        });
        observer.observe(mainContent, { attributes: true, subtree: true, attributeFilter: ['class'] });

        // Initial sync
        const initialRole = window.currentRole || window.authenticatedRole || 'admin';
        window.updateMobileBottomNav(initialRole);
    };

    // Run when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', window.initMobileBottomNav);
    } else {
        setTimeout(window.initMobileBottomNav, 100);
    }
})();

