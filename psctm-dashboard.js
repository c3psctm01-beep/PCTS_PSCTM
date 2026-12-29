/**
 * app.js
 * PEA Construction & Disbursement Dashboard
 * Main application logic, UI rendering, Chart.js integrations, and events
 */

(function () {
  'use strict';

  // PERF: patch lucide.createIcons once so already-rendered <svg> icons are never
  // redundantly re-parsed and replaceChild'd across the 9,400-node document
  if (typeof window !== 'undefined' && window.lucide && typeof window.lucide.createIcons === 'function' && !window.lucide._pctsFastIcons) {
    const _origCreateIcons = window.lucide.createIcons.bind(window.lucide);
    window.lucide.createIcons = function (opts) {
      const options = opts || {};
      const root = options.root || document;
      const nameAttr = options.nameAttr || 'data-lucide';
      if (!root || typeof root.querySelectorAll !== 'function') return _origCreateIcons(opts);
      const pending = root.querySelectorAll(`[${nameAttr}]`);
      if (!pending.length) return;
      _origCreateIcons(opts);
      const renderedSvgs = root.querySelectorAll(`svg[${nameAttr}]`);
      for (let i = 0; i < renderedSvgs.length; i++) {
        const svg = renderedSvgs[i];
        svg.setAttribute('data-lucide-rendered', svg.getAttribute(nameAttr) || '');
        svg.removeAttribute(nameAttr);
      }
    };
    window.lucide._pctsFastIcons = true;
  }

  // Global Application State
  const savedPrefs = window.DashboardStorage ? window.DashboardStorage.loadPreferences() : null;
  let appState = {
    data: null,
    currentTheme: localStorage.getItem('pcts_theme') || localStorage.getItem('pea_dashboard_theme') || 'light',
    activeTab: (savedPrefs && savedPrefs.activeTab) ? savedPrefs.activeTab : 'tab-overview',
    disbSelectedProjectIndex: (savedPrefs && typeof savedPrefs.disbSelectedProjectIndex !== 'undefined') ? savedPrefs.disbSelectedProjectIndex : 0,
    ganttSelectedSheet: (savedPrefs && savedPrefs.ganttSelectedSheet) ? savedPrefs.ganttSelectedSheet : '',
    ganttViewMode: 'consolidated',
    selectedYear: String(new Date().getFullYear() + 543),
    overviewChartFilter: 'all',
    overviewDrillFilter: 'all',
    transChartMode: 'cumulative',
    permitFilter: 'all',
    permitDrillAuthority: '',
    permitSlaOnly: false,
    disbUnit: 'mb',
    charts: {
      overviewProgress: null,
      overviewStatusDonut: null,
      overviewBudget: null,
      transMonthly: null,
      transKmProgress: null,
      subSummaryDonut: null,
      subProgramsBar: null,
      subActiveProgress: null,
      disbStationsStacked: null,
      disbOverviewDonut: null,
      disbDetail: null,
      permitsStatusDonut: null,
      permitsAuthorityBar: null
    }
  };
  window.appState = appState;

  // Chart.js Donut Center Text Plugin
  const donutCenterPlugin = {
    id: 'donutCenterText',
    beforeDraw(chart) {
      if (chart.config.type !== 'doughnut') return;
      const centerConfig = chart.config.options?.plugins?.donutCenter;
      if (!centerConfig || !centerConfig.text) return;
      const { ctx, chartArea } = chart;
      if (!chartArea) return;
      const { top, height, left, width } = chartArea;
      ctx.save();
      const isDark = appState.currentTheme === 'dark';
      const mainColor = isDark ? '#f8fafc' : '#0f172a';
      const subColor = isDark ? '#94a3b8' : '#64748b';

      const centerX = left + width / 2;
      const centerY = top + height / 2;

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = 'bold 1.25rem Prompt, sans-serif';
      ctx.fillStyle = mainColor;
      const textY = centerConfig.subText ? centerY - 9 : centerY;
      ctx.fillText(centerConfig.text, centerX, textY);

      if (centerConfig.subText) {
        ctx.font = '500 0.74rem Prompt, sans-serif';
        ctx.fillStyle = subColor;
        ctx.fillText(centerConfig.subText, centerX, centerY + 13);
      }
      ctx.restore();
    }
  };
  if (window.Chart) {
    Chart.register(donutCenterPlugin);
    Chart.defaults.resizeDelay = 100;
  }

  // Formatters (PERF: reuse single Intl.NumberFormat instead of re-instantiating ICU per call)
  const TH_NUM_FMT_2 = new Intl.NumberFormat('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function formatNumber(num) {
    const n = Number(num);
    if (num === null || num === undefined || !Number.isFinite(n)) return '0.00';
    return TH_NUM_FMT_2.format(n);
  }

  function formatPercent(pct) {
    if (pct === null || pct === undefined || isNaN(pct)) return '0%';
    return Number(pct).toFixed(1) + '%';
  }

  function formatKm(km) {
    if (km === null || km === undefined || isNaN(km)) return '0.00';
    return Number(km).toFixed(2);
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const iconName = type === 'success' ? 'check-circle' : type === 'error' ? 'alert-triangle' : 'info';
    toast.innerHTML = `
      <i data-lucide="${iconName}" style="width: 18px; height: 18px;"></i>
      <span>${message}</span>
    `;
    container.appendChild(toast);
    lucide.createIcons({ root: toast });

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(12px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  }

  // Theme Management
  function initTheme() {
    appState.currentTheme = localStorage.getItem('pcts_theme') || appState.currentTheme || 'light';
    const html = document.documentElement;
    html.setAttribute('data-theme', appState.currentTheme);
    updateThemeIcon();

    const btnTheme = document.getElementById('btnThemeToggle');
    if (btnTheme) {
      btnTheme.addEventListener('click', () => {
        if (typeof window.toggleTheme === 'function') {
          window.toggleTheme();
        } else {
          appState.currentTheme = appState.currentTheme === 'light' ? 'dark' : 'light';
          localStorage.setItem('pcts_theme', appState.currentTheme);
          html.setAttribute('data-theme', appState.currentTheme);
          updateThemeIcon();
          updateAllCharts();
        }
      });
    }
  }

  function updateThemeIcon() {
    const iconContainer = document.getElementById('themeIcon');
    if (!iconContainer) return;
    const isDark = appState.currentTheme === 'dark';
    if (iconContainer.classList.contains('fa-solid') || iconContainer.classList.contains('fa-moon') || iconContainer.classList.contains('fa-sun')) {
      iconContainer.className = isDark ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
    } else {
      iconContainer.setAttribute('data-lucide', isDark ? 'sun' : 'moon');
      if (typeof lucide !== 'undefined' && lucide.createIcons) {
        lucide.createIcons({ root: iconContainer.parentElement || document });
      }
    }
  }

  // Tabs Navigation (synced with flat top-level sidebar menu items)
  function syncSidebarWithTab(targetTab) {
    document.querySelectorAll('.sidebar-nav li, .top-nav li').forEach(nav => {
      nav.classList.remove('active');
    });

    const targetItem = document.querySelector(`.sidebar-nav li[data-subtab="${targetTab}"]`)
      || (targetTab === 'tab-overview' ? document.getElementById('sidebarNavPsctm') : null);
    if (targetItem) {
      targetItem.classList.add('active');
    }
  }

  function switchTab(targetTab) {
    if (!targetTab) return;
    const tabs = document.querySelectorAll('.dashboard-nav-tabs .nav-tab');
    if (tabs.length > 0) {
      tabs.forEach(t => t.classList.remove('active'));
      const tab = Array.from(tabs).find(t => t.getAttribute('data-tab') === targetTab);
      if (tab) tab.classList.add('active');
    }

    document.querySelectorAll('.tab-content-panel').forEach(panel => {
      panel.classList.remove('active');
    });

    const activePanel = document.getElementById(targetTab);
    if (activePanel) {
      activePanel.classList.add('active');
    }

    // Sync with sidebar submenu
    syncSidebarWithTab(targetTab);

    appState.activeTab = targetTab;
    if (window.DashboardStorage) {
      window.DashboardStorage.savePreferences({ activeTab: targetTab });
    }
    if (!appState._renderedTabs) appState._renderedTabs = new Set();
    // PERF: only render the target tab if it hasn't been rendered for the current data snapshot
    // (Chart.js v4 native ResizeObserver automatically adapts if viewport size changed while hidden)
    if (appState.data && !appState._renderedTabs.has(targetTab)) {
      try {
        if (targetTab === 'tab-overview') renderOverviewTab();
        else if (targetTab === 'tab-transmission') renderTransmissionTab();
        else if (targetTab === 'tab-substations') renderSubstationsTab();
        else if (targetTab === 'tab-permits') renderPermitsTab();
        appState._renderedTabs.add(targetTab);
      } catch (tabErr) {
        console.warn('[PSCTM] Tab render warning:', targetTab, tabErr);
      }
    }
  }

  function initTabs() {
    const tabs = document.querySelectorAll('.dashboard-nav-tabs .nav-tab');
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        const targetTab = tab.getAttribute('data-tab');
        if (targetTab) switchTab(targetTab);
      });
    });

    if (appState.activeTab && appState.activeTab !== 'tab-overview') {
      switchTab(appState.activeTab);
    }
  }

  // ------------------------------------------------------------------
  // Upload Role & Permission Check (Editor & Admin Only)
  // ------------------------------------------------------------------
  function canUploadExcel() {
    const role = window.currentRole || window.authenticatedRole || 'viewer';
    return role === 'admin' || role === 'editor';
  }

  function updateUploadButtonRole() {
    const btnUpload = document.getElementById('btnUploadExcel');
    if (!btnUpload) return;
    btnUpload.style.display = canUploadExcel() ? '' : 'none';
  }
  window.psctmUpdateUploadRole = updateUploadButtonRole;

  // File Upload Handling (Role-based: Admin & Editor only)
  function initDropzone() {
    updateUploadButtonRole();
    const btnUpload = document.getElementById('btnUploadExcel');
    const fileInput = document.getElementById('excelFileInput');

    if (btnUpload) {
      btnUpload.addEventListener('click', () => {
        if (!canUploadExcel()) {
          showToast('เฉพาะผู้ใช้สิทธิ์ Editor หรือ Admin เท่านั้นที่สามารถอัปโหลดไฟล์ Excel ได้', 'error');
          return;
        }
        openUploadHistoryModal();
      });
    }

    const dropzone = document.getElementById('uploadDropzone');
    if (dropzone && fileInput) {
      dropzone.addEventListener('click', () => {
        if (!canUploadExcel()) {
          showToast('เฉพาะผู้ใช้สิทธิ์ Editor หรือ Admin เท่านั้นที่สามารถอัปโหลดไฟล์ Excel ได้', 'error');
          return;
        }
        fileInput.click();
      });
      dropzone.addEventListener('dragover', e => { e.preventDefault(); dropzone.classList.add('dragover'); });
      dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
      dropzone.addEventListener('drop', (e) => {
        dropzone.classList.remove('dragover');
        if (!canUploadExcel()) {
          showToast('เฉพาะผู้ใช้สิทธิ์ Editor หรือ Admin เท่านั้นที่สามารถอัปโหลดไฟล์ Excel ได้', 'error');
          return;
        }
      });
    }

    const uploaderInput = document.getElementById('uploaderNameInput');
    if (uploaderInput) {
      uploaderInput.value = localStorage.getItem('pea_dashboard_uploader') || '';
      uploaderInput.addEventListener('input', () => {
        localStorage.setItem('pea_dashboard_uploader', uploaderInput.value.trim());
      });
    }

    if (fileInput) {
      fileInput.addEventListener('change', e => {
        if (e.target.files.length > 0) {
          if (!canUploadExcel()) {
            showToast('เฉพาะผู้ใช้สิทธิ์ Editor หรือ Admin เท่านั้นที่สามารถอัปโหลดไฟล์ Excel ได้', 'error');
            fileInput.value = '';
            return;
          }
          processUploadedFile(e.target.files[0]);
          fileInput.value = ''; // reset so same file can be re-uploaded if desired
        }
      });
    }

    // Allow drag and drop on window
    window.addEventListener('dragover', e => {
      e.preventDefault();
    });
    window.addEventListener('drop', e => {
      e.preventDefault();
      if (!canUploadExcel()) {
        showToast('เฉพาะผู้ใช้สิทธิ์ Editor หรือ Admin เท่านั้นที่สามารถอัปโหลดไฟล์ Excel ได้', 'error');
        return;
      }
      if (e.dataTransfer && e.dataTransfer.files.length > 0) {
        processUploadedFile(e.dataTransfer.files[0]);
      }
    });

    // Print Report Modal & Landscape A4 Execution
    const tabNameMap = {
      'tab-overview': 'ภาพรวมโครงการ (Overview)',
      'tab-transmission': 'สถานะงานก่อสร้างสายส่ง 115 kV',
      'tab-substations': 'สถานะงานก่อสร้างสถานีไฟฟ้า',
      'tab-permits': 'สถานะการขออนุญาตก่อสร้าง'
    };

    function openPrintModal() {
      const modal = document.getElementById('printOptionsModal');
      if (!modal) {
        window.print();
        return;
      }
      const curTabNameEl = document.getElementById('printCurrentTabName');
      if (curTabNameEl) {
        curTabNameEl.textContent = tabNameMap[appState.activeTab] || 'หัวข้อปัจจุบัน';
      }
      modal.classList.add('active');
      lucide.createIcons({ root: modal });
    }

    const btnPrint = document.getElementById('btnPrintReport');
    if (btnPrint) {
      btnPrint.addEventListener('click', () => openPrintModal());
    }

    const optAllWrap = document.getElementById('optPrintAllWrap');
    const optActiveWrap = document.getElementById('optPrintActiveWrap');
    const optAllRadio = document.getElementById('optPrintAll');
    const optActiveRadio = document.getElementById('optPrintActive');

    function syncPrintOptionStyles() {
      if (optAllRadio && optAllRadio.checked) {
        if (optAllWrap) optAllWrap.className = 'print-option-card selected';
        if (optActiveWrap) optActiveWrap.className = 'print-option-card';
      } else {
        if (optAllWrap) optAllWrap.className = 'print-option-card';
        if (optActiveWrap) optActiveWrap.className = 'print-option-card selected';
      }
    }
    optAllRadio?.addEventListener('change', syncPrintOptionStyles);
    optActiveRadio?.addEventListener('change', syncPrintOptionStyles);

    const btnClosePrintModal = document.getElementById('btnClosePrintOptionsModal');
    const btnCancelPrint = document.getElementById('btnCancelPrintOptions');
    [btnClosePrintModal, btnCancelPrint].forEach(btn => {
      btn?.addEventListener('click', () => {
        document.getElementById('printOptionsModal')?.classList.remove('active');
      });
    });

    function preparePsctmPrintState(isAll) {
      const d = appState.data || {};
      const fmtLastUpd = typeof window.formatDateTimeBE === 'function' && d.lastUpdated ? window.formatDateTimeBE(d.lastUpdated) : (d.lastUpdated || '-');
      const fileDateEl = document.getElementById('printReportFileDate');
      if (fileDateEl) fileDateEl.textContent = `ข้อมูล: ${d.fileName || '-'} (${fmtLastUpd})`;

      const printDateEl = document.getElementById('printReportPrintDate');
      if (printDateEl) {
        const nowStr = typeof window.formatDateTimeBE === 'function'
          ? window.formatDateTimeBE(new Date())
          : new Date().toLocaleString('th-TH', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        printDateEl.textContent = `พิมพ์รายงานเมื่อ: ${nowStr}`;
      }

      appState._prevDisbIndex = appState.disbSelectedProjectIndex;
      if (isAll || appState.activeTab === 'tab-disbursement') {
        appState.disbSelectedProjectIndex = 'all';
        const selectProj = document.getElementById('selectDisbProject');
        if (selectProj) selectProj.value = 'all';
        if (typeof appState.updateDisbProjectView === 'function') {
          appState.updateDisbProjectView();
        }
      }

      // Save & clear table filters during full report export so every permit/line/substation row is included
      const searchTransEl = document.getElementById('searchTransInput');
      const filterTransEl = document.getElementById('filterTransProject');
      const searchSubEl = document.getElementById('searchSubInput');
      const searchPermitEl = document.getElementById('searchPermitInput');
      appState._prevPrintFilters = {
        permitFilter: appState.permitFilter || 'all',
        searchPermit: searchPermitEl ? searchPermitEl.value : '',
        searchTrans: searchTransEl ? searchTransEl.value : '',
        filterTrans: filterTransEl ? filterTransEl.value : 'all',
        searchSub: searchSubEl ? searchSubEl.value : ''
      };
      if (isAll) {
        appState.permitFilter = 'all';
        if (searchPermitEl) searchPermitEl.value = '';
        if (searchTransEl) searchTransEl.value = '';
        if (filterTransEl) filterTransEl.value = 'all';
        if (searchSubEl) searchSubEl.value = '';
      }

      document.body.classList.remove('print-all-topics', 'print-active-topic');
      if (isAll) {
        document.body.classList.add('print-all-topics');
      } else {
        document.body.classList.add('print-active-topic');
      }

      // Force synchronous layout reflow so previously hidden tabs (#tab-permits, etc.) acquire real width/height
      void document.body.offsetHeight;

      if (window.Chart) window.Chart.defaults.animation = false;
      if (isAll) {
        renderOverviewTab();
        renderTransmissionTab();
        renderSubstationsTab();
        renderPermitsTab();
      } else if (appState.activeTab === 'tab-permits') {
        renderPermitsTab();
      }
      renderGanttPrintView();
      updateAllCharts(isAll);
    }

    function restorePsctmPrintState() {
      document.body.classList.remove('print-all-topics', 'print-active-topic', 'psctm-pdf-exporting');
      if (window.Chart) window.Chart.defaults.animation = true;
      if (appState._prevDisbIndex !== undefined) {
        appState.disbSelectedProjectIndex = appState._prevDisbIndex;
        const selectProj = document.getElementById('selectDisbProject');
        if (selectProj) selectProj.value = appState._prevDisbIndex;
        if (typeof appState.updateDisbProjectView === 'function') {
          appState.updateDisbProjectView();
        }
      }
      if (appState._prevPrintFilters) {
        const pf = appState._prevPrintFilters;
        appState.permitFilter = pf.permitFilter || 'all';
        const searchTransEl = document.getElementById('searchTransInput');
        const filterTransEl = document.getElementById('filterTransProject');
        const searchSubEl = document.getElementById('searchSubInput');
        const searchPermitEl = document.getElementById('searchPermitInput');
        if (searchPermitEl) searchPermitEl.value = pf.searchPermit || '';
        if (searchTransEl) searchTransEl.value = pf.searchTrans || '';
        if (filterTransEl) filterTransEl.value = pf.filterTrans || 'all';
        if (searchSubEl) searchSubEl.value = pf.searchSub || '';
        if (typeof appState._filterPermits === 'function') appState._filterPermits();
        if (typeof appState._filterTransTable === 'function') appState._filterTransTable();
        if (typeof appState._filterSubTable === 'function') appState._filterSubTable();
        appState._prevPrintFilters = null;
      }
    }

    const btnDownloadPsctmPDF = document.getElementById('btnDownloadPsctmPDF');
    if (btnDownloadPsctmPDF) {
      btnDownloadPsctmPDF.addEventListener('click', () => {
        const isAll = optAllRadio ? optAllRadio.checked : true;
        document.getElementById('printOptionsModal')?.classList.remove('active');

        // Open print window synchronously inside user gesture so popup blockers never block it
        const printWin = window.open('', '_blank', 'width=1220,height=880');
        if (printWin) {
          printWin.document.write('<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8"><title>กำลังเตรียมหน้าพิมพ์รายงาน...</title></head><body style="font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:90vh;color:#742C81;"><h3>กำลังจัดหน้ากระดาษ A4 แนวนอน...</h3></body></html>');
        }

        const prevScrollX = window.scrollX || 0;
        const prevScrollY = window.scrollY || 0;
        const mainContentEl = document.querySelector('.main-content');
        const prevMainScrollTop = mainContentEl ? mainContentEl.scrollTop : 0;

        // Lightweight chart-only warmup (renders each needed chart ONCE instead of rebuilding all DOM tables 3x)
        document.body.classList.remove('print-all-topics', 'print-active-topic');
        document.body.classList.add(isAll ? 'print-all-topics' : 'print-active-topic', 'psctm-pdf-exporting');
        void document.body.offsetHeight;
        if (window.Chart) window.Chart.defaults.animation = false;
        updateAllCharts(isAll);

        requestAnimationFrame(() => setTimeout(async () => {
          try {
            const d = appState.data;
            if (!d) throw new Error('ไม่พบข้อมูล Dashboard สำหรับสั่งพิมพ์');

            // Reset scroll to (0,0) during capture so html2canvas never offsets or clips coordinates
            window.scrollTo(0, 0);
            if (mainContentEl) mainContentEl.scrollTop = 0;

            const activeData = getActiveDataset() || d;
            const transList = activeData.activeTrans || d.transmissionLines || [];
            const subList = activeData.activeSubs || d.substationsDetail || [];
            const permitList = activeData.activePermits || d.permits || [];
            const yrText = (appState.selectedYear && appState.selectedYear !== 'all') ? `ปี ${appState.selectedYear}` : 'รวมทุกปี';
            const nowStr = typeof window.formatDateTimeBE === 'function'
              ? window.formatDateTimeBE(new Date())
              : new Date().toLocaleString('th-TH', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
            const wantSection = (tabId) => isAll || appState.activeTab === tabId;

            // Capture only the Chart.js canvases needed for the selected scope
            const getChartDataUrl = (canvasId) => {
              const cvs = document.getElementById(canvasId);
              if (!cvs || cvs.width <= 20 || cvs.height <= 20) return '';
              try {
                const inst = (window.Chart && typeof window.Chart.getChart === 'function') ? window.Chart.getChart(cvs) : null;
                if (inst && typeof inst.toBase64Image === 'function') {
                  return inst.toBase64Image('image/png', 1.0);
                }
                return cvs.toDataURL('image/png', 1.0);
              } catch (_) {
                return '';
              }
            };

            const chartImgs = {
              overviewProgress: wantSection('tab-overview') ? getChartDataUrl('overviewProgressChart') : '',
              overviewStatusDonut: wantSection('tab-overview') ? getChartDataUrl('overviewStatusDonutChart') : '',
              transKmProgress: wantSection('tab-transmission') ? getChartDataUrl('transKmProgressChart') : '',
              transMonthly: wantSection('tab-transmission') ? getChartDataUrl('transMonthlyChart') : '',
              subSummaryDonut: wantSection('tab-substations') ? getChartDataUrl('subSummaryDonutChart') : '',
              subProgramsBar: wantSection('tab-substations') ? getChartDataUrl('subProgramsBarChart') : '',
              subActiveProgress: wantSection('tab-substations') ? getChartDataUrl('subActiveProgressChart') : '',
              permitsStatusDonut: wantSection('tab-permits') ? getChartDataUrl('permitsStatusDonutChart') : '',
              permitsAuthorityBar: wantSection('tab-permits') ? getChartDataUrl('permitsAuthorityBarChart') : ''
            };

            const estimateRowLines = (rowHtml) => {
              const str = String(rowHtml || '');
              const tdMatches = str.match(/<td[\s\S]*?<\/td>/gi) || [str];
              let maxCellLines = 2;
              tdMatches.forEach((td) => {
                const divs = (td.match(/<div\b|<br\b/gi) || []).length;
                const plain = td.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
                const est = Math.max(divs, Math.ceil(plain.length / 42));
                if (est > maxCellLines) maxCellLines = est;
              });
              return Math.min(14, Math.max(2, maxCellLines));
            };

            const chunkRows = (arr, maxRows, maxLineBudget = 30) => {
              if (!Array.isArray(arr) || arr.length === 0) return [[]];
              const res = [];
              let cur = [];
              let used = 0;
              arr.forEach((rowHtml) => {
                const cost = estimateRowLines(rowHtml);
                if (cur.length > 0 && (cur.length >= maxRows || (used + cost) > maxLineBudget)) {
                  res.push(cur);
                  cur = [rowHtml];
                  used = cost;
                } else {
                  cur.push(rowHtml);
                  used += cost;
                }
              });
              if (cur.length > 0) res.push(cur);
              return res;
            };

            const splitFirstPageRows = (arr, firstMaxRows, firstLineBudget, restMaxRows, restLineBudget = 30) => {
              if (!Array.isArray(arr) || arr.length === 0) return { first: [], rest: [] };
              const first = [];
              let used = 0;
              let idx = 0;
              while (idx < arr.length) {
                const cost = estimateRowLines(arr[idx]);
                if (first.length > 0 && (first.length >= firstMaxRows || (used + cost) > firstLineBudget)) break;
                first.push(arr[idx]);
                used += cost;
                idx++;
              }
              const rest = idx < arr.length ? chunkRows(arr.slice(idx), restMaxRows, restLineBudget) : [];
              return { first, rest };
            };

            const cleanMultiline = (txt) => {
              if (!txt) return '-';
              const lines = String(txt).split(/\r?\n/).map(l => l.trim()).filter(Boolean);
              if (!lines.length) return '-';
              return lines.map(l => `<div style="margin-bottom:2px;">• ${escapeHtml(l)}</div>`).join('');
            };

            const pdfProgressBadge = (prog, progLabel) => {
              const isDone = Number(prog) >= 100;
              const barColor = isDone ? '#10b981' : (Number(prog) >= 50 ? '#7c3aed' : '#f59e0b');
              const pillBg = isDone ? '#ecfdf5' : '#fffbeb';
              const pillBorder = isDone ? '#6ee7b7' : '#fcd34d';
              const pillColor = isDone ? '#047857' : '#b45309';
              const statusTxt = isDone ? '✓ แล้วเสร็จ' : '◷ อยู่ระหว่างก่อสร้าง';
              return `
                <div style="display:flex; flex-direction:column; gap:3px;">
                  <div style="display:flex; align-items:center; gap:5px;">
                    <div style="flex:1; height:7px; background:#e2e8f0; border-radius:999px; overflow:hidden;">
                      <div style="width:${Math.min(100, Math.max(0, Number(prog) || 0))}%; height:100%; background:${barColor}; border-radius:999px;"></div>
                    </div>
                    <span style="font-weight:700; font-size:9px; color:${barColor}; white-space:nowrap;">${escapeHtml(String(progLabel))}%</span>
                  </div>
                  <div>
                    <span style="display:inline-block; font-size:8px; font-weight:700; padding:1px 6px; border-radius:999px; background:${pillBg}; border:1px solid ${pillBorder}; color:${pillColor};">${statusTxt}</span>
                  </div>
                </div>
              `;
            };

            const renderChartBox = (title, imgSrc, maxH = 205) => `
              <div class="pdf-chart-box">
                <div class="pdf-chart-title">${escapeHtml(title)}</div>
                ${imgSrc
                  ? `<img src="${imgSrc}" style="width:100%; max-height:${maxH}px; height:${maxH}px; object-fit:contain; display:block; margin:0 auto;" />`
                  : `<div style="height:${maxH}px; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:10px;">ไม่มีข้อมูลกราฟ</div>`}
              </div>
            `;

            const avgTransProg = transList.length > 0
              ? (transList.reduce((acc, cur) => acc + (Number(cur.displayProgress ?? cur.totalProgress) || 0), 0) / transList.length).toFixed(1)
              : '0.0';
            const subDoneCount = subList.filter(s => (Number(s.displayProgress ?? s.progress) || 0) >= 100).length;
            const subActiveCount = Math.max(0, subList.length - subDoneCount);
            const permAppCount = permitList.filter(p => p.statusGroup === 'approved').length;
            const permPendCount = permitList.filter(p => p.statusGroup === 'pending').length;
            const permRevCount = permitList.filter(p => p.statusGroup === 'revising').length;

            // Collect raw page body descriptors first so we know exact totalPages for "หน้า X / Y"
            const pagePayloads = [];

            // ==================== SECTION 1: OVERVIEW ====================
            if (wantSection('tab-overview')) {
              const kpiRibbonHtml = `
                <div class="pdf-kpi-grid">
                  <div class="pdf-kpi-card" style="border-left: 4px solid #7c3aed;">
                    <div class="pdf-kpi-lbl">งานก่อสร้างสายส่ง 115 kV</div>
                    <div class="pdf-kpi-val">${transList.length} งาน</div>
                    <div class="pdf-kpi-sub">ความก้าวหน้าเฉลี่ย ${avgTransProg}% (${escapeHtml(yrText)})</div>
                  </div>
                  <div class="pdf-kpi-card" style="border-left: 4px solid #0284c7;">
                    <div class="pdf-kpi-lbl">สถานีไฟฟ้ากำลังก่อสร้าง</div>
                    <div class="pdf-kpi-val">${subList.length} แห่ง</div>
                    <div class="pdf-kpi-sub">แล้วเสร็จ ${subDoneCount} แห่ง / อยู่ระหว่างก่อสร้าง ${subActiveCount} แห่ง (${escapeHtml(yrText)})</div>
                  </div>
                  <div class="pdf-kpi-card" style="border-left: 4px solid #d97706;">
                    <div class="pdf-kpi-lbl">สถานะการขออนุญาตพื้นที่</div>
                    <div class="pdf-kpi-val">${permAppCount} / ${permitList.length} งาน</div>
                    <div class="pdf-kpi-sub">อนุมัติแล้ว (รอพิจารณา ${permPendCount}, แก้ไข ${permRevCount})</div>
                  </div>
                </div>
              `;

              pagePayloads.push({
                sectionBanner: 'ส่วนที่ 1: ภาพรวมความก้าวหน้าโครงการ (Executive Summary & Overview)',
                bodyHtml: `
                  ${kpiRibbonHtml}
                  <div class="pdf-charts-2col">
                    ${renderChartBox('เปรียบเทียบผลงานความก้าวหน้าโครงการ (%)', chartImgs.overviewProgress, 255)}
                    ${renderChartBox('สัดส่วนสถานะโครงการภาพรวม', chartImgs.overviewStatusDonut, 255)}
                  </div>
                `
              });

              const activeCombinedRows = [
                ...transList.map(item => {
                  const prog = Number(item.displayProgress ?? item.totalProgress) || 0;
                  const progLbl = formatItemProgressLabel(item, prog);
                  const isProt = item.workCategory === 'protection';
                  return `
                    <tr>
                      <td style="text-align:center;"><span class="pdf-tag ${isProt ? 'pdf-tag-emerald' : 'pdf-tag-blue'}">${isProt ? 'อุปกรณ์ป้องกัน 115 kV' : 'สายส่ง 115 kV'}</span></td>
                      <td><strong>${escapeHtml(item.name)}</strong><div class="pdf-muted">${escapeHtml(item.project)}${Number(item.circuitKm) > 0 ? ` (${formatKm(item.circuitKm)} วงจร-กม.)` : ''}</div></td>
                      <td>${escapeHtml(item.builder || '-')}</td>
                      <td>${pdfProgressBadge(prog, progLbl)}</td>
                      <td>${cleanMultiline(item.remarks)}</td>
                    </tr>
                  `;
                }),
                ...subList.map(item => {
                  const prog = Number(item.displayProgress ?? item.progress) || 0;
                  const progLbl = formatItemProgressLabel(item, prog);
                  return `
                    <tr>
                      <td style="text-align:center;"><span class="pdf-tag pdf-tag-purple">สถานีไฟฟ้า</span></td>
                      <td><strong>${escapeHtml(item.name)}</strong><div class="pdf-muted">${escapeHtml(item.project)} (WBS: ${escapeHtml(item.wbs || '-')})</div></td>
                      <td>${escapeHtml(item.contractor || '-')}</td>
                      <td>${pdfProgressBadge(prog, progLbl)}</td>
                      <td>${cleanMultiline(item.statusText)}</td>
                    </tr>
                  `;
                })
              ];

              chunkRows(activeCombinedRows, 6).forEach((rowsChunk, cIdx, arr) => {
                const contTxt = arr.length > 1 ? ` (แผ่นที่ ${cIdx + 1}/${arr.length})` : '';
                pagePayloads.push({
                  sectionBanner: `ส่วนที่ 1: งานที่อยู่ระหว่างดำเนินการก่อสร้างในปัจจุบัน (Active Works)${contTxt}`,
                  bodyHtml: `
                    <table class="pdf-fixed-table">
                      <colgroup>
                        <col style="width:11%;" />
                        <col style="width:27%;" />
                        <col style="width:15%;" />
                        <col style="width:15%;" />
                        <col style="width:32%;" />
                      </colgroup>
                      <thead>
                        <tr>
                          <th>ประเภทงาน</th>
                          <th>ชื่องาน / โครงการ</th>
                          <th>ผู้ดำเนินการ / ผู้รับจ้าง</th>
                          <th>ความก้าวหน้า / สถานะ</th>
                          <th>สถานะ / การทดสอบ / ข้อสังเกตหน้างาน</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${rowsChunk.length ? rowsChunk.join('') : '<tr><td colspan="5" style="text-align:center;padding:16px;">ไม่มีรายการงานที่อยู่ระหว่างดำเนินการ</td></tr>'}
                      </tbody>
                    </table>
                  `
                });
              });
            }

            // ==================== SECTION 2: TRANSMISSION LINES ====================
            if (wantSection('tab-transmission')) {
              const transMonthlyTitle = (!appState.selectedYear || appState.selectedYear === 'all')
                ? 'แนวโน้มผลงานสายส่งรายเดือน (ทุกปีโครงการ)'
                : `แนวโน้มผลงานสายส่งรายเดือน ประจำปี ${appState.selectedYear}`;
              pagePayloads.push({
                sectionBanner: 'ส่วนที่ 2: รายละเอียดสถานะงานก่อสร้างสายส่ง 115 kV (กราฟสรุปผลงาน)',
                bodyHtml: `
                  <div class="pdf-charts-2col">
                    ${renderChartBox('เปรียบเทียบระยะทาง (วงจร-กม.) และผลงานสะสม (%)', chartImgs.transKmProgress, 275)}
                    ${renderChartBox(transMonthlyTitle, chartImgs.transMonthly, 275)}
                  </div>
                `
              });

              const thaiMonthsOrder = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
              const transYrCtx = getTransmissionYearContext(appState.selectedYear, transList);
              const transRowsHtml = transList.map(item => {
                const prog = Number(item.displayProgress ?? item.totalProgress) || 0;
                const progLbl = formatItemProgressLabel(item, prog);
                const monthlySource = getMonthlyDataForYear(item, appState.selectedYear);
                const carryOverProg = getCarryOverProgressForYear(item, appState.selectedYear);
                const mText = Object.entries(monthlySource)
                  .filter(([, v]) => Number(v) > 0)
                  .sort(([a], [b]) => thaiMonthsOrder.indexOf(a) - thaiMonthsOrder.indexOf(b))
                  .map(([m, v]) => `${m} ${v}%`)
                  .join(', ') || '-';
                return `
                  <tr>
                    <td style="text-align:center; font-weight:700;">${escapeHtml(String(item.no ?? '-'))}</td>
                    <td><span class="pdf-tag pdf-tag-blue">${escapeHtml(item.project || '-')}</span></td>
                    <td><strong>${escapeHtml(item.name)}</strong></td>
                    <td style="text-align:right; font-weight:700;">${formatKm(item.circuitKm)}</td>
                    <td style="text-align:center;">${escapeHtml(item.builder || '-')}</td>
                    <td style="text-align:right; font-weight:700;">${escapeHtml(String(carryOverProg))}%</td>
                    <td>${escapeHtml(mText)}</td>
                    <td>${pdfProgressBadge(prog, progLbl)}</td>
                    <td>${cleanMultiline(item.remarks)}</td>
                  </tr>
                `;
              });

              chunkRows(transRowsHtml, 5).forEach((rowsChunk, cIdx, arr) => {
                const contTxt = arr.length > 1 ? ` (แผ่นที่ ${cIdx + 1}/${arr.length})` : '';
                pagePayloads.push({
                  sectionBanner: `ส่วนที่ 2: ตารางสถานะการก่อสร้างสายส่ง 115 เควี${contTxt}`,
                  bodyHtml: `
                    <table class="pdf-fixed-table">
                      <colgroup>
                        <col style="width:4%;" />
                        <col style="width:10%;" />
                        <col style="width:20%;" />
                        <col style="width:6.5%;" />
                        <col style="width:7.5%;" />
                        <col style="width:7%;" />
                        <col style="width:11%;" />
                        <col style="width:14%;" />
                        <col style="width:20%;" />
                      </colgroup>
                      <thead>
                        <tr>
                          <th>ที่</th>
                          <th>โครงการ</th>
                          <th>ชื่องานก่อสร้าง สายส่ง 115 kV</th>
                          <th>วงจร-กม.</th>
                          <th>ผู้ก่อสร้าง</th>
                          <th>${transYrCtx.mode === 'all' ? 'สะสมปีก่อน' : `สะสมปี ${transYrCtx.shortPrevYr}`}</th>
                          <th>${transYrCtx.mode === 'all' ? 'ผลงานรายเดือนล่าสุด' : `ผลงานปี ${transYrCtx.shortYr} รายเดือน`}</th>
                          <th>ผลงานสะสมปัจจุบัน</th>
                          <th>หมายเหตุ / รายละเอียดหน้างาน</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${rowsChunk.length ? rowsChunk.join('') : '<tr><td colspan="9" style="text-align:center;padding:16px;">ไม่มีรายการงานสายส่ง</td></tr>'}
                      </tbody>
                    </table>
                  `
                });
              });
            }

            // ==================== SECTION 3: SUBSTATIONS ====================
            if (wantSection('tab-substations')) {
              ensureSubstationsEnriched(d);
              const progs = (d.substationsSummary && d.substationsSummary.programs) ? d.substationsSummary.programs : [];
              let tTarg = 0, tComp = 0, tInP = 0, tProc = 0;
              const sumRows = progs.map(p => {
                tTarg += p.target || 0;
                tComp += p.completed || 0;
                tInP += p.inProgress || 0;
                tProc += p.procuring || 0;
                return `
                  <tr>
                    <td><strong>${escapeHtml(p.name)}</strong></td>
                    <td style="text-align:center; font-weight:700;">${p.target || 0}</td>
                    <td style="text-align:center; font-weight:700; color:#047857;">${p.completed || '-'}</td>
                    <td style="text-align:center; font-weight:700; color:#b45309;">${p.inProgress || '-'}</td>
                    <td style="text-align:center; font-weight:700; color:#6d28d9;">${p.procuring || '-'}</td>
                    <td>${escapeHtml(p.notes || '-')}</td>
                  </tr>
                `;
              }).join('');

              pagePayloads.push({
                sectionBanner: `ส่วนที่ 3: สรุปภาพรวมสถานีไฟฟ้าตามแผนงานโครงการ (รวม ${tTarg || 30} สถานี)`,
                bodyHtml: `
                  <div class="pdf-charts-2col" style="margin-bottom:8px;">
                    ${renderChartBox(`สัดส่วนสถานะสถานีไฟฟ้าทั้งหมด (รวม ${tTarg || 30} สถานี)`, chartImgs.subSummaryDonut, 165)}
                    ${renderChartBox('สถานะงานแยกตามแผนงานโครงการ', chartImgs.subProgramsBar, 165)}
                  </div>
                  <table class="pdf-fixed-table">
                    <colgroup>
                      <col style="width:24%;" />
                      <col style="width:10%;" />
                      <col style="width:10%;" />
                      <col style="width:12%;" />
                      <col style="width:12%;" />
                      <col style="width:32%;" />
                    </colgroup>
                    <thead>
                      <tr>
                        <th>แผนงานโครงการ</th>
                        <th>เป้าหมาย (แห่ง)</th>
                        <th>แล้วเสร็จ</th>
                        <th>อยู่ระหว่างก่อสร้าง</th>
                        <th>รอจัดจ้าง / ดำเนินการ</th>
                        <th>หมายเหตุ / สถานะสำคัญ</th>
                      </tr>
                    </thead>
                    <tbody>${sumRows}</tbody>
                    <tfoot>
                      <tr style="background:#f1f5f9; font-weight:700;">
                        <td>ยอดรวมทั้งหมด</td>
                        <td style="text-align:center;">${tTarg} แห่ง</td>
                        <td style="text-align:center; color:#047857;">${tComp} แห่ง</td>
                        <td style="text-align:center; color:#b45309;">${tInP} แห่ง</td>
                        <td style="text-align:center; color:#6d28d9;">${tProc} แห่ง</td>
                        <td>รวมทั้งสิ้น ${tTarg || 30} สถานีในพื้นที่ กฟก.3</td>
                      </tr>
                    </tfoot>
                  </table>
                `
              });

              const subDetailRows = subList.map(item => {
                const prog = Number(item.displayProgress ?? item.progress) || 0;
                const progLbl = formatItemProgressLabel(item, prog);
                return `
                  <tr>
                    <td style="text-align:center; font-weight:700;">${escapeHtml(String(item.no ?? '-'))}</td>
                    <td><span class="pdf-tag pdf-tag-purple">${escapeHtml(item.project || '-')}</span></td>
                    <td><strong>${escapeHtml(item.name)}</strong></td>
                    <td style="font-family:monospace; font-size:8px;">${escapeHtml(item.wbs || '-')}</td>
                    <td>${escapeHtml(item.contractor || '-')}</td>
                    <td>${escapeHtml(item.contract || '-')}${item.duration && item.duration !== '-' ? `<div class="pdf-muted">${escapeHtml(String(item.duration))} วัน</div>` : ''}</td>
                    <td>${pdfProgressBadge(prog, progLbl)}</td>
                    <td>${escapeHtml(item.supervisor || '-').replace(/\r?\n/g, '<br>')}</td>
                    <td>${cleanMultiline(item.statusText)}</td>
                  </tr>
                `;
              });

              const subDetailTableWrap = (rowsHtml) => `
                <table class="pdf-fixed-table">
                  <colgroup>
                    <col style="width:3.5%;" />
                    <col style="width:10.5%;" />
                    <col style="width:12.5%;" />
                    <col style="width:12%;" />
                    <col style="width:11%;" />
                    <col style="width:9%;" />
                    <col style="width:13.5%;" />
                    <col style="width:9.5%;" />
                    <col style="width:18.5%;" />
                  </colgroup>
                  <thead>
                    <tr>
                      <th>ที่</th>
                      <th>โครงการ</th>
                      <th>สถานีไฟฟ้า</th>
                      <th>รหัส WBS</th>
                      <th>ผู้รับจ้าง / ดำเนินการ</th>
                      <th>สัญญา / ระยะเวลา</th>
                      <th>ความก้าวหน้า</th>
                      <th>ผู้ควบคุมงาน</th>
                      <th>สถานะงานก่อสร้าง / การทดสอบระบบ</th>
                    </tr>
                  </thead>
                  <tbody>${rowsHtml}</tbody>
                </table>
              `;

              // Height-aware split: first substation detail page holds chart + rows that fit safely; rest flow cleanly
              const subSplit = splitFirstPageRows(subDetailRows, 3, 14, 5, 30);
              const firstSubSlice = subSplit.first;
              const restSubSlices = subSplit.rest;
              const totalSubDetailPages = 1 + restSubSlices.length;
              pagePayloads.push({
                sectionBanner: `ส่วนที่ 3: รายละเอียดสถานะงานก่อสร้างสถานีไฟฟ้าที่อยู่ระหว่างดำเนินการ${totalSubDetailPages > 1 ? ` (แผ่นที่ 1/${totalSubDetailPages})` : ''}`,
                bodyHtml: `
                  <div style="margin-bottom:8px;">
                    ${renderChartBox('ผลงานความก้าวหน้าสถานีไฟฟ้าที่อยู่ระหว่างดำเนินการ (%)', chartImgs.subActiveProgress, 145)}
                  </div>
                  ${subDetailTableWrap(firstSubSlice.length ? firstSubSlice.join('') : '<tr><td colspan="9" style="text-align:center;padding:14px;">ไม่มีรายการสถานีไฟฟ้า</td></tr>')}
                `
              });
              restSubSlices.forEach((rowsChunk, rIdx) => {
                pagePayloads.push({
                  sectionBanner: `ส่วนที่ 3: รายละเอียดสถานะงานก่อสร้างสถานีไฟฟ้าที่อยู่ระหว่างดำเนินการ (แผ่นที่ ${rIdx + 2}/${totalSubDetailPages})`,
                  bodyHtml: subDetailTableWrap(rowsChunk.join(''))
                });
              });
            }

            // ==================== SECTION 4: PERMITS TRACKING (งานขออนุญาตก่อสร้าง) ====================
            if (wantSection('tab-permits')) {
              const permitRows = permitList.map(item => {
                const stTone = item.statusGroup === 'approved'
                  ? 'background:#ecfdf5;border:1px solid #6ee7b7;color:#047857;'
                  : (item.statusGroup === 'revising'
                    ? 'background:#fef2f2;border:1px solid #fca5a5;color:#b91c1c;'
                    : 'background:#fffbeb;border:1px solid #fcd34d;color:#b45309;');
                const wtClass = (item.workType || '').includes('สถานี') ? 'pdf-tag-purple' : 'pdf-tag-blue';
                return `
                  <tr>
                    <td style="text-align:center; font-weight:700;">${escapeHtml(String(item.no ?? '-'))}</td>
                    <td style="text-align:center;"><span class="pdf-tag ${wtClass}">${escapeHtml(item.workType || '-')}</span></td>
                    <td><strong>${escapeHtml(item.projectName || '-')}</strong></td>
                    <td>${escapeHtml(item.permitDetail || '-')}</td>
                    <td><strong style="color:#6b21a8;">${escapeHtml(item.authority || '-')}</strong></td>
                    <td>
                      <div style="margin-bottom:3px;"><span style="display:inline-block;font-size:8px;font-weight:700;padding:1px 6px;border-radius:999px;${stTone}">${escapeHtml(item.statusLabel || '-')}</span></div>
                      <div>${cleanMultiline(item.statusText)}</div>
                    </td>
                  </tr>
                `;
              });

              const permitTableWrap = (rowsHtml) => `
                <table class="pdf-fixed-table">
                  <colgroup>
                    <col style="width:4%;" />
                    <col style="width:11%;" />
                    <col style="width:23%;" />
                    <col style="width:16%;" />
                    <col style="width:16%;" />
                    <col style="width:30%;" />
                  </colgroup>
                  <thead>
                    <tr>
                      <th>ที่</th>
                      <th>ประเภทงาน</th>
                      <th>รายชื่องานก่อสร้าง</th>
                      <th>รายละเอียดงานที่ขออนุญาต</th>
                      <th>หน่วยงานเจ้าของพื้นที่</th>
                      <th>สถานะการขออนุญาต</th>
                    </tr>
                  </thead>
                  <tbody>${rowsHtml}</tbody>
                </table>
              `;

              // Height-aware split: first permit page holds charts + rows that fit safely; continuation pages pack cleanly
              const permSplit = splitFirstPageRows(permitRows, 4, 15, 8, 32);
              const firstPermitSlice = permSplit.first;
              const restPermitSlices = permSplit.rest;
              const totalPermitPages = 1 + restPermitSlices.length;

              pagePayloads.push({
                sectionBanner: `ส่วนที่ 4: สถานะงานขออนุญาตก่อสร้างสายส่ง และสถานีไฟฟ้า${totalPermitPages > 1 ? ` (แผ่นที่ 1/${totalPermitPages})` : ''}`,
                bodyHtml: `
                  <div class="pdf-charts-2col" style="margin-bottom:8px;">
                    ${renderChartBox(`สัดส่วนสถานะการขออนุญาต (${permitList.length} งาน)`, chartImgs.permitsStatusDonut, 165)}
                    ${renderChartBox('การขออนุญาตแยกตามหน่วยงานเจ้าของพื้นที่', chartImgs.permitsAuthorityBar, 165)}
                  </div>
                  ${permitTableWrap(firstPermitSlice.length ? firstPermitSlice.join('') : '<tr><td colspan="6" style="text-align:center;padding:14px;">ไม่มีรายการงานขออนุญาตก่อสร้าง</td></tr>')}
                `
              });

              restPermitSlices.forEach((rowsChunk, rIdx) => {
                pagePayloads.push({
                  sectionBanner: `ส่วนที่ 4: สถานะงานขออนุญาตก่อสร้างสายส่ง และสถานีไฟฟ้า (แผ่นที่ ${rIdx + 2}/${totalPermitPages})`,
                  bodyHtml: permitTableWrap(rowsChunk.join(''))
                });
              });
            }

            if (pagePayloads.length === 0) {
              throw new Error('ไม่พบเนื้อหาสำหรับสร้างรายงาน PDF');
            }

            const pdfSheetCss = `
              <style>
                .psctm-a4-page, .psctm-a4-page * {
                  box-sizing: border-box !important;
                  font-family: 'Prompt', 'Sarabun', sans-serif !important;
                  color: #0f172a;
                }
                .psctm-a4-page {
                  position: static !important;
                  width: 100% !important;
                  max-width: 100% !important;
                  background: #ffffff !important;
                  padding: 2px 4px !important;
                  margin: 0 !important;
                  overflow: visible !important;
                }
                .pdf-top-hdr {
                  display: flex !important;
                  justify-content: space-between !important;
                  align-items: center !important;
                  border-bottom: 2px solid #7c3aed !important;
                  padding-bottom: 5px !important;
                  margin-bottom: 7px !important;
                  gap: 10px !important;
                }
                .pdf-brand-left {
                  display: flex !important;
                  align-items: center !important;
                  gap: 8px !important;
                }
                .pdf-pea-logo {
                  background: #7c3aed !important;
                  color: #ffffff !important;
                  font-weight: 800 !important;
                  font-size: 12px !important;
                  padding: 3px 9px !important;
                  border-radius: 4px !important;
                }
                .pdf-brand-title {
                  font-size: 12px !important;
                  font-weight: 700 !important;
                  color: #0f172a !important;
                  line-height: 1.2 !important;
                }
                .pdf-brand-sub {
                  font-size: 8.5px !important;
                  color: #475569 !important;
                }
                .pdf-doc-meta {
                  text-align: right !important;
                  font-size: 8.5px !important;
                  color: #475569 !important;
                  line-height: 1.3 !important;
                }
                .pdf-sec-banner {
                  background: #f1f5f9 !important;
                  border-left: 4px solid #7c3aed !important;
                  padding: 5px 10px !important;
                  margin-bottom: 8px !important;
                  border-radius: 0 4px 4px 0 !important;
                  font-size: 11px !important;
                  font-weight: 700 !important;
                  color: #1e293b !important;
                }
                .pdf-kpi-grid {
                  display: grid !important;
                  grid-template-columns: repeat(3, 1fr) !important;
                  gap: 8px !important;
                  margin-bottom: 10px !important;
                }
                .pdf-kpi-card {
                  border: 1px solid #cbd5e1 !important;
                  background: #f8fafc !important;
                  border-radius: 6px !important;
                  padding: 7px 10px !important;
                }
                .pdf-kpi-lbl { font-size: 9px !important; color: #475569 !important; font-weight: 600 !important; }
                .pdf-kpi-val { font-size: 15px !important; color: #0f172a !important; font-weight: 700 !important; margin: 2px 0 !important; }
                .pdf-kpi-sub { font-size: 8.5px !important; color: #64748b !important; }
                .pdf-charts-2col {
                  display: grid !important;
                  grid-template-columns: 1fr 1fr !important;
                  gap: 10px !important;
                }
                .pdf-chart-box {
                  border: 1px solid #cbd5e1 !important;
                  background: #ffffff !important;
                  border-radius: 6px !important;
                  padding: 7px 10px !important;
                }
                .pdf-chart-title {
                  font-size: 10px !important;
                  font-weight: 700 !important;
                  color: #1e293b !important;
                  margin-bottom: 5px !important;
                }
                .pdf-fixed-table {
                  width: 100% !important;
                  max-width: 100% !important;
                  table-layout: fixed !important;
                  border-collapse: collapse !important;
                  font-size: 8.6px !important;
                  line-height: 1.36 !important;
                  font-variant-numeric: tabular-nums !important;
                }
                .pdf-fixed-table thead {
                  display: table-header-group !important;
                }
                .pdf-fixed-table tr {
                  page-break-inside: avoid !important;
                  break-inside: avoid !important;
                }
                .pdf-fixed-table th,
                .pdf-fixed-table td {
                  border: 1px solid #cbd5e1 !important;
                  padding: 4.5px 5.5px !important;
                  vertical-align: top !important;
                  word-break: break-word !important;
                  overflow-wrap: anywhere !important;
                  white-space: normal !important;
                }
                .pdf-fixed-table th {
                  background: #742C81 !important;
                  font-weight: 600 !important;
                  text-align: center !important;
                  color: #ffffff !important;
                  border-color: rgba(255, 255, 255, 0.22) !important;
                }
                .pdf-fixed-table tbody tr:nth-child(even) {
                  background: #f8fafc !important;
                }
                .pdf-tag {
                  display: inline-block !important;
                  font-size: 7.8px !important;
                  font-weight: 700 !important;
                  padding: 1.5px 6px !important;
                  border-radius: 999px !important;
                }
                .pdf-tag-blue { background: #e0f2fe !important; color: #0369a1 !important; border: 1px solid #bae6fd !important; }
                .pdf-tag-purple { background: #f3e8ff !important; color: #6b21a8 !important; border: 1px solid #d8b4fe !important; }
                .pdf-tag-emerald { background: #d1fae5 !important; color: #047857 !important; border: 1px solid #6ee7b7 !important; }
                .pdf-muted { font-size: 7.8px !important; color: #64748b !important; margin-top: 2px !important; }
                .pdf-page-ftr {
                  display: flex !important;
                  justify-content: space-between !important;
                  align-items: center !important;
                  margin-top: 6px !important;
                  padding-top: 4px !important;
                  border-top: 1px solid #e2e8f0 !important;
                  font-size: 8px !important;
                  color: #64748b !important;
                }
              </style>
            `;

            const totalPages = pagePayloads.length;
            const dateStr = new Date().toISOString().split('T')[0];
            const scopeName = isAll ? 'ฉบับสมบูรณ์' : (tabNameMap[appState.activeTab] || 'หัวข้อปัจจุบัน');
            const docTitle = `รายงานสรุปสถานะงานก่อสร้าง_PSCTM_${scopeName}_${dateStr}`;

            const sheetsHtml = pagePayloads.map((pg, idx) => {
              const pageNum = idx + 1;
              return `
                <div class="psctm-a4-page ${pageNum < totalPages ? 'has-page-break' : ''}" data-page-num="${pageNum}">
                  <div class="psctm-sheet-body">
                    <div class="pdf-top-hdr">
                      <div class="pdf-brand-left">
                        <div class="pdf-pea-logo">PEA</div>
                        <div>
                          <div class="pdf-brand-title" style="font-size:10.5px !important;">แผนกจัดการงานก่อสร้างระบบส่งและสถานีไฟฟ้า กองก่อสร้างระบบไฟฟ้าและงานโยธา ฝ่ายวิศวกรรมและบริการ</div>
                          <div class="pdf-brand-title" style="font-size:10.5px !important; font-weight:600 !important;">การไฟฟ้าส่วนภูมิภาค เขต 3 (ภาคกลาง) จังหวัดนครปฐม</div>
                          <div class="pdf-brand-sub">รายงานสรุปสถานะงานก่อสร้างสายส่ง 115 kV, สถานีไฟฟ้า และการขออนุญาตก่อสร้าง</div>
                        </div>
                      </div>
                      <div class="pdf-doc-meta">
                        <div style="font-weight:700; color:#7c3aed;">ข้อมูล: ${escapeHtml(d.fileName || '-')} (${escapeHtml(typeof window.formatDateTimeBE === 'function' && d.lastUpdated ? window.formatDateTimeBE(d.lastUpdated) : (d.lastUpdated || '-'))})</div>
                        <div>ออกรายงานเมื่อ: ${escapeHtml(nowStr)}</div>
                      </div>
                    </div>
                    <div class="pdf-sec-banner">${escapeHtml(pg.sectionBanner)}</div>
                    <div>${pg.bodyHtml}</div>
                  </div>
                  <div class="pdf-page-ftr">
                    <span>ระบบติดตามสถานะงานก่อสร้างสายส่งและสถานีไฟฟ้า (PSCTM) · กฟก.3</span>
                    <span style="font-weight:700; color:#334155;">หน้า ${pageNum} / ${totalPages}</span>
                  </div>
                </div>
              `;
            }).join('');

            const printDocHtml = `<!DOCTYPE html>
              <html lang="th">
              <head>
                <meta charset="UTF-8">
                <title>${escapeHtml(docTitle)}</title>
                <link href="https://fonts.googleapis.com/css2?family=Prompt:wght@400;500;600;700&family=Sarabun:wght@300;400;500;600;700&display=swap" rel="stylesheet">
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
                ${pdfSheetCss}
                <style>
                  @page {
                    size: A4 landscape;
                    margin: 8mm 10mm;
                  }
                  * { box-sizing: border-box; }
                  body {
                    margin: 0;
                    font-family: 'Sarabun', 'Prompt', sans-serif;
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                  }
                  .psctm-print-bar {
                    position: fixed;
                    top: 0; left: 0; right: 0;
                    background: linear-gradient(135deg, #742C81 0%, #531B5E 100%);
                    color: #ffffff;
                    padding: 10px 22px;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    z-index: 9999;
                    box-shadow: 0 4px 14px rgba(0,0,0,0.22);
                  }
                  .psctm-print-btns { display: flex; gap: 10px; }
                  .psctm-pbtn {
                    padding: 7px 16px;
                    border-radius: 7px;
                    font-family: 'Prompt', sans-serif;
                    font-size: 12.5px;
                    font-weight: 600;
                    cursor: pointer;
                    border: none;
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                  }
                  .psctm-pbtn-main { background: #ffffff; color: #742C81; }
                  .psctm-pbtn-close { background: rgba(255,255,255,0.2); color: #ffffff; border: 1px solid rgba(255,255,255,0.35); }
                  .psctm-a4-page {
                    display: flex !important;
                    flex-direction: column !important;
                    justify-content: space-between !important;
                  }
                  .psctm-sheet-body { flex: 1; }
                  @media screen {
                    body { background: #e2e8f0; padding-top: 56px; }
                    .psctm-sheets-wrap {
                      display: flex;
                      flex-direction: column;
                      align-items: center;
                      gap: 18px;
                      padding: 20px 16px 36px 16px;
                    }
                    .psctm-a4-page {
                      width: 1060px !important;
                      min-height: 735px !important;
                      padding: 14px 16px !important;
                      border-radius: 6px;
                      box-shadow: 0 8px 28px rgba(15, 23, 42, 0.14);
                    }
                  }
                  @media print {
                    .psctm-print-bar { display: none !important; }
                    body { background: #ffffff !important; padding: 0 !important; }
                    .psctm-sheets-wrap { display: block !important; padding: 0 !important; margin: 0 !important; }
                    .psctm-a4-page {
                      width: 100% !important;
                      min-height: 184mm !important;
                      padding: 1mm 2mm !important;
                      box-shadow: none !important;
                      border-radius: 0 !important;
                    }
                    .psctm-a4-page.has-page-break {
                      page-break-after: always !important;
                      break-after: page !important;
                    }
                  }
                </style>
              </head>
              <body>
                <div class="psctm-print-bar">
                  <div>
                    <strong style="font-family:'Prompt',sans-serif;font-size:14.5px;margin-right:8px;">รายงานสรุปสถานะงานก่อสร้าง (PSCTM กฟก.3)</strong>
                    <span style="font-size:12.5px;opacity:0.9;">${escapeHtml(scopeName)} &bull; ${totalPages} หน้า A4 แนวนอน</span>
                  </div>
                  <div class="psctm-print-btns">
                    <button class="psctm-pbtn psctm-pbtn-main" onclick="window.print()">
                      <i class="fa-solid fa-print"></i> พิมพ์ (Print)
                    </button>
                    <button class="psctm-pbtn psctm-pbtn-close" onclick="window.close()">
                      <i class="fa-solid fa-xmark"></i> ปิดหน้าต่าง
                    </button>
                  </div>
                </div>
                <div class="psctm-sheets-wrap">
                  ${sheetsHtml}
                </div>
                <script>
                  (function() {
                    var imgs = Array.prototype.slice.call(document.images || []);
                    var waitImgs = Promise.all(imgs.map(function(im) {
                      if (im.complete && im.naturalWidth > 0) return Promise.resolve();
                      return new Promise(function(res) { im.onload = res; im.onerror = res; setTimeout(res, 2000); });
                    }));
                    var waitFonts = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
                    Promise.all([waitImgs, waitFonts]).then(function() {
                      setTimeout(function() { window.print(); }, 220);
                    });
                  })();
                <\/script>
              </body>
              </html>`;

            if (typeof window.openPctsPrintDocument === 'function') {
              window.openPctsPrintDocument(printDocHtml, `รายงานสรุปสถานะงานก่อสร้าง (PSCTM • ${scopeName})`, printWin);
            } else if (printWin) {
              printWin.document.open();
              printWin.document.write(printDocHtml);
              printWin.document.close();
              printWin.focus();
            } else {
              let frame = document.getElementById('psctmDashboardPrintFrame');
              if (frame && frame.parentNode) frame.parentNode.removeChild(frame);
              frame = document.createElement('iframe');
              frame.id = 'psctmDashboardPrintFrame';
              frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
              document.body.appendChild(frame);
              const doc = frame.contentWindow.document;
              doc.open();
              doc.write(printDocHtml.replace('window.print();', ''));
              doc.close();
              setTimeout(() => {
                try { frame.contentWindow.focus(); frame.contentWindow.print(); } catch (_) { }
              }, 350);
            }
          } catch (err) {
            console.error('PSCTM Print error:', err);
            if (printWin) try { printWin.close(); } catch (_) { }
            alert('เกิดข้อผิดพลาดในการเตรียมหน้าพิมพ์: ' + (err.message || err));
          } finally {
            restorePsctmPrintState();
            window.scrollTo(prevScrollX, prevScrollY);
            if (mainContentEl) mainContentEl.scrollTop = prevMainScrollTop;
          }
        }, 25));
      });
    }

    window.addEventListener('afterprint', () => {
      restorePsctmPrintState();
    });

    // Download latest uploaded Excel button (works locally, on LAN server, and on Vercel Cloud)
    const btnDownloadExcel = document.getElementById('btnDownloadExcel');
    if (btnDownloadExcel) {
      btnDownloadExcel.addEventListener('click', async () => {
        const d = appState.data || {};
        const fileName = d.excelFileName || d.fileName || 'สถานะงานก่อสร้างสายส่งและสถานีไฟฟ้า.xlsx';

        // 1. Prefer Supabase Storage URL (lightweight cloud storage — v8.41+)
        if (d.excelStorageUrl) {
          try {
            const resp = await fetch(d.excelStorageUrl, { cache: 'no-store' });
            if (resp && resp.ok) {
              const blob = await resp.blob();
              const blobUrl = URL.createObjectURL(blob);
              triggerDownload(blobUrl, fileName);
              setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
              showToast(`กำลังดาวน์โหลดไฟล์ Excel ต้นฉบับล่าสุด: "${fileName}"`, 'success');
              return;
            }
          } catch (err) {
            console.warn('Direct fetch of excelStorageUrl failed, opening URL fallback:', err);
          }
          triggerDownload(d.excelStorageUrl, fileName);
          showToast(`กำลังดาวน์โหลดไฟล์ Excel ต้นฉบับล่าสุด: "${fileName}"`, 'success');
          return;
        }

        // 2. Legacy base64 fallback (older snapshots)
        if (d.excelBase64) {
          try {
            const byteChars = window.atob(d.excelBase64);
            const byteNums = new Array(byteChars.length);
            for (let i = 0; i < byteChars.length; i++) {
              byteNums[i] = byteChars.charCodeAt(i);
            }
            const byteArray = new Uint8Array(byteNums);
            const blob = new Blob([byteArray], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            const blobUrl = URL.createObjectURL(blob);
            triggerDownload(blobUrl, fileName);
            setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
            showToast(`กำลังดาวน์โหลดไฟล์ Excel ต้นฉบับล่าสุด: "${fileName}"`, 'success');
            return;
          } catch (err) {
            console.warn('Failed to decode excelBase64, falling back to URL:', err);
          }
        }

        // 3. Fallback to LAN server or static file
        const url = (appState.viewingHistory && window.DashboardStorage)
          ? window.DashboardStorage.historyExcelUrl(appState.viewingHistory)
          : (window.DashboardStorage ? window.DashboardStorage.latestExcelUrl() : 'data/latest_uploaded.xlsx');
        triggerDownload(url, fileName);
        showToast(`กำลังดาวน์โหลดไฟล์ Excel: "${fileName}"`, 'info');
      });
    }

    // Upload & History modal
    const btnCloseUploadHistory = document.getElementById('btnCloseUploadHistoryModal');
    if (btnCloseUploadHistory) {
      btnCloseUploadHistory.addEventListener('click', () => {
        document.getElementById('uploadHistoryModal').classList.remove('active');
      });
    }
    const btnDismissUpload = document.getElementById('btnDismissUploadModal');
    if (btnDismissUpload) {
      btnDismissUpload.addEventListener('click', () => {
        document.getElementById('uploadHistoryModal').classList.remove('active');
      });
    }

    const btnExitHistory = document.getElementById('btnExitHistoryView');
    if (btnExitHistory) {
      btnExitHistory.addEventListener('click', () => reloadLatestData(true));
    }

    // Validation modal close
    const btnCloseModal = document.getElementById('btnCloseValidationModal');
    if (btnCloseModal) {
      btnCloseModal.addEventListener('click', () => {
        document.getElementById('validationModal').classList.remove('active');
      });
    }

    // Detail modal close
    const btnCloseDetail = document.getElementById('btnCloseDetailModal');
    if (btnCloseDetail) {
      btnCloseDetail.addEventListener('click', () => {
        document.getElementById('detailModal').classList.remove('active');
      });
    }

    // Station list modal close
    const btnCloseStationList = document.getElementById('btnCloseStationListModal');
    if (btnCloseStationList) {
      btnCloseStationList.addEventListener('click', () => {
        document.getElementById('stationListModal').classList.remove('active');
      });
    }

    // View all 30 stations button
    const btnViewAllSub = document.getElementById('btnViewAllSubstations');
    if (btnViewAllSub) {
      btnViewAllSub.addEventListener('click', () => {
        window.openStationModal('all', 'all');
      });
    }

    // Station modal live search
    const stationSearch = document.getElementById('stationModalSearch');
    if (stationSearch) {
      stationSearch.addEventListener('input', (e) => {
        stationModalFilter.search = e.target.value;
        renderStationModal();
      });
    }

    // Click outside modal to close
    window.addEventListener('click', (e) => {
      const uploadModal = document.getElementById('uploadHistoryModal');
      if (uploadModal && e.target === uploadModal) {
        uploadModal.classList.remove('active');
      }
      const stationModal = document.getElementById('stationListModal');
      if (stationModal && e.target === stationModal) {
        stationModal.classList.remove('active');
      }
      const detailModal = document.getElementById('detailModal');
      if (detailModal && e.target === detailModal) {
        detailModal.classList.remove('active');
      }
      const valModal = document.getElementById('validationModal');
      if (valModal && e.target === valModal) {
        valModal.classList.remove('active');
      }
      const printModal = document.getElementById('printOptionsModal');
      if (printModal && e.target === printModal) {
        printModal.classList.remove('active');
      }
    });

    // Press Escape to close any open modal
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
      }
    });
  }

  function processUploadedFile(file) {
    if (!canUploadExcel()) {
      showValidationErrors(['เฉพาะผู้ใช้สิทธิ์ Editor หรือ Admin เท่านั้นที่สามารถอัปโหลดไฟล์ Excel ได้']);
      return;
    }

    const validExtensions = ['.xlsx', '.xls'];
    const fileName = file.name.toLowerCase();
    const isExcel = validExtensions.some(ext => fileName.endsWith(ext));

    if (!isExcel) {
      showValidationErrors(['ไฟล์ที่เลือกไม่ใช่นามสกุล .xlsx หรือ .xls โปรดเลือกไฟล์ Excel เท่านั้น']);
      return;
    }

    const reader = new FileReader();
    reader.onload = async function (e) {
      try {
        if (typeof window.ensureXLSX === 'function') {
          await window.ensureXLSX();
        }
        if (typeof window.ensurePsctmDefaultData === 'function' && !window.DEFAULT_DASHBOARD_DATA) {
          await window.ensurePsctmDefaultData().catch(() => { });
        }
        const data = new Uint8Array(e.target.result);
        // cellStyles + sheetStubs are required to read Gantt bar colors from empty colored cells
        const workbook = XLSX.read(data, { type: 'array', cellStyles: true, sheetStubs: true });

        // 1. Strict Validation
        const validation = ExcelValidator.validateWorkbook(workbook);

        if (!validation.isValid) {
          showValidationErrors(validation.errors);
          showToast('ไม่สามารถอัปโหลดได้: รูปแบบไฟล์ไม่ถูกต้อง', 'error');
          return;
        }

        // 2. Parse Workbook
        const parsedData = ExcelParser.parseWorkbook(workbook, validation.matchedSheets, file.name);
        ensureGanttBaseline(parsedData);
        parsedData.isCustomUpload = true;

        parsedData.excelFileName = file.name;
        parsedData.excelFileSize = file.size;

        // 2.5 Smart Merge Confirmation Guard (protects web-edited status, SLA dates & PDF attachments)
        let importMode = 'replace';
        let finalData = parsedData;
        if (window.PCTSConstructionManager && typeof window.PCTSConstructionManager.confirmExcelImport === 'function') {
          const choice = await window.PCTSConstructionManager.confirmExcelImport(appState.data, parsedData, file.name);
          if (choice === 'cancel') {
            showToast('ยกเลิกการนำเข้าไฟล์ Excel แล้ว', 'info');
            return;
          }
          importMode = choice;
          if (choice === 'merge') {
            finalData = window.PCTSConstructionManager.applySmartMerge(appState.data, parsedData);
          }
        }

        // Upload original Excel binary to Supabase Storage (report-attachments/dashboard-excel/) instead of embedding base64 in JSON
        let uploadedExcelUrl = null;
        if (window.DashboardStorage && typeof window.DashboardStorage.uploadExcelToStorage === 'function') {
          uploadedExcelUrl = await window.DashboardStorage.uploadExcelToStorage(file);
        }
        if (uploadedExcelUrl) {
          finalData.excelStorageUrl = uploadedExcelUrl;
          delete finalData.excelBase64;
        } else if (data.length <= 2 * 1024 * 1024) {
          // Offline / non-Storage fallback for small files only
          try {
            let binaryStr = '';
            const chunk = 8192;
            for (let i = 0; i < data.length; i += chunk) {
              binaryStr += String.fromCharCode.apply(null, data.subarray(i, i + chunk));
            }
            finalData.excelBase64 = window.btoa(binaryStr);
          } catch (b64Err) {
            console.warn('Failed to encode Excel fallback base64:', b64Err);
          }
        }

        appState.data = finalData;

        // 3. Persist to Storage (Supabase Cloud + Server + Local)
        let saveResult = null;
        if (window.DashboardStorage) {
          const uploadedBy = (localStorage.getItem('pea_dashboard_uploader') || '').trim();
          saveResult = await window.DashboardStorage.saveLatestData(finalData, file, uploadedBy);
          finalData.savedAt = saveResult.savedAt;
          finalData.uploadedBy = uploadedBy;
          if (saveResult.supabaseSaved) {
            finalData.uploadId = saveResult.id;
            finalData._storageSource = 'supabase';
          } else if (saveResult.serverSaved) {
            finalData.uploadId = saveResult.id;
            finalData._storageSource = 'server';
          } else {
            finalData._localOnly = true;
            finalData._storageSource = 'local';
          }
        }

        setHistoryView(null);
        document.getElementById('networkUpdateBanner').style.display = 'none';
        renderAll();

        if (window.PCTSAuditLog && typeof window.PCTSAuditLog.record === 'function') {
          const modeTxt = importMode === 'merge' ? 'ผสานอัจฉริยะ Smart Merge' : 'แทนที่ทั้งหมด Replace All';
          window.PCTSAuditLog.record({
            module: 'excel',
            action: 'upload',
            targetName: file.name,
            summary: `อัปโหลดไฟล์ Excel แดชบอร์ด [${modeTxt}] (${(finalData.transmissionLines || []).length} สายส่ง, ${(finalData.substationsDetail || []).length} สถานี, ${(finalData.permits || []).length} ขออนุญาต)`,
            afterVal: (saveResult && saveResult.supabaseSaved) ? 'ซิงค์ Supabase Cloud สำเร็จ' : 'บันทึกข้อมูลในเครื่อง'
          });
        }

        const serverMode = window.DashboardStorage ? await window.DashboardStorage.isServerMode() : false;
        await renderUploadHistory(serverMode);

        const uploadModal = document.getElementById('uploadHistoryModal');
        if (uploadModal) uploadModal.classList.add('active');

        const isSupabase = saveResult && saveResult.supabaseSaved;
        if (isSupabase) {
          showToast(`ซิงค์ข้อมูลลง Supabase Cloud เรียบร้อยแล้ว! ทุกคนเห็นข้อมูลตรงกันทันที`, 'success');
        } else if (saveResult && saveResult.serverSaved) {
          showToast(`อัปโหลดไฟล์ "${file.name}" สำเร็จ`, 'success');
        } else {
          showToast(`อัปโหลดไฟล์ "${file.name}" สำเร็จ (แสดงผลเฉพาะเครื่องนี้)`, 'success');
        }
      } catch (err) {
        console.error('Error processing Excel file:', err);
        showValidationErrors(['เกิดข้อผิดพลาดในการอ่านไฟล์: ' + err.message]);
        showToast('เกิดข้อผิดพลาดในการอ่านไฟล์', 'error');
      }
    };
    reader.readAsArrayBuffer(file);
  }

  function showValidationErrors(errors) {
    const modal = document.getElementById('validationModal');
    const errorList = document.getElementById('validationErrorList');
    if (!modal || !errorList) return;

    errorList.innerHTML = errors.map(err => `
      <li class="validation-error-item">
        <i data-lucide="x-circle" style="width: 18px; height: 18px; flex-shrink: 0;"></i>
        <span>${err}</span>
      </li>
    `).join('');

    lucide.createIcons({ root: errorList });
    modal.classList.add('active');
  }

  // ------------------------------------------------------------------
  // Year Filtering & Dynamic Multi-Year Helpers (2568 / 2569 / 2570+)
  // ------------------------------------------------------------------
  function getTransmissionYearContext(selectedYear, transList) {
    const currentYear = new Date().getFullYear() + 543;
    if (selectedYear && selectedYear !== 'all') {
      const yr = parseInt(selectedYear, 10);
      if (!isNaN(yr)) {
        return {
          mode: 'year',
          year: yr,
          prevYear: yr - 1,
          shortYr: String(yr % 100).padStart(2, '0'),
          shortPrevYr: String((yr - 1) % 100).padStart(2, '0')
        };
      }
    }
    let latestYr = 0;
    (transList || []).forEach(item => {
      if (!item) return;
      if (item.reportYear && Number(item.reportYear) > latestYr) latestYr = Number(item.reportYear);
      Object.keys(item).forEach(k => {
        const m = k.match(/^monthly(25\d{2})$/);
        if (m && item[k] && Object.values(item[k]).some(v => Number(v) > 0)) {
          const y = parseInt(m[1], 10);
          if (y > latestYr) latestYr = y;
        }
      });
    });
    const yr = latestYr || currentYear;
    return {
      mode: 'all',
      year: yr,
      prevYear: yr - 1,
      shortYr: String(yr % 100).padStart(2, '0'),
      shortPrevYr: String((yr - 1) % 100).padStart(2, '0')
    };
  }

  function getMonthlyDataForYear(item, selectedYear) {
    if (!item) return {};
    if (selectedYear && selectedYear !== 'all') {
      const key = `monthly${selectedYear}`;
      // Return only the exact selected year's monthly data (never bleed 2569 monthly data into 2570+)
      return (item[key] && typeof item[key] === 'object') ? item[key] : {};
    }
    const monthlyKeys = Object.keys(item)
      .filter(k => /^monthly25\d{2}$/.test(k) && item[k] && typeof item[k] === 'object')
      .sort((a, b) => parseInt(b.replace('monthly', ''), 10) - parseInt(a.replace('monthly', ''), 10));
    for (const k of monthlyKeys) {
      if (Object.values(item[k]).some(v => Number(v) > 0)) return item[k];
    }
    return monthlyKeys.length > 0 ? item[monthlyKeys[0]] : {};
  }

  function getCarryOverProgressForYear(item, selectedYear) {
    if (!item) return 0;
    if (!selectedYear || selectedYear === 'all') {
      if (item.prevYear && item[`progress${item.prevYear}`] !== undefined) {
        return Number(item[`progress${item.prevYear}`]) || 0;
      }
      const progKeys = Object.keys(item)
        .filter(k => /^progress25\d{2}$/.test(k))
        .sort((a, b) => parseInt(a.replace('progress', ''), 10) - parseInt(b.replace('progress', ''), 10));
      if (progKeys.length > 0) return Number(item[progKeys[0]]) || 0;
      return Number(item.progress2568) || 0;
    }

    const yr = parseInt(selectedYear, 10);
    if (isNaN(yr)) return Number(item.progress2568) || 0;
    const prevYr = yr - 1;

    // 1. Explicit previous-year carry-over field (e.g. progress2569 when viewing 2570, progress2568 when viewing 2569)
    if (item[`progress${prevYr}`] !== undefined && item[`progress${prevYr}`] !== null) {
      return Number(item[`progress${prevYr}`]) || 0;
    }

    // 2. Compute end-of-previous-year cumulative carry-over when viewing a newer year (e.g. 2570) before its Excel is uploaded
    const monthlyCurr = item[`monthly${yr}`];
    const hasCurrMonthly = monthlyCurr && Object.values(monthlyCurr).some(v => Number(v) > 0);
    const monthlyPrev = item[`monthly${prevYr}`];
    if (monthlyPrev && typeof monthlyPrev === 'object') {
      const basePrev = getCarryOverProgressForYear(item, String(prevYr));
      const sumPrev = Object.values(monthlyPrev).reduce((acc, v) => acc + (Number(v) || 0), 0);
      const computed = Math.min(100, Math.round((basePrev + sumPrev) * 100) / 100);
      if (!hasCurrMonthly) {
        const curTotal = Number(item.displayProgress ?? item.totalProgress) || 0;
        if (curTotal > computed) return Math.min(100, Math.round(curTotal * 100) / 100);
      }
      return computed;
    }

    // 3. Carry over latest total progress for years beyond the item's recorded reportYear
    if (!hasCurrMonthly && yr > (Number(item.reportYear) || 2569)) {
      const curTotal = Number(item.displayProgress ?? item.totalProgress) || 0;
      return Math.min(100, Math.round(curTotal * 100) / 100);
    }

    return 0;
  }

  function getActiveGanttYearLabel() {
    if (appState.selectedYear && appState.selectedYear !== 'all') {
      return `ปี ${appState.selectedYear}`;
    }
    return `ปี ${new Date().getFullYear() + 543}`;
  }

  function extractThaiYearsFromText(str) {
    if (!str) return [];
    // ตัดเลขที่หนังสือราชการ เช่น "คค 06143/60/2579" ออกก่อน เพื่อไม่ให้เข้าใจผิดว่าเป็นปี พ.ศ.
    const cleaned = String(str).replace(/\b\d{2,}\/[0-9()-]+\/\d+\b/g, ' ');
    const matches = cleaned.match(/\b25[6-9]\d\b/g);
    return matches ? matches.map(m => parseInt(m, 10)) : [];
  }

  function extractAllYearsFromData(d) {
    const currentYear = new Date().getFullYear() + 543;
    const nextYear = currentYear + 1;
    const yearsSet = new Set([nextYear, currentYear]);

    const addValidYear = (val) => {
      const y = parseInt(val, 10);
      // แสดงเฉพาะปีเก่าที่มีข้อมูล, ปีปัจจุบัน และปีถัดไป (ไม่เกิน nextYear และไม่เอาปีอนาคตไกลเช่น 2579)
      if (!isNaN(y) && y >= 2560 && y <= nextYear) {
        yearsSet.add(y);
      }
    };

    if (d && d.transmissionLines) {
      d.transmissionLines.forEach(t => {
        if (t.reportYear) addValidYear(t.reportYear);
        if (Array.isArray(t._liveActiveYears)) t._liveActiveYears.forEach(y => addValidYear(y));
        Object.keys(t).forEach(k => {
          const mMonth = k.match(/^monthly(25\d{2})$/);
          if (mMonth && t[k]) addValidYear(mMonth[1]);
          const mProg = k.match(/^progress(25\d{2})$/);
          if (mProg && Number(t[k]) > 0) addValidYear(mProg[1]);
        });
        const text = (t.remarks || '') + ' ' + (t.project || '');
        extractThaiYearsFromText(text).forEach(y => addValidYear(y));
      });
    }

    if (d && d.substationsDetail) {
      d.substationsDetail.forEach(s => {
        if (Array.isArray(s._liveActiveYears)) s._liveActiveYears.forEach(y => addValidYear(y));
        const text = (s.contract || '') + ' ' + (s.statusText || '') + ' ' + (s.project || '') + ' ' + (s.wbs || '');
        extractThaiYearsFromText(text).forEach(y => addValidYear(y));

        const dMatches = (s.contract || '').match(/\b(\d{1,2})\/(\d{1,2})\/(\d{2})\b/g);
        if (dMatches) {
          if (dMatches.length >= 2) {
            const startY2 = parseInt(dMatches[0].split('/')[2], 10);
            const endY2 = parseInt(dMatches[1].split('/')[2], 10);
            if (startY2 >= 60 && endY2 >= startY2 && endY2 <= 99) {
              for (let y = 2500 + startY2; y <= 2500 + endY2; y++) addValidYear(y);
            }
          } else {
            dMatches.forEach(dm => {
              const y2 = parseInt(dm.split('/')[2], 10);
              if (y2 >= 60 && y2 <= 99) addValidYear(2500 + y2);
            });
          }
        }

        const wbsYrMatch = (s.wbs || '').match(/(?:^|-)([6-9]\d)-/);
        if (wbsYrMatch) {
          addValidYear(2500 + parseInt(wbsYrMatch[1], 10));
        }
      });
    }

    if (d && d.permits) {
      d.permits.forEach(p => {
        const text = (p.statusText || '') + ' ' + (p.permitDetail || '') + ' ' + (p.projectName || '');
        extractThaiYearsFromText(text).forEach(y => addValidYear(y));
      });
    }

    // รวมปีจากรายการโครงการหลัก (ถ้ามี) เพื่อให้ตัวเลือกทั้ง 2 หน้าตรงกันเสมอ
    if (typeof window.getProjectActiveYears === 'function') {
      const projList = (window.projects && window.projects.length > 0) ? window.projects : (window.defaultProjects || []);
      projList.forEach(p => {
        const pYears = window.getProjectActiveYears(p);
        if (Array.isArray(pYears)) pYears.forEach(y => addValidYear(y));
      });
    }

    return Array.from(yearsSet).filter(y => y >= 2560 && y <= nextYear && y !== 2579).sort((a, b) => b - a);
  }

  window.extractPsctmYears = function () {
    const currentYear = new Date().getFullYear() + 543;
    if (!appState.data) return [currentYear + 1, currentYear];
    return extractAllYearsFromData(appState.data);
  };

  function populatePsctmYearOptions() {
    const select = document.getElementById('psctmYearSelect');
    if (!select || !appState.data) return;

    const years = extractAllYearsFromData(appState.data);
    const currentYear = new Date().getFullYear() + 543;
    const nextYear = currentYear + 1;

    let html = '';
    years.forEach(yr => {
      let label = `ปี ${yr}`;
      if (yr === currentYear) label = `ปี ${yr} (ปีปัจจุบัน)`;
      else if (yr === nextYear) label = `ปี ${yr} (ปีถัดไป)`;
      html += `<option value="${yr}">${label}</option>`;
    });
    html += `<option value="all">ทุกปีโครงการ (ทั้งหมด)</option>`;
    select.innerHTML = html;

    const activeYear = appState.selectedYear || currentYear.toString();
    if (activeYear === 'all' || years.includes(parseInt(activeYear, 10))) {
      select.value = activeYear;
      appState.selectedYear = activeYear;
    } else {
      select.value = currentYear.toString();
      appState.selectedYear = currentYear.toString();
    }
  }

  window.onPsctmYearChange = function (yearVal, syncOther = true) {
    const currentYear = new Date().getFullYear() + 543;
    if (!yearVal) yearVal = currentYear.toString();

    appState.selectedYear = yearVal;

    const select = document.getElementById('psctmYearSelect');
    if (select && select.value !== yearVal) {
      select.value = yearVal;
    }

    if (syncOther) {
      window.currentYearFilter = yearVal;
      if (typeof window.renderDashboardYearOptions === 'function') {
        window.renderDashboardYearOptions();
      }
      const otherSelect = document.getElementById('dashboardYearSelect');
      if (otherSelect && otherSelect.value !== yearVal) {
        otherSelect.value = yearVal;
      }
      const badge = document.getElementById('titleYearBadge');
      if (badge) {
        badge.innerText = yearVal === 'all' ? 'ทุกปีโครงการ (ทั้งหมด)' : `ปี ${yearVal}`;
      }
      if (typeof window.renderTables === 'function') {
        window.renderTables();
      }
      if (window.CLSDClosing && typeof window.CLSDClosing.setYearFilter === 'function') {
        window.CLSDClosing.setYearFilter(yearVal, false);
      }
      if (window.EmployeeWork && typeof window.EmployeeWork.setYear === 'function') {
        window.EmployeeWork.setYear(yearVal, false);
      }
    }

    renderAll();
  };

  // ------------------------------------------------------------------
  // Live Construction Progress Sync Engine (PCTS Projects <-> PSCTM Dashboard)
  // ------------------------------------------------------------------
  const _normFacilityCache = new Map();
  function normalizeFacilityKey(str) {
    const key = String(str || '');
    if (!key) return '';
    let cached = _normFacilityCache.get(key);
    if (cached !== undefined) return cached;
    cached = key
      .toLowerCase()
      .replace(/งานก่อสร้างปรับปรุง|งานก่อสร้างระบบสายส่ง\s*115\s*(?:kv|เควี)|งานก่อสร้างสายส่ง\s*115\s*(?:kv|เควี)|งานก่อสร้างสถานีไฟฟ้า|งานก่อสร้าง/gi, '')
      .replace(/สถานีไฟฟ้าแรงสูง|สถานีไฟฟ้าย่อย|สถานีไฟฟ้า|สถานีไฟฟ้|สฟฟ\.?|สฟ\.?/gi, '')
      .replace(/สค\.?/g, 'สมุทรสาคร')
      .replace(/นฐ\.?/g, 'นครปฐม')
      .replace(/กจ\.?/g, 'กาญจนบุรี')
      .replace(/รบ\.?/g, 'ราชบุรี')
      .replace(/สส\.?/g, 'สมุทรสงคราม')
      .replace(/สพ\.?/g, 'สุพรรณบุรี')
      .replace(/พบ\.?/g, 'เพชรบุรี')
      .replace(/ปข\.?/g, 'ประจวบคีรีขันธ์')
      .replace(/\(\s*ชั่วคราว\s*\)|\(\s*ช\.?\s*\)|\[\s*ชั่วคราว\s*\]|ชั่วคราว/gi, '__temp__')
      .replace(/\(\s*renovate\s*\)|renovate/gi, 'renovate')
      .replace(/[\s\-–—_.,/\\\[\]\(\)\{\}:]+/g, '')
      .replace(/__temp__/g, '(ช)')
      .trim();
    if (_normFacilityCache.size > 4000) _normFacilityCache.clear();
    _normFacilityCache.set(key, cached);
    return cached;
  }

  function classifyPctsProjectCategory(p) {
    if (!p) return 'other';
    let rawWt = String(p.workType || p.work_type || '').trim();
    if (!rawWt && p.details) {
      const mWt = String(p.details).match(/\[WORKTYPE:(.*?)\]/);
      if (mWt && mWt[1]) rawWt = mWt[1].trim();
    }
    if (!rawWt && typeof window.inferProjectWorkType === 'function') {
      rawWt = String(window.inferProjectWorkType(p) || '').trim();
    }
    const rawName = String(p.name || '').toLowerCase();
    if (rawWt === 'งานก่อสร้างระบบสายส่ง 115 kV' || /สายส่ง|tap\s*line|cut\s*&\s*turn|เชื่อมโยงสายส่ง|เพิ่มจุดจ่ายไฟ/.test(rawName)) {
      return 'transmission';
    }
    if (rawWt === 'งานติดตั้งอุปกรณ์ป้องกัน 115 kV' || /อุปกรณ์ป้องกัน|\blbs\b|\brelay\b/.test(rawName)) {
      return 'other';
    }
    if (rawWt === 'งานสถานีไฟฟ้าถาวร' || rawWt === 'สถานีไฟฟ้าชั่วคราว' || /สถานีไฟฟ้า|สฟ\.|renovate|ชั่วคราว/.test(rawName)) {
      return 'substation';
    }
    return 'other';
  }

  function computeLiveProjectActual(p) {
    if (!p) return { hasData: false, pctNum: 0, pctText: '0' };
    const tasks = Array.isArray(p.tasks) ? p.tasks : [];
    const isDone = p.status === 'แล้วเสร็จ';
    if (!isDone && tasks.length === 0) {
      return { hasData: false, pctNum: 0, pctText: '0' };
    }
    let rawActual = 0;
    if (isDone) {
      rawActual = 100;
    } else if (typeof window.calculateProjectProgress === 'function') {
      const res = window.calculateProjectProgress(p);
      rawActual = parseFloat(res && res.actual) || 0;
    } else {
      let totalWeight = 0;
      let totalActualWeighted = 0;
      tasks.forEach(t => {
        const w = parseFloat(t.weight) || 0;
        totalWeight += w;
        totalActualWeighted += ((parseFloat(t.actual) || 0) * w) / 100;
      });
      if (totalWeight === 0) return { hasData: false, pctNum: 0, pctText: '0' };
      rawActual = (totalActualWeighted / totalWeight) * 100;
    }
    rawActual = Math.max(0, Math.min(100, rawActual));
    const pctNum = Math.round(rawActual * 100) / 100;
    const pctText = pctNum >= 100 ? '100' : rawActual.toFixed(2);
    return { hasData: true, pctNum, pctText };
  }

  function getLivePctsProjectsList(overrideList) {
    if (Array.isArray(overrideList) && overrideList.length > 0) return overrideList;
    if (Array.isArray(window.projects) && window.projects.length > 0) return window.projects;
    if (Array.isArray(appState._liveProjectsFallback) && appState._liveProjectsFallback.length > 0) {
      return appState._liveProjectsFallback;
    }
    try {
      const cached = JSON.parse(localStorage.getItem('pcts_projects_cache') || '[]');
      if (Array.isArray(cached) && cached.length > 0) return cached;
    } catch (_) { /* ignore */ }
    return [];
  }

  async function fetchLivePctsProjectsDirect() {
    const sb = window.db || (window.DashboardStorage && window.DashboardStorage.getSupabase ? window.DashboardStorage.getSupabase() : null);
    if (!sb) return null;
    const LIGHT_COLS = 'id,name,work_type,project_year,type,status,tasks,details,contractor,supervisor,committee,committee1,committee2,committee3,duration,start_date,end_date,updated_at';
    const FALLBACK_COLS = 'id,name,status,tasks,details,contractor,duration,start_date,end_date';
    try {
      let res = await Promise.race([
        sb.from('projects').select(LIGHT_COLS).order('id', { ascending: true }),
        new Promise(resolve => setTimeout(() => resolve({ data: null, _timeout: true }), 8000))
      ]);
      if (res && res.error && !res._timeout) {
        res = await Promise.race([
          sb.from('projects').select(FALLBACK_COLS).order('id', { ascending: true }),
          new Promise(resolve => setTimeout(() => resolve({ data: null, _timeout: true }), 8000))
        ]);
      }
      if (res && Array.isArray(res.data) && res.data.length > 0) {
        return res.data.map(row => {
          const det = String(row.details || '');
          const tag = (k) => {
            const m = det.match(new RegExp(`\\[${k}:(.*?)\\]`));
            return m && m[1] !== undefined ? m[1].trim() : '';
          };
          const dsyncVal = tag('DSYNC');
          const kmTag = tag('KM');
          return {
            ...row,
            workType: row.work_type || tag('WORKTYPE') || '',
            projectYear: row.project_year || tag('YEAR') || '',
            type: row.type || tag('TYPE') || 'จ้างเหมา',
            supervisor: row.supervisor || tag('SUP') || '',
            committee: row.committee || tag('COM') || '',
            committee1: row.committee1 || tag('COM1') || '',
            committee2: row.committee2 || tag('COM2') || '',
            committee3: row.committee3 || tag('COM3') || '',
            lineRoute: row.line_route || null,
            wbs: row.wbs || tag('WBS') || '',
            dashboardProgram: tag('PROG') || '',
            circuitKm: kmTag !== '' && !isNaN(parseFloat(kmTag)) ? parseFloat(kmTag) : null,
            syncToDashboard: dsyncVal === '0' ? false : true,
            updatedAt: row.updated_at || null
          };
        });
      }
    } catch (_) { /* ignore */ }
    return null;
  }

  function buildProjectsRemoteFingerprint(rows) {
    if (!Array.isArray(rows)) return '';
    return rows.map(r => {
      const tasksArr = Array.isArray(r.tasks) ? r.tasks : [];
      let tw = 0, ta = 0;
      tasksArr.forEach(t => {
        const w = parseFloat(t?.weight) || 0;
        tw += w;
        ta += ((parseFloat(t?.actual) || 0) * w) / 100;
      });
      const pctSig = tw > 0 ? ((ta / tw) * 100).toFixed(2) : `n${tasksArr.length}`;
      return `${r.id}:${r.status || ''}:${pctSig}:${r.updated_at || r.updatedAt || ''}`;
    }).join('|');
  }

  function findMatchingPctsProject(itemOrName, expectedCategory, projListOverride) {
    const list = getLivePctsProjectsList(projListOverride);
    if (!list.length || !itemOrName) return null;

    const itemName = typeof itemOrName === 'string' ? itemOrName : (itemOrName.name || '');
    const itemWbs = (typeof itemOrName === 'object' && itemOrName.wbs && itemOrName.wbs !== '-') ? String(itemOrName.wbs).trim() : '';
    const normItem = normalizeFacilityKey(itemName);
    if (!normItem && !itemWbs) return null;

    const inferredCat = expectedCategory || (/สายส่ง|tap\s*line|cut\s*&\s*turn|เชื่อมโยงสายส่ง|เพิ่มจุดจ่ายไฟ/i.test(itemName) ? 'transmission' : 'substation');
    const candidates = list.filter(p => classifyPctsProjectCategory(p) === inferredCat);

    // 1. Exact WBS match
    if (itemWbs) {
      const byWbs = candidates.find(p =>
        p.wbs === itemWbs ||
        String(p.details || '').includes(itemWbs) ||
        String(p.name || '').includes(itemWbs)
      );
      if (byWbs) return byWbs;
    }

    // 2. Exact normalized facility key match (e.g., สมุทรสาคร18(ช), กาญจนบุรี5(ช), ท่าทราย1renovate)
    if (normItem) {
      const byExactKey = candidates.find(p => normalizeFacilityKey(p.name) === normItem);
      if (byExactKey) return byExactKey;
    }

    // 3. Category-safe high-specificity match for long transmission line names or station names with location suffixes
    if (inferredCat === 'transmission' && normItem.length >= 12) {
      const byLineContain = candidates.find(p => {
        const np = normalizeFacilityKey(p.name);
        return np.length >= 12 && (normItem.includes(np) || np.includes(normItem));
      });
      if (byLineContain) return byLineContain;
    } else if (inferredCat === 'substation' && normItem.length >= 4) {
      const itemNumMatch = normItem.match(/^([^\d(]+)(\d+)(\(ช\)|renovate)?$/);
      if (itemNumMatch) {
        const [, baseA, numA, sufA] = itemNumMatch;
        const byStationToken = candidates.find(p => {
          const np = normalizeFacilityKey(p.name);
          const pMatch = np.match(/^([^\d(]+)(\d+)(\(ช\)|renovate)?/);
          if (!pMatch) return false;
          const [, baseB, numB, sufB] = pMatch;
          return baseA === baseB && numA === numB && (sufA || '') === (sufB || '');
        });
        if (byStationToken) return byStationToken;
      }
    }

    return null;
  }
  window.findMatchingPctsProject = findMatchingPctsProject;

  function extractLiveProjectUpdatedAt(proj) {
    if (!proj) return '';
    const candidates = [proj.updated_at, proj.updatedAt, proj.last_updated, proj.lastUpdated];
    if (Array.isArray(proj.tasks)) {
      proj.tasks.forEach(t => {
        if (t && (t.updated_at || t.updatedAt)) candidates.push(t.updated_at || t.updatedAt);
      });
    }
    let bestMs = 0;
    let bestRaw = '';
    candidates.forEach(c => {
      if (!c) return;
      const ms = Date.parse(c);
      if (!isNaN(ms) && ms > bestMs) {
        bestMs = ms;
        bestRaw = String(c);
      }
    });
    return bestRaw;
  }

  function formatShortSyncTime(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    const now = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    if (d.toDateString() === now.toDateString()) {
      return `${hh}:${mm}`;
    }
    const day = String(d.getDate()).padStart(2, '0');
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const yr = d.getFullYear() + 543;
    return `${day}/${mo}/${yr} ${hh}:${mm}`;
  }

  function getClsdSummarySafe() {
    if (window.CLSDClosing && typeof window.CLSDClosing.getProjectsSummary === 'function') {
      try {
        return window.CLSDClosing.getProjectsSummary();
      } catch (_) { }
    }
    return { total: 0, closedCount: 0, pendingCount: 0, projects: [] };
  }

  const _normClsdFacilityCache = new Map();
  function normalizeClsdFacilityKey(name) {
    if (!name) return '';
    const key = String(name);
    let cached = _normClsdFacilityCache.get(key);
    if (cached !== undefined) return cached;
    cached = key
      .replace(/\(\s*ชั่วคราว\s*\)|\(\s*ช\s*\)|ชั่วคราว/gi, '(ช)')
      .replace(/งานก่อสร้างระบบไฟฟ้าภายใน|งานติดตั้งอุปกรณ์|งานก่อสร้าง|สถานีไฟฟ้า|สฟฟ\.?|สฟ\.?/gi, '')
      .replace(/สค\.?/g, 'สมุทรสาคร')
      .replace(/นฐ\.?/g, 'นครปฐม')
      .replace(/กจ\.?/g, 'กาญจนบุรี')
      .replace(/รบ\.?/g, 'ราชบุรี')
      .replace(/สส\.?/g, 'สมุทรสงคราม')
      .replace(/สพ\.?/g, 'สุพรรณบุรี')
      .replace(/พบ\.?/g, 'เพชรบุรี')
      .replace(/ปข\.?/g, 'ประจวบคีรีขันธ์')
      .replace(/อน\.?/g, 'อ้อมน้อย')
      .replace(/ทท\.?/g, 'ท่าทราย')
      .replace(/กพ\.?/g, 'กำแพงแสน')
      .replace(/\s+/g, '')
      .replace(/\(\(ช\)\)/g, '(ช)')
      .toLowerCase();
    if (_normClsdFacilityCache.size > 4000) _normClsdFacilityCache.clear();
    _normClsdFacilityCache.set(key, cached);
    return cached;
  }

  function getWbsParentPrefix(wbs) {
    if (!wbs || wbs === '-') return '';
    const clean = String(wbs).trim().toUpperCase();
    const parts = clean.split('.');
    if (parts.length >= 3) {
      return parts.slice(0, -1).join('.');
    }
    return clean;
  }

  function classifyClsdCategory(clsdProj) {
    const n = String((clsdProj && clsdProj.name) || '');
    if (/สายส่ง|tap\s*line|cut\s*&\s*turn|เชื่อมโยงสายส่ง|เพิ่มจุดจ่ายไฟ/i.test(n)) {
      return 'transmission';
    }
    return 'substation';
  }

  function findMatchingClsdProject(item, expectedCategory) {
    if (!item) return null;
    const summary = getClsdSummarySafe();
    if (!summary.projects || !summary.projects.length) return null;

    const itemName = typeof item === 'string' ? item : (item.name || '');
    const inferredCat = expectedCategory || (/สายส่ง|tap\s*line|cut\s*&\s*turn|เชื่อมโยงสายส่ง|เพิ่มจุดจ่ายไฟ/i.test(itemName) ? 'transmission' : 'substation');
    const candidates = summary.projects.filter(p => classifyClsdCategory(p) === inferredCat);
    if (!candidates.length) return null;

    const itemWbs = (item.wbs && item.wbs !== '-') ? String(item.wbs).trim().toUpperCase() : '';
    const itemWbsPrefix = getWbsParentPrefix(itemWbs);
    const normItem = normalizeClsdFacilityKey(itemName);

    // 1. Exact or direct WBS containment match (e.g. I-68-I-SMNXX.19.3911 <-> I-68-I-SMNXX.19.3911.F)
    if (itemWbs) {
      const byWbs = candidates.find(p => {
        const pw = String(p.wbs || p.id || '').trim().toUpperCase();
        return pw && (pw === itemWbs || pw.includes(itemWbs) || itemWbs.includes(pw));
      });
      if (byWbs) return byWbs;
    }

    // 2. Exact normalized facility key match (handles สค. 14(ช) === สมุทรสาคร 14 (ชั่วคราว))
    if (normItem && normItem.length >= 4) {
      const byExact = candidates.find(p => normalizeClsdFacilityKey(p.name) === normItem);
      if (byExact) return byExact;
    }

    // 3. Same WBS parent root (e.g. I-68-I-KKHXX.IS.1000 <-> I-68-I-KKHXX.IS.1007)
    if (itemWbsPrefix && itemWbsPrefix.length >= 8) {
      const byWbsParent = candidates.find(p => {
        const pwPrefix = getWbsParentPrefix(p.wbs || p.id);
        return pwPrefix && pwPrefix === itemWbsPrefix;
      });
      if (byWbsParent) return byWbsParent;
    }

    // 4. Station base + number + optional (ช)/renovate token match
    if (inferredCat === 'substation' && normItem) {
      const mA = normItem.match(/^([^\d(]+)(\d+)(\(ช\)|renovate)?/);
      if (mA) {
        const [, baseA, numA, sufA] = mA;
        const byToken = candidates.find(p => {
          const np = normalizeClsdFacilityKey(p.name);
          const mB = np.match(/^([^\d(]+)(\d+)(\(ช\)|renovate)?/);
          if (!mB) return false;
          return mB[1] === baseA && mB[2] === numA && (mB[3] || '') === (sufA || '');
        });
        if (byToken) return byToken;
      }
    } else if (inferredCat === 'transmission' && normItem.length >= 10) {
      const byLine = candidates.find(p => {
        const np = normalizeClsdFacilityKey(p.name);
        return np.length >= 10 && (normItem.includes(np) || np.includes(normItem));
      });
      if (byLine) return byLine;
    }

    return null;
  }

  function parseProjectTag(details, tagName) {
    if (!details || typeof details !== 'string') return '';
    const m = details.match(new RegExp(`\\[${tagName}:(.*?)\\]`));
    return m && m[1] !== undefined ? m[1].trim() : '';
  }

  function getProjectSyncEnabled(p) {
    if (!p) return false;
    if (p.syncToDashboard === false) return false;
    if (parseProjectTag(p.details, 'DSYNC') === '0') return false;
    return true;
  }

  function getProjectDashboardCategory(p) {
    if (!p) return 'substation';
    let rawWt = String(p.workType || p.work_type || parseProjectTag(p.details, 'WORKTYPE') || '').trim();
    if (!rawWt && typeof window.inferProjectWorkType === 'function') {
      rawWt = String(window.inferProjectWorkType(p) || '').trim();
    }
    const rawName = String(p.name || '').toLowerCase();
    if (rawWt === 'งานก่อสร้างระบบสายส่ง 115 kV') return 'transmission';
    if (rawWt === 'งานติดตั้งอุปกรณ์ป้องกัน 115 kV') return 'protection';
    if (rawWt === 'งานสถานีไฟฟ้าถาวร' || rawWt === 'สถานีไฟฟ้าชั่วคราว') return 'substation';
    if (/สายส่ง|tap\s*line|cut\s*&\s*turn|เชื่อมโยงสายส่ง|เพิ่มจุดจ่ายไฟ/.test(rawName)) return 'transmission';
    if (/อุปกรณ์ป้องกัน|\blbs\b|\brelay\b/.test(rawName)) return 'protection';
    return 'substation';
  }

  function extractProjectWbs(p) {
    if (!p) return '-';
    if (p.wbs && String(p.wbs).trim() && String(p.wbs).trim() !== '-') return String(p.wbs).trim();
    const fromTag = parseProjectTag(p.details, 'WBS');
    if (fromTag) return fromTag;
    if (p.disbursement && Array.isArray(p.disbursement.items) && p.disbursement.items.length > 0) {
      const firstWbs = String(p.disbursement.items[0]?.wbs || '').trim();
      if (firstWbs && firstWbs !== '-') return firstWbs;
    }
    return '-';
  }

  function extractProjectCircuitKm(p) {
    if (!p) return 0;
    if (p.circuitKm !== undefined && p.circuitKm !== null && p.circuitKm !== '' && !isNaN(Number(p.circuitKm))) {
      return Math.max(0, Math.round(Number(p.circuitKm) * 100) / 100);
    }
    const tagKm = parseProjectTag(p.details, 'KM');
    if (tagKm !== '' && !isNaN(Number(tagKm))) {
      return Math.max(0, Math.round(Number(tagKm) * 100) / 100);
    }
    const lr = p.lineRoute || p.line_route;
    if (lr && typeof lr === 'object' && lr.distanceKm !== undefined && !isNaN(Number(lr.distanceKm))) {
      return Math.max(0, Math.round(Number(lr.distanceKm) * 100) / 100);
    }
    return 0;
  }

  function extractProjectCleanRemarks(p) {
    if (!p) return '-';
    let raw = String(p.details || '');
    if (typeof window.cleanProjectDetails === 'function') {
      raw = window.cleanProjectDetails(raw);
    } else {
      raw = raw.replace(/\[[A-Za-z0-9_-]+:[\s\S]*?\]/g, '').trim();
    }
    if (raw) return raw;
    const st = String(p.status || '').trim();
    if (st === 'แล้วเสร็จ') return 'งานก่อสร้างแล้วเสร็จ';
    if (st) return `สถานะ: ${st}`;
    return 'อยู่ระหว่างดำเนินการ';
  }

  function extractProjectActiveYearsSafe(p) {
    if (typeof window.getProjectActiveYears === 'function') {
      const yrs = window.getProjectActiveYears(p);
      if (Array.isArray(yrs) && yrs.length > 0) return yrs;
    }
    const currentYear = new Date().getFullYear() + 543;
    const yrStr = String(p?.projectYear || p?.project_year || parseProjectTag(p?.details, 'YEAR') || '');
    const m = yrStr.match(/25\d{2}/g);
    if (m && m.length > 0) {
      const nums = m.map(Number).sort((a, b) => a - b);
      const out = [];
      for (let y = nums[0]; y <= nums[nums.length - 1]; y++) out.push(y);
      return out;
    }
    return [currentYear];
  }

  function splitContractAndDuration(rawDuration) {
    const str = String(rawDuration || '').trim();
    if (!str || str === '-') return { contract: '-', duration: '' };
    const pureDays = str.match(/^(\d+(?:\.\d+)?)\s*(?:วัน)?$/);
    if (pureDays) {
      return { contract: '-', duration: pureDays[1] };
    }
    return { contract: str, duration: '' };
  }

  function formatProjectCommittee(p) {
    if (!p) return '';
    const list = [p.committee1, p.committee2, p.committee3].map(s => String(s || '').trim()).filter(Boolean);
    if (list.length > 0) {
      return list.map((name, i) => `${i + 1}. ${name}`).join('\n');
    }
    return String(p.committee || '').trim();
  }

  function resolveProjectContractorOrBuilder(p) {
    const c = String(p?.contractor || '').trim();
    if (c && c !== '-') return c;
    const t = String(p?.type || parseProjectTag(p?.details, 'TYPE') || '').trim();
    if (t === 'ดำเนินการเอง') return 'กฟภ. ดำเนินการเอง';
    const st = String(p?.status || '').trim();
    if (st === 'อยู่ระหว่างจัดจ้าง') return 'อยู่ระหว่างจัดจ้าง';
    if (st === 'อยู่ระหว่างออกแบบประมาณการ' || st === 'ออกแบบประมาณการ') return 'อยู่ระหว่างออกแบบฯ';
    if (st === 'อยู่ระหว่างรองบประมาณ' || st === 'รองบประมาณ') return 'รองบประมาณ';
    return 'กฟภ. ดำเนินการเอง';
  }

  function mapPctsStatusToMacro(status, pctNum) {
    const st = String(status || '').trim();
    if (Number(pctNum) >= 100 || st === 'แล้วเสร็จ') {
      return { status: 'completed', statusLabel: 'แล้วเสร็จ' };
    }
    if (st === 'อยู่ระหว่างจัดจ้าง') {
      return { status: 'procuring', statusLabel: 'อยู่ระหว่างจัดจ้าง' };
    }
    if (st === 'อยู่ระหว่างรองบประมาณ' || st === 'รองบประมาณ') {
      return { status: 'procuring', statusLabel: 'อยู่ระหว่างรองบประมาณ' };
    }
    if (st === 'อยู่ระหว่างออกแบบประมาณการ' || st === 'ออกแบบประมาณการ') {
      return { status: 'procuring', statusLabel: 'ออกแบบประมาณการ' };
    }
    return { status: 'inProgress', statusLabel: st || 'อยู่ระหว่างก่อสร้าง' };
  }

  function inferProjectDashboardProgram(p, d, category) {
    const explicitProg = String(p?.dashboardProgram || parseProjectTag(p?.details, 'PROG') || '').trim();
    if (explicitProg) return explicitProg;

    const activeYears = extractProjectActiveYearsSafe(p);
    const primaryYear = activeYears[0] || (new Date().getFullYear() + 543);
    const rawWt = String(p?.workType || p?.work_type || parseProjectTag(p?.details, 'WORKTYPE') || '').trim();

    if (category === 'substation') {
      // Check if station already exists in substationsSummary programs
      const normName = normalizeFacilityKey(p?.name);
      if (normName && d?.substationsSummary?.programs) {
        for (const prog of d.substationsSummary.programs) {
          if (Array.isArray(prog.stations) && prog.stations.some(st => st && normalizeFacilityKey(st.name) === normName)) {
            return prog.name;
          }
        }
      }
      if (rawWt === 'สถานีไฟฟ้าชั่วคราว' || /ชั่วคราว|\(ช\)/.test(String(p?.name || ''))) {
        if (d?.substationsSummary?.programs) {
          const matchedTemp = d.substationsSummary.programs.find(pr =>
            pr && pr.name && pr.name.includes('ชั่วคราว') && pr.name.includes(String(primaryYear))
          );
          if (matchedTemp) return matchedTemp.name;
        }
        return `งบลงทุนประจำปี ${primaryYear} (ชั่วคราว)`;
      }
      return `งบลงทุนประจำปี ${primaryYear} (สถานีถาวร)`;
    }

    if (category === 'protection') {
      return 'อุปกรณ์ป้องกัน 115 kV';
    }
    const pType = String(p?.type || parseProjectTag(p?.details, 'TYPE') || '').trim();
    return pType === 'ดำเนินการเอง' ? 'งบลงทุน (ดำเนินการเอง)' : 'งบลงทุน';
  }

  function buildTransmissionItemFromProject(p, d, existingItem = null) {
    const cat = getProjectDashboardCategory(p);
    const isProtection = cat === 'protection';
    const live = computeLiveProjectActual(p);
    const activeYears = extractProjectActiveYearsSafe(p);
    const primaryYear = activeYears[0] || (new Date().getFullYear() + 543);
    const prevYear = primaryYear - 1;
    const nowIso = extractLiveProjectUpdatedAt(p) || new Date().toISOString();
    const progName = inferProjectDashboardProgram(p, d, cat);
    const kmVal = extractProjectCircuitKm(p);
    const builderName = resolveProjectContractorOrBuilder(p);
    const remarksText = extractProjectCleanRemarks(p);

    if (existingItem) {
      const next = { ...existingItem };
      const allowMetaOverwrite = !!existingItem._autoFromProject && !existingItem._dashboardManualOverride;
      if (allowMetaOverwrite) {
        next.name = p.name;
        next.builder = builderName;
        if (p.dashboardProgram || parseProjectTag(p.details, 'PROG')) {
          next.project = progName;
        }
        if (kmVal > 0 || !next.circuitKm) {
          next.circuitKm = kmVal;
        }
        next.reportYear = primaryYear;
        next.prevYear = prevYear;
        next.workCategory = isProtection ? 'protection' : 'transmission';
        if (!next.remarks || next.remarks === '-' || /^สถานะ:|^อยู่ระหว่างดำเนินการ|^งานก่อสร้างแล้วเสร็จ$/.test(String(next.remarks).trim())) {
          next.remarks = remarksText;
        }
      }
      next._liveProjectId = p.id;
      next._liveStatus = p.status || '';
      next._liveActiveYears = activeYears;
      next._liveUpdatedAt = nowIso;
      next._liveProgressSynced = live.hasData;
      if (live.hasData) {
        if (next._baseTotalProgress === undefined) next._baseTotalProgress = next.totalProgress;
        next.totalProgress = live.pctNum;
        next._liveProgressText = live.pctText;
      } else {
        // Project has no tasks and is no longer marked completed -> clear stale 100% from previous completed status
        next._liveProgressText = null;
        if (p.status && p.status !== 'แล้วเสร็จ' && Number(next.totalProgress) >= 100 && (next._autoFromProject || next._baseTotalProgress !== undefined)) {
          const baseVal = Number(next._baseTotalProgress);
          next.totalProgress = (!isNaN(baseVal) && baseVal < 100) ? baseVal : 0;
        }
      }
      return next;
    }

    const item = {
      no: (Array.isArray(d?.transmissionLines) ? d.transmissionLines.length : 0) + 1,
      project: progName,
      name: p.name,
      circuitKm: kmVal,
      builder: builderName,
      reportYear: primaryYear,
      prevYear: prevYear,
      totalProgress: live.hasData ? live.pctNum : 0,
      remarks: remarksText,
      workCategory: isProtection ? 'protection' : 'transmission',
      _liveProjectId: p.id,
      _liveStatus: p.status || '',
      _liveActiveYears: activeYears,
      _liveUpdatedAt: nowIso,
      _liveProgressText: live.hasData ? live.pctText : null,
      _liveProgressSynced: live.hasData,
      _autoFromProject: true
    };
    item[`progress${prevYear}`] = 0;
    item[`monthly${primaryYear}`] = {};
    if (primaryYear === 2569) {
      item.progress2568 = 0;
      item.monthly2569 = {};
    }
    return item;
  }

  function buildSubstationItemFromProject(p, d, existingItem = null) {
    const live = computeLiveProjectActual(p);
    const activeYears = extractProjectActiveYearsSafe(p);
    const nowIso = extractLiveProjectUpdatedAt(p) || new Date().toISOString();
    const progName = inferProjectDashboardProgram(p, d, 'substation');
    const wbsVal = extractProjectWbs(p);
    const contractorName = resolveProjectContractorOrBuilder(p);
    const { contract, duration } = splitContractAndDuration(p.duration);
    const committeeStr = formatProjectCommittee(p);
    const supervisorStr = (p.supervisor && String(p.supervisor).trim() !== '-') ? String(p.supervisor).trim() : '-';
    const statusTextStr = extractProjectCleanRemarks(p);

    if (existingItem) {
      const next = { ...existingItem };
      const allowMetaOverwrite = !!existingItem._autoFromProject && !existingItem._dashboardManualOverride;
      if (allowMetaOverwrite) {
        next.name = p.name;
        if (p.dashboardProgram || parseProjectTag(p.details, 'PROG')) {
          next.project = progName;
        }
        if (wbsVal && wbsVal !== '-') next.wbs = wbsVal;
        next.contractor = contractorName;
        next.contract = contract;
        next.duration = duration;
        next.supervisor = supervisorStr;
        next.committee = committeeStr;
        if (!next.statusText || next.statusText === '-' || /^สถานะ:|^อยู่ระหว่างดำเนินการ|^งานก่อสร้างแล้วเสร็จ$/.test(String(next.statusText).trim())) {
          next.statusText = statusTextStr;
        }
      }
      next._liveProjectId = p.id;
      next._liveStatus = p.status || '';
      next._liveActiveYears = activeYears;
      next._liveUpdatedAt = nowIso;
      next._liveProgressSynced = live.hasData;
      if (live.hasData) {
        if (next._baseProgress === undefined) next._baseProgress = next.progress;
        next.progress = live.pctNum;
        next._liveProgressText = live.pctText;
      } else {
        // Project has no tasks and is no longer marked completed -> clear stale 100% from previous completed status
        next._liveProgressText = null;
        if (p.status && p.status !== 'แล้วเสร็จ' && Number(next.progress) >= 100 && (next._autoFromProject || next._baseProgress !== undefined)) {
          const baseVal = Number(next._baseProgress);
          next.progress = (!isNaN(baseVal) && baseVal < 100) ? baseVal : 0;
        }
      }
      return next;
    }

    return {
      no: (Array.isArray(d?.substationsDetail) ? d.substationsDetail.length : 0) + 1,
      wbs: wbsVal,
      name: p.name,
      admin: 'กรย.(ก3)',
      project: progName,
      contract: contract,
      duration: duration,
      progress: live.hasData ? live.pctNum : 0,
      committee: committeeStr,
      contractor: contractorName,
      statusText: statusTextStr,
      supervisor: supervisorStr,
      _liveProjectId: p.id,
      _liveStatus: p.status || '',
      _liveActiveYears: activeYears,
      _liveUpdatedAt: nowIso,
      _liveProgressText: live.hasData ? live.pctText : null,
      _liveProgressSynced: live.hasData,
      _autoFromProject: true
    };
  }

  function recomputeSubstationsSummaryTotals(d) {
    if (!d || !d.substationsSummary || !Array.isArray(d.substationsSummary.programs)) return;
    // Remove empty auto-created programs
    d.substationsSummary.programs = d.substationsSummary.programs.filter(pr =>
      pr && (!pr._autoCreatedProgram || (Array.isArray(pr.stations) && pr.stations.length > 0))
    );
    let totTarget = 0, totComp = 0, totInProg = 0, totProc = 0;
    d.substationsSummary.programs.forEach(prog => {
      if (Array.isArray(prog.stations)) {
        const activeStations = prog.stations.filter(s => s && s.status !== 'cancelled');
        if (prog.stations.length > 0 || prog._autoCreatedProgram) {
          prog.target = activeStations.length;
          prog.completed = activeStations.filter(s => s.status === 'completed').length;
          prog.inProgress = activeStations.filter(s => s.status === 'inProgress').length;
          prog.procuring = activeStations.filter(s => s.status === 'procuring').length;
        }
        if (prog._autoCreatedProgram) {
          prog.notes = activeStations.map(s => s.name).join(', ') || '-';
        }
      }
      totTarget += Number(prog.target) || 0;
      totComp += Number(prog.completed) || 0;
      totInProg += Number(prog.inProgress) || 0;
      totProc += Number(prog.procuring) || 0;
    });
    d.substationsSummary.totalSubstations = totTarget;
    d.substationsSummary.completed = totComp;
    d.substationsSummary.inProgress = totInProg;
    d.substationsSummary.procuring = totProc;
  }

  function upsertSubstationInMacroSummary(d, p, detailIdx, detailItem) {
    if (!d || !d.substationsSummary || !Array.isArray(d.substationsSummary.programs) || !p) return false;
    ensureSubstationsEnriched(d);
    const progList = d.substationsSummary.programs;
    const normName = normalizeFacilityKey(p.name);
    const progNum = Number(detailItem?.progress) || 0;
    const macroMeta = mapPctsStatusToMacro(p.status, progNum);
    const rawWt = String(p.workType || p.work_type || parseProjectTag(p.details, 'WORKTYPE') || '').trim();
    const categoryLabel = rawWt === 'สถานีไฟฟ้าชั่วคราว' ? 'สถานีไฟฟ้าชั่วคราว' : 'งานสถานีไฟฟ้าถาวร';

    // 1. Check if station already exists in any program (by _liveProjectId or normalized name)
    let matchedAny = false;
    progList.forEach(prog => {
      if (!Array.isArray(prog.stations)) return;
      prog.stations.forEach(st => {
        if (!st) return;
        const matchById = st._liveProjectId !== undefined && String(st._liveProjectId) === String(p.id);
        const matchByName = normName && normalizeFacilityKey(st.name) === normName;
        if (matchById || matchByName) {
          matchedAny = true;
          st._liveProjectId = p.id;
          if (typeof detailIdx === 'number' && detailIdx >= 0) st.detailIndex = detailIdx;
          if (st._autoFromProject && !st._dashboardManualOverride) {
            st.name = p.name;
            st.category = categoryLabel;
          }
          if (st.notes && /ความก้าวหน้า\s*[\d.]+\s*%/.test(st.notes) && detailItem?._liveProgressText) {
            st.notes = st.notes.replace(/ความก้าวหน้า\s*[\d.]+\s*%/, `ความก้าวหน้า ${detailItem._liveProgressText}%`);
          } else if (st._autoFromProject && !st._dashboardManualOverride) {
            st.notes = detailItem?._liveProgressText
              ? `ความก้าวหน้า ${detailItem._liveProgressText}% — ${extractProjectCleanRemarks(p)}`
              : extractProjectCleanRemarks(p);
          }
          st.status = macroMeta.status;
          st.statusLabel = macroMeta.statusLabel;
        }
      });
    });

    if (matchedAny) return true;

    // 2. Not found in any program -> add to target program (creating program if needed)
    const targetProgName = (detailItem && detailItem.project) ? detailItem.project : inferProjectDashboardProgram(p, d, 'substation');
    let targetProg = progList.find(pr => pr && pr.name && pr.name.trim() === targetProgName.trim());
    if (!targetProg) {
      targetProg = {
        name: targetProgName,
        notes: p.name,
        target: 0,
        completed: 0,
        inProgress: 0,
        procuring: 0,
        stations: [],
        _autoCreatedProgram: true
      };
      progList.push(targetProg);
    }
    if (!Array.isArray(targetProg.stations)) targetProg.stations = [];
    targetProg.stations.push({
      name: p.name,
      category: categoryLabel,
      status: macroMeta.status,
      statusLabel: macroMeta.statusLabel,
      notes: detailItem?._liveProgressText
        ? `ความก้าวหน้า ${detailItem._liveProgressText}% — ${extractProjectCleanRemarks(p)}`
        : extractProjectCleanRemarks(p),
      detailIndex: (typeof detailIdx === 'number' && detailIdx >= 0) ? detailIdx : undefined,
      _liveProjectId: p.id,
      _autoFromProject: true
    });
    return true;
  }

  window.psctmProjectSyncHelpers = {
    normalizeFacilityKey,
    classifyPctsProjectCategory,
    getProjectDashboardCategory,
    getProjectSyncEnabled,
    computeLiveProjectActual,
    extractProjectWbs,
    extractProjectCircuitKm,
    extractProjectCleanRemarks,
    extractProjectActiveYearsSafe,
    inferProjectDashboardProgram,
    mapPctsStatusToMacro,
    buildTransmissionItemFromProject,
    buildSubstationItemFromProject,
    recomputeSubstationsSummaryTotals,
    upsertSubstationInMacroSummary,
    ensureSubstationsEnriched
  };

  function applyLiveProjectsToDashboardData(d, projListOverride) {
    if (!d || appState.viewingHistory) return false;
    // PERF: skip redundant back-to-back calls within the same JS turn (e.g. getActiveDataset called 5x during 1 render)
    if (!projListOverride && d._lastSyncTickMs && (performance.now() - d._lastSyncTickMs) < 32) {
      return false;
    }
    const list = getLivePctsProjectsList(projListOverride);
    if (!list.length) return false;
    d._lastSyncTickMs = performance.now();

    const sigParts = [];
    const syncedIds = new Set();
    const matchedProjectIds = new Set();
    const excludedIds = new Set((Array.isArray(d._excludedLiveProjectIds) ? d._excludedLiveProjectIds : []).map(String));
    const canPruneDeleted = !!(window._pctsProjectsLoaded || (Array.isArray(projListOverride) && projListOverride.length > 0));
    let latestUpdatedMs = 0;
    let latestUpdatedIso = '';
    let autoAddedCount = 0;

    if (!Array.isArray(d.transmissionLines)) d.transmissionLines = [];
    if (!Array.isArray(d.substationsDetail)) d.substationsDetail = [];

    const projectById = new Map();
    list.forEach(p => {
      if (p && p.id !== undefined && p.id !== null) {
        projectById.set(String(p.id), p);
      }
    });

    const trackSyncMeta = (matched) => {
      if (!matched) return '';
      syncedIds.add(String(matched.id || matched.name));
      const ts = extractLiveProjectUpdatedAt(matched);
      if (ts) {
        const ms = Date.parse(ts);
        if (!isNaN(ms) && ms > latestUpdatedMs) {
          latestUpdatedMs = ms;
          latestUpdatedIso = ts;
        }
      }
      return ts;
    };

    // Pass 0: Prune auto-added entries whose source project was deleted, disabled, excluded, or switched category
    // and unlink stale _liveProjectId on original Excel rows if their PCTS project was deleted
    if (canPruneDeleted) {
      d.transmissionLines = d.transmissionLines.filter(item => {
        if (!item || item._liveProjectId === undefined || item._liveProjectId === null) return true;
        const pid = String(item._liveProjectId);
        const src = projectById.get(pid);
        if (!item._autoFromProject) {
          if (!src) {
            delete item._liveProjectId;
            delete item._liveProgressSynced;
          }
          return true;
        }
        if (excludedIds.has(pid)) return false;
        if (!src || !getProjectSyncEnabled(src)) return false;
        const cat = getProjectDashboardCategory(src);
        return cat === 'transmission' || cat === 'protection';
      });
      d.substationsDetail = d.substationsDetail.filter(item => {
        if (!item || item._liveProjectId === undefined || item._liveProjectId === null) return true;
        const pid = String(item._liveProjectId);
        const src = projectById.get(pid);
        if (!item._autoFromProject) {
          if (!src) {
            delete item._liveProjectId;
            delete item._liveProgressSynced;
          }
          return true;
        }
        if (excludedIds.has(pid)) return false;
        if (!src || !getProjectSyncEnabled(src)) return false;
        return getProjectDashboardCategory(src) === 'substation';
      });
      if (d.substationsSummary && Array.isArray(d.substationsSummary.programs)) {
        d.substationsSummary.programs.forEach(prog => {
          if (!Array.isArray(prog.stations)) return;
          prog.stations = prog.stations.filter(st => {
            if (!st || st._liveProjectId === undefined || st._liveProjectId === null) return true;
            const pid = String(st._liveProjectId);
            const src = projectById.get(pid);
            if (!st._autoFromProject) {
              if (!src) delete st._liveProjectId;
              return true;
            }
            if (excludedIds.has(pid)) return false;
            if (!src || !getProjectSyncEnabled(src)) return false;
            return getProjectDashboardCategory(src) === 'substation';
          });
        });
      }
    }

    // Pass 1A: Sync existing Transmission Lines 115 kV
    d.transmissionLines.forEach((item, idx) => {
      if (!item) return;
      let matched = null;
      if (item._liveProjectId !== undefined && item._liveProjectId !== null) {
        const byId = projectById.get(String(item._liveProjectId));
        if (byId) {
          const cat = getProjectDashboardCategory(byId);
          if (cat === 'transmission' || cat === 'protection') matched = byId;
        }
      }
      if (!matched && !item._autoFromProject) {
        matched = findMatchingPctsProject(item, 'transmission', list);
      }
      if (!matched) return;

      matchedProjectIds.add(String(matched.id));
      const updated = buildTransmissionItemFromProject(matched, d, item);
      updated._liveUpdatedAt = trackSyncMeta(matched);
      d.transmissionLines[idx] = updated;
      sigParts.push(`T${idx}:${updated._liveProjectId}:${updated.name}:${updated.totalProgress}:${updated._liveStatus}`);
    });

    // Pass 1B: Sync existing Active Substations Detail
    d.substationsDetail.forEach((item, idx) => {
      if (!item) return;
      let matched = null;
      if (item._liveProjectId !== undefined && item._liveProjectId !== null) {
        const byId = projectById.get(String(item._liveProjectId));
        if (byId && getProjectDashboardCategory(byId) === 'substation') matched = byId;
      }
      if (!matched && !item._autoFromProject) {
        matched = findMatchingPctsProject(item, 'substation', list);
      }
      if (!matched) return;

      matchedProjectIds.add(String(matched.id));
      const updated = buildSubstationItemFromProject(matched, d, item);
      updated._liveUpdatedAt = trackSyncMeta(matched);
      d.substationsDetail[idx] = updated;
      sigParts.push(`S${idx}:${updated._liveProjectId}:${updated.name}:${updated.progress}:${updated._liveStatus}`);
    });

    // Pass 2: Automatically add any newly created / unmatched live projects into Dashboard
    list.forEach(p => {
      if (!p || p.id === undefined || p.id === null || !p.name) return;
      const pid = String(p.id);
      if (matchedProjectIds.has(pid)) return;
      if (!getProjectSyncEnabled(p)) return;
      if (excludedIds.has(pid)) return;

      const cat = getProjectDashboardCategory(p);
      if (cat === 'transmission' || cat === 'protection') {
        // Guard against duplicate by ID or normalized name
        const dupIdx = d.transmissionLines.findIndex(t =>
          t && (String(t._liveProjectId) === pid || (cat === 'transmission' && normalizeFacilityKey(t.name) && normalizeFacilityKey(t.name) === normalizeFacilityKey(p.name)))
        );
        if (dupIdx !== -1) {
          matchedProjectIds.add(pid);
          const updated = buildTransmissionItemFromProject(p, d, d.transmissionLines[dupIdx]);
          updated._liveUpdatedAt = trackSyncMeta(p);
          d.transmissionLines[dupIdx] = updated;
          return;
        }
        const newTrans = buildTransmissionItemFromProject(p, d, null);
        newTrans._liveUpdatedAt = trackSyncMeta(p);
        d.transmissionLines.push(newTrans);
        matchedProjectIds.add(pid);
        autoAddedCount++;
        sigParts.push(`AT:${pid}:${newTrans.name}:${newTrans.totalProgress}:${newTrans._liveStatus}`);
      } else {
        const dupIdx = d.substationsDetail.findIndex(s =>
          s && (String(s._liveProjectId) === pid || (normalizeFacilityKey(s.name) && normalizeFacilityKey(s.name) === normalizeFacilityKey(p.name)))
        );
        let detailIdx = dupIdx;
        if (dupIdx !== -1) {
          matchedProjectIds.add(pid);
          const updated = buildSubstationItemFromProject(p, d, d.substationsDetail[dupIdx]);
          updated._liveUpdatedAt = trackSyncMeta(p);
          d.substationsDetail[dupIdx] = updated;
        } else {
          const newSub = buildSubstationItemFromProject(p, d, null);
          newSub._liveUpdatedAt = trackSyncMeta(p);
          d.substationsDetail.push(newSub);
          detailIdx = d.substationsDetail.length - 1;
          matchedProjectIds.add(pid);
          autoAddedCount++;
          sigParts.push(`AS:${pid}:${newSub.name}:${newSub.progress}:${newSub._liveStatus}`);
        }
        upsertSubstationInMacroSummary(d, p, detailIdx, d.substationsDetail[detailIdx]);
      }
    });

    // Renumber cleanly
    d.transmissionLines.forEach((t, i) => { if (t) t.no = i + 1; });
    d.substationsDetail.forEach((s, i) => { if (s) s.no = i + 1; });

    // Pass 3: Re-link & Sync Macro Summary (substationsSummary) with ALL live substations
    if (d.substationsSummary && Array.isArray(d.substationsSummary.programs)) {
      ensureSubstationsEnriched(d);
      d.substationsSummary.programs.forEach(prog => {
        if (!Array.isArray(prog.stations)) return;
        prog.stations.forEach(st => {
          if (!st) return;
          // Re-link detailIndex accurately
          const foundDetIdx = d.substationsDetail.findIndex(sd =>
            sd && (
              (st._liveProjectId !== undefined && sd._liveProjectId !== undefined && String(sd._liveProjectId) === String(st._liveProjectId)) ||
              (normalizeFacilityKey(sd.name) && normalizeFacilityKey(sd.name) === normalizeFacilityKey(st.name))
            )
          );
          if (foundDetIdx >= 0) st.detailIndex = foundDetIdx;
          else delete st.detailIndex;

          const detailItem = foundDetIdx >= 0 ? d.substationsDetail[foundDetIdx] : null;
          const matched = (detailItem && detailItem._liveProjectId !== undefined)
            ? projectById.get(String(detailItem._liveProjectId))
            : (st._liveProjectId !== undefined ? projectById.get(String(st._liveProjectId)) : findMatchingPctsProject(st.name, 'substation', list));
          if (!matched) return;

          const live = computeLiveProjectActual(matched);
          const effectiveProg = live.hasData ? live.pctNum : (Number(detailItem?.progress) || 0);
          const effectiveText = live.hasData ? live.pctText : (detailItem?._liveProgressText || null);

          if (st.notes && effectiveText && /ความก้าวหน้า\s*[\d.]+\s*%/.test(st.notes)) {
            st.notes = st.notes.replace(/ความก้าวหน้า\s*[\d.]+\s*%/, `ความก้าวหน้า ${effectiveText}%`);
          }

          if (live.hasData || st._autoFromProject || detailItem) {
            const macroMeta = mapPctsStatusToMacro(matched.status, effectiveProg);
            st.status = macroMeta.status;
            st.statusLabel = macroMeta.statusLabel;
          }
          sigParts.push(`M_${st.name}:${effectiveProg}:${st.status}`);
        });
      });

      recomputeSubstationsSummaryTotals(d);
    }

    d._liveSyncedCount = syncedIds.size;
    d._autoAddedCount = autoAddedCount;
    d._liveLastSyncTime = latestUpdatedIso || new Date().toISOString();

    sigParts.push(`CNT:${d.transmissionLines.length}:${d.substationsDetail.length}:${d.substationsSummary?.totalSubstations || 0}`);
    const newSig = sigParts.join('|');
    const changed = newSig !== (d._lastLiveProjectSyncSig || '');
    d._lastLiveProjectSyncSig = newSig;
    return changed;
  }

  function formatItemProgressLabel(item, fallbackProgNum) {
    if (item && (item.displayProgressText || item._liveProgressText)) {
      return item.displayProgressText || item._liveProgressText;
    }
    return String(fallbackProgNum ?? 0);
  }

  function getConstructionStatusMeta(prog, itemStatus) {
    const num = Number(prog) || 0;
    const st = String(itemStatus || '').trim();
    const isComplete = num >= 100 || st === 'แล้วเสร็จ';
    if (isComplete) {
      return {
        isComplete: true,
        label: 'แล้วเสร็จ',
        badgeClass: 'completed',
        icon: 'check-circle-2'
      };
    }
    if (st === 'อยู่ระหว่างจัดจ้าง') {
      return {
        isComplete: false,
        label: 'อยู่ระหว่างจัดจ้าง',
        badgeClass: 'wbs-crtd',
        icon: 'hourglass'
      };
    }
    if (st === 'อยู่ระหว่างรองบประมาณ' || st === 'รองบประมาณ') {
      return {
        isComplete: false,
        label: 'อยู่ระหว่างรองบประมาณ',
        badgeClass: 'pending',
        icon: 'clock'
      };
    }
    if (st === 'อยู่ระหว่างออกแบบประมาณการ' || st === 'ออกแบบประมาณการ') {
      return {
        isComplete: false,
        label: 'ออกแบบประมาณการ',
        badgeClass: 'wbs-rel',
        icon: 'pen-tool'
      };
    }
    return {
      isComplete: false,
      label: 'อยู่ระหว่างก่อสร้าง',
      badgeClass: 'in-construction',
      icon: 'clock'
    };
  }

  function renderProgressCellHtml(prog, progLabel, isLiveSynced, liveUpdatedAt, clsdMatch, itemStatus) {
    const meta = getConstructionStatusMeta(prog, itemStatus);
    const barTone = meta.isComplete ? 'success' : (prog >= 50 ? '' : 'warning');
    const shortTime = formatShortSyncTime(liveUpdatedAt);
    const syncTitle = isLiveSynced
      ? `ซิงค์สดแบบเรียลไทม์จากระบบโครงการ PCTS${shortTime ? ' (อัปเดต ' + shortTime + ')' : ''}`
      : '';

    const liveDotHtml = isLiveSynced
      ? `<span class="live-sync-dot" title="${escapeHtml(syncTitle)}" aria-label="ซิงค์สดจากระบบโครงการ"></span>`
      : '';

    let clsdPillHtml = '';
    if (clsdMatch) {
      const safeClsdId = escapeHtml(String(clsdMatch.id || '')).replace(/'/g, "\\'");
      const clsdTone = clsdMatch.isClosed ? 'clsd-closed' : 'clsd-pending';
      const clsdText = clsdMatch.isClosed ? 'SAP: ปิดงานแล้ว' : `SAP: ${clsdMatch.shortLabel || 'รอปิดงาน'}`;
      clsdPillHtml = `<button type="button" class="clsd-mini-pill ${clsdTone}" onclick="event.stopPropagation(); if(window.CLSDClosing && window.CLSDClosing.openProjectFromDashboard) window.CLSDClosing.openProjectFromDashboard('${safeClsdId}')" title="คลิกเพื่อดูรายละเอียดการปิดงานบัญชี SAP (${escapeHtml(clsdMatch.statusLabel || '')})">${escapeHtml(clsdText)}</button>`;
    } else if (meta.isComplete) {
      clsdPillHtml = `<button type="button" class="clsd-mini-pill clsd-untracked" onclick="event.stopPropagation(); if(window.switchToViewSection) window.switchToViewSection('clsd-closing-view')" title="ก่อสร้างแล้วเสร็จ 100% — คลิกเพื่อตรวจสอบ/นำเข้าสถานะปิดงาน SAP">SAP: รอตรวจปิดงาน</button>`;
    }

    return `
      <div class="progress-status-stack" title="${escapeHtml(syncTitle)}">
        <div class="progress-container">
          <div class="progress-bar-bg">
            <div class="progress-bar-fill ${barTone}" style="width: ${Math.min(100, Math.max(0, prog))}%;"></div>
          </div>
          <span class="progress-pct ${barTone}">${progLabel}%</span>
          ${liveDotHtml}
        </div>
        <div class="progress-status-row">
          <span class="badge-status ${meta.badgeClass} progress-status-pill">
            <i data-lucide="${meta.icon}" style="width:11px;height:11px;"></i>
            ${meta.label}
          </span>
          ${clsdPillHtml}
        </div>
      </div>
    `;
  }

  window.syncPsctmWithLiveProjects = function (options = {}) {
    if (!appState.data || appState.viewingHistory) return false;
    if (Array.isArray(options.projects) && options.projects.length > 0) {
      appState._liveProjectsFallback = options.projects;
    }
    appState.data._lastSyncTickMs = 0;
    const changed = applyLiveProjectsToDashboardData(appState.data, options.projects);
    if ((changed || options.force) && options.render !== false) {
      renderAll();
      const stModal = document.getElementById('stationListModal');
      if (stModal && stModal.classList.contains('active')) {
        renderStationModal();
      }
      const detModal = document.getElementById('detailModal');
      if (detModal && detModal.classList.contains('active') && typeof appState._openSubDetailIdx === 'number') {
        window.viewSubstationDetailModal(appState._openSubDetailIdx);
      }
    }
    return changed;
  };

  function getActiveDataset() {
    if (!appState.data) return null;
    if (!appState.viewingHistory) {
      applyLiveProjectsToDashboardData(appState.data);
    }
    const d = appState.data;
    const currentYear = new Date().getFullYear() + 543;
    let yearVal = appState.selectedYear || currentYear.toString();

    if (!yearVal || yearVal === 'all') {
      return {
        ...d,
        activeTrans: (d.transmissionLines || []).map(t => ({ ...t, displayProgress: t.totalProgress, displayProgressText: t._liveProgressText || null })),
        activeSubs: (d.substationsDetail || []).map(s => ({ ...s, displayProgress: s.progress, displayProgressText: s._liveProgressText || null })),
        activePermits: d.permits || []
      };
    }

    const yr = parseInt(yearVal, 10);
    const shortYr = (yr > 2500) ? String(yr % 100).padStart(2, '0') : String(yr);

    // 1. Transmission lines (รองรับปีเก่า, ปีปัจจุบัน และปีถัดไป)
    const activeTrans = (d.transmissionLines || []).filter(item => {
      if (item._autoFromProject && Array.isArray(item._liveActiveYears) && item._liveActiveYears.length > 0) {
        if (item._liveActiveYears.includes(yr)) return true;
        const maxLiveYr = Math.max(...item._liveActiveYears);
        return yr > maxLiveYr && yr >= currentYear && Number(item.totalProgress) < 100;
      }

      const monthlyForYr = item[`monthly${yr}`];
      const hasMonthlyForYr = monthlyForYr && Object.values(monthlyForYr).some(v => Number(v) > 0);
      const progForYr = item[`progress${yr}`];
      const hasProgForYr = progForYr !== undefined && Number(progForYr) > 0;
      const text = (item.remarks || '') + ' ' + (item.project || '');

      if (hasMonthlyForYr || hasProgForYr || Number(item.reportYear) === yr || text.includes(yr.toString())) return true;
      if (Array.isArray(item._liveActiveYears) && item._liveActiveYears.includes(yr)) return true;
      if (yr === 2569) {
        const hasMonthly2569 = item.monthly2569 && Object.values(item.monthly2569).some(v => Number(v) > 0);
        if (hasMonthly2569 || Number(item.totalProgress) > 0) return true;
      }
      // กรณีดูปีถัดไปหรือปีปฏิทินก้าวเข้าสู่ปีใหม่ (> 2569) ให้คงงานที่ยังไม่แล้วเสร็จ (< 100%) ต่อเนื่องมาแสดงด้วย
      if (yr > 2569 && yr >= currentYear && Number(item.totalProgress) < 100) return true;
      return false;
    }).map(item => {
      let displayProg = item.totalProgress;
      let displayProgText = item._liveProgressText || null;
      if (yr < 2569 && item[`progress${yr}`] !== undefined && !item[`monthly${yr}`]) {
        displayProg = Number(item[`progress${yr}`]) || 0;
        displayProgText = null;
      }
      return {
        ...item,
        displayProgress: displayProg,
        displayProgressText: displayProgText
      };
    });

    // 2. Substations (รองรับสัญญาข้ามปี, ปีเก่า, ปีปัจจุบัน และปีถัดไป)
    const activeSubs = (d.substationsDetail || []).filter(item => {
      if (item._autoFromProject && Array.isArray(item._liveActiveYears) && item._liveActiveYears.length > 0) {
        if (item._liveActiveYears.includes(yr)) return true;
        const maxLiveYr = Math.max(...item._liveActiveYears);
        return yr > maxLiveYr && yr >= currentYear && Number(item.progress) < 100;
      }

      const contract = item.contract || '';
      const yearsInContract = [];
      const dMatches = contract.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{2})\b/g);
      if (dMatches && dMatches.length >= 2) {
        const startYr = parseInt(dMatches[0].split('/')[2], 10) + 2500;
        const endYr = parseInt(dMatches[1].split('/')[2], 10) + 2500;
        for (let y = startYr; y <= endYr; y++) yearsInContract.push(y);
      } else if (dMatches && dMatches.length === 1) {
        yearsInContract.push(parseInt(dMatches[0].split('/')[2], 10) + 2500);
      }
      if (yearsInContract.includes(yr)) return true;

      const text = (item.statusText || '') + ' ' + (item.project || '') + ' ' + contract;
      if (text.includes(yr.toString())) return true;
      if (item.wbs && (new RegExp(`(?:^|-)${shortYr}(?:-|$)`).test(item.wbs) || item.wbs.includes(yr.toString()))) return true;

      if (Array.isArray(item._liveActiveYears) && item._liveActiveYears.includes(yr)) return true;
      if (yr === 2569) {
        const explicitYears = (text.match(/25[5-9]\d/g) || []).map(Number);
        const isFutureOnly = explicitYears.length > 0 && explicitYears.every(y => y > 2569);
        if (!isFutureOnly) return true;
      }
      if (yr > 2569 && yr >= currentYear && Number(item.progress) < 100) return true;
      return false;
    }).map(item => ({
      ...item,
      displayProgress: item.progress,
      displayProgressText: item._liveProgressText || null
    }));

    // 3. Permits (รองรับปีเก่า, ปีปัจจุบัน และปีถัดไป รวมถึงใบอนุญาตที่อยู่ระหว่างดำเนินการโดยไม่ระบุปีในหมายเหตุ)
    const rawPermits = (Array.isArray(d.permits) && d.permits.length > 0)
      ? d.permits
      : (window.DEFAULT_DASHBOARD_DATA && Array.isArray(window.DEFAULT_DASHBOARD_DATA.permits) ? window.DEFAULT_DASHBOARD_DATA.permits : []);
    if ((!Array.isArray(d.permits) || d.permits.length === 0) && rawPermits.length > 0) {
      d.permits = rawPermits;
    }
    let activePermits = rawPermits.filter(item => {
      if (!item) return false;
      const text = (item.statusText || '') + ' ' + (item.permitDetail || '') + ' ' + (item.projectName || '');
      const yearsInText = extractThaiYearsFromText(text);
      if (yearsInText.includes(yr)) return true;
      if (new RegExp(`[-/]${shortYr}\\b`).test(text)) return true;

      if (yr >= 2569 && yearsInText.length === 0 && item.statusGroup !== 'approved') return true;
      if (yr === 2569) {
        const isOtherYearOnly = yearsInText.length > 0 && !yearsInText.includes(2569);
        if (!isOtherYearOnly) return true;
      }
      if (yr > 2569 && yr >= currentYear && item.statusGroup !== 'approved') return true;
      return false;
    });
    if (activePermits.length === 0 && rawPermits.length > 0) {
      activePermits = rawPermits.slice();
    }

    return {
      ...d,
      activeTrans,
      activeSubs,
      activePermits
    };
  }

  // Render Everything (PERF: render KPIs + active tab immediately; lazy-render inactive tabs on first switch)
  function renderAll() {
    if (!appState.data) return;
    if (!appState.viewingHistory) {
      appState.data._lastSyncTickMs = 0;
      applyLiveProjectsToDashboardData(appState.data);
    }

    appState._renderedTabs = new Set();
    populatePsctmYearOptions();
    renderHeaderAndKPIs();

    const activeTab = appState.activeTab || 'tab-overview';
    if (activeTab === 'tab-transmission') renderTransmissionTab();
    else if (activeTab === 'tab-substations') renderSubstationsTab();
    else if (activeTab === 'tab-permits') renderPermitsTab();
    else renderOverviewTab();
    appState._renderedTabs.add(activeTab);

    lucide.createIcons();
  }

  // Header & KPI Summary
  function renderHeaderAndKPIs() {
    const d = appState.data;
    const activeData = getActiveDataset() || d;
    const transList = activeData.activeTrans || d.transmissionLines || [];
    const subList = activeData.activeSubs || d.substationsDetail || [];
    const permitList = activeData.activePermits || d.permits || [];

    // Header info
    const fmtHeaderUpd = typeof window.formatDateTimeBE === 'function' && d.lastUpdated ? window.formatDateTimeBE(d.lastUpdated) : (d.lastUpdated || '-');
    const activeFileEl = document.getElementById('activeFileName');
    if (activeFileEl) {
      const fullFileLabel = `${d.fileName} (${fmtHeaderUpd})`;
      activeFileEl.textContent = fullFileLabel;
      activeFileEl.title = fullFileLabel;
    }

    const sourceBadge = document.getElementById('fileDataSourceBadge');
    if (sourceBadge) {
      if (d.isCustomUpload) {
        if (d._storageSource === 'supabase') {
          sourceBadge.className = 'badge-source badge-source-supabase';
          sourceBadge.title = 'ข้อมูลชุดนี้ถูกบันทึกบน Supabase Cloud (ซิงค์เรียลไทม์ให้ทุกคนเห็นทันที)';
          sourceBadge.innerHTML = `<i data-lucide="cloud-lightning" style="width: 12px; height: 12px;"></i> Supabase Cloud (เรียลไทม์)`;
        } else if (d._storageSource === 'server') {
          sourceBadge.className = 'badge-source badge-source-server';
          sourceBadge.title = 'ข้อมูลชุดนี้ถูกบันทึกไว้บนเซิร์ฟเวอร์ส่วนกลาง ทุกเครื่องที่เปิดใช้งานจะเห็นข้อมูลตรงกัน';
          sourceBadge.innerHTML = `<i data-lucide="server" style="width: 12px; height: 12px;"></i> เซิร์ฟเวอร์ส่วนกลาง (แชร์ทุกเครื่อง)`;
        } else {
          sourceBadge.className = 'badge-source badge-source-saved';
          sourceBadge.title = 'ระบบกำลังแสดงผลและจดจำสถานะตามไฟล์ล่าสุดที่บันทึกไว้ในเครื่อง';
          sourceBadge.innerHTML = `<i data-lucide="hard-drive" style="width: 12px; height: 12px;"></i> บันทึกไว้ในเครื่อง`;
        }
      } else {
        sourceBadge.className = 'badge-source badge-source-default';
        sourceBadge.title = 'ข้อมูลตัวอย่างเริ่มต้นของระบบ';
        sourceBadge.innerHTML = `<i data-lucide="bookmark" style="width: 12px; height: 12px;"></i> ข้อมูลเริ่มต้น`;
      }
    }

    // Editor Live Sync Badge in Dashboard Header
    const liveSyncBadge = document.getElementById('editorLiveSyncBadge');
    if (liveSyncBadge) {
      const syncedCount = Number(d._liveSyncedCount) || 0;
      if (!appState.viewingHistory && syncedCount > 0) {
        const shortTime = formatShortSyncTime(d._liveLastSyncTime);
        liveSyncBadge.style.display = 'inline-flex';
        liveSyncBadge.innerHTML = `<span class="live-sync-dot"></span> ซิงค์สด Editor (${syncedCount} โครงการ)${shortTime ? ` • ${shortTime}` : ''}`;
        liveSyncBadge.title = `ดึง % ความก้าวหน้าก่อสร้างสดจากข้อมูลที่ Editor อัปเดตล่าสุดจำนวน ${syncedCount} โครงการ`;
      } else {
        liveSyncBadge.style.display = 'none';
      }
    }

    // Toggle Download Excel item inside Export dropdown
    const btnDownload = document.getElementById('btnDownloadExcel');
    if (btnDownload) {
      if (d.isCustomUpload) {
        btnDownload.style.display = 'flex';
        btnDownload.title = `ดาวน์โหลดไฟล์ Excel ต้นฉบับล่าสุด (${d.fileName})`;
      } else {
        btnDownload.style.display = 'none';
      }
    }

    // Tab badges
    const transCount = transList.length;
    const subCount = subList.length;
    const permitCount = permitList.length;

    const elTrans = document.getElementById('badgeTransCount');
    if (elTrans) elTrans.textContent = transCount;
    const elSub = document.getElementById('badgeSubCount');
    if (elSub) elSub.textContent = subCount;
    const elPermit = document.getElementById('badgePermitCount');
    if (elPermit) elPermit.textContent = permitCount;

    const yrText = (appState.selectedYear && appState.selectedYear !== 'all') ? `ปี ${appState.selectedYear}` : 'รวมทุกปี';

    // KPI 1: Transmission
    const avgTransProgress = transCount > 0
      ? (transList.reduce((acc, cur) => acc + Number(cur.displayProgress ?? cur.totalProgress), 0) / transCount).toFixed(1)
      : '0';
    document.getElementById('kpiTransCount').textContent = `${transCount} งาน`;
    document.getElementById('kpiTransProgress').textContent = `ความก้าวหน้าเฉลี่ย ${avgTransProgress}% (${yrText})`;

    // KPI 2: Substations
    const subCompleted = subList.filter(s => getConstructionStatusMeta(Number(s.displayProgress ?? s.progress) || 0, s._liveStatus).isComplete).length;
    const subInProgress = Math.max(0, subCount - subCompleted);
    document.getElementById('kpiSubCount').textContent = `${subCount} แห่ง`;
    document.getElementById('kpiSubStatus').textContent = `แล้วเสร็จ ${subCompleted} แห่ง / อยู่ระหว่างก่อสร้าง ${subInProgress} แห่ง (${yrText})`;

    // KPI 3: Permits
    const permitsApproved = permitList.filter(p => p.statusGroup === 'approved').length;
    const permitsPending = permitList.filter(p => p.statusGroup === 'pending').length;
    const permitsRevising = permitList.filter(p => p.statusGroup === 'revising').length;
    document.getElementById('kpiPermitApproved').textContent = `${permitsApproved} / ${permitCount} งาน`;
    document.getElementById('kpiPermitPending').textContent = `อนุมัติแล้ว (รอพิจารณา ${permitsPending}, แก้ไข ${permitsRevising})`;

    // KPI 4: CLSD SAP Closing Status (linked from CLSD module, filtered by selected year + carries forward unclosed SAP projects)
    const kpiClsdStatus = document.getElementById('kpiClsdStatus');
    const kpiClsdSubtext = document.getElementById('kpiClsdSubtext');
    if (kpiClsdStatus && kpiClsdSubtext) {
      const clsdSummary = getClsdSummarySafe();
      const selYear = appState.selectedYear || 'all';
      const curYearNum = new Date().getFullYear() + 543;
      const selYearNum = parseInt(selYear, 10);
      const allClsdList = clsdSummary.projects || [];
      const clsdProjectsInYear = (selYear && selYear !== 'all')
        ? allClsdList.filter(p => {
          if (String(p.yearBe || '') === String(selYear)) return true;
          const pYrNum = parseInt(p.yearBe, 10);
          return !p.isClosed && !isNaN(selYearNum) && !isNaN(pYrNum) && selYearNum > pYrNum && selYearNum >= curYearNum;
        })
        : allClsdList;
      const clsdClosedInYear = clsdProjectsInYear.filter(p => p.isClosed).length;
      const clsdPendingInYear = Math.max(0, clsdProjectsInYear.length - clsdClosedInYear);
      const completedAll = [
        ...transList.filter(t => Number(t.displayProgress ?? t.totalProgress) >= 100),
        ...subList.filter(s => Number(s.displayProgress ?? s.progress) >= 100)
      ];
      if (clsdProjectsInYear.length > 0) {
        kpiClsdStatus.textContent = `${clsdClosedInYear} / ${clsdProjectsInYear.length} โครงการ`;
        kpiClsdSubtext.textContent = `ปิด CLSD แล้ว ${clsdClosedInYear} • รอปิดงาน SAP ${clsdPendingInYear} (${yrText})`;
      } else if (allClsdList.length > 0) {
        kpiClsdStatus.textContent = `${clsdSummary.closedCount} / ${allClsdList.length} โครงการ`;
        kpiClsdSubtext.textContent = `ปิด CLSD สะสม ${clsdSummary.closedCount} จาก ${allClsdList.length} งาน • คลิกดูรายละเอียด`;
      } else {
        kpiClsdStatus.textContent = `0 / ${completedAll.length} โครงการ`;
        kpiClsdSubtext.textContent = completedAll.length > 0
          ? `ก่อสร้าง 100% แล้ว ${completedAll.length} โครงการ (${yrText}) • คลิกตรวจปิดงาน`
          : `ยังไม่มีข้อมูลโครงการปิดงาน SAP (${yrText})`;
      }
    }
  }

  // ------------------------------------------------------------------
  // Chart.js Plugins & Formatting Helpers (Executive-Grade Visual Polish)
  // ------------------------------------------------------------------
  const chartValueLabelsPlugin = {
    id: 'chartValueLabels',
    afterDatasetsDraw(chart) {
      try {
        const opts = chart.config.options?.plugins?.valueLabels;
        if (opts && opts.display === false) return;

        const ctx = chart.ctx;
        if (!ctx) return;
        const isHorizontal = chart.config.options?.indexAxis === 'y';
        const isDark = appState.currentTheme === 'dark';
        const defaultTextColor = isDark ? '#e2e8f0' : '#1e293b';

        chart.data.datasets.forEach((dataset, datasetIndex) => {
          if (dataset.showValueLabels === false) return;
          const meta = chart.getDatasetMeta(datasetIndex);
          if (!meta || meta.hidden) return;

          meta.data.forEach((element, index) => {
            if (!element || typeof element.x !== 'number' || isNaN(element.x)) return;
            const rawVal = dataset.data[index];
            if (rawVal === null || rawVal === undefined) return;
            const numVal = (typeof rawVal === 'object' && rawVal !== null) ? Number(rawVal.y ?? rawVal.x) : Number(rawVal);
            if (isNaN(numVal)) return;

            ctx.save();
            ctx.font = '600 10.5px Prompt, -apple-system, sans-serif';

            if (isHorizontal) {
              const isHigh = numVal >= 82;
              const customLbl = Array.isArray(dataset.formattedLabels) ? dataset.formattedLabels[index] : null;
              const text = customLbl || (dataset.valueSuffix ? `${numVal}${dataset.valueSuffix}` : `${numVal}%`);

              if (isHigh) {
                ctx.fillStyle = '#ffffff';
                ctx.shadowColor = 'rgba(15, 23, 42, 0.45)';
                ctx.shadowBlur = 4;
                ctx.shadowOffsetY = 1;
                ctx.textAlign = 'right';
                ctx.textBaseline = 'middle';
                ctx.fillText(text, Math.max(element.x - 9, 22), element.y);
              } else {
                ctx.fillStyle = defaultTextColor;
                ctx.shadowColor = isDark ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.85)';
                ctx.shadowBlur = 3;
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                ctx.fillText(text, element.x + 8, element.y);
              }
            } else {
              const customLbl = Array.isArray(dataset.formattedLabels) ? dataset.formattedLabels[index] : null;
              let text = customLbl || `${numVal}`;
              if (!customLbl) {
                if (dataset.yAxisID === 'yKm') {
                  text = `${numVal.toFixed(1)} กม.`;
                } else if (dataset.yAxisID === 'yProg') {
                  text = `${numVal}%`;
                } else if (dataset.valueSuffix) {
                  text = `${numVal}${dataset.valueSuffix}`;
                }
              }

              ctx.fillStyle = defaultTextColor;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'bottom';
              ctx.fillText(text, element.x, Math.max(element.y - 4, 12));
            }
            ctx.restore();
          });
        });
      } catch (err) {
        // Plugin draw error safety guard
      }
    }
  };

  const donutCenterTextPlugin = donutCenterPlugin;

  function formatTableRemarks(rawText, prog) {
    if (!rawText) return '-';
    const lines = String(rawText).split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) return '-';
    const hasProg = prog !== undefined && prog !== null && !isNaN(Number(prog));
    const isComplete = hasProg ? Number(prog) >= 100 : null;

    return `<ul class="table-remark-list">` + lines.map(line => {
      let tag = '';
      const text = escapeHtml(line);

      if ((line.includes('ดำเนินการแล้วเสร็จ') || line.includes('งานก่อสร้างแล้วเสร็จ') || line.includes('แล้วเสร็จ 100%')) && isComplete !== false) {
        tag = `<span class="remark-pill-tag tag-done"><i data-lucide="check" style="width:11px;height:11px;"></i> แล้วเสร็จ</span>`;
      } else if (line.toLowerCase().includes('ac withstand') || line.includes('ทดสอบ')) {
        tag = `<span class="remark-pill-tag tag-test"><i data-lucide="zap" style="width:11px;height:11px;"></i> ทดสอบระบบ</span>`;
      } else if (line.includes('อยู่ระหว่างรอ') || line.includes('มีแผนดำเนินการ')) {
        tag = `<span class="remark-pill-tag tag-plan"><i data-lucide="clock" style="width:11px;height:11px;"></i> แผนงาน</span>`;
      }

      return `
        <li class="table-remark-item">
          <span class="remark-bullet-dot"></span>
          <span class="remark-text">${text}</span>
          ${tag}
        </li>
      `;
    }).join('') + `</ul>`;
  }

  function scrollToDrillTarget(selector) {
    const el = document.querySelector(selector);
    if (!el) return;
    try {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (_) {
      el.scrollIntoView();
    }
    el.style.transition = 'box-shadow 0.35s ease';
    const prevShadow = el.style.boxShadow;
    el.style.boxShadow = '0 0 0 3px rgba(116, 44, 129, 0.35), 0 12px 30px rgba(116, 44, 129, 0.14)';
    setTimeout(() => { el.style.boxShadow = prevShadow; }, 1400);
  }

  function renderOverviewTableOnly() {
    const d = appState.data;
    if (!d) return;
    const activeData = getActiveDataset() || d;
    const transList = activeData.activeTrans || d.transmissionLines || [];
    const subList = activeData.activeSubs || d.substationsDetail || [];

    const tableBody = document.getElementById('overviewActiveTableBody');
    if (!tableBody) return;

    const drill = appState.overviewDrillFilter || 'all';
    const drillBar = document.getElementById('overviewDrillFilterBar');
    if (drillBar) {
      if (drill !== 'all') {
        const lbl = drill === 'completed' ? 'โครงการแล้วเสร็จ (100%)' : 'โครงการอยู่ระหว่างก่อสร้าง (< 100%)';
        drillBar.innerHTML = `
          <div class="pcts-drill-banner">
            <span class="pcts-drill-chip"><i class="fa-solid fa-filter"></i> กรองจากกราฟ: ${lbl}</span>
            <button type="button" class="pcts-drill-reset-btn" onclick="window.clearOverviewDrillFilter()">
              <i class="fa-solid fa-xmark"></i> แสดงทั้งหมด
            </button>
          </div>
        `;
      } else {
        drillBar.innerHTML = '';
      }
    }

    const matchDrill = (prog) => {
      if (drill === 'completed') return prog >= 100;
      if (drill === 'active') return prog < 100;
      return true;
    };

    let rowsHtml = '';

    // Add active transmission lines (and 115 kV protection equipment works)
    transList.forEach(item => {
      const prog = Number(item.displayProgress ?? item.totalProgress) || 0;
      if (!matchDrill(prog)) return;
      const progLabel = formatItemProgressLabel(item, prog);
      const isComplete = prog >= 100 || item._liveStatus === 'แล้วเสร็จ';
      const isProtection = item.workCategory === 'protection';
      const liveIdArg = (item._liveProjectId !== undefined && item._liveProjectId !== null) ? `'${escapeHtml(String(item._liveProjectId)).replace(/'/g, "\\'")}'` : 'null';
      const subLineMeta = isProtection
        ? escapeHtml(item.project || 'อุปกรณ์ป้องกัน 115 kV')
        : `${escapeHtml(item.project)}${Number(item.circuitKm) > 0 ? ` (${formatKm(item.circuitKm)} วงจร-กม.)` : ''}`;
      rowsHtml += `
        <tr>
          <td><span class="badge-status ${isComplete ? 'completed' : (isProtection ? 'approved' : 'wbs-rel')}"><i data-lucide="${isProtection ? 'shield-check' : 'radio'}" style="width:12px;height:12px;"></i> ${isProtection ? 'อุปกรณ์ป้องกัน 115 kV' : 'สายส่ง 115 kV'}</span></td>
          <td class="cell-multiline cell-bold" onclick="if(window.openPsctmItemProjectDetail) window.openPsctmItemProjectDetail('${escapeHtml(item.name).replace(/'/g, "\\'")}', 'transmission', ${liveIdArg})" style="cursor: pointer;" title="คลิกเพื่อดูรายละเอียดโครงการ">
            <span style="color: var(--pea-purple); text-decoration: underline; text-decoration-color: rgba(116,44,129,0.3); text-underline-offset: 3px;">${escapeHtml(item.name)}</span> <i class="fa-solid fa-arrow-up-right-from-square" style="font-size: 10px; margin-left: 4px; opacity: 0.7;"></i>
            <br><small style="color:var(--text-muted); font-weight:normal;">${subLineMeta}</small>
          </td>
          <td style="font-weight:500;">${escapeHtml(item.builder)}</td>
          <td>
            ${renderProgressCellHtml(prog, progLabel, !!item._liveProjectId, item._liveUpdatedAt, findMatchingClsdProject(item, 'transmission'), item._liveStatus)}
          </td>
          <td class="cell-multiline">${formatTableRemarks(item.remarks, prog)}</td>
        </tr>
      `;
    });

    // Add active substations
    subList.forEach(item => {
      const prog = Number(item.displayProgress ?? item.progress) || 0;
      if (!matchDrill(prog)) return;
      const progLabel = formatItemProgressLabel(item, prog);
      const isComplete = prog >= 100 || item._liveStatus === 'แล้วเสร็จ';
      const liveIdArg = (item._liveProjectId !== undefined && item._liveProjectId !== null) ? `'${escapeHtml(String(item._liveProjectId)).replace(/'/g, "\\'")}'` : 'null';
      rowsHtml += `
        <tr>
          <td><span class="badge-status ${isComplete ? 'completed' : 'wbs-crtd'}"><i data-lucide="zap" style="width:12px;height:12px;"></i> สถานีไฟฟ้า</span></td>
          <td class="cell-multiline cell-bold" onclick="if(window.openPsctmItemProjectDetail) window.openPsctmItemProjectDetail('${escapeHtml(item.name).replace(/'/g, "\\'")}', 'substation', ${liveIdArg})" style="cursor: pointer;" title="คลิกเพื่อดูรายละเอียดโครงการ">
            <span style="color: var(--pea-purple); text-decoration: underline; text-decoration-color: rgba(116,44,129,0.3); text-underline-offset: 3px;">${escapeHtml(item.name)}</span> <i class="fa-solid fa-arrow-up-right-from-square" style="font-size: 10px; margin-left: 4px; opacity: 0.7;"></i>
            <br><small style="color:var(--text-muted); font-weight:normal;">${escapeHtml(item.project)} (WBS: ${escapeHtml(item.wbs)})</small>
          </td>
          <td style="font-weight:500;">${escapeHtml(item.contractor)}</td>
          <td>
            ${renderProgressCellHtml(prog, progLabel, !!item._liveProjectId, item._liveUpdatedAt, findMatchingClsdProject(item, 'substation'), item._liveStatus)}
          </td>
          <td class="cell-multiline">${formatTableRemarks(item.statusText, prog)}</td>
        </tr>
      `;
    });

    tableBody.innerHTML = rowsHtml || '<tr><td colspan="5" style="text-align: center; padding: 25px; color: var(--text-muted);">ไม่มีรายการงานตามเงื่อนไขที่เลือก</td></tr>';
    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons({ root: tableBody });
  }

  window.clearOverviewDrillFilter = function () {
    appState.overviewDrillFilter = 'all';
    renderOverviewTableOnly();
  };

  // Tab 1: Overview
  function renderOverviewTab() {
    renderOverviewTableOnly();
    renderOverviewCharts();
  }

  function isDashboardVisible() {
    const el = document.getElementById('psctm-dashboard-view');
    return el && el.classList.contains('active');
  }

  function renderOverviewCharts() {
    if (!isDashboardVisible()) return;
    const d = appState.data;
    if (!d || !d.transmissionLines || !d.substationsDetail) return;
    const activeData = getActiveDataset() || d;
    const transList = activeData.activeTrans || d.transmissionLines || [];
    const subList = activeData.activeSubs || d.substationsDetail || [];

    const isDark = appState.currentTheme === 'dark';
    const textColor = isDark ? '#cbd5e1' : '#475569';
    const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';

    // Category Filter event listeners
    const btnAll = document.getElementById('btnFilterOverviewAll');
    const btnTrans = document.getElementById('btnFilterOverviewTrans');
    const btnSub = document.getElementById('btnFilterOverviewSub');
    if (btnAll && !btnAll.hasAttribute('data-bound')) {
      [btnAll, btnTrans, btnSub].forEach(btn => {
        if (!btn) return;
        btn.setAttribute('data-bound', 'true');
        btn.addEventListener('click', () => {
          [btnAll, btnTrans, btnSub].forEach(b => b && b.classList.remove('active'));
          btn.classList.add('active');
          if (btn === btnAll) appState.overviewChartFilter = 'all';
          else if (btn === btnTrans) appState.overviewChartFilter = 'trans';
          else if (btn === btnSub) appState.overviewChartFilter = 'sub';
          renderOverviewCharts();
        });
      });
    }

    // Chart 1A: Progress Comparison Bar Chart
    const ctxProg = document.getElementById('overviewProgressChart');
    if (ctxProg) {
      if (appState.charts.overviewProgress) appState.charts.overviewProgress.destroy();

      const filter = appState.overviewChartFilter || 'all';
      const items = [];

      function shortLabel(str) {
        if (!str) return '';
        return str
          .replace('สถานีไฟฟ้าแรงสูง', 'สฟ.แรงสูง')
          .replace('สถานีไฟฟ้า', 'สฟ.')
          .replace(' (ชั่วคราว)', '(ช)')
          .replace(' (Renovate)', ' Renovate')
          .replace('ถึงสามแยกตลาดกำแพงแสน', '- สามแยกตลาด');
      }

      if (filter === 'all' || filter === 'trans') {
        transList.forEach(item => {
          const prog = Number(item.displayProgress ?? item.totalProgress) || 0;
          items.push({
            name: shortLabel(item.name),
            fullName: item.name,
            liveProjectId: item._liveProjectId ?? null,
            liveStatus: item._liveStatus || '',
            progress: prog,
            progressLabel: `${formatItemProgressLabel(item, prog)}%`,
            category: item.workCategory === 'protection' ? 'อุปกรณ์ป้องกัน 115 kV' : 'สายส่ง 115 kV',
            color: prog >= 100 ? '#10b981' : (prog >= 50 ? '#8b5cf6' : '#f59e0b')
          });
        });
      }
      if (filter === 'all' || filter === 'sub') {
        subList.forEach(item => {
          const prog = Number(item.displayProgress ?? item.progress) || 0;
          items.push({
            name: shortLabel(item.name),
            fullName: item.name,
            liveProjectId: item._liveProjectId ?? null,
            liveStatus: item._liveStatus || '',
            progress: prog,
            progressLabel: `${formatItemProgressLabel(item, prog)}%`,
            category: 'สถานีไฟฟ้า',
            color: prog >= 100 ? '#10b981' : (prog >= 50 ? '#0ea5e9' : '#f59e0b')
          });
        });
      }

      if (ctxProg.parentElement) {
        ctxProg.parentElement.style.minHeight = `${Math.max(380, items.length * 32 + 64)}px`;
      }

      const vpWidth = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const isNarrowMobile = vpWidth <= 640;
      const isTabletPortrait = vpWidth > 640 && vpWidth <= 960;
      const truncateAxisLabel = (txt, maxLen) => {
        const s = String(txt || '').trim();
        return s.length > maxLen ? (s.slice(0, maxLen - 1) + '…') : s;
      };
      const labels = items.map(i => isNarrowMobile
        ? truncateAxisLabel(i.name, 18)
        : (isTabletPortrait ? truncateAxisLabel(i.name, 30) : i.name));
      const fullNames = items.map(i => i.fullName || i.name);
      const values = items.map(i => i.progress);
      const formattedLabels = items.map(i => i.progressLabel);
      const colors = items.map(i => i.color);

      appState.charts.overviewProgress = new Chart(ctxProg, {
        type: 'bar',
        plugins: [chartValueLabelsPlugin],
        data: {
          labels: labels,
          fullLabels: fullNames,
          datasets: [{
            label: 'ผลงานความก้าวหน้า (%)',
            data: values,
            fullNames: fullNames,
            formattedLabels: formattedLabels,
            backgroundColor: colors,
            borderRadius: 8,
            barThickness: items.length > 6 ? 18 : 26
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          indexAxis: 'y',
          onHover: function(evt, elements) {
            if (evt?.native?.target) evt.native.target.style.cursor = elements.length ? 'pointer' : 'default';
          },
          onClick: function(evt, elements) {
            if (!elements || !elements.length) return;
            const it = items[elements[0].index];
            if (it && window.openPsctmItemProjectDetail) {
              const kind = (it.category === 'สายส่ง 115 kV' || it.category === 'อุปกรณ์ป้องกัน 115 kV') ? 'transmission' : 'substation';
              window.openPsctmItemProjectDetail(it.fullName, kind, it.liveProjectId);
            }
          },
          layout: {
            padding: { left: isNarrowMobile ? 4 : 10, right: isNarrowMobile ? 22 : 30, top: 4, bottom: 4 }
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                title: function(tooltipItems) {
                  const idx = tooltipItems?.[0]?.dataIndex;
                  return (idx !== undefined && fullNames[idx]) ? fullNames[idx] : '';
                },
                label: function(c) {
                  const it = items[c.dataIndex];
                  const stText = getConstructionStatusMeta(it.progress, it.liveStatus).label;
                  return ` [${it.category}] ความก้าวหน้า: ${it.progressLabel} (${stText})`;
                },
                afterLabel: function() {
                  return ' 👆 คลิกเพื่อเปิดรายละเอียดโครงการ';
                }
              }
            }
          },
          scales: {
            x: {
              min: 0,
              max: 110,
              ticks: {
                color: textColor,
                stepSize: 20,
                callback: function(v) { return v > 100 ? '' : v + '%'; }
              },
              grid: { color: gridColor }
            },
            y: {
              ticks: {
                color: textColor,
                font: { family: 'Prompt', size: isNarrowMobile ? 10 : 11 },
                autoSkip: false
              },
              grid: { display: false }
            }
          }
        }
      });
    }

    // Chart 1B: Status Distribution Doughnut Chart
    const ctxDonut = document.getElementById('overviewStatusDonutChart');
    if (ctxDonut) {
      if (appState.charts.overviewStatusDonut) appState.charts.overviewStatusDonut.destroy();

      const allItems = [
        ...transList.map(t => ({ p: Number(t.displayProgress ?? t.totalProgress) || 0 })),
        ...subList.map(s => ({ p: Number(s.displayProgress ?? s.progress) || 0 }))
      ];

      const completedCount = allItems.filter(i => i.p >= 100).length;
      const underConstructionCount = allItems.filter(i => i.p < 100).length;
      const totalCount = allItems.length;

      const avgProgress = totalCount > 0
        ? (allItems.reduce((sum, cur) => sum + cur.p, 0) / totalCount).toFixed(1)
        : 0;

      appState.charts.overviewStatusDonut = new Chart(ctxDonut, {
        type: 'doughnut',
        plugins: [donutCenterTextPlugin],
        data: {
          labels: [
            `แล้วเสร็จ (100%): ${completedCount} งาน`,
            `อยู่ระหว่างก่อสร้าง (< 100%): ${underConstructionCount} งาน`
          ],
          datasets: [{
            data: [completedCount, underConstructionCount],
            backgroundColor: ['#10b981', '#8b5cf6'],
            borderWidth: 2,
            borderColor: isDark ? '#141e33' : '#ffffff',
            hoverOffset: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '72%',
          onHover: function(evt, elements) {
            if (evt?.native?.target) evt.native.target.style.cursor = elements.length ? 'pointer' : 'default';
          },
          onClick: function(evt, elements) {
            if (!elements || !elements.length) return;
            const targetFilter = elements[0].index === 0 ? 'completed' : 'active';
            appState.overviewDrillFilter = (appState.overviewDrillFilter === targetFilter) ? 'all' : targetFilter;
            renderOverviewTableOnly();
            scrollToDrillTarget('#tab-overview .dashboard-card');
          },
          plugins: {
            donutCenter: {
              text: `${avgProgress}%`,
              subText: `เฉลี่ยรวม (${totalCount} งาน)`,
              subColor: '#10b981'
            },
            legend: {
              position: 'bottom',
              labels: {
                color: textColor,
                font: { family: 'Prompt', size: 11 },
                padding: 12,
                boxWidth: 12,
                boxHeight: 12,
                usePointStyle: true
              }
            },
            tooltip: {
              callbacks: {
                label: function(c) {
                  const val = c.raw;
                  const pct = totalCount > 0 ? ((val / totalCount) * 100).toFixed(1) : 0;
                  return ` จำนวน ${val} งาน (${pct}%)`;
                },
                afterLabel: function() {
                  return ' 👆 คลิกเพื่อกรองตารางด้านล่าง';
                }
              }
            }
          }
        }
      });
    }
  }

  // Tab 2: Transmission Lines
  function renderTransmissionTab() {
    const d = appState.data;
    const tableBody = document.getElementById('transTableBody');
    const projectFilter = document.getElementById('filterTransProject');
    const searchInput = document.getElementById('searchTransInput');

    if (!tableBody) return;

    const activeData = getActiveDataset() || d;
    const transList = activeData.activeTrans || d.transmissionLines || [];
    const transYrCtx = getTransmissionYearContext(appState.selectedYear, transList);

    const prevYrTh = document.getElementById('transTablePrevYearTh');
    if (prevYrTh) {
      prevYrTh.textContent = transYrCtx.mode === 'all' ? 'สะสมปีก่อน (%)' : `สะสมปี ${transYrCtx.shortPrevYr} (%)`;
    }
    const currYrTh = document.getElementById('transTableCurrYearTh');
    if (currYrTh) {
      currYrTh.textContent = transYrCtx.mode === 'all' ? 'ผลงานรายเดือนล่าสุด' : `ผลงานปี ${transYrCtx.shortYr} รายเดือน`;
    }

    // Sync filter options dynamically so web-added projects appear immediately
    if (projectFilter) {
      const prevSel = projectFilter.value || 'all';
      const projects = [...new Set((d.transmissionLines || []).map(t => t.project).filter(Boolean))];
      projectFilter.innerHTML = '<option value="all">ทุกโครงการ</option>' + projects.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('');
      projectFilter.value = projects.includes(prevSel) ? prevSel : 'all';

      if (!projectFilter.hasAttribute('data-bound')) {
        projectFilter.setAttribute('data-bound', 'true');
        projectFilter.addEventListener('change', () => appState._filterTransTable && appState._filterTransTable());
      }
      if (searchInput && !searchInput.hasAttribute('data-bound')) {
        searchInput.setAttribute('data-bound', 'true');
        let transSearchRaf = null;
        searchInput.addEventListener('input', () => {
          if (transSearchRaf) cancelAnimationFrame(transSearchRaf);
          transSearchRaf = requestAnimationFrame(() => { transSearchRaf = null; if (appState._filterTransTable) appState._filterTransTable(); });
        });
      }
    }

    function filterTransTable() {
      const searchVal = searchInput ? searchInput.value.toLowerCase().trim() : '';
      const selectedProj = projectFilter ? projectFilter.value : 'all';

      const filtered = transList.filter(item => {
        const matchesProj = selectedProj === 'all' || item.project === selectedProj;
        const matchesSearch = !searchVal ||
          item.name.toLowerCase().includes(searchVal) ||
          item.project.toLowerCase().includes(searchVal) ||
          item.builder.toLowerCase().includes(searchVal) ||
          item.remarks.toLowerCase().includes(searchVal);
        return matchesProj && matchesSearch;
      });

      const masterTrans = Array.isArray(d.transmissionLines) ? d.transmissionLines : [];
      tableBody.innerHTML = filtered.length > 0 ? filtered.map(item => {
        const prog = Number(item.displayProgress ?? item.totalProgress) || 0;
        const progLabel = formatItemProgressLabel(item, prog);
        const isComplete = prog >= 100;
        let rawTransIdx = masterTrans.indexOf(item);
        if (rawTransIdx < 0) {
          rawTransIdx = masterTrans.findIndex(t => t && t.name === item.name && t.project === item.project);
        }
        const editBtnHtml = (window.PCTSConstructionManager && typeof window.PCTSConstructionManager.renderTransEditButtonHtml === 'function')
          ? window.PCTSConstructionManager.renderTransEditButtonHtml(rawTransIdx)
          : '';
        const thaiMonthsOrder = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
        const monthlySource = getMonthlyDataForYear(item, appState.selectedYear);
        const carryOverProg = getCarryOverProgressForYear(item, appState.selectedYear);
        const monthlyCols = Object.entries(monthlySource)
          .filter(([m, v]) => Number(v) > 0)
          .sort(([a], [b]) => {
            const idxA = thaiMonthsOrder.indexOf(a);
            const idxB = thaiMonthsOrder.indexOf(b);
            if (idxA !== -1 && idxB !== -1) return idxA - idxB;
            if (idxA !== -1) return -1;
            if (idxB !== -1) return 1;
            return a.localeCompare(b, 'th');
          })
          .map(([m, v]) => `<span class="monthly-pill"><span>${m}</span><b>${v}%</b></span>`)
          .join('');

        const liveIdArg = (item._liveProjectId !== undefined && item._liveProjectId !== null) ? `'${escapeHtml(String(item._liveProjectId)).replace(/'/g, "\\'")}'` : 'null';
        return `
          <tr>
            <td class="cell-num font-bold">${item.no}</td>
            <td><span class="badge-status ${item.workCategory === 'protection' ? 'approved' : 'wbs-rel'}">${escapeHtml(item.project)}</span></td>
            <td class="cell-multiline cell-bold" onclick="if(window.openPsctmItemProjectDetail) window.openPsctmItemProjectDetail('${escapeHtml(item.name).replace(/'/g, "\\'")}', 'transmission', ${liveIdArg})" style="cursor: pointer;" title="คลิกเพื่อดูรายละเอียดโครงการ">
              <span style="color: var(--pea-purple); text-decoration: underline; text-decoration-color: rgba(116,44,129,0.3); text-underline-offset: 3px;">${escapeHtml(item.name)}</span> <i class="fa-solid fa-arrow-up-right-from-square" style="font-size: 10px; margin-left: 4px; opacity: 0.7;"></i>
            </td>
            <td class="cell-num font-bold" style="color:var(--color-info);">${formatKm(item.circuitKm)}</td>
            <td style="font-weight:500;">${escapeHtml(item.builder)}</td>
            <td class="cell-num font-bold">${carryOverProg}%</td>
            <td style="white-space:normal; min-width: 140px; max-width: 220px;">
              <div class="monthly-pill-grid">${monthlyCols || '<span style="color:var(--text-muted);">-</span>'}</div>
            </td>
            <td>
              ${renderProgressCellHtml(prog, progLabel, !!item._liveProjectId, item._liveUpdatedAt, findMatchingClsdProject(item, 'transmission'), item._liveStatus)}
            </td>
            <td class="cell-multiline">
              ${formatTableRemarks(item.remarks, prog)}
              ${editBtnHtml}
            </td>
          </tr>
        `;
      }).join('') : '<tr><td colspan="9" style="text-align: center; padding: 25px; color: var(--text-muted);">ไม่มีรายการงานสายส่งที่ดำเนินงานในปีนี้</td></tr>';
      lucide.createIcons({ root: tableBody });
    }

    appState._filterTransTable = filterTransTable;
    filterTransTable();
    renderTransmissionCharts();
  }

  function renderTransmissionCharts() {
    if (!isDashboardVisible()) return;
    const d = appState.data;
    if (!d || !d.transmissionLines || d.transmissionLines.length === 0) return;

    const activeData = getActiveDataset() || d;
    const transList = activeData.activeTrans || d.transmissionLines || [];

    const isDark = appState.currentTheme === 'dark';
    const textColor = isDark ? '#cbd5e1' : '#475569';
    const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';

    function getCompactTransLabel(item, idx) {
      const noPrefix = `${item.no || (idx + 1)}. `;
      const raw = String(item.name || '').trim();
      if (!raw) return `${noPrefix}สายส่ง 115 kV`;

      const abbr = (s) => s
        .replace(/สถานีไฟฟ้าแรงสูง|สถานีไฟฟ้าย่อย|สถานีไฟฟ้า|สถานีไฟฟ้|สฟฟ\.|สฟ\./g, '')
        .replace(/สมุทรสาคร\s*/g, 'สค.')
        .replace(/กาญจนบุรี\s*/g, 'กจ.')
        .replace(/กระทุ่มแบน\s*/g, 'กบ.')
        .replace(/\(ชั่วคราว\)/g, '(ช)')
        .replace(/\s*\(กฟผ\.\)\s*/g, '')
        .replace(/\s+/g, ' ')
        .trim();

      const tapMatch = raw.match(/^tap\s*line\s*\([^)]*\)\s*[-–]\s*(.+)$/i);
      if (tapMatch) return `${noPrefix}Tap line → ${abbr(tapMatch[1])}`;

      const ctMatch = raw.match(/^cut\s*&\s*turn\s*\([^)]*\)\s*[-–]\s*(.+)$/i);
      if (ctMatch) return `${noPrefix}Cut&Turn → ${abbr(ctMatch[1])}`;

      if (raw.includes('เพิ่มจุดจ่ายไฟ')) {
        const m = raw.match(/เพิ่มจุดจ่ายไฟที่\s*(\d+)/);
        const loc = abbr(raw.replace(/เพิ่มจุดจ่ายไฟที่\s*\d+/g, '').replace(/ถึง.*$/, ''));
        return `${noPrefix}${loc || 'จุดจ่ายไฟ'} (จุดที่ ${m ? m[1] : '2'})`;
      }

      const shortStr = abbr(raw).replace(/\s*-\s*/g, ' – ');
      return noPrefix + (shortStr.length > 26 ? shortStr.slice(0, 24) + '…' : shortStr);
    }

    // Chart 2A: Horizontal Progress & Distance Comparison (Zero Overlap, Crystal Clear)
    const ctxKm = document.getElementById('transKmProgressChart');
    if (ctxKm) {
      if (appState.charts.transKmProgress) appState.charts.transKmProgress.destroy();
      if (ctxKm.parentElement) {
        ctxKm.parentElement.style.minHeight = `${Math.max(330, transList.length * 40 + 70)}px`;
      }

      const labels = transList.map((t, i) => getCompactTransLabel(t, i));
      const fullNames = transList.map((t, i) => t.name || labels[i]);
      const kmData = transList.map(t => Number(t.circuitKm) || 0);
      const progData = transList.map(t => Number(t.displayProgress ?? t.totalProgress) || 0);
      const totalKm = kmData.reduce((s, v) => s + v, 0);
      const barLabels = transList.map((t, i) => {
        const pTxt = formatItemProgressLabel(t, progData[i]);
        return `${pTxt}%  (${kmData[i].toFixed(2)} กม.)`;
      });

      appState.charts.transKmProgress = new Chart(ctxKm, {
        type: 'bar',
        plugins: [chartValueLabelsPlugin],
        data: {
          labels: labels,
          fullLabels: fullNames,
          datasets: [
            {
              label: 'ผลงานสะสม (%) พร้อมระยะทาง (วงจร-กม.)',
              data: progData,
              fullNames: fullNames,
              formattedLabels: barLabels,
              backgroundColor: progData.map(p => p >= 100 ? '#10b981' : (p >= 50 ? '#8b5cf6' : '#f59e0b')),
              borderRadius: 8,
              barPercentage: 0.74,
              categoryPercentage: 0.84
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          indexAxis: 'y',
          onHover: function(evt, elements) {
            if (evt?.native?.target) evt.native.target.style.cursor = elements.length ? 'pointer' : 'default';
          },
          onClick: function(evt, elements) {
            if (!elements || !elements.length) return;
            const item = transList[elements[0].index];
            if (item && window.openPsctmItemProjectDetail) {
              window.openPsctmItemProjectDetail(item.name, 'transmission', item._liveProjectId ?? null);
            }
          },
          layout: {
            padding: { left: 4, right: 16, top: 4, bottom: 4 }
          },
          plugins: {
            subtitle: {
              display: true,
              text: `รวมระยะทางทั้งหมด ${totalKm.toFixed(2)} วงจร-กม.  ·  สีเขียว = แล้วเสร็จ (100%)  ·  สีส้ม/ม่วง = อยู่ระหว่างก่อสร้าง`,
              color: textColor,
              font: { family: 'Prompt', size: 10.5, weight: '500' },
              padding: { bottom: 10 }
            },
            legend: { display: false },
            tooltip: {
              callbacks: {
                title: function(items) {
                  const idx = items[0]?.dataIndex ?? 0;
                  return transList[idx]?.name || labels[idx];
                },
                label: function(c) {
                  const idx = c.dataIndex;
                  const pTxt = formatItemProgressLabel(transList[idx], progData[idx]);
                  const stText = progData[idx] >= 100 ? 'แล้วเสร็จ' : 'อยู่ระหว่างก่อสร้าง';
                  return [
                    ` ผลงานสะสม: ${pTxt}% (${stText})`,
                    ` ระยะทางสายส่ง: ${kmData[idx].toFixed(2)} วงจร-กม.`
                  ];
                },
                afterLabel: function() {
                  return ' 👆 คลิกเพื่อเปิดรายละเอียดสายส่ง';
                }
              }
            }
          },
          scales: {
            x: {
              min: 0,
              max: 105,
              ticks: {
                color: textColor,
                stepSize: 20,
                font: { family: 'Prompt', size: 10.5 },
                callback: function(v) { return v > 100 ? '' : v + '%'; }
              },
              grid: { color: gridColor }
            },
            y: {
              ticks: {
                color: textColor,
                font: { family: 'Prompt', size: 11, weight: '500' },
                autoSkip: false
              },
              grid: { display: false }
            }
          }
        }
      });
    }

    // Chart 2B: Transmission Monthly / Cumulative Chart (Distinct Colors, Crisp Lines / Monthly Bars)
    const transTitleEl = document.getElementById('transMonthlyChartTitle');
    if (transTitleEl) {
      transTitleEl.textContent = (!appState.selectedYear || appState.selectedYear === 'all')
        ? 'แนวโน้มผลงานสายส่งรายเดือน (ทุกปีโครงการ)'
        : `แนวโน้มผลงานสายส่งรายเดือน ประจำปี ${appState.selectedYear}`;
    }
    const ctxMonthly = document.getElementById('transMonthlyChart');
    if (ctxMonthly) {
      if (appState.charts.transMonthly) appState.charts.transMonthly.destroy();

      // Mode toggles
      const btnCumul = document.getElementById('btnTransModeCumulative');
      const btnMonth = document.getElementById('btnTransModeMonthly');
      if (btnCumul && !btnCumul.hasAttribute('data-bound')) {
        [btnCumul, btnMonth].forEach(btn => {
          if (!btn) return;
          btn.setAttribute('data-bound', 'true');
          btn.addEventListener('click', () => {
            [btnCumul, btnMonth].forEach(b => b && b.classList.remove('active'));
            btn.classList.add('active');
            appState.transChartMode = (btn === btnCumul) ? 'cumulative' : 'monthly';
            renderTransmissionCharts();
          });
        });
      }

      const isCumulative = (appState.transChartMode || 'cumulative') === 'cumulative';
      const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
      // 8 distinct high-contrast colors so no two lines ever share the same color
      const palette = ['#7c3aed', '#0284c7', '#10b981', '#f59e0b', '#e11d48', '#0d9488', '#4f46e5', '#ea580c'];

      const chartYrCtx = getTransmissionYearContext(appState.selectedYear, transList);
      const currentThaiYr = new Date().getFullYear() + 543;
      const datasets = transList.map((item, idx) => {
        const monthlySource = getMonthlyDataForYear(item, appState.selectedYear);
        const curProg = Number(item.displayProgress ?? item.totalProgress) || 0;
        const isActiveWork = curProg < 100;
        let dataValues = [];
        if (isCumulative) {
          let running = getCarryOverProgressForYear(item, appState.selectedYear);
          dataValues = months.map(m => {
            running += Number(monthlySource[m] || 0);
            return Math.min(100, running);
          });
          if (item._liveProjectId && chartYrCtx.year === currentThaiYr) {
            const curMonthIdx = Math.max(0, Math.min(11, new Date().getMonth()));
            for (let mi = curMonthIdx; mi < 12; mi++) {
              if (curProg > dataValues[mi]) dataValues[mi] = Math.min(100, curProg);
            }
          }
        } else {
          dataValues = months.map(m => Number(monthlySource[m] || 0));
        }

        const color = palette[idx % palette.length];
        const shortLbl = getCompactTransLabel(item, idx);
        if (isCumulative) {
          return {
            label: shortLbl,
            fullName: item.name,
            data: dataValues,
            borderColor: color,
            backgroundColor: color,
            fill: false,
            tension: 0.25,
            borderWidth: isActiveWork ? 3.2 : 2.1,
            pointRadius: isActiveWork ? 4.2 : 2.6,
            pointHoverRadius: 6,
            pointBackgroundColor: '#ffffff',
            pointBorderColor: color,
            pointBorderWidth: 2
          };
        }
        return {
          label: shortLbl,
          fullName: item.name,
          data: dataValues,
          backgroundColor: color,
          borderRadius: 4,
          maxBarThickness: 16
        };
      });

      appState.charts.transMonthly = new Chart(ctxMonthly, {
        type: isCumulative ? 'line' : 'bar',
        data: {
          labels: months,
          datasets: datasets
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: {
            mode: 'index',
            intersect: false
          },
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                color: textColor,
                font: { family: 'Prompt', size: 10.5 },
                boxWidth: 10,
                boxHeight: 10,
                padding: 10,
                usePointStyle: true
              }
            },
            tooltip: {
              callbacks: {
                label: function(c) {
                  if (!isCumulative && Number(c.raw) === 0) return null;
                  const full = c.dataset.fullName || c.dataset.label;
                  return ` ${full}: ${c.raw}%`;
                }
              }
            }
          },
          scales: {
            x: {
              ticks: { color: textColor, font: { family: 'Prompt', size: 10.5 } },
              grid: { display: false }
            },
            y: {
              min: 0,
              max: isCumulative ? 105 : undefined,
              ticks: {
                color: textColor,
                stepSize: isCumulative ? 20 : undefined,
                font: { family: 'Prompt', size: 10.5 },
                callback: function(v) { return (isCumulative && v > 100) ? '' : v + '%'; }
              },
              grid: { color: gridColor },
              title: {
                display: true,
                text: isCumulative ? 'ผลงานสะสมรวม (%)' : 'ผลงานประจำเดือน (%)',
                color: textColor,
                font: { family: 'Prompt', size: 10.5 }
              }
            }
          }
        }
      });
    }
  }

  let stationModalFilter = {
    projectName: 'all',
    status: 'all',
    search: ''
  };

  function ensureSubstationsEnriched(d) {
    if (!d || !d.substationsSummary || !d.substationsSummary.programs) return;
    const defaultPrograms = window.DEFAULT_DASHBOARD_DATA && window.DEFAULT_DASHBOARD_DATA.substationsSummary
      ? window.DEFAULT_DASHBOARD_DATA.substationsSummary.programs
      : null;

    if (!defaultPrograms) return;

    d.substationsSummary.programs.forEach(prog => {
      if (!prog.stations || prog.stations.length === 0) {
        const matched = defaultPrograms.find(dp => dp.name === prog.name);
        if (matched && matched.stations) {
          prog.stations = JSON.parse(JSON.stringify(matched.stations));
        }
      }
    });
  }

  // Tab 3: Substations
  function renderSubstationsTab() {
    const d = appState.data;
    if (!d) return;

    ensureSubstationsEnriched(d);

    // Macro Summary Table
    const sumTableBody = document.getElementById('subSummaryTableBody');
    const sumTableFoot = document.getElementById('subSummaryTableFoot');
    if (sumTableBody && d.substationsSummary && d.substationsSummary.programs) {
      let totTarget = 0, totCompleted = 0, totInProgress = 0, totProcuring = 0;

      sumTableBody.innerHTML = d.substationsSummary.programs.map(p => {
        totTarget += p.target || 0;
        totCompleted += p.completed || 0;
        totInProgress += p.inProgress || 0;
        totProcuring += p.procuring || 0;

        const safeProgNameArg = escapeHtml(p.name).replace(/'/g, "\\'");
        const safeProgNameHtml = escapeHtml(p.name);
        const targetBtn = `<button type="button" class="btn-stat-count target" onclick="window.openStationModal('${safeProgNameArg}', 'all')" title="คลิกดูรายชื่อสถานีทั้งหมดในโครงการ ${safeProgNameHtml} (${p.target} สถานี)">${p.target} <i data-lucide="chevron-right" style="width:13px;height:13px;"></i></button>`;

        const completedBtn = p.completed > 0
          ? `<button type="button" class="btn-stat-count completed" onclick="window.openStationModal('${safeProgNameArg}', 'completed')" title="คลิกดูสถานีที่ก่อสร้างแล้วเสร็จในโครงการ ${safeProgNameHtml} (${p.completed} สถานี)">${p.completed} <i data-lucide="check-circle-2" style="width:13px;height:13px;"></i></button>`
          : `<span class="stat-count-zero">-</span>`;

        const inProgressBtn = p.inProgress > 0
          ? `<button type="button" class="btn-stat-count in-progress" onclick="window.openStationModal('${safeProgNameArg}', 'inProgress')" title="คลิกดูสถานีที่อยู่ระหว่างดำเนินการในโครงการ ${safeProgNameHtml} (${p.inProgress} สถานี)">${p.inProgress} <i data-lucide="clock" style="width:13px;height:13px;"></i></button>`
          : `<span class="stat-count-zero">-</span>`;

        const procuringBtn = p.procuring > 0
          ? `<button type="button" class="btn-stat-count procuring" onclick="window.openStationModal('${safeProgNameArg}', 'procuring')" title="คลิกดูสถานีที่รอจัดจ้างในโครงการ ${safeProgNameHtml} (${p.procuring} สถานี)">${p.procuring} <i data-lucide="hourglass" style="width:13px;height:13px;"></i></button>`
          : `<span class="stat-count-zero">-</span>`;

        return `
          <tr>
            <td class="cell-bold">${safeProgNameHtml}</td>
            <td class="cell-num">${targetBtn}</td>
            <td class="cell-num">${completedBtn}</td>
            <td class="cell-num">${inProgressBtn}</td>
            <td class="cell-num">${procuringBtn}</td>
            <td class="cell-multiline" style="font-size:0.82rem; color:var(--text-secondary);">${escapeHtml(p.notes || '-')}</td>
          </tr>
        `;
      }).join('');

      // Sync dynamic total station count labels across Tab 3 UI
      const donutTitleEl = document.getElementById('subSummaryDonutTitleText');
      if (donutTitleEl) donutTitleEl.textContent = `สัดส่วนสถานะสถานีไฟฟ้าทั้งหมด (รวม ${totTarget} สถานี)`;
      const tableTitleEl = document.getElementById('subSummaryTableTitleText');
      if (tableTitleEl) tableTitleEl.textContent = `สรุปภาพรวมสถานีไฟฟ้าตามแผนงานโครงการ (รวม ${totTarget} สถานี)`;
      const btnViewAllEl = document.getElementById('btnViewAllSubstations');
      if (btnViewAllEl) {
        btnViewAllEl.title = `ดูรายชื่อสถานีไฟฟ้าทั้งหมด ${totTarget} สถานี`;
        btnViewAllEl.innerHTML = `<i data-lucide="layout-list" style="width: 15px; height: 15px;"></i> ดูรายชื่อสถานีทั้งหมด (${totTarget} สถานี)`;
        lucide.createIcons({ root: btnViewAllEl });
      }

      if (sumTableFoot) {
        sumTableFoot.innerHTML = `
          <tr class="sub-summary-footer">
            <td class="cell-bold">ยอดรวมทั้งหมด</td>
            <td class="cell-num">
              <button type="button" class="btn-stat-count target font-bold" onclick="window.openStationModal('all', 'all')" title="คลิกดูรายชื่อสถานีทั้งหมด ${totTarget} สถานี">
                ${totTarget} แห่ง <i data-lucide="layout-list" style="width:13px;height:13px;"></i>
              </button>
            </td>
            <td class="cell-num">
              <button type="button" class="btn-stat-count completed font-bold" onclick="window.openStationModal('all', 'completed')" title="คลิกดูสถานีที่แล้วเสร็จทั้งหมด (${totCompleted} แห่ง)">
                ${totCompleted} แห่ง <i data-lucide="check-circle-2" style="width:13px;height:13px;"></i>
              </button>
            </td>
            <td class="cell-num">
              ${totInProgress > 0 ? `
                <button type="button" class="btn-stat-count in-progress font-bold" onclick="window.openStationModal('all', 'inProgress')" title="คลิกดูสถานีที่อยู่ระหว่างดำเนินการทั้งหมด (${totInProgress} แห่ง)">
                  ${totInProgress} แห่ง <i data-lucide="clock" style="width:13px;height:13px;"></i>
                </button>
              ` : '<span class="stat-count-zero">-</span>'}
            </td>
            <td class="cell-num">
              ${totProcuring > 0 ? `
                <button type="button" class="btn-stat-count procuring font-bold" onclick="window.openStationModal('all', 'procuring')" title="คลิกดูสถานีที่รอจัดจ้างทั้งหมด (${totProcuring} แห่ง)">
                  ${totProcuring} แห่ง <i data-lucide="hourglass" style="width:13px;height:13px;"></i>
                </button>
              ` : '<span class="stat-count-zero">-</span>'}
            </td>
            <td style="font-size:0.82rem; color:var(--text-secondary); font-weight:normal;">รวมทั้งสิ้น ${totTarget} สถานีในพื้นที่ กฟก.3</td>
          </tr>
        `;
      }

      lucide.createIcons({ root: sumTableBody });
      if (sumTableFoot) lucide.createIcons({ root: sumTableFoot });
    }

    // Active Substations Detail Table
    const detailTableBody = document.getElementById('subDetailTableBody');
    const searchInput = document.getElementById('searchSubInput');
    const activeData = getActiveDataset() || d;
    const subList = activeData.activeSubs || d.substationsDetail || [];

    if (detailTableBody) {
      function filterSubTable() {
        const searchVal = searchInput ? searchInput.value.toLowerCase().trim() : '';
        const filtered = subList.filter(item => {
          return !searchVal ||
            item.name.toLowerCase().includes(searchVal) ||
            item.project.toLowerCase().includes(searchVal) ||
            item.wbs.toLowerCase().includes(searchVal) ||
            item.contractor.toLowerCase().includes(searchVal) ||
            item.statusText.toLowerCase().includes(searchVal);
        });

        const masterSubs = Array.isArray(d.substationsDetail) ? d.substationsDetail : [];
        detailTableBody.innerHTML = filtered.length > 0 ? filtered.map(item => {
          const prog = Number(item.displayProgress ?? item.progress) || 0;
          const progLabel = formatItemProgressLabel(item, prog);
          const isComplete = prog >= 100;
          let rawSubIdx = masterSubs.indexOf(item);
          if (rawSubIdx < 0) {
            rawSubIdx = masterSubs.findIndex(s => s && s.name === item.name && s.wbs === item.wbs);
          }
          const subEditBtnHtml = (window.PCTSConstructionManager && typeof window.PCTSConstructionManager.renderSubEditButtonHtml === 'function')
            ? window.PCTSConstructionManager.renderSubEditButtonHtml(rawSubIdx)
            : '';
          const liveIdArg = (item._liveProjectId !== undefined && item._liveProjectId !== null) ? `'${escapeHtml(String(item._liveProjectId)).replace(/'/g, "\\'")}'` : 'null';
          return `
            <tr>
              <td class="cell-num font-bold">${item.no}</td>
              <td><span class="badge-status wbs-rel">${escapeHtml(item.project)}</span></td>
              <td class="cell-bold" onclick="if(window.openPsctmItemProjectDetail) window.openPsctmItemProjectDetail('${escapeHtml(item.name).replace(/'/g, "\\'")}', 'substation', ${liveIdArg})" style="cursor: pointer;" title="คลิกเพื่อดูรายละเอียดโครงการ">
                <span style="color: var(--pea-purple); text-decoration: underline; text-decoration-color: rgba(116,44,129,0.3); text-underline-offset: 3px;">${escapeHtml(item.name)}</span> <i class="fa-solid fa-arrow-up-right-from-square" style="font-size: 10px; margin-left: 4px; opacity: 0.7;"></i>
              </td>
              <td style="font-family:monospace; font-size:0.8rem; background:var(--bg-secondary); padding:2px 6px; border-radius:4px; display:inline-block; margin-top:4px;">${escapeHtml(item.wbs)}</td>
              <td style="font-weight:500;">${escapeHtml(item.contractor)}</td>
              <td style="font-size:0.82rem;">${escapeHtml(item.contract)}<br><small style="color:var(--text-muted);">${item.duration && item.duration !== '-' ? escapeHtml(String(item.duration)) + ' วัน' : ''}</small></td>
              <td>
                ${renderProgressCellHtml(prog, progLabel, !!item._liveProjectId, item._liveUpdatedAt, findMatchingClsdProject(item, 'substation'), item._liveStatus)}
              </td>
              <td style="font-size:0.82rem; white-space:normal; max-width:180px;">${item.supervisor ? escapeHtml(item.supervisor).replace(/\n/g, '<br>') : '-'}</td>
              <td class="cell-multiline">
                ${formatTableRemarks(item.statusText, prog)}
                ${subEditBtnHtml}
              </td>
            </tr>
          `;
        }).join('') : '<tr><td colspan="9" style="text-align: center; padding: 25px; color: var(--text-muted);">ไม่มีรายการสถานีไฟฟ้าที่อยู่ระหว่างดำเนินการในปีนี้</td></tr>';
        lucide.createIcons({ root: detailTableBody });
      }

      appState._filterSubTable = filterSubTable;
      if (searchInput && !searchInput.hasAttribute('data-bound')) {
        searchInput.setAttribute('data-bound', 'true');
        let subSearchRaf = null;
        searchInput.addEventListener('input', () => {
          if (subSearchRaf) cancelAnimationFrame(subSearchRaf);
          subSearchRaf = requestAnimationFrame(() => { subSearchRaf = null; if (appState._filterSubTable) appState._filterSubTable(); });
        });
      }
      filterSubTable();
    }

    renderSubstationsCharts();
  }

  function renderSubstationsCharts() {
    if (!isDashboardVisible()) return;
    const d = appState.data;
    if (!d || !d.substationsSummary) return;

    const activeData = getActiveDataset() || d;
    const subList = activeData.activeSubs || d.substationsDetail || [];

    const isDark = appState.currentTheme === 'dark';
    const textColor = isDark ? '#cbd5e1' : '#475569';
    const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';

    // Chart 3A: 30 Substations Donut Chart
    const ctxDonut = document.getElementById('subSummaryDonutChart');
    if (ctxDonut) {
      if (appState.charts.subSummaryDonut) appState.charts.subSummaryDonut.destroy();

      const completed = Number(d.substationsSummary.completed ?? 0);
      const inProgress = Number(d.substationsSummary.inProgress ?? 0);
      const procuring = Number(d.substationsSummary.procuring ?? 0);
      const total = Number(d.substationsSummary.totalSubstations ?? (completed + inProgress + procuring)) || 0;
      const compPct = total > 0 ? ((completed / total) * 100).toFixed(1) : '0.0';

      appState.charts.subSummaryDonut = new Chart(ctxDonut, {
        type: 'doughnut',
        plugins: [donutCenterTextPlugin],
        data: {
          labels: [
            `แล้วเสร็จ: ${completed} แห่ง`,
            `อยู่ระหว่างก่อสร้าง: ${inProgress} แห่ง`,
            `รอจัดจ้าง / ดำเนินการ: ${procuring} แห่ง`
          ],
          datasets: [{
            data: [completed, inProgress, procuring],
            backgroundColor: ['#10b981', '#0ea5e9', '#f59e0b'],
            borderWidth: 2,
            borderColor: isDark ? '#141e33' : '#ffffff',
            hoverOffset: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '72%',
          onHover: function(evt, elements) {
            if (evt?.native?.target) evt.native.target.style.cursor = elements.length ? 'pointer' : 'default';
          },
          onClick: function(evt, elements) {
            if (!elements || !elements.length) return;
            const stMap = ['completed', 'inProgress', 'procuring'];
            if (window.openStationModal) window.openStationModal('all', stMap[elements[0].index] || 'all');
          },
          plugins: {
            donutCenter: {
              text: `${total} สถานี`,
              subText: `แล้วเสร็จ ${compPct}%`,
              subColor: '#10b981'
            },
            legend: {
              position: 'bottom',
              labels: {
                color: textColor,
                font: { family: 'Prompt', size: 11 },
                padding: 12,
                boxWidth: 12,
                boxHeight: 12,
                usePointStyle: true
              }
            },
            tooltip: {
              callbacks: {
                label: function(c) {
                  const val = c.raw;
                  const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
                  return ` จำนวน ${val} แห่ง (${pct}%)`;
                },
                afterLabel: function() {
                  return ' 👆 คลิกเพื่อดูรายชื่อสถานีไฟฟ้า';
                }
              }
            }
          }
        }
      });
    }

    // Chart 3B: Programs Stacked Bar Chart
    const ctxProgBar = document.getElementById('subProgramsBarChart');
    if (ctxProgBar && d.substationsSummary.programs) {
      if (appState.charts.subProgramsBar) appState.charts.subProgramsBar.destroy();

      const programs = d.substationsSummary.programs;
      const fullProgramNames = programs.map(p => p.name);
      const labels = programs.map(p => {
        return p.name.replace('ประจำปี ', '').replace(' (ชั่วคราว)', '(ช)');
      });
      const compData = programs.map(p => p.completed || 0);
      const inProgData = programs.map(p => p.inProgress || 0);
      const procData = programs.map(p => p.procuring || 0);

      appState.charts.subProgramsBar = new Chart(ctxProgBar, {
        type: 'bar',
        data: {
          labels: labels,
          fullLabels: fullProgramNames,
          datasets: [
            {
              label: 'แล้วเสร็จ',
              data: compData,
              fullNames: fullProgramNames,
              backgroundColor: '#10b981',
              borderRadius: 6
            },
            {
              label: 'อยู่ระหว่างก่อสร้าง',
              data: inProgData,
              fullNames: fullProgramNames,
              backgroundColor: '#0ea5e9',
              borderRadius: 6
            },
            {
              label: 'รอจัดจ้าง / ดำเนินการ',
              data: procData,
              fullNames: fullProgramNames,
              backgroundColor: '#f59e0b',
              borderRadius: 6
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          indexAxis: 'y',
          onHover: function(evt, elements) {
            if (evt?.native?.target) evt.native.target.style.cursor = elements.length ? 'pointer' : 'default';
          },
          onClick: function(evt, elements) {
            if (!elements || !elements.length) return;
            const progItem = programs[elements[0].index];
            const stMap = ['completed', 'inProgress', 'procuring'];
            const stKey = stMap[elements[0].datasetIndex] || 'all';
            if (progItem && window.openStationModal) {
              window.openStationModal(progItem.name, stKey);
            }
          },
          plugins: {
            legend: {
              position: 'top',
              labels: { color: textColor, font: { family: 'Prompt', size: 10.5 }, usePointStyle: true }
            },
            tooltip: {
              callbacks: {
                label: function(c) {
                  return ` ${c.dataset.label}: ${c.raw} แห่ง`;
                },
                afterLabel: function() {
                  return ' 👆 คลิกเพื่อเปิดรายชื่อสถานีในแผนงานนี้';
                }
              }
            }
          },
          scales: {
            x: {
              stacked: true,
              ticks: { color: textColor, stepSize: 2, font: { family: 'Prompt', size: 10.5 } },
              grid: { color: gridColor },
              title: { display: true, text: 'จำนวนสถานี (แห่ง)', color: textColor, font: { family: 'Prompt', size: 10.5 } }
            },
            y: {
              stacked: true,
              ticks: { color: textColor, font: { family: 'Prompt', size: 11 } },
              grid: { display: false }
            }
          }
        }
      });
    }

    // Chart 3C: Active Substations Progress Bar Chart
    const ctxActive = document.getElementById('subActiveProgressChart');
    if (ctxActive) {
      if (appState.charts.subActiveProgress) appState.charts.subActiveProgress.destroy();
      if (ctxActive.parentElement) {
        ctxActive.parentElement.style.minHeight = `${Math.max(240, subList.length * 38 + 60)}px`;
      }

      const fullSubNames = subList.map(s => s.name);
      const labels = subList.map(s => {
        return s.name.replace('สถานีไฟฟ้า', 'สฟ.').replace(' (ชั่วคราว)', '(ช)');
      });
      const data = subList.map(s => Number(s.displayProgress ?? s.progress) || 0);
      const formattedLabels = subList.map((s, i) => `${formatItemProgressLabel(s, data[i])}%`);
      const colors = data.map(p => p >= 100 ? '#10b981' : (p >= 50 ? '#8b5cf6' : (p > 20 ? '#0ea5e9' : '#f59e0b')));

      appState.charts.subActiveProgress = new Chart(ctxActive, {
        type: 'bar',
        plugins: [chartValueLabelsPlugin],
        data: {
          labels: labels,
          fullLabels: fullSubNames,
          datasets: [{
            label: 'ผลงานความก้าวหน้า (%)',
            data: data,
            fullNames: fullSubNames,
            formattedLabels: formattedLabels,
            backgroundColor: colors,
            borderRadius: 8,
            barThickness: 22
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          indexAxis: 'y',
          onHover: function(evt, elements) {
            if (evt?.native?.target) evt.native.target.style.cursor = elements.length ? 'pointer' : 'default';
          },
          onClick: function(evt, elements) {
            if (!elements || !elements.length) return;
            const s = subList[elements[0].index];
            if (s && window.openPsctmItemProjectDetail) {
              window.openPsctmItemProjectDetail(s.name, 'substation', s._liveProjectId ?? null);
            }
          },
          layout: {
            padding: { left: 10, right: 30, top: 4, bottom: 4 }
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: function(c) {
                  const s = subList[c.dataIndex] || {};
                  const lbl = formattedLabels[c.dataIndex] || `${c.raw}%`;
                  const stText = getConstructionStatusMeta(Number(c.raw), s._liveStatus).label;
                  return ` ความก้าวหน้า: ${lbl} (${stText}) | ผู้รับจ้าง: ${s.contractor || '-'}`;
                },
                afterLabel: function() {
                  return ' 👆 คลิกเพื่อเปิดรายละเอียดสถานีไฟฟ้า';
                }
              }
            }
          },
          scales: {
            x: {
              min: 0,
              max: 110,
              ticks: {
                color: textColor,
                stepSize: 20,
                callback: v => v > 100 ? '' : v + '%'
              },
              grid: { color: gridColor }
            },
            y: {
              ticks: { color: textColor, font: { family: 'Prompt', size: 11 }, autoSkip: false },
              grid: { display: false }
            }
          }
        }
      });
    }
  }

  window.openStationModal = function (projectName = 'all', statusFilter = 'all') {
    const d = appState.data;
    if (!d || !d.substationsSummary) return;

    ensureSubstationsEnriched(d);

    stationModalFilter.projectName = projectName;
    stationModalFilter.status = statusFilter;
    stationModalFilter.search = '';

    const searchInput = document.getElementById('stationModalSearch');
    if (searchInput) searchInput.value = '';

    renderStationModal();

    const modal = document.getElementById('stationListModal');
    if (modal) modal.classList.add('active');
  };

  window.refreshStationListModalIfOpen = function () {
    const modal = document.getElementById('stationListModal');
    if (modal && modal.classList.contains('active')) {
      renderStationModal();
    }
  };

  function renderStationModal() {
    const d = appState.data;
    if (!d || !d.substationsSummary || !d.substationsSummary.programs) return;

    const modalTitle = document.getElementById('stationListModalTitle');
    const modalSubtitle = document.getElementById('stationListModalSubtitle');
    const pillsContainer = document.getElementById('stationModalPills');
    const cardsContainer = document.getElementById('stationCardsContainer');

    // 1. Gather all stations matching project filter (preserve exact program & station indices for editing)
    let allRelevantStations = [];
    d.substationsSummary.programs.forEach((prog, progIdx) => {
      if (stationModalFilter.projectName === 'all' || prog.name === stationModalFilter.projectName) {
        (prog.stations || []).forEach((st, stIdx) => {
          allRelevantStations.push({
            ...st,
            projectName: prog.name,
            _progIdx: progIdx,
            _stationIdx: stIdx
          });
        });
      }
    });

    // Counts for pills
    const countAll = allRelevantStations.filter(s => s.status !== 'cancelled').length;
    const countCompleted = allRelevantStations.filter(s => s.status === 'completed').length;
    const countInProgress = allRelevantStations.filter(s => s.status === 'inProgress').length;
    const countProcuring = allRelevantStations.filter(s => s.status === 'procuring').length;
    const countCancelled = allRelevantStations.filter(s => s.status === 'cancelled').length;

    // Set Title and Subtitle
    const projLabel = stationModalFilter.projectName === 'all' ? `ภาพรวมทุกโครงการ (รวม ${countAll} สถานี)` : `โครงการ ${stationModalFilter.projectName}`;
    let statusLabel = '';
    if (stationModalFilter.status === 'completed') statusLabel = ' - แล้วเสร็จ';
    else if (stationModalFilter.status === 'inProgress') statusLabel = ' - อยู่ระหว่างก่อสร้าง';
    else if (stationModalFilter.status === 'procuring') statusLabel = ' - รอจัดจ้าง / ดำเนินการ';
    else if (stationModalFilter.status === 'cancelled') statusLabel = ' - ยกเลิกโครงการ';

    if (modalTitle) {
      modalTitle.innerHTML = `<i data-lucide="building-2" style="width: 20px; height: 20px; color: var(--pea-purple);"></i> รายชื่อสถานีไฟฟ้า ${projLabel}${statusLabel}`;
    }
    if (modalSubtitle) {
      modalSubtitle.textContent = `แสดงสถานีไฟฟ้าตามเงื่อนไขที่เลือก (คลิกเลือกสถานะเพื่อกรอง หรือค้นหาชื่อสถานีไฟฟ้าได้)`;
    }

    // Render Filter Pills
    if (pillsContainer) {
      const pills = [
        { id: 'all', label: `ทั้งหมด (${countAll})` },
        { id: 'completed', label: `แล้วเสร็จ (${countCompleted})` },
        { id: 'inProgress', label: `อยู่ระหว่างก่อสร้าง (${countInProgress})` },
        { id: 'procuring', label: `รอจัดจ้าง (${countProcuring})` }
      ];
      if (countCancelled > 0) {
        pills.push({ id: 'cancelled', label: `ยกเลิก (${countCancelled})` });
      }

      pillsContainer.innerHTML = pills.map(p => `
        <button type="button" class="modal-filter-pill ${stationModalFilter.status === p.id ? 'active' : ''}" data-status="${p.id}">
          ${p.label}
        </button>
      `).join('');

      pillsContainer.querySelectorAll('.modal-filter-pill').forEach(btn => {
        btn.addEventListener('click', () => {
          stationModalFilter.status = btn.getAttribute('data-status');
          renderStationModal();
        });
      });
    }

    // Filter by status and search
    const searchVal = stationModalFilter.search.toLowerCase().trim();
    const filteredStations = allRelevantStations.filter(st => {
      let matchStatus = true;
      if (stationModalFilter.status !== 'all') {
        matchStatus = st.status === stationModalFilter.status;
      } else {
        matchStatus = st.status !== 'cancelled';
      }

      let matchSearch = true;
      if (searchVal) {
        matchSearch = st.name.toLowerCase().includes(searchVal) ||
                      (st.category && st.category.toLowerCase().includes(searchVal)) ||
                      (st.projectName && st.projectName.toLowerCase().includes(searchVal)) ||
                      (st.notes && st.notes.toLowerCase().includes(searchVal));
      }

      return matchStatus && matchSearch;
    });

    // Render Cards
    if (cardsContainer) {
      if (filteredStations.length === 0) {
        cardsContainer.innerHTML = `
          <div style="grid-column: 1 / -1; text-align: center; padding: 2.5rem; color: var(--text-muted);">
            <i data-lucide="inbox" style="width: 32px; height: 32px; margin-bottom: 0.5rem; opacity: 0.6;"></i>
            <p>ไม่พบสถานีไฟฟ้าที่ตรงตามเงื่อนไข</p>
          </div>
        `;
      } else {
        cardsContainer.innerHTML = filteredStations.map(st => {
          let badgeClass = 'wbs-rel';
          let badgeIcon = 'info';
          let displayStatusLabel = st.statusLabel;
          const hasDetail = typeof st.detailIndex === 'number' && d.substationsDetail && d.substationsDetail[st.detailIndex];
          if (hasDetail) {
            const detItem = d.substationsDetail[st.detailIndex];
            const detProg = Number(detItem.progress) || 0;
            const detMeta = getConstructionStatusMeta(detProg, detItem._liveStatus || (st.status === 'procuring' ? st.statusLabel : ''));
            badgeClass = detMeta.isComplete ? 'approved' : detMeta.badgeClass;
            badgeIcon = detMeta.icon;
            displayStatusLabel = detMeta.label;
          } else if (st.status === 'completed') {
            badgeClass = 'approved';
            badgeIcon = 'check-circle-2';
            displayStatusLabel = 'แล้วเสร็จ';
          } else if (st.status === 'inProgress') {
            badgeClass = 'in-construction';
            badgeIcon = 'clock';
            displayStatusLabel = 'อยู่ระหว่างก่อสร้าง';
          } else if (st.status === 'procuring') {
            badgeClass = 'wbs-crtd';
            badgeIcon = 'hourglass';
          } else if (st.status === 'cancelled') {
            badgeClass = 'revising';
            badgeIcon = 'alert-triangle';
          }
          const detailLinkHtml = hasDetail
            ? `<button type="button" class="station-card-link" onclick="window.viewSubstationDetailModal(${st.detailIndex})"><i data-lucide="external-link" style="width: 13px; height: 13px;"></i> ดูรายละเอียดสัญญา / ผู้รับจ้าง / การทดสอบ</button>`
            : '';

          const macroEditHtml = (window.PCTSConstructionManager && typeof window.PCTSConstructionManager.renderMacroCardEditButtonHtml === 'function')
            ? window.PCTSConstructionManager.renderMacroCardEditButtonHtml(st._progIdx, st._stationIdx)
            : '';

          return `
            <div class="station-card">
              <div class="station-card-top">
                <div class="station-card-title">
                  <i data-lucide="zap" style="width: 16px; height: 16px; color: var(--pea-purple); flex-shrink: 0;"></i>
                  <span>${escapeHtml(st.name)}</span>
                </div>
                <span class="badge-status ${badgeClass}" style="font-size: 0.72rem; padding: 0.2rem 0.55rem;">
                  <i data-lucide="${badgeIcon}" style="width: 12px; height: 12px;"></i>
                  ${escapeHtml(displayStatusLabel)}
                </span>
              </div>
              <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
                <span class="station-card-category">${escapeHtml(st.projectName)}</span>
                <span class="station-card-category" style="background: rgba(142,36,170,0.06); border-color: rgba(142,36,170,0.2); color: var(--pea-purple);">${escapeHtml(st.category || 'สถานีไฟฟ้า')}</span>
              </div>
              <div class="station-card-notes">
                ${escapeHtml(st.notes || '-')}
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:auto;">
                ${detailLinkHtml}
                ${macroEditHtml}
              </div>
            </div>
          `;
        }).join('');
      }

      lucide.createIcons({ root: cardsContainer });
    }

    if (modalTitle) lucide.createIcons({ root: modalTitle });
  }

  // Hook for opening detailed construction modal from station card
  window.viewSubstationDetailModal = function(idx) {
    const d = appState.data;
    if (!d || !d.substationsDetail || !d.substationsDetail[idx]) return;

    appState._openSubDetailIdx = idx;
    const item = d.substationsDetail[idx];
    const progLabel = formatItemProgressLabel(item, item.progress);
    const stMeta = getConstructionStatusMeta(item.progress, item._liveStatus);
    const modal = document.getElementById('detailModal');
    const title = document.getElementById('detailModalTitle');
    const body = document.getElementById('detailModalBody');

    if (title) {
      title.innerHTML = `<i data-lucide="building-2" style="width: 20px; height: 20px; color: var(--pea-purple);"></i> รายละเอียด ${item.name}`;
    }

    if (body) {
      body.innerHTML = `
        <div style="display: flex; flex-direction: column; gap: 1rem; font-size: 0.9rem;">
          <div style="display: grid; grid-template-columns: 140px 1fr; gap: 0.5rem; padding: 0.75rem; background: var(--bg-secondary); border-radius: var(--radius-md); align-items: center;">
            <strong>โครงการ:</strong> <span>${item.project}</span>
            <strong>รหัส WBS:</strong> <span style="font-family:monospace; font-weight:600;">${item.wbs}</span>
            <strong>ผู้รับจ้าง:</strong> <span>${item.contractor}</span>
            <strong>สัญญา:</strong> <span>${item.contract} (${item.duration ? item.duration + ' วัน' : '-'})</span>
            <strong>ความก้าวหน้า:</strong> <span style="display:inline-flex; align-items:center; gap:0.5rem;"><span style="color:${stMeta.isComplete ? 'var(--color-success)' : 'var(--pea-purple)'}; font-weight:700;">${progLabel}%</span> <span class="badge-status ${stMeta.badgeClass}" style="font-size:0.72rem; padding:0.15rem 0.55rem;"><i data-lucide="${stMeta.icon}" style="width:11px;height:11px;"></i> ${stMeta.label}</span></span>
          </div>
          <div>
            <strong style="color:var(--pea-purple);">ผู้ควบคุมงาน:</strong>
            <p style="margin-top: 0.25rem; white-space: pre-line; color: var(--text-secondary);">${item.supervisor || '-'}</p>
          </div>
          ${item.committee ? `
            <div>
              <strong style="color:var(--pea-purple);">คณะกรรมการตรวจรับพัสดุ:</strong>
              <p style="margin-top: 0.25rem; white-space: pre-line; color: var(--text-secondary);">${item.committee}</p>
            </div>
          ` : ''}
          <div>
            <strong style="color:var(--pea-purple);">สถานะงานก่อสร้าง / การทดสอบ:</strong>
            <p style="margin-top: 0.25rem; white-space: pre-line; color: var(--text-secondary); background: rgba(142,36,170,0.05); padding: 0.75rem; border-radius: var(--radius-sm);">${item.statusText || '-'}</p>
          </div>
        </div>
      `;
    }

    if (modal) modal.classList.add('active');
    lucide.createIcons();
  };

  // Direct navigation hook to view Gantt schedule of a specific station (No-op per Gantt removal)
  window.viewStationGantt = function(stationNameOrKey) {
    // Gantt schedule tab removed per requirement
  };

  // Tab 4: Disbursement & WBS
  function renderDisbursementTab() {
    const d = appState.data;
    const selectProj = document.getElementById('selectDisbProject');
    const stationsTableBody = document.getElementById('disbStationsSummaryTableBody');
    const wbsTableBody = document.getElementById('wbsTableBody');
    const searchInput = document.getElementById('searchWbsInput');

    if (!d.disbursements || d.disbursements.length === 0) return;

    // Render Substation Summary Table
    if (stationsTableBody) {
      let grandBud = 0;
      let grandAct = 0;
      let grandPo = 0;
      let grandRem = 0;

      d.disbursements.forEach(p => {
        grandBud += p.totalBudget || 0;
        grandAct += p.totalActual || 0;
        grandPo += p.totalPrPo || 0;
        grandRem += p.totalRemaining || 0;
      });

      const grandPct = grandBud > 0 ? (grandAct / grandBud) * 100 : 0;

      let stationsHtml = d.disbursements.map((p, idx) => {
        const isSelected = appState.disbSelectedProjectIndex === idx;
        return `
          <tr style="${isSelected ? 'background-color: var(--pea-gradient-subtle);' : ''}">
            <td class="cell-bold">${p.projectName}</td>
            <td><span class="badge-status wbs-rel" style="font-size:0.75rem;">${p.sheetName}</span></td>
            <td class="cell-num cell-bold">${formatNumber(p.totalBudget)}</td>
            <td class="cell-num" style="color:var(--color-success); font-weight:600;">${formatNumber(p.totalActual)}</td>
            <td class="cell-num" style="color:var(--color-info);">${formatNumber(p.totalPrPo)}</td>
            <td class="cell-num" style="color:var(--color-warning);">${formatNumber(p.totalRemaining)}</td>
            <td class="cell-num font-bold">${formatPercent(p.percentDisbursed)}</td>
            <td>
              <div class="progress-container">
                <div class="progress-bar-bg">
                  <div class="progress-bar-fill ${p.percentDisbursed >= 50 ? 'success' : 'warning'}" style="width: ${Math.min(100, p.percentDisbursed)}%;"></div>
                </div>
                <span class="progress-pct">${p.percentDisbursed.toFixed(1)}%</span>
              </div>
            </td>
            <td>
              <button type="button" class="btn-secondary" style="padding:0.25rem 0.65rem; font-size:0.75rem;" onclick="window.selectDisbStation(${idx})">
                ดู WBS
              </button>
            </td>
          </tr>
        `;
      }).join('');

      // Add Grand Total Row
      stationsHtml += `
        <tr style="background: var(--bg-secondary); font-weight: 700; border-top: 2px solid var(--border-subtle);">
          <td class="cell-bold"><span class="badge-status completed">รวมทุกสถานี (${d.disbursements.length} สถานี)</span></td>
          <td>-</td>
          <td class="cell-num cell-bold" style="color:var(--pea-purple);">${formatNumber(grandBud)}</td>
          <td class="cell-num" style="color:var(--color-success);">${formatNumber(grandAct)}</td>
          <td class="cell-num" style="color:var(--color-info);">${formatNumber(grandPo)}</td>
          <td class="cell-num" style="color:var(--color-warning);">${formatNumber(grandRem)}</td>
          <td class="cell-num">${formatPercent(grandPct)}</td>
          <td>
            <div class="progress-container">
              <div class="progress-bar-bg">
                <div class="progress-bar-fill success" style="width: ${Math.min(100, grandPct)}%;"></div>
              </div>
              <span class="progress-pct">${grandPct.toFixed(1)}%</span>
            </div>
          </td>
          <td>
            <button type="button" class="btn-primary" style="padding:0.25rem 0.65rem; font-size:0.75rem;" onclick="window.selectDisbStation('all')">
              ดูทั้งหมด
            </button>
          </td>
        </tr>
      `;

      stationsTableBody.innerHTML = stationsHtml;
    }

    // Populate select dropdown
    if (selectProj && selectProj.options.length === 0) {
      const allOpt = document.createElement('option');
      allOpt.value = 'all';
      allOpt.textContent = 'ภาพรวมทุกสถานี (รวมทุกโครงการ)';
      selectProj.appendChild(allOpt);

      d.disbursements.forEach((p, idx) => {
        const opt = document.createElement('option');
        opt.value = idx;
        opt.textContent = `${p.projectName} (${p.sheetName})`;
        selectProj.appendChild(opt);
      });

      selectProj.addEventListener('change', () => {
        appState.disbSelectedProjectIndex = selectProj.value === 'all' ? 'all' : parseInt(selectProj.value, 10);
        updateDisbProjectView();
        // renderDisbursementTab(); // Omitted per requirement // refresh selected row highlight in summary table
      });

      if (searchInput) searchInput.addEventListener('input', updateWbsTable);
    }

    // Expose select function to global window
    window.selectDisbStation = function (val) {
      appState.disbSelectedProjectIndex = val;
      if (selectProj) selectProj.value = val;
      updateDisbProjectView();
      // renderDisbursementTab(); // Omitted per requirement
      // Scroll down smoothly to WBS table if specific station chosen
      if (val !== 'all') {
        const wbsSection = document.getElementById('wbsTableBody');
        if (wbsSection) wbsSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    };

    appState.updateDisbProjectView = updateDisbProjectView;
    updateDisbProjectView();

    function updateDisbProjectView() {
      const isAll = appState.disbSelectedProjectIndex === 'all';

      let currBud = 0;
      let origBud = 0;
      let actTot = 0;
      let prPo = 0;
      let remTot = 0;

      if (isAll) {
        d.disbursements.forEach(p => {
          currBud += p.totalBudget || 0;
          origBud += (p.summary ? p.summary.origBudget : p.totalBudget) || 0;
          actTot += p.totalActual || 0;
          prPo += p.totalPrPo || 0;
          remTot += p.totalRemaining || 0;
        });
      } else {
        const proj = d.disbursements[appState.disbSelectedProjectIndex] || d.disbursements[0];
        if (proj) {
          currBud = proj.totalBudget || 0;
          origBud = proj.summary ? proj.summary.origBudget : proj.totalBudget;
          actTot = proj.totalActual || 0;
          prPo = proj.totalPrPo || 0;
          remTot = proj.totalRemaining || 0;
        }
      }

      const actPct = currBud > 0 ? (actTot / currBud) * 100 : 0;
      const commitPct = currBud > 0 ? ((actTot + prPo) / currBud) * 100 : 0;

      // Update Mini KPIs
      document.getElementById('disbCurrentBudget').textContent = `${formatNumber(currBud)} บาท`;
      document.getElementById('disbOrigBudget').textContent = `งบต้นแบบ: ${formatNumber(origBud)} บาท`;
      document.getElementById('disbActualTotal').textContent = `${formatNumber(actTot)} บาท`;
      document.getElementById('disbActualPct').textContent = `สัดส่วนเบิกจ่าย ${formatPercent(actPct)}`;
      document.getElementById('disbPrPo').textContent = `${formatNumber(prPo)} บาท`;
      document.getElementById('disbCommitPct').textContent = `รวมผูกพัน ${formatPercent(commitPct)}`;
      document.getElementById('disbRemaining').textContent = `${formatNumber(remTot)} บาท`;

      renderDisbSummaryCharts();
      renderDisbChart(isAll);
      updateWbsTable();
    }

    function updateWbsTable() {
      if (!wbsTableBody) return;
      const isAll = appState.disbSelectedProjectIndex === 'all';
      const searchVal = searchInput ? searchInput.value.toLowerCase().trim() : '';

      let items = [];
      if (isAll) {
        d.disbursements.forEach(p => {
          p.wbsItems.forEach(item => {
            items.push({ ...item, projName: p.projectName, sheetName: p.sheetName });
          });
        });
      } else {
        const proj = d.disbursements[appState.disbSelectedProjectIndex] || d.disbursements[0];
        if (proj) {
          items = proj.wbsItems.map(item => ({ ...item, projName: proj.projectName, sheetName: proj.sheetName }));
        }
      }

      const filtered = items.filter(item => {
        return !searchVal ||
          item.wbs.toLowerCase().includes(searchVal) ||
          item.desc.toLowerCase().includes(searchVal) ||
          item.status.toLowerCase().includes(searchVal) ||
          (item.projName && item.projName.toLowerCase().includes(searchVal));
      });

      wbsTableBody.innerHTML = filtered.map(item => {
        const isRel = item.status.includes('REL');
        const isCrtd = item.status.includes('CRTD');
        const statusBadgeClass = isRel ? 'wbs-rel' : isCrtd ? 'wbs-crtd' : 'approved';
        const pct = item.currBudget > 0 ? (item.actTotal / item.currBudget) * 100 : 0;

        return `
          <tr>
            <td style="font-family:monospace; font-size:0.82rem; font-weight:600;">
              ${item.wbs}
              ${isAll ? `<br><small style="color:var(--text-muted);">${item.sheetName}</small>` : ''}
            </td>
            <td class="cell-multiline cell-bold">
              ${item.desc}
              ${isAll ? `<br><small style="color:var(--pea-purple); font-weight:normal;">${item.projName}</small>` : ''}
            </td>
            <td><span class="badge-status ${statusBadgeClass}" style="font-size:0.72rem;">${item.status.substring(0, 15)}</span></td>
            <td class="cell-num">${formatNumber(item.currBudget)}</td>
            <td class="cell-num" style="color:var(--color-success); font-weight:600;">${formatNumber(item.actTotal)}</td>
            <td class="cell-num" style="color:var(--color-info);">${formatNumber(item.prPo)}</td>
            <td class="cell-num" style="color:var(--color-warning);">${formatNumber(item.remBudget)}</td>
            <td>
              <div class="progress-container">
                <div class="progress-bar-bg">
                  <div class="progress-bar-fill ${pct >= 100 ? 'success' : pct > 0 ? 'warning' : ''}" style="width: ${Math.min(100, pct)}%;"></div>
                </div>
                <span class="progress-pct">${pct.toFixed(1)}%</span>
              </div>
            </td>
          </tr>
        `;
      }).join('');
    }

    function renderDisbSummaryCharts() {
      appState.renderDisbSummaryCharts = renderDisbSummaryCharts;
      const isDark = appState.currentTheme === 'dark';
      const textColor = isDark ? '#cbd5e1' : '#475569';
      const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';

      // Chart 4A: Stacked Stations Budget (MB)
      const ctxStacked = document.getElementById('disbStationsStackedChart');
      if (ctxStacked && d.disbursements) {
        if (appState.charts.disbStationsStacked) appState.charts.disbStationsStacked.destroy();

        const fullProjNames = d.disbursements.map(p => p.projectName);
        const labels = d.disbursements.map(p => {
          return p.projectName.replace('สถานีไฟฟ้า', 'สฟ.').replace(' (ชั่วคราว)', '(ช)');
        });
        const actMB = d.disbursements.map(p => Number((p.totalActual / 1e6).toFixed(2)));
        const poMB = d.disbursements.map(p => Number((p.totalPrPo / 1e6).toFixed(2)));
        const remMB = d.disbursements.map(p => Number((p.totalRemaining / 1e6).toFixed(2)));

        appState.charts.disbStationsStacked = new Chart(ctxStacked, {
          type: 'bar',
          data: {
            labels: labels,
            fullLabels: fullProjNames,
            datasets: [
              {
                label: 'เบิกจ่ายจริง (Act.)',
                data: actMB,
                fullNames: fullProjNames,
                backgroundColor: '#10b981',
                borderRadius: 6
              },
              {
                label: 'ภาระผูกพัน (PR/PO)',
                data: poMB,
                fullNames: fullProjNames,
                backgroundColor: '#0ea5e9',
                borderRadius: 6
              },
              {
                label: 'งบประมาณคงเหลือ',
                data: remMB,
                fullNames: fullProjNames,
                backgroundColor: isDark ? '#334155' : '#cbd5e1',
                borderRadius: 6
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            indexAxis: 'y',
            plugins: {
              legend: {
                position: 'top',
                labels: { color: textColor, font: { family: 'Prompt', size: 10.5 }, usePointStyle: true }
              },
              tooltip: {
                callbacks: {
                  label: function(c) {
                    const st = d.disbursements[c.dataIndex];
                    const tot = st.totalBudget || 1;
                    const pct = ((c.raw * 1e6 / tot) * 100).toFixed(1);
                    return ` ${c.dataset.label}: ${c.raw.toFixed(2)} ล้านบาท (${pct}%)`;
                  }
                }
              }
            },
            scales: {
              x: {
                stacked: true,
                ticks: {
                  color: textColor,
                  font: { family: 'Prompt', size: 10.5 },
                  callback: v => v + ' ลบ.'
                },
                grid: { color: gridColor },
                title: { display: true, text: 'งบประมาณ (ล้านบาท)', color: textColor, font: { family: 'Prompt', size: 10.5 } }
              },
              y: {
                stacked: true,
                ticks: { color: textColor, font: { family: 'Prompt', size: 11 } },
                grid: { display: false }
              }
            }
          }
        });
      }

      // Chart 4B: Overall Disbursement Ratio Donut
      const ctxDonut = document.getElementById('disbOverviewDonutChart');
      if (ctxDonut && d.disbursements) {
        if (appState.charts.disbOverviewDonut) appState.charts.disbOverviewDonut.destroy();

        let totBud = 0, totAct = 0, totPo = 0, totRem = 0;
        d.disbursements.forEach(p => {
          totBud += p.totalBudget || 0;
          totAct += p.totalActual || 0;
          totPo += p.totalPrPo || 0;
          totRem += p.totalRemaining || 0;
        });

        const actMB = Number((totAct / 1e6).toFixed(2));
        const poMB = Number((totPo / 1e6).toFixed(2));
        const remMB = Number((totRem / 1e6).toFixed(2));
        const totMB = Number((totBud / 1e6).toFixed(2));
        const actPct = totBud > 0 ? ((totAct / totBud) * 100).toFixed(1) : 0;
        const poPct = totBud > 0 ? ((totPo / totBud) * 100).toFixed(1) : 0;
        const remPct = totBud > 0 ? ((totRem / totBud) * 100).toFixed(1) : 0;

        appState.charts.disbOverviewDonut = new Chart(ctxDonut, {
          type: 'doughnut',
          data: {
            labels: [
              `เบิกจ่ายจริง: ${actMB} ลบ. (${actPct}%)`,
              `ภาระผูกพัน: ${poMB} ลบ. (${poPct}%)`,
              `คงเหลือ: ${remMB} ลบ. (${remPct}%)`
            ],
            datasets: [{
              data: [actMB, poMB, remMB],
              backgroundColor: ['#10b981', '#0ea5e9', isDark ? '#334155' : '#cbd5e1'],
              borderWidth: 2,
              borderColor: isDark ? '#141e33' : '#ffffff',
              hoverOffset: 6
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '70%',
            plugins: {
              legend: {
                position: 'bottom',
                labels: {
                  color: textColor,
                  font: { family: 'Prompt', size: 10.5 },
                  padding: 10,
                  boxWidth: 12,
                  boxHeight: 12,
                  usePointStyle: true
                }
              },
              tooltip: {
                callbacks: {
                  label: function(c) {
                    return ` ${c.label}`;
                  }
                }
              },
              donutCenter: {
                text: `${actPct}%`,
                subText: `เบิกจ่ายแล้ว (${totMB} ลบ.)`
              }
            }
          }
        });
      }
    }

    function renderDisbChart(isAll) {
      appState.renderDisbChart = renderDisbChart;
      const ctx = document.getElementById('disbDetailChart');
      if (!ctx) return;
      if (appState.charts.disbDetail) appState.charts.disbDetail.destroy();

      // Setup Unit Toggle buttons
      const btnMB = document.getElementById('btnDisbUnitMB');
      const btnTHB = document.getElementById('btnDisbUnitTHB');
      if (btnMB && !btnMB.hasAttribute('data-bound')) {
        [btnMB, btnTHB].forEach(btn => {
          if (!btn) return;
          btn.setAttribute('data-bound', 'true');
          btn.addEventListener('click', () => {
            [btnMB, btnTHB].forEach(b => b && b.classList.remove('active'));
            btn.classList.add('active');
            appState.disbUnit = (btn === btnMB) ? 'mb' : 'thb';
            renderDisbChart(appState.disbSelectedProjectIndex === 'all');
          });
        });
      }

      const isMB = (appState.disbUnit || 'mb') === 'mb';
      const isDark = appState.currentTheme === 'dark';
      const textColor = isDark ? '#cbd5e1' : '#475569';
      const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';

      let labels = [];
      let fullNames = [];
      let budData = [];
      let actData = [];
      let poData = [];

      if (isAll) {
        fullNames = d.disbursements.map(p => p.projectName);
        labels = d.disbursements.map(p => p.projectName.replace('สถานีไฟฟ้า', 'สฟ.').replace(' (ชั่วคราว)', '(ช)'));
        budData = d.disbursements.map(p => isMB ? Number((p.totalBudget / 1e6).toFixed(2)) : p.totalBudget);
        actData = d.disbursements.map(p => isMB ? Number((p.totalActual / 1e6).toFixed(2)) : p.totalActual);
        poData = d.disbursements.map(p => isMB ? Number((p.totalPrPo / 1e6).toFixed(2)) : p.totalPrPo);
      } else {
        const proj = d.disbursements[appState.disbSelectedProjectIndex] || d.disbursements[0];
        if (proj) {
          const topItems = proj.wbsItems.slice(0, 10);
          fullNames = topItems.map(i => i.desc);
          labels = topItems.map(i => i.desc.length > 22 ? i.desc.substring(0, 20) + '…' : i.desc);
          budData = topItems.map(i => isMB ? Number((i.currBudget / 1e6).toFixed(2)) : i.currBudget);
          actData = topItems.map(i => isMB ? Number((i.actTotal / 1e6).toFixed(2)) : i.actTotal);
          poData = topItems.map(i => isMB ? Number((i.prPo / 1e6).toFixed(2)) : i.prPo);
        }
      }

      appState.charts.disbDetail = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: labels,
          fullLabels: fullNames,
          datasets: [
            {
              label: 'งบประมาณปัจจุบัน',
              data: budData,
              fullNames: fullNames,
              backgroundColor: '#8b5cf6',
              borderRadius: 6
            },
            {
              label: 'เบิกจ่ายจริง (Act.)',
              data: actData,
              fullNames: fullNames,
              backgroundColor: '#10b981',
              borderRadius: 6
            },
            {
              label: 'ภาระผูกพัน (PR/PO)',
              data: poData,
              fullNames: fullNames,
              backgroundColor: '#0ea5e9',
              borderRadius: 6
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'top',
              labels: { color: textColor, font: { family: 'Prompt', size: 10.5 }, usePointStyle: true }
            },
            tooltip: {
              callbacks: {
                label: function (c) {
                  if (isMB) return ` ${c.dataset.label}: ${c.raw.toFixed(2)} ล้านบาท`;
                  return ` ${c.dataset.label}: ${formatNumber(c.raw)} บาท`;
                }
              }
            }
          },
          scales: {
            x: {
              ticks: { color: textColor, font: { family: 'Prompt', size: 10.5 } },
              grid: { display: false }
            },
            y: {
              ticks: {
                color: textColor,
                font: { family: 'Prompt', size: 10.5 },
                callback: function (val) {
                  return isMB ? val + ' ลบ.' : (val / 1e6).toFixed(1) + 'M';
                }
              },
              grid: { color: gridColor },
              title: {
                display: true,
                text: isMB ? 'จำนวนเงิน (ล้านบาท)' : 'จำนวนเงิน (บาท)',
                color: textColor,
                font: { family: 'Prompt', size: 10.5 }
              }
            }
          }
        }
      });
    }
  }

  // Tab 5: Permits Tracking
  function renderPermitsTab() {
    const d = appState.data || {};
    const tableBody = document.getElementById('permitsTableBody');
    const searchInput = document.getElementById('searchPermitInput');
    const pillsContainer = document.getElementById('permitFilterPills');

    if (!tableBody) return;

    // Guarantee permits data is never silently dropped if cached/loaded dashboard lacks it
    if ((!Array.isArray(d.permits) || d.permits.length === 0) && window.DEFAULT_DASHBOARD_DATA && Array.isArray(window.DEFAULT_DASHBOARD_DATA.permits)) {
      d.permits = window.DEFAULT_DASHBOARD_DATA.permits;
    }

    const activeData = getActiveDataset() || d;
    const permitList = (Array.isArray(activeData.activePermits) && activeData.activePermits.length > 0)
      ? activeData.activePermits
      : (Array.isArray(d.permits) ? d.permits : []);

    if (!appState.permitFilter) appState.permitFilter = 'all';

    // Update Pill Counts
    const totalAll = permitList.length;
    const totalSub = permitList.filter(p => String(p?.workType || '').includes('สถานี')).length;
    const totalTrans = permitList.filter(p => String(p?.workType || '').includes('สายส่ง')).length;
    const totalApproved = permitList.filter(p => p?.statusGroup === 'approved').length;
    const totalPending = permitList.filter(p => p?.statusGroup === 'pending').length;
    const totalRevising = permitList.filter(p => p?.statusGroup === 'revising').length;

    const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setTxt('countPillAll', totalAll);
    setTxt('countPillSub', totalSub);
    setTxt('countPillTrans', totalTrans);
    setTxt('countPillApproved', totalApproved);
    setTxt('countPillPending', totalPending);
    setTxt('countPillRevising', totalRevising);
    const permitDonutTitleEl = document.getElementById('permitsDonutChartTitleText');
    if (permitDonutTitleEl) {
      permitDonutTitleEl.textContent = `สัดส่วนสถานะการขออนุญาต (${totalAll} งาน)`;
    }

    // Auto-reset pill filter to 'all' if current filter has 0 items for the selected year while permits exist
    const countByFilter = {
      all: totalAll,
      substation: totalSub,
      transmission: totalTrans,
      approved: totalApproved,
      pending: totalPending,
      revising: totalRevising
    };
    if (appState.permitFilter !== 'all' && totalAll > 0 && (countByFilter[appState.permitFilter] || 0) === 0) {
      appState.permitFilter = 'all';
    }
    if (pillsContainer) {
      pillsContainer.querySelectorAll('.filter-pill').forEach(p => {
        p.classList.toggle('active', (p.getAttribute('data-filter') || 'all') === appState.permitFilter);
      });
    }

    // Filter pills event listeners
    if (pillsContainer && !pillsContainer.hasAttribute('data-initialized')) {
      pillsContainer.setAttribute('data-initialized', 'true');
      const pills = pillsContainer.querySelectorAll('.filter-pill');
      pills.forEach(pill => {
        pill.addEventListener('click', () => {
          pills.forEach(p => p.classList.remove('active'));
          pill.classList.add('active');
          appState.permitFilter = pill.getAttribute('data-filter') || 'all';
          if (appState._filterPermits) appState._filterPermits();
        });
      });

      if (searchInput) {
        let permSearchRaf = null;
        searchInput.addEventListener('input', () => {
          if (permSearchRaf) cancelAnimationFrame(permSearchRaf);
          permSearchRaf = requestAnimationFrame(() => { permSearchRaf = null; if (appState._filterPermits) appState._filterPermits(); });
        });
      }
    }

    function renderPermitSlaAndDrillBars() {
      // SLA Alert Summary Bar (shows when any pending/revising permit has waited >= 30 days)
      const slaBar = document.getElementById('permitSlaAlertBar');
      if (slaBar) {
        let overdueCount = 0;
        let warnCount = 0;
        if (window.PCTSPermitManager && typeof window.PCTSPermitManager.computeSLA === 'function') {
          permitList.forEach(p => {
            const sla = window.PCTSPermitManager.computeSLA(p);
            if (!sla) return;
            if (sla.days > 45) overdueCount++;
            else if (sla.days >= 30) warnCount++;
          });
        }
        const totalAlert = overdueCount + warnCount;
        if (totalAlert > 0) {
          const msg = overdueCount > 0
            ? `พบงานขออนุญาตค้างพิจารณานานเกิน SLA (>45 วัน) ${overdueCount} งาน${warnCount > 0 ? ` และใกล้ครบ SLA (30–45 วัน) ${warnCount} งาน` : ''}`
            : `พบงานขออนุญาตใกล้ครบกำหนด SLA (รอผล 30–45 วัน) จำนวน ${warnCount} งาน`;
          slaBar.innerHTML = `
            <div class="permit-sla-alert-bar">
              <span><i class="fa-solid fa-triangle-exclamation"></i> ${msg}</span>
              <button type="button" class="pcts-drill-reset-btn" style="border-color:rgba(220,38,38,0.35);color:#b91c1c;" onclick="window.togglePermitSlaFilter()">
                ${appState.permitSlaOnly ? '<i class="fa-solid fa-xmark"></i> แสดงทุกรายการ' : '<i class="fa-solid fa-filter"></i> ดูเฉพาะงานค้าง SLA'}
              </button>
            </div>
          `;
        } else {
          slaBar.innerHTML = '';
        }
      }

      // Chart Drill-Down Active Indicator Bar
      const drillBar = document.getElementById('permitDrillFilterBar');
      if (drillBar) {
        const chips = [];
        if (appState.permitDrillAuthority) {
          chips.push(`<span class="pcts-drill-chip"><i class="fa-solid fa-building"></i> หน่วยงาน: ${escapeHtml(appState.permitDrillAuthority)}</span>`);
        }
        if (appState.permitSlaOnly) {
          chips.push(`<span class="pcts-drill-chip" style="background:rgba(220,38,38,0.1);color:#b91c1c;"><i class="fa-regular fa-hourglass-half"></i> เฉพาะงานค้าง SLA (≥ 30 วัน)</span>`);
        }
        if (chips.length > 0) {
          drillBar.innerHTML = `
            <div class="pcts-drill-banner">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">${chips.join('')}</div>
              <button type="button" class="pcts-drill-reset-btn" onclick="window.clearPermitDrillFilter()">
                <i class="fa-solid fa-xmark"></i> ล้างตัวกรอง
              </button>
            </div>
          `;
        } else {
          drillBar.innerHTML = '';
        }
      }
    }

    window.clearPermitDrillFilter = function () {
      appState.permitFilter = 'all';
      appState.permitDrillAuthority = '';
      appState.permitSlaOnly = false;
      if (searchInput) {
        searchInput.value = '';
        searchInput.dataset.userTyped = '0';
      }
      if (pillsContainer) {
        pillsContainer.querySelectorAll('.filter-pill').forEach(p => {
          p.classList.toggle('active', (p.getAttribute('data-filter') || 'all') === 'all');
        });
      }
      if (appState._filterPermits) appState._filterPermits();
    };

    window.togglePermitSlaFilter = function () {
      appState.permitSlaOnly = !appState.permitSlaOnly;
      if (appState._filterPermits) appState._filterPermits();
    };

    function filterPermits() {
      // Never allow browser password-manager autofill (e.g. saved login email) to silently filter out all permit rows
      if (searchInput && searchInput.value && searchInput.dataset.userTyped !== '1') {
        const vLower = searchInput.value.trim().toLowerCase();
        const userEmail = String(window.currentUserEmail || window.currentUser?.email || '').trim().toLowerCase();
        if ((userEmail && vLower === userEmail) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vLower)) {
          searchInput.value = '';
        }
      }
      const searchVal = searchInput ? searchInput.value.toLowerCase().trim() : '';
      if (!searchVal && appState.permitDrillAuthority) appState.permitDrillAuthority = '';
      const filter = appState.permitFilter || 'all';
      renderPermitSlaAndDrillBars();

      const filtered = permitList.filter(item => {
        if (!item) return false;
        const wt = String(item.workType || '');
        const pName = String(item.projectName || '');
        const pDetail = String(item.permitDetail || '');
        const auth = String(item.authority || '');
        const stTxt = String(item.statusText || '');

        let matchesPill = true;
        if (filter === 'substation') matchesPill = wt.includes('สถานี');
        else if (filter === 'transmission') matchesPill = wt.includes('สายส่ง');
        else if (filter === 'approved') matchesPill = item.statusGroup === 'approved';
        else if (filter === 'pending') matchesPill = item.statusGroup === 'pending';
        else if (filter === 'revising') matchesPill = item.statusGroup === 'revising';

        if (appState.permitSlaOnly) {
          const sla = window.PCTSPermitManager ? window.PCTSPermitManager.computeSLA(item) : null;
          if (!sla || sla.days < 30) return false;
        }

        const matchesSearch = !searchVal ||
          pName.toLowerCase().includes(searchVal) ||
          pDetail.toLowerCase().includes(searchVal) ||
          auth.toLowerCase().includes(searchVal) ||
          stTxt.toLowerCase().includes(searchVal);

        return matchesPill && matchesSearch;
      });

      const masterPermits = Array.isArray(d.permits) ? d.permits : [];
      tableBody.innerHTML = filtered.length > 0 ? filtered.map((item, idx) => {
        const wt = String(item.workType || '-');
        const badgeClass = item.statusGroup === 'approved' ? 'approved' : item.statusGroup === 'revising' ? 'revising' : 'pending';
        const statusIcon = item.statusGroup === 'approved' ? 'check-circle-2' : item.statusGroup === 'revising' ? 'alert-circle' : 'clock';
        let rawIdx = masterPermits.indexOf(item);
        if (rawIdx < 0) {
          rawIdx = masterPermits.findIndex(m => m && m.projectName === item.projectName && m.permitDetail === item.permitDetail && m.authority === item.authority);
        }
        const metaRowHtml = (window.PCTSPermitManager && typeof window.PCTSPermitManager.renderMetaRowHtml === 'function')
          ? window.PCTSPermitManager.renderMetaRowHtml(item, rawIdx)
          : '';
        return `
          <tr>
            <td class="cell-num font-bold" data-label="ที่" style="text-align:center;">${item.no || (idx + 1)}</td>
            <td data-label="ประเภทงาน"><span class="badge-status ${wt.includes('สถานี') ? 'wbs-crtd' : 'wbs-rel'}">${escapeHtml(wt)}</span></td>
            <td class="cell-multiline cell-bold" data-label="รายชื่องานก่อสร้าง">${escapeHtml(item.projectName || '-')}</td>
            <td class="cell-multiline" data-label="รายละเอียดงานที่ขออนุญาต" style="font-weight:500;">${escapeHtml(item.permitDetail || '-')}</td>
            <td class="cell-multiline" data-label="หน่วยงานเจ้าของพื้นที่"><span style="font-weight:600; color:var(--pea-purple);">${escapeHtml(item.authority || '-')}</span></td>
            <td class="cell-multiline permit-status-cell" data-label="สถานะการขออนุญาต">
              <span class="badge-status ${badgeClass}" style="margin-bottom:0.35rem;display:inline-flex;align-items:center;gap:4px;"><i data-lucide="${statusIcon}" style="width:12px;height:12px;"></i> ${escapeHtml(item.statusLabel || '-')}</span>
              <div style="line-height:1.5;">${formatTableRemarks(item.statusText)}</div>
              ${metaRowHtml}
            </td>
          </tr>
        `;
      }).join('') : '<tr><td colspan="6" style="text-align: center; padding: 28px; color: var(--text-muted);">ไม่มีรายการใบอนุญาตตามเงื่อนไขที่เลือก</td></tr>';
      if (typeof lucide !== 'undefined' && lucide.createIcons) {
        try { lucide.createIcons({ root: tableBody }); } catch (_) { }
      }
    }

    appState._filterPermits = filterPermits;
    filterPermits();
    renderPermitsCharts();
  }

  function renderPermitsCharts() {
    if (!isDashboardVisible()) return;
    const d = appState.data;
    if (!d) return;

    const activeData = getActiveDataset() || d;
    const permitList = (Array.isArray(activeData.activePermits) && activeData.activePermits.length > 0)
      ? activeData.activePermits
      : (Array.isArray(d.permits) ? d.permits : []);
    if (permitList.length === 0) return;

    const isDark = appState.currentTheme === 'dark';
    const textColor = isDark ? '#cbd5e1' : '#475569';
    const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';

    // Chart 5A: Permit Status Donut
    const ctxDonut = document.getElementById('permitsStatusDonutChart');
    if (ctxDonut) {
      if (appState.charts.permitsStatusDonut) appState.charts.permitsStatusDonut.destroy();

      const totalAll = permitList.length;
      const approvedCount = permitList.filter(p => p.statusGroup === 'approved').length;
      const pendingCount = permitList.filter(p => p.statusGroup === 'pending').length;
      const revisingCount = permitList.filter(p => p.statusGroup === 'revising').length;
      const appPct = totalAll > 0 ? ((approvedCount / totalAll) * 100).toFixed(1) : 0;

      appState.charts.permitsStatusDonut = new Chart(ctxDonut, {
        type: 'doughnut',
        plugins: [donutCenterTextPlugin],
        data: {
          labels: [
            `ได้รับอนุญาตแล้ว: ${approvedCount} งาน`,
            `อยู่ระหว่างพิจารณา: ${pendingCount} งาน`,
            `แก้ไขปรับแบบ: ${revisingCount} งาน`
          ],
          datasets: [{
            data: [approvedCount, pendingCount, revisingCount],
            backgroundColor: ['#10b981', '#f59e0b', '#ec4899'],
            borderWidth: 2,
            borderColor: isDark ? '#141e33' : '#ffffff',
            hoverOffset: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '72%',
          onHover: function(evt, elements) {
            if (evt?.native?.target) evt.native.target.style.cursor = elements.length ? 'pointer' : 'default';
          },
          onClick: function(evt, elements) {
            if (!elements || !elements.length) return;
            const map = ['approved', 'pending', 'revising'];
            const nextFilter = map[elements[0].index] || 'all';
            appState.permitFilter = (appState.permitFilter === nextFilter) ? 'all' : nextFilter;
            const pillsWrap = document.getElementById('permitFilterPills');
            if (pillsWrap) {
              pillsWrap.querySelectorAll('.filter-pill').forEach(p => {
                p.classList.toggle('active', (p.getAttribute('data-filter') || 'all') === appState.permitFilter);
              });
            }
            if (appState._filterPermits) appState._filterPermits();
            scrollToDrillTarget('#tab-permits .dashboard-card');
          },
          plugins: {
            donutCenter: {
              text: `${totalAll} งาน`,
              subText: `อนุมัติแล้ว ${appPct}%`,
              subColor: '#10b981'
            },
            legend: {
              position: 'bottom',
              labels: {
                color: textColor,
                font: { family: 'Prompt', size: 11 },
                padding: 12,
                boxWidth: 12,
                boxHeight: 12,
                usePointStyle: true
              }
            },
            tooltip: {
              callbacks: {
                label: function(c) {
                  const val = c.raw;
                  const pct = totalAll > 0 ? ((val / totalAll) * 100).toFixed(1) : 0;
                  return ` จำนวน ${val} งาน (${pct}%)`;
                },
                afterLabel: function() {
                  return ' 👆 คลิกเพื่อกรองตารางด้านล่าง';
                }
              }
            }
          }
        }
      });
    }

    // Chart 5B: Permits by Authority Stacked Bar Chart
    const ctxAuth = document.getElementById('permitsAuthorityBarChart');
    if (ctxAuth) {
      if (appState.charts.permitsAuthorityBar) appState.charts.permitsAuthorityBar.destroy();

      const authMap = {};
      permitList.forEach(p => {
        const auth = p.authority || 'ไม่ระบุ';
        if (!authMap[auth]) {
          authMap[auth] = { approved: 0, pending: 0, revising: 0, total: 0 };
        }
        authMap[auth].total += 1;
        if (p.statusGroup === 'approved') authMap[auth].approved += 1;
        else if (p.statusGroup === 'pending') authMap[auth].pending += 1;
        else if (p.statusGroup === 'revising') authMap[auth].revising += 1;
      });

      const sortedAuths = Object.keys(authMap).sort((a, b) => authMap[b].total - authMap[a].total);

      const labels = sortedAuths.map(a => a.length > 22 ? a.substring(0, 20) + '…' : a);
      const appData = sortedAuths.map(a => authMap[a].approved);
      const pendData = sortedAuths.map(a => authMap[a].pending);
      const revData = sortedAuths.map(a => authMap[a].revising);

      appState.charts.permitsAuthorityBar = new Chart(ctxAuth, {
        type: 'bar',
        data: {
          labels: labels,
          fullLabels: sortedAuths,
          datasets: [
            {
              label: 'ได้รับอนุญาตแล้ว',
              data: appData,
              fullNames: sortedAuths,
              backgroundColor: '#10b981',
              borderRadius: 6
            },
            {
              label: 'อยู่ระหว่างพิจารณา',
              data: pendData,
              fullNames: sortedAuths,
              backgroundColor: '#f59e0b',
              borderRadius: 6
            },
            {
              label: 'แก้ไขปรับแบบ',
              data: revData,
              fullNames: sortedAuths,
              backgroundColor: '#ec4899',
              borderRadius: 6
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          indexAxis: 'y',
          onHover: function(evt, elements) {
            if (evt?.native?.target) evt.native.target.style.cursor = elements.length ? 'pointer' : 'default';
          },
          onClick: function(evt, elements) {
            if (!elements || !elements.length) return;
            const authName = sortedAuths[elements[0].index];
            if (!authName) return;
            const inp = document.getElementById('searchPermitInput');
            if (appState.permitDrillAuthority === authName) {
              appState.permitDrillAuthority = '';
              if (inp) { inp.value = ''; inp.dataset.userTyped = '0'; }
            } else {
              appState.permitDrillAuthority = authName;
              if (inp) {
                inp.removeAttribute('readonly');
                inp.dataset.userTyped = '1';
                inp.value = authName;
              }
            }
            if (appState._filterPermits) appState._filterPermits();
            scrollToDrillTarget('#tab-permits .dashboard-card');
          },
          plugins: {
            legend: {
              position: 'top',
              labels: { color: textColor, font: { family: 'Prompt', size: 10.5 }, usePointStyle: true }
            },
            tooltip: {
              callbacks: {
                label: function(c) {
                  return ` ${c.dataset.label}: ${c.raw} งาน`;
                },
                afterLabel: function() {
                  return ' 👆 คลิกเพื่อกรองรายการของหน่วยงานนี้';
                }
              }
            }
          },
          scales: {
            x: {
              stacked: true,
              ticks: { color: textColor, stepSize: 1, precision: 0, font: { family: 'Prompt', size: 10.5 } },
              grid: { color: gridColor },
              title: { display: true, text: 'จำนวนงานขออนุญาต', color: textColor, font: { family: 'Prompt', size: 10.5 } }
            },
            y: {
              stacked: true,
              ticks: { color: textColor, font: { family: 'Prompt', size: 10.5 } },
              grid: { display: false }
            }
          }
        }
      });
    }
  }

  // Tab 6: Gantt Schedule
  function renderGanttTab() {
    const d = appState.data;
    const selectGantt = document.getElementById('selectGanttProject');
    if (!selectGantt || !d.ganttPlans) return;

    const sheetKeys = Object.keys(d.ganttPlans);
    if (sheetKeys.length === 0) return;

    function findGanttPlan(key) {
      if (!d.ganttPlans) return null;
      if (key && d.ganttPlans[key]) return d.ganttPlans[key];
      if (!key) return d.ganttPlans[sheetKeys[0]];
      const kStr = String(key).toLowerCase();
      for (const sk of sheetKeys) {
        if (sk === key) return d.ganttPlans[sk];
        const p = d.ganttPlans[sk];
        if (p.projectName && (p.projectName === key || p.projectName.includes(key) || key.includes(p.projectName))) return p;
        if (sk.includes(key) || key.includes(sk)) return p;
        if (kStr.includes('กาญ') && (sk.includes('กาญ') || sk.includes('5'))) return p;
        if (kStr.includes('สาคร') && (sk.includes('สาคร') || sk.includes('18'))) return p;
      }
      return d.ganttPlans[sheetKeys[0]];
    }

    // 1. Populate Dropdown
    if (selectGantt.options.length === 0 || selectGantt.options.length !== sheetKeys.length) {
      selectGantt.innerHTML = '';
      sheetKeys.forEach(key => {
        const opt = document.createElement('option');
        opt.value = key;
        opt.textContent = d.ganttPlans[key].projectName || key;
        selectGantt.appendChild(opt);
      });

      if (!appState.ganttSelectedSheet || !findGanttPlan(appState.ganttSelectedSheet)) {
        appState.ganttSelectedSheet = sheetKeys[0];
      }

      selectGantt.addEventListener('change', () => {
        appState.ganttSelectedSheet = selectGantt.value;
        if (window.DashboardStorage) {
          window.DashboardStorage.savePreferences({ ganttSelectedSheet: appState.ganttSelectedSheet });
        }
        updateGanttContent();
      });
    }

    // Sync selectGantt value with active plan
    const activePlan = findGanttPlan(appState.ganttSelectedSheet) || d.ganttPlans[sheetKeys[0]];
    if (activePlan) {
      appState.ganttSelectedSheet = activePlan.sheetName || sheetKeys[0];
      selectGantt.value = appState.ganttSelectedSheet;
    }

    // 2. View Switcher event listeners
    const viewButtons = document.querySelectorAll('.gantt-view-btn');
    viewButtons.forEach(btn => {
      if (!btn.dataset.initialized) {
        btn.dataset.initialized = 'true';
        btn.addEventListener('click', () => {
          const view = btn.dataset.ganttView;
          appState.ganttViewMode = view;
          switchGanttView(view);
        });
      }
    });

    function switchGanttView(viewMode) {
      viewButtons.forEach(b => {
        if (b.dataset.ganttView === viewMode) {
          b.classList.add('active');
        } else {
          b.classList.remove('active');
        }
      });

      const vConsolidated = document.getElementById('ganttViewConsolidated');
      const vExcel = document.getElementById('ganttViewExcel');
      const vTimeline = document.getElementById('ganttViewTimeline');

      if (vConsolidated) vConsolidated.style.display = viewMode === 'consolidated' ? 'block' : 'none';
      if (vExcel) vExcel.style.display = viewMode === 'excel' ? 'block' : 'none';
      if (vTimeline) vTimeline.style.display = viewMode === 'timeline' ? 'block' : 'none';

      lucide.createIcons();
    }

    // Initial view mode
    if (!appState.ganttViewMode) appState.ganttViewMode = 'consolidated';
    switchGanttView(appState.ganttViewMode);

    updateGanttContent();

    function updateGanttContent() {
      const plan = findGanttPlan(appState.ganttSelectedSheet) || d.ganttPlans[sheetKeys[0]];
      if (!plan) return;

      // Subtitle
      const subTitle = document.getElementById('ganttProjectSubtitle');
      if (subTitle) {
        subTitle.textContent = `${plan.projectName || appState.ganttSelectedSheet} | ตามกรอบเวลาดำเนินงาน${getActiveGanttYearLabel()}`;
      }

      // 1. KPI Cards
      renderGanttKPIs(plan);

      // 2. View 1: Consolidated Table
      renderConsolidatedTable(plan);

      // 3. View 2: Excel 2-Row Table
      renderExcelTable(plan);

      // 4. View 3: Visual Gantt Timeline
      renderTimelineView(plan);

      lucide.createIcons();
    }

    function renderGanttKPIs(plan) {
      const kpiActual = document.getElementById('kpiGanttActual');
      const kpiPlan = document.getElementById('kpiGanttPlan');
      const kpiWeight = document.getElementById('kpiGanttWeight');
      const kpiDiff = document.getElementById('kpiGanttDiff');
      const kpiStatusBadge = document.getElementById('kpiGanttStatusBadge');
      const kpiItemCount = document.getElementById('kpiGanttItemCount');

      const items = plan.items || [];
      const totalActual = typeof plan.totalActual === 'number' ? plan.totalActual : (items.reduce((s, it) => s + (it.calcPct || 0), 0));
      const totalPlan = typeof plan.totalPlan === 'number' ? plan.totalPlan : (items.reduce((s, it) => s + (it.planCalcPct || 0), 0));
      const totalWeight = typeof plan.totalWeight === 'number' ? plan.totalWeight : (items.reduce((s, it) => s + (it.weight || 0), 0));
      const diff = Math.round((totalActual - totalPlan) * 100) / 100;

      if (kpiActual) kpiActual.textContent = `${totalActual.toFixed(2)}%`;
      if (kpiPlan) kpiPlan.textContent = `${totalPlan.toFixed(2)}%`;
      if (kpiWeight) kpiWeight.textContent = `${(totalWeight * 100).toFixed(0)}% (${totalWeight.toFixed(2)})`;
      if (kpiItemCount) kpiItemCount.textContent = `${items.length} รายการงาน`;

      if (kpiDiff) {
        kpiDiff.textContent = `${Math.abs(diff).toFixed(2)}%`;
        if (diff >= 0) {
          kpiDiff.style.color = 'var(--color-success)';
          if (kpiStatusBadge) {
            kpiStatusBadge.textContent = diff === 0 ? 'เป็นไปตามแผน' : 'เร็วกว่าแผนงาน';
            kpiStatusBadge.style.color = 'var(--color-success)';
          }
        } else {
          kpiDiff.style.color = '#ef4444';
          if (kpiStatusBadge) {
            kpiStatusBadge.textContent = 'ล่าช้ากว่าแผนงาน';
            kpiStatusBadge.style.color = '#ef4444';
          }
        }
      }
    }

    function renderConsolidatedTable(plan) {
      const tbody = document.getElementById('ganttTableBodyConsolidated');
      const tfoot = document.getElementById('ganttTableFootConsolidated');
      if (!tbody) return;

      const items = plan.items || [];

      tbody.innerHTML = items.map(it => {
        const planWeeksStr = (it.planWeeks && it.planWeeks.length > 0) 
          ? formatTimelineRange(it.planWeeks) 
          : '<span style="color:var(--text-muted);">-</span>';
        const actWeeksStr = (it.actualWeeks && it.actualWeeks.length > 0) 
          ? formatTimelineRange(it.actualWeeks) 
          : '<span style="color:var(--text-muted);">-</span>';

        let badgeClass = 'badge-gantt-not-started';
        let badgeText = 'ยังไม่เริ่ม';
        if (it.actualPerf >= 100) {
          badgeClass = 'badge-gantt-completed';
          badgeText = 'เสร็จสมบูรณ์ 100%';
        } else if (it.actualPerf > 0) {
          badgeClass = 'badge-gantt-in-progress';
          badgeText = `ดำเนินการ ${it.actualPerf.toFixed(0)}%`;
        } else if (it.planPerf > 0) {
          badgeClass = 'badge-gantt-delayed';
          badgeText = 'ล่าช้า (ยังไม่เริ่ม)';
        }

        return `
          <tr>
            <td style="text-align: center; font-weight: 600;">${it.no}</td>
            <td class="cell-bold">${it.name}</td>
            <td class="cell-num">${it.weight.toFixed(2)}</td>
            <td class="cell-num" style="color: #ef4444; font-weight: 700;">${it.planPerf.toFixed(0)}%</td>
            <td class="cell-num font-bold" style="color: var(--color-success);">${it.actualPerf.toFixed(0)}%</td>
            <td class="cell-num" style="font-weight: 700; color: var(--color-success);">${it.calcPct.toFixed(2)}%</td>
            <td style="text-align: center;"><span class="badge-gantt-status ${badgeClass}">${badgeText}</span></td>
            <td>
              <div class="dual-progress-wrapper">
                <div class="dual-progress-bar-bg">
                  <div class="dual-progress-bar-plan" style="width: ${Math.min(100, it.planPerf)}%;"></div>
                  <div class="dual-progress-bar-actual" style="width: ${Math.min(100, it.actualPerf)}%;"></div>
                </div>
                <div class="dual-progress-labels">
                  <span class="plan-lbl" style="color: #ef4444; font-weight: 600;">แผน ${it.planPerf.toFixed(0)}%</span>
                  <span class="act-lbl" style="color: #16a34a; font-weight: 700;">ผล ${it.actualPerf.toFixed(0)}%</span>
                </div>
              </div>
            </td>
            <td style="font-size: 0.8rem; color: var(--text-secondary);">${planWeeksStr}</td>
            <td style="font-size: 0.8rem; color: var(--color-success); font-weight: 500;">${actWeeksStr}</td>
          </tr>
        `;
      }).join('');

      if (tfoot) {
        const totalActual = typeof plan.totalActual === 'number' ? plan.totalActual : 0;
        const totalPlan = typeof plan.totalPlan === 'number' ? plan.totalPlan : 0;
        const totalWeight = typeof plan.totalWeight === 'number' ? plan.totalWeight : 1.0;

        tfoot.innerHTML = `
          <tr>
            <td colspan="2" style="text-align: right; font-weight: 700; font-size: 0.92rem;">
              %งานก่อสร้างรวม (Total Progress):
            </td>
            <td class="cell-num" style="font-weight: 700;">${totalWeight.toFixed(2)}</td>
            <td class="cell-num" style="font-weight: 700; color: #ef4444;">${totalPlan.toFixed(2)}%</td>
            <td class="cell-num" style="font-weight: 700; color: var(--color-success);">-</td>
            <td class="cell-num" style="font-weight: 800; color: var(--pea-purple); font-size: 0.95rem;">${totalActual.toFixed(2)}%</td>
            <td colspan="4" style="font-weight: 600; color: var(--text-secondary); font-size: 0.82rem;">
              ผลการดำเนินงานสะสมคิดเป็น <strong>${totalActual.toFixed(2)}%</strong> (ตรงกับสูตรในตาราง Excel)
            </td>
          </tr>
        `;
      }
    }

    function renderExcelTable(plan) {
      const tbody = document.getElementById('ganttTableBodyExcel');
      const tfoot = document.getElementById('ganttTableFootExcel');
      if (!tbody) return;

      const items = plan.items || [];

      tbody.innerHTML = items.map(it => {
        const planWeeksStr = (it.planWeeks && it.planWeeks.length > 0) ? formatTimelineRange(it.planWeeks) : '-';
        const actWeeksStr = (it.actualWeeks && it.actualWeeks.length > 0) ? formatTimelineRange(it.actualWeeks) : '-';

        return `
          <tr class="excel-subrow-plan">
            <td rowspan="2" style="text-align: center; font-weight: 700; vertical-align: middle; border-bottom: 2px solid var(--border-subtle);">${it.no}</td>
            <td rowspan="2" class="cell-bold cell-task-name" style="vertical-align: middle; border-bottom: 2px solid var(--border-subtle);">${it.name}</td>
            <td style="text-align: center;">
              <span class="badge-status" style="background: rgba(239, 68, 68, 0.1); color: #ef4444; border-color: rgba(239, 68, 68, 0.25);">
                แผนการดำเนินงาน
              </span>
            </td>
            <td class="cell-num font-bold" style="color: #ef4444;">${it.planPerf.toFixed(0)}%</td>
            <td rowspan="2" class="cell-num" style="vertical-align: middle; font-weight: 600; border-bottom: 2px solid var(--border-subtle);">${it.weight.toFixed(2)}</td>
            <td class="cell-num" style="color: #ef4444;">${it.planCalcPct.toFixed(2)}%</td>
            <td style="font-size: 0.8rem; color: var(--text-secondary);">${planWeeksStr}</td>
            <td>
              <div class="progress-container">
                <div class="progress-bar-bg">
                  <div class="progress-bar-fill" style="width: ${it.planPerf}%; background: #ef4444;"></div>
                </div>
                <span class="progress-pct" style="color: #ef4444;">${it.planPerf.toFixed(0)}%</span>
              </div>
            </td>
          </tr>
          <tr class="excel-subrow-actual">
            <td style="text-align: center;">
              <span class="badge-status wbs-crtd" style="background: rgba(16, 185, 129, 0.1); color: var(--color-success); border-color: rgba(16, 185, 129, 0.25);">
                ผลการดำเนินงาน
              </span>
            </td>
            <td class="cell-num font-bold" style="color: var(--color-success);">${it.actualPerf.toFixed(0)}%</td>
            <td class="cell-num" style="font-weight: 700; color: var(--color-success);">${it.calcPct.toFixed(2)}%</td>
            <td style="font-size: 0.8rem; color: var(--color-success); font-weight: 500;">${actWeeksStr}</td>
            <td>
              <div class="progress-container">
                <div class="progress-bar-bg">
                  <div class="progress-bar-fill ${it.actualPerf >= 100 ? 'success' : it.actualPerf > 0 ? 'warning' : ''}" style="width: ${it.actualPerf}%;"></div>
                </div>
                <span class="progress-pct">${it.actualPerf.toFixed(0)}%</span>
              </div>
            </td>
          </tr>
        `;
      }).join('');

      if (tfoot) {
        const totalActual = typeof plan.totalActual === 'number' ? plan.totalActual : 0;
        const totalWeight = typeof plan.totalWeight === 'number' ? plan.totalWeight : 1.0;

        tfoot.innerHTML = `
          <tr>
            <td colspan="4" style="text-align: right; font-weight: 700; font-size: 0.92rem;">
              %งานก่อสร้างรวม (ตรงกับแถวสรุปใน Excel):
            </td>
            <td class="cell-num" style="font-weight: 700;">${totalWeight.toFixed(2)}</td>
            <td class="cell-num" style="font-weight: 800; color: var(--pea-purple); font-size: 0.95rem;">${totalActual.toFixed(2)}%</td>
            <td colspan="2" style="font-weight: 600; color: var(--text-secondary); font-size: 0.82rem;">
              สูตรใน Excel: <code>=SUM(...)</code> คิดเป็น <strong>${totalActual.toFixed(2)}%</strong>
            </td>
          </tr>
        `;
      }
    }

    function renderTimelineView(plan) {
      const table = document.getElementById('ganttTimelineTable');
      if (!table) return;

      const timelineCols = plan.timelineColumns || [];
      const items = plan.items || [];
      if (timelineCols.length === 0) {
        table.innerHTML = '<tr><td style="padding: 2rem; color: var(--text-muted);">ไม่มีข้อมูลสัปดาห์ในปฏิทิน</td></tr>';
        return;
      }

      // Fallback baseline lookup for projects
      const isKanSheet = (appState.ganttSelectedSheet && (appState.ganttSelectedSheet.includes('กาญ') || appState.ganttSelectedSheet.includes('5'))) ||
                         (plan.projectName && (plan.projectName.includes('กาญ') || plan.projectName.includes('5')));
      const baseKey = isKanSheet ? 'กาญจนบุรี' : 'สมุทรสาคร';
      const baseSched = (!plan.weeksFromStyles && window.BASELINE_GANTT_SCHEDULES && window.BASELINE_GANTT_SCHEDULES[baseKey]) || null;

      // Group timelineCols by month
      const monthGroups = [];
      timelineCols.forEach(tc => {
        let lastG = monthGroups[monthGroups.length - 1];
        if (!lastG || lastG.month !== tc.month) {
          monthGroups.push({ month: tc.month, count: 1 });
        } else {
          lastG.count++;
        }
      });

      // 1. Build Header Rows
      let theadHtml = `
        <thead>
          <tr>
            <th class="sticky-task-col" rowspan="2">รายการงาน</th>
            <th class="sticky-type-col" rowspan="2">ประเภท</th>
            ${monthGroups.map(g => `<th class="month-header" colspan="${g.count}">${g.month}</th>`).join('')}
            <th rowspan="2" style="width: 75px; background: var(--bg-secondary);">ผลงาน (%)</th>
          </tr>
          <tr>
            ${timelineCols.map(tc => `<th class="week-header">W${tc.week}</th>`).join('')}
          </tr>
        </thead>
      `;

      // 2. Build Body Rows
      let tbodyHtml = '<tbody>';
      items.forEach(it => {
        const baseItem = baseSched && baseSched[it.no];
        const planWeeks = (it.planWeeks && it.planWeeks.length > 0) ? it.planWeeks : (baseItem ? baseItem.plan : []);
        const actWeeks = (it.actualWeeks && it.actualWeeks.length > 0) ? it.actualWeeks : ((baseItem && (it.actualPerf > 0 || baseItem.act.length > 0)) ? baseItem.act : []);

        // Row 1: Plan
        tbodyHtml += `
          <tr class="timeline-row-plan">
            <td class="sticky-task-col" rowspan="2" title="${it.name}">
              <span style="font-weight: 700; color: var(--text-secondary); margin-right: 0.35rem;">${it.no}.</span>
              <strong>${it.name}</strong>
            </td>
            <td class="sticky-type-col" style="color: #ef4444; font-weight: 700;">แผน</td>
            ${timelineCols.map(tc => {
              const weekKey = `${tc.month} W${tc.week}`;
              const isMatch = planWeeks && planWeeks.some(pw => matchGanttWeek(pw, tc.month, tc.week));
              return `<td>${isMatch ? '<span class="gantt-cell-bar plan" title="แผนงาน ' + weekKey + '"></span>' : ''}</td>`;
            }).join('')}
            <td rowspan="2" class="cell-num font-bold" style="vertical-align: middle; background: var(--card-bg); border-bottom: 2px solid var(--border-subtle); color: var(--color-success); font-size: 0.85rem;">
              ${it.actualPerf.toFixed(0)}%
            </td>
          </tr>
          <tr class="timeline-row-actual">
            <td class="sticky-type-col" style="color: #16a34a; font-weight: 700; border-bottom: 2px solid var(--border-subtle);">ผล</td>
            ${timelineCols.map(tc => {
              const weekKey = `${tc.month} W${tc.week}`;
              const isMatch = actWeeks && actWeeks.some(aw => matchGanttWeek(aw, tc.month, tc.week));
              return `<td>${isMatch ? '<span class="gantt-cell-bar actual" title="ผลงาน ' + weekKey + '"></span>' : ''}</td>`;
            }).join('')}
          </tr>
        `;
      });
      tbodyHtml += '</tbody>';

      table.innerHTML = theadHtml + tbodyHtml;
    }

  }

  function formatTimelineRange(weeksArray) {
    if (!weeksArray || weeksArray.length === 0) return '-';
    if (weeksArray.length === 1) return weeksArray[0];
    return `${weeksArray[0]} - ${weeksArray[weeksArray.length - 1]}`;
  }

  function matchGanttWeek(entryWeekStr, colMonth, colWeek) {
    if (!entryWeekStr) return false;
    const cleanEntry = String(entryWeekStr).trim();
    const cleanColMonth = String(colMonth || '').trim();
    const cleanColWeek = String(colWeek || '').trim();

    // 1. Match week number: extract digits following 'W', or last digits
    const entryWMatch = cleanEntry.match(/W(\d+)/i) || cleanEntry.match(/(\d+)$/);
    const entryWeekNum = entryWMatch ? entryWMatch[1] : '';

    const colWMatch = cleanColWeek.match(/(\d+)/);
    const colWeekNum = colWMatch ? colWMatch[1] : '';

    if (entryWeekNum && colWeekNum && entryWeekNum !== colWeekNum) {
      return false;
    }

    // 2. Match Thai month base (e.g. "ก.ค.", "ส.ค.", "ม.ค.")
    const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    let baseEntry = '';
    let baseCol = '';
    for (const mo of months) {
      if (!baseEntry && cleanEntry.includes(mo)) baseEntry = mo;
      if (!baseCol && cleanColMonth.includes(mo)) baseCol = mo;
      if (baseEntry && baseCol) break;
    }

    if (baseEntry && baseCol) {
      if (baseEntry !== baseCol) {
        return false;
      }
      // If year is present in both, compare years (supports 2560..2599 / 60..99)
      const yrEntry = cleanEntry.match(/(25[6-9]\d|\b[6-9]\d\b)/);
      const yrCol = cleanColMonth.match(/(25[6-9]\d|\b[6-9]\d\b)/);
      if (yrEntry && yrCol) {
        const y1 = yrEntry[1].slice(-2);
        const y2 = yrCol[1].slice(-2);
        if (y1 !== y2) {
          return false;
        }
      }
      return true;
    }

    return cleanColMonth.includes(cleanEntry) || cleanEntry.includes(cleanColMonth);
  }

  // Dedicated Print View for Gantt: renders ALL projects with full tables & timeline charts
  function renderGanttPrintView() {
    const printContainer = document.getElementById('ganttPrintContainer');
    if (!printContainer) return;
    const d = appState.data;
    if (!d || !d.ganttPlans) {
      printContainer.innerHTML = '<div style="padding: 1rem; color: #64748b;">ไม่มีข้อมูลแผนงาน Gantt</div>';
      return;
    }

    const sheetKeys = Object.keys(d.ganttPlans);
    if (sheetKeys.length === 0) {
      printContainer.innerHTML = '<div style="padding: 1rem; color: #64748b;">ไม่มีข้อมูลแผนงาน Gantt</div>';
      return;
    }

    let html = '';
    sheetKeys.forEach((sheetKey, index) => {
      const plan = d.ganttPlans[sheetKey];
      if (!plan) return;

      const isKanSheet = sheetKey.includes('กาญ') || sheetKey.includes('5') ||
        (plan.projectName && (plan.projectName.includes('กาญ') || plan.projectName.includes('5')));
      const baseKey = isKanSheet ? 'กาญจนบุรี' : 'สมุทรสาคร';
      const baseSched = (!plan.weeksFromStyles && window.BASELINE_GANTT_SCHEDULES && window.BASELINE_GANTT_SCHEDULES[baseKey]) || null;

      const items = plan.items || [];
      const totalActual = typeof plan.totalActual === 'number' ? plan.totalActual : (items.reduce((s, it) => s + (it.calcPct || 0), 0));
      const totalPlan = typeof plan.totalPlan === 'number' ? plan.totalPlan : (items.reduce((s, it) => s + (it.planCalcPct || 0), 0));
      const totalWeight = typeof plan.totalWeight === 'number' ? plan.totalWeight : (items.reduce((s, it) => s + (it.weight || 0), 0));
      const diff = Math.round((totalActual - totalPlan) * 100) / 100;
      const statusText = diff >= 0 ? (diff === 0 ? 'เป็นไปตามแผน' : 'เร็วกว่าแผนงาน') : 'ล่าช้ากว่าแผนงาน';
      const statusColor = diff >= 0 ? '#10b981' : '#ef4444';

      const timelineCols = plan.timelineColumns || [];

      // Group timeline columns by month
      const monthGroups = [];
      timelineCols.forEach(tc => {
        let lastG = monthGroups[monthGroups.length - 1];
        if (!lastG || lastG.month !== tc.month) {
          monthGroups.push({ month: tc.month, count: 1 });
        } else {
          lastG.count++;
        }
      });

      const isLastProject = index === sheetKeys.length - 1;

      html += `
        <div class="gantt-print-project-block" style="${!isLastProject ? 'page-break-after: always; break-after: page;' : ''} margin-bottom: 24px;">
          <div class="print-project-header" style="border-left: 4px solid #7c3aed; padding-left: 10px; margin-bottom: 10px;">
            <h3 style="font-size: 11pt; font-weight: 700; color: #0f172a; margin: 0;">
              ${plan.projectName || sheetKey}
            </h3>
            <p style="font-size: 7.8pt; color: #64748b; margin: 2px 0 0 0;">
              แผนงานและผลงานการดำเนินงาน (Gantt Schedule ประจำ${getActiveGanttYearLabel()}) · ชีตอ้างอิง: ${sheetKey}
            </p>
          </div>

          <!-- Mini KPIs -->
          <div class="kpi-grid gantt-kpi-grid" style="grid-template-columns: repeat(4, 1fr) !important; margin-bottom: 10px;">
            <div class="kpi-card purple" style="padding: 6px 10px !important;">
              <span class="kpi-title" style="font-size: 7.5pt !important;">ผลงานสะสมรวม</span>
              <span class="kpi-value" style="font-size: 13pt !important; color: #7c3aed !important;">${totalActual.toFixed(2)}%</span>
              <span class="kpi-subtext" style="font-size: 6.8pt !important;">ตรงกับสูตรใน Excel</span>
            </div>
            <div class="kpi-card red" style="padding: 6px 10px !important;">
              <span class="kpi-title" style="font-size: 7.5pt !important;">แผนงานสะสมรวม</span>
              <span class="kpi-value" style="font-size: 13pt !important; color: #ef4444 !important;">${totalPlan.toFixed(2)}%</span>
              <span class="kpi-subtext" style="font-size: 6.8pt !important;">แผนงานตามกรอบเวลา</span>
            </div>
            <div class="kpi-card green" style="padding: 6px 10px !important;">
              <span class="kpi-title" style="font-size: 7.5pt !important;">น้ำหนักงานรวม</span>
              <span class="kpi-value" style="font-size: 13pt !important; color: #10b981 !important;">${(totalWeight * 100).toFixed(0)}%</span>
              <span class="kpi-subtext" style="font-size: 6.8pt !important;">${items.length} รายการงาน</span>
            </div>
            <div class="kpi-card amber" style="padding: 6px 10px !important;">
              <span class="kpi-title" style="font-size: 7.5pt !important;">สถานะเทียบแผนงาน</span>
              <span class="kpi-value" style="font-size: 13pt !important; color: ${statusColor} !important;">${Math.abs(diff).toFixed(2)}%</span>
              <span class="kpi-subtext" style="font-size: 6.8pt !important; color: ${statusColor} !important;">${statusText}</span>
            </div>
          </div>

          <!-- Summary Table -->
          <div class="dashboard-card" style="margin-bottom: 10px !important; padding: 6px 8px !important;">
            <div style="font-size: 8.5pt; font-weight: 700; margin-bottom: 5px; color: #0f172a;">
              ตารางสรุปความก้าวหน้ารายการงาน (Plan vs Actual)
            </div>
            <table class="modern-table" style="font-size: 7pt !important;">
              <thead>
                <tr>
                  <th style="width: 32px; text-align: center;">ที่</th>
                  <th>รายการงาน</th>
                  <th class="cell-num" style="width: 55px;">น้ำหนัก</th>
                  <th class="cell-num" style="width: 55px;">แผน (%)</th>
                  <th class="cell-num" style="width: 55px;">ผล (%)</th>
                  <th class="cell-num" style="width: 60px;">คิดเป็น %</th>
                  <th style="width: 75px; text-align: center;">สถานะ</th>
                  <th style="width: 105px;">ช่วงเวลาตามแผน</th>
                  <th style="width: 105px;">ช่วงเวลาที่ทำจริง</th>
                </tr>
              </thead>
              <tbody>
                ${items.map(it => {
                  const planWeeksStr = (it.planWeeks && it.planWeeks.length > 0) ? formatTimelineRange(it.planWeeks) : '-';
                  const actWeeksStr = (it.actualWeeks && it.actualWeeks.length > 0) ? formatTimelineRange(it.actualWeeks) : '-';
                  let statusBadge = it.actualPerf >= 100 ? 'เสร็จ 100%' : it.actualPerf > 0 ? `ทำได้ ${it.actualPerf.toFixed(0)}%` : it.planPerf > 0 ? 'ล่าช้า' : 'ยังไม่เริ่ม';
                  return `
                    <tr>
                      <td style="text-align: center; font-weight: 600;">${it.no}</td>
                      <td style="font-weight: 600;">${escapeHtml(it.name)}</td>
                      <td class="cell-num">${it.weight.toFixed(2)}</td>
                      <td class="cell-num" style="color: #ef4444; font-weight: 700;">${it.planPerf.toFixed(0)}%</td>
                      <td class="cell-num" style="color: #16a34a; font-weight: 700;">${it.actualPerf.toFixed(0)}%</td>
                      <td class="cell-num" style="color: #7c3aed; font-weight: 700;">${it.calcPct.toFixed(2)}%</td>
                      <td style="text-align: center; font-size: 6.8pt;">${statusBadge}</td>
                      <td style="font-size: 6.8pt;">${planWeeksStr}</td>
                      <td style="font-size: 6.8pt; color: #16a34a;">${actWeeksStr}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
              <tfoot>
                <tr style="background: #f1f5f9; font-weight: 700;">
                  <td colspan="2" style="text-align: right;">%งานก่อสร้างรวม:</td>
                  <td class="cell-num">${totalWeight.toFixed(2)}</td>
                  <td class="cell-num" style="color: #ef4444;">${totalPlan.toFixed(2)}%</td>
                  <td class="cell-num">-</td>
                  <td class="cell-num" style="color: #7c3aed; font-weight: 800;">${totalActual.toFixed(2)}%</td>
                  <td colspan="3" style="font-size: 6.8pt; color: #475569;">ผลงานสะสมรวมคิดเป็น ${totalActual.toFixed(2)}% (ตรงกับสูตรใน Excel)</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <!-- Timeline Schedule Chart (Separate dedicated page) -->
          ${timelineCols.length > 0 ? `
            <div class="dashboard-card" style="page-break-before: always; break-before: page; margin-bottom: 0 !important; padding: 6px 8px !important;">
              <div class="print-project-header" style="border-left: 4px solid #7c3aed; padding-left: 10px; margin-bottom: 8px;">
                <h3 style="font-size: 10.5pt; font-weight: 700; color: #0f172a; margin: 0;">
                  ${plan.projectName || sheetKey} (ไทม์ไลน์กำหนดการดำเนินงาน Gantt Timeline)
                </h3>
                <p style="font-size: 7.5pt; color: #64748b; margin: 2px 0 0 0;">
                  แผนงานและผลงานการดำเนินงานรายสัปดาห์ตลอด${getActiveGanttYearLabel()} · ชีตอ้างอิง: ${sheetKey}
                </p>
              </div>
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                <div style="font-size: 8.5pt; font-weight: 700; color: #0f172a;">
                  ไทม์ไลน์กำหนดการดำเนินงาน (Gantt Timeline Schedule)
                </div>
                <div style="font-size: 6.8pt; display: flex; gap: 8px;">
                  <span><span style="display:inline-block;width:10px;height:7px;background:#ef4444;border-radius:2px;margin-right:3px;"></span> แผน (Plan)</span>
                  <span><span style="display:inline-block;width:10px;height:7px;background:#22c55e;border-radius:2px;margin-right:3px;"></span> ผล (Actual)</span>
                </div>
              </div>
              <div class="gantt-timeline-scroll" style="overflow: visible !important;">
                <table class="gantt-timeline-table" style="min-width: 100% !important; font-size: 6pt !important;">
                  <thead>
                    <tr>
                      <th class="sticky-task-col" rowspan="2" style="position: static !important; width: 140px; text-align: left; padding: 2px 4px !important;">รายการงาน</th>
                      <th class="sticky-type-col" rowspan="2" style="position: static !important; width: 35px; text-align: center; padding: 2px 2px !important;">ประเภท</th>
                      ${monthGroups.map(g => `<th class="month-header" colspan="${g.count}" style="padding: 2px !important; font-size: 6.2pt !important;">${g.month}</th>`).join('')}
                      <th rowspan="2" style="width: 45px; text-align: center; padding: 2px !important;">ผลงาน (%)</th>
                    </tr>
                    <tr>
                      ${timelineCols.map(tc => `<th class="week-header" style="padding: 1px !important; font-size: 5.5pt !important; width: 14px; min-width: 14px;">W${tc.week}</th>`).join('')}
                    </tr>
                  </thead>
                  <tbody>
                    ${items.map(it => {
                      const baseItem = baseSched && baseSched[it.no];
                      const planWeeks = (it.planWeeks && it.planWeeks.length > 0) ? it.planWeeks : (baseItem ? baseItem.plan : []);
                      const actWeeks = (it.actualWeeks && it.actualWeeks.length > 0) ? it.actualWeeks : ((baseItem && (it.actualPerf > 0 || baseItem.act.length > 0)) ? baseItem.act : []);
                      return `
                        <tr class="timeline-row-plan">
                          <td class="sticky-task-col" rowspan="2" style="position: static !important; padding: 2px 4px !important; font-weight: 600; font-size: 6.2pt !important; max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                            ${it.no}. ${escapeHtml(it.name)}
                          </td>
                          <td class="sticky-type-col" style="position: static !important; color: #ef4444; font-weight: 700; padding: 1px !important; text-align: center;">แผน</td>
                          ${timelineCols.map(tc => {
                            const isMatch = planWeeks && planWeeks.some(pw => matchGanttWeek(pw, tc.month, tc.week));
                            return `<td style="padding: 1px !important;">${isMatch ? '<span class="gantt-cell-bar plan" style="height: 8px !important; min-height: 8px !important;"></span>' : ''}</td>`;
                          }).join('')}
                          <td rowspan="2" class="cell-num font-bold" style="vertical-align: middle; text-align: center; color: #16a34a; font-size: 7pt !important; padding: 1px !important;">
                            ${it.actualPerf.toFixed(0)}%
                          </td>
                        </tr>
                        <tr class="timeline-row-actual">
                          <td class="sticky-type-col" style="position: static !important; color: #16a34a; font-weight: 700; padding: 1px !important; text-align: center; border-bottom: 1px solid #cbd5e1 !important;">ผล</td>
                          ${timelineCols.map(tc => {
                            const isMatch = actWeeks && actWeeks.some(aw => matchGanttWeek(aw, tc.month, tc.week));
                            return `<td style="padding: 1px !important; border-bottom: 1px solid #cbd5e1 !important;">${isMatch ? '<span class="gantt-cell-bar actual" style="height: 8px !important; min-height: 8px !important;"></span>' : ''}</td>`;
                          }).join('')}
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          ` : ''}
        </div>
      `;
    });

    printContainer.innerHTML = html;
  }

  function updateAllCharts(forceAllTabs = false) {
    if (!isDashboardVisible() && !forceAllTabs) return;
    if (window.Chart) window.Chart.defaults.animation = false;
    if (forceAllTabs || document.body.classList.contains('print-all-topics')) {
      renderOverviewCharts();
      renderTransmissionCharts();
      renderSubstationsCharts();
      renderPermitsCharts();
    } else {
      if (appState.activeTab === 'tab-overview') renderOverviewCharts();
      else if (appState.activeTab === 'tab-transmission') renderTransmissionCharts();
      else if (appState.activeTab === 'tab-substations') renderSubstationsCharts();
      else if (appState.activeTab === 'tab-permits') renderPermitsCharts();
    }

    if (appState.charts) {
      Object.values(appState.charts).forEach(ch => {
        if (ch && typeof ch.resize === 'function') {
          try { ch.resize(); } catch (e) {}
        }
      });
    }
  }
  window.renderGanttPrintView = renderGanttPrintView;
  window.updateAllCharts = updateAllCharts;

  function ensureGanttBaseline(dataObj) {
    if (!dataObj || !dataObj.ganttPlans || !window.BASELINE_GANTT_SCHEDULES) return;
    Object.keys(dataObj.ganttPlans).forEach(sheetKey => {
      const plan = dataObj.ganttPlans[sheetKey];
      if (!plan || !plan.items || plan.weeksFromStyles) return;
      const isKan = sheetKey.includes('กาญ') || sheetKey.includes('5') || (plan.projectName && (plan.projectName.includes('กาญ') || plan.projectName.includes('5')));
      const baseSched = isKan ? window.BASELINE_GANTT_SCHEDULES['กาญจนบุรี'] : window.BASELINE_GANTT_SCHEDULES['สมุทรสาคร'];
      if (baseSched) {
        plan.items.forEach(it => {
          const baseItem = baseSched[it.no];
          if (baseItem) {
            if (!it.planWeeks || it.planWeeks.length === 0) {
              it.planWeeks = [...baseItem.plan];
            }
            if ((!it.actualWeeks || it.actualWeeks.length === 0) && (it.actualPerf > 0 || baseItem.act.length > 0)) {
              it.actualWeeks = [...baseItem.act];
            }
          }
        });
      }
    });
  }


  // ------------------------------------------------------------------
  // Upload & History
  // ------------------------------------------------------------------
  function escapeHtml(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function triggerDownload(url, fileName) {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName || '';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function setHistoryView(entry) {
    appState.viewingHistory = entry ? entry.id : null;
    const banner = document.getElementById('historyViewBanner');
    if (!banner) return;
    if (entry) {
      document.getElementById('historyViewText').textContent =
        `กำลังดูข้อมูลย้อนหลัง: "${entry.fileName}" (อัปโหลดเมื่อ ${entry.savedAtText || ''}) — ยังไม่ได้เปลี่ยนข้อมูลของคนอื่น`;
      banner.style.display = 'flex';
      lucide.createIcons({ root: banner });
    } else {
      banner.style.display = 'none';
    }
  }

  async function ensurePermitsHydrated(dataset) {
    if (!dataset || (Array.isArray(dataset.permits) && dataset.permits.length > 0)) return dataset;
    try {
      if (typeof window.ensurePsctmDefaultData === 'function' && !window.DEFAULT_DASHBOARD_DATA) {
        await window.ensurePsctmDefaultData();
      }
      if (window.DEFAULT_DASHBOARD_DATA && Array.isArray(window.DEFAULT_DASHBOARD_DATA.permits) && window.DEFAULT_DASHBOARD_DATA.permits.length > 0) {
        dataset.permits = JSON.parse(JSON.stringify(window.DEFAULT_DASHBOARD_DATA.permits));
        return dataset;
      }
    } catch (err) {
      console.warn('[PSCTM] Permits default-data hydration warning:', err);
    }
    try {
      const res = await fetch(`data/latest_data.json?_t=${Date.now()}`, { cache: 'no-store' });
      if (res && res.ok) {
        const fallbackJson = await res.json();
        if (fallbackJson && Array.isArray(fallbackJson.permits) && fallbackJson.permits.length > 0) {
          dataset.permits = fallbackJson.permits;
        }
      }
    } catch (_) { /* ignore */ }
    return dataset;
  }

  async function reloadLatestData(showMessage) {
    if (!window.DashboardStorage) return;
    let fresh = await window.DashboardStorage.loadLatestData();
    if (!fresh) {
      if (typeof window.ensurePsctmDefaultData === 'function' && !window.DEFAULT_DASHBOARD_DATA) {
        await window.ensurePsctmDefaultData().catch(() => { });
      }
      if (window.DEFAULT_DASHBOARD_DATA) {
        fresh = JSON.parse(JSON.stringify(window.DEFAULT_DASHBOARD_DATA));
        fresh.isCustomUpload = false;
      }
    }
    if (!fresh) return;
    await ensurePermitsHydrated(fresh);
    ensureGanttBaseline(fresh);
    appState.data = fresh;
    setHistoryView(null);
    document.getElementById('networkUpdateBanner').style.display = 'none';
    renderAll();
    if (showMessage) showToast(`แสดงข้อมูลล่าสุด "${fresh.fileName}" แล้ว`, 'success');
  }

  async function openUploadHistoryModal() {
    if (!canUploadExcel()) {
      showToast('เฉพาะผู้ใช้สิทธิ์ Editor หรือ Admin เท่านั้นที่สามารถอัปโหลดไฟล์ Excel ได้', 'error');
      return;
    }
    const modal = document.getElementById('uploadHistoryModal');
    if (!modal) return;
    modal.classList.add('active');

    const isSupabase = window.DashboardStorage && window.DashboardStorage.isSupabaseConfigured();
    const serverMode = window.DashboardStorage ? await window.DashboardStorage.isServerMode() : false;
    const note = document.getElementById('uploadModeNote');

    if (isSupabase) {
      note.className = 'upload-mode-note supabase';
      note.innerHTML = `<i data-lucide="cloud-lightning" style="width:16px;height:16px;color:#10b981;"></i>
        <span><strong>ระบบคลาวด์ Supabase (ซิงค์เรียลไทม์):</strong> เชื่อมต่อฐานข้อมูล Supabase Cloud เรียบร้อยแล้ว เมื่ออัปโหลดไฟล์ ระบบจะบันทึกและซิงค์ให้ทุกคนเห็นทันทีโดยอัตโนมัติ</span>`;
    } else if (serverMode) {
      note.className = 'upload-mode-note server';
      note.innerHTML = `<i data-lucide="server" style="width:16px;height:16px;color:var(--color-success);"></i>
        <span><strong>เซิร์ฟเวอร์ส่วนกลาง:</strong> ไฟล์ที่อัปโหลดจะถูกบันทึกและเก็บประวัติ ทุกเครื่องในเครือข่ายเห็นทันที</span>`;
    } else {
      note.className = 'upload-mode-note public';
      note.innerHTML = `<i data-lucide="globe" style="width:16px;height:16px;color:var(--color-warning);"></i>
        <span><strong>แดชบอร์ดติดตามงาน:</strong> เมื่ออัปโหลดไฟล์ Excel ระบบจะประมวลผลและแสดงผลข้อมูลทันที</span>`;
    }
    lucide.createIcons({ root: modal });

    renderUploadHistory(serverMode);
  }

  async function renderUploadHistory(serverMode) {
    const list = document.getElementById('uploadHistoryList');
    const countEl = document.getElementById('historyCount');
    if (!list || !window.DashboardStorage) return;
    list.innerHTML = '<div class="history-empty">กำลังโหลดประวัติการอัปโหลด...</div>';

    const [history, status] = await Promise.all([
      window.DashboardStorage.getHistory(),
      window.DashboardStorage.getStatus()
    ]);
    countEl.textContent = history.length ? `${history.length} รายการ` : '';

    if (!history.length) {
      list.innerHTML = '<div class="history-empty">ยังไม่มีประวัติการอัปโหลด — ไฟล์แรกที่อัปโหลดจะแสดงที่นี่</div>';
      return;
    }

    const currentId = status ? (status.restoredFrom || status.id) : null;
    list.innerHTML = history.map(h => {
      const isCurrent = h.id === currentId;
      const stats = h.stats || {};
      return `
        <div class="history-item ${isCurrent ? 'current' : ''}">
          <div class="history-item-info">
            <div class="history-item-title">
              <i data-lucide="file-spreadsheet" style="width:15px;height:15px;color:var(--color-success);flex-shrink:0;"></i>
              ${escapeHtml(h.fileName)}
              ${isCurrent ? '<span class="history-badge-current">ใช้งานอยู่</span>' : ''}
            </div>
            <div class="history-item-meta">
              <span><i data-lucide="clock" style="width:12px;height:12px;"></i> ${escapeHtml(h.savedAtText || '')}</span>
              ${h.uploadedBy ? `<span><i data-lucide="user" style="width:12px;height:12px;"></i> ${escapeHtml(h.uploadedBy)}</span>` : ''}
              <span><i data-lucide="activity" style="width:12px;height:12px;"></i> สายส่ง ${stats.transmissionLines || 0} · สถานี ${stats.substations || 0} · ขออนุญาต ${stats.permits || 0}</span>
            </div>
          </div>
          <div class="history-item-actions">
            <button type="button" class="btn-history" data-action="view" data-id="${escapeHtml(h.id)}">
              <i data-lucide="eye" style="width:13px;height:13px;"></i> ดู
            </button>
            ${h.hasExcel ? `
            <button type="button" class="btn-history" data-action="download" data-id="${escapeHtml(h.id)}">
              <i data-lucide="download" style="width:13px;height:13px;"></i> Excel
            </button>` : ''}
            ${serverMode && !isCurrent ? `
            <button type="button" class="btn-history primary" data-action="restore" data-id="${escapeHtml(h.id)}">
              <i data-lucide="rotate-ccw" style="width:13px;height:13px;"></i> ใช้เป็นข้อมูลปัจจุบัน
            </button>` : ''}
          </div>
        </div>`;
    }).join('');
    lucide.createIcons({ root: list });

    list.querySelectorAll('.btn-history').forEach(btn => {
      btn.addEventListener('click', () => {
        const entry = history.find(h => h.id === btn.getAttribute('data-id'));
        if (!entry) return;
        const action = btn.getAttribute('data-action');
        if (action === 'view') viewHistoryEntry(entry);
        else if (action === 'download') triggerDownload(window.DashboardStorage.historyExcelUrl(entry.id), entry.fileName);
        else if (action === 'restore') restoreHistoryEntry(entry, serverMode);
      });
    });
  }

  async function viewHistoryEntry(entry) {
    const snap = await window.DashboardStorage.loadHistorySnapshot(entry.id);
    if (!snap) {
      showToast('ไม่พบข้อมูลของไฟล์นี้ (อาจยังไม่ได้เผยแพร่ขึ้นเว็บ)', 'error');
      return;
    }
    snap.isCustomUpload = true;
    snap._storageSource = 'server';
    ensureGanttBaseline(snap);
    appState.data = snap;
    setHistoryView(entry);
    document.getElementById('uploadHistoryModal').classList.remove('active');
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function restoreHistoryEntry(entry, serverMode) {
    if (!canUploadExcel()) {
      showToast('เฉพาะผู้ใช้สิทธิ์ Editor หรือ Admin เท่านั้นที่สามารถนำข้อมูลย้อนหลังกลับมาใช้ได้', 'error');
      return;
    }
    if (!confirm(`ต้องการใช้ "${entry.fileName}" (อัปโหลดเมื่อ ${entry.savedAtText}) เป็นข้อมูลปัจจุบันของทุกเครื่องหรือไม่?`)) return;
    try {
      await window.DashboardStorage.restoreHistory(entry.id);
      await reloadLatestData(false);
      showToast(`นำ "${entry.fileName}" กลับมาเป็นข้อมูลปัจจุบันเรียบร้อยแล้ว`, 'success');
      renderUploadHistory(serverMode);
    } catch (err) {
      showToast('นำข้อมูลย้อนหลังกลับมาใช้ไม่สำเร็จ: ' + err.message, 'error');
    }
  }

  // Sync Watcher: detects new central data (Supabase Realtime, LAN server, BroadcastChannel, or storage events)
  function initNetworkSyncWatcher() {
    let isSyncing = false;

    async function handleAutoSync(updateInfo, sourceLabel) {
      if (appState.viewingHistory || isSyncing) return;
      const currentSavedAt = appState.data ? (appState.data.savedAt || 0) : 0;
      const currentSource = appState.data ? (appState.data._storageSource || '') : '';
      const incomingSavedAt = Number(updateInfo.savedAt || updateInfo.saved_at || 0);

      if (!incomingSavedAt) return;
      const isCloudSource = (sourceLabel === 'Supabase Cloud Realtime' || updateInfo.source === 'supabase');
      if (currentSource === 'supabase' && isCloudSource && incomingSavedAt === currentSavedAt) return;
      if (currentSource === 'supabase' && !isCloudSource && incomingSavedAt <= currentSavedAt + 500) return;

      console.log(`[AutoSync] Auto-syncing newer data from ${sourceLabel}:`, updateInfo);
      isSyncing = true;
      try {
        await reloadLatestData(false);
        const fileName = updateInfo.fileName || updateInfo.file_name || (appState.data && appState.data.fileName) || 'ไฟล์ล่าสุด';
        showToast(`⚡ ซิงค์ข้อมูลล่าสุดอัตโนมัติ: "${fileName}" เรียบร้อยแล้ว`, 'success');
        const banner = document.getElementById('networkUpdateBanner');
        if (banner) banner.style.display = 'none';
      } catch (err) {
        console.warn('[AutoSync] Error auto-reloading data:', err);
      } finally {
        setTimeout(() => { isSyncing = false; }, 1500);
      }
    }

    // 1. Instant Realtime Subscription via Supabase Cloud
    if (window.DashboardStorage && window.DashboardStorage.subscribeRealtime) {
      window.DashboardStorage.subscribeRealtime((newPayload) => {
        if (newPayload && newPayload.saved_at) {
          handleAutoSync(newPayload, 'Supabase Cloud Realtime');
        }
      });
    }

    // 2. Cross-Tab & Cross-Window Instant Sync via BroadcastChannel
    if (typeof window !== 'undefined' && window.BroadcastChannel) {
      try {
        const bc = new BroadcastChannel('pea_dashboard_channel');
        bc.onmessage = async (event) => {
          if (!event.data) return;
          if (event.data.type === 'DASHBOARD_DATA_UPDATED') {
            handleAutoSync(event.data, 'Local BroadcastChannel');
          } else if (event.data.type === 'PCTS_PROJECTS_UPDATED') {
            if (typeof window.loadProjects === 'function') {
              await window.loadProjects();
              if (typeof window.refreshActivePctsViews === 'function') window.refreshActivePctsViews(event.data.projectId ?? null);
              else if (typeof window.renderTables === 'function') window.renderTables();
            } else {
              const liveProjs = await fetchLivePctsProjectsDirect();
              if (liveProjs) window.syncPsctmWithLiveProjects({ projects: liveProjs, render: true, force: true });
            }
          }
        };
      } catch (e) { /* ignore */ }
    }

    // 3. Cross-Tab Fallback via LocalStorage Event
    window.addEventListener('storage', async (e) => {
      if (e.key === 'pea_dashboard_sync_event' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          handleAutoSync(parsed, 'LocalStorage Event');
        } catch (err) { /* ignore */ }
      } else if ((e.key === 'pcts_projects_sync_event' || e.key === 'pcts_projects_cache') && e.newValue) {
        try {
          if (typeof window.loadProjects === 'function') {
            await window.loadProjects();
            if (typeof window.refreshActivePctsViews === 'function') window.refreshActivePctsViews();
            else if (typeof window.renderTables === 'function') window.renderTables();
          } else {
            window.syncPsctmWithLiveProjects({ render: true, force: true });
          }
        } catch (err) { /* ignore */ }
      }
    });

    // 4. Periodic Polling & Mobile Wake-Up Catch-Up Sync (detects status, WBS task progress, and updated_at changes)
    let isCheckingProjects = false;
    async function checkLiveProjectsRemoteStamp(forceReload = false) {
      if (appState.viewingHistory || isCheckingProjects) return;
      const sb = window.db || (window.DashboardStorage && window.DashboardStorage.getSupabase ? window.DashboardStorage.getSupabase() : null);
      if (!sb) return;
      isCheckingProjects = true;
      try {
        let queryRes = await sb.from('projects').select('id,status,tasks,updated_at').order('id', { ascending: true });
        if (queryRes.error) {
          queryRes = await sb.from('projects').select('id,status,tasks').order('id', { ascending: true });
        }
        const rows = queryRes.data;
        if (Array.isArray(rows)) {
          const remoteStamp = buildProjectsRemoteFingerprint(rows);
          const changed = forceReload || (appState._lastRemoteProjectsStamp && appState._lastRemoteProjectsStamp !== remoteStamp);
          if (changed) {
            appState._lastRemoteProjectsStamp = remoteStamp;
            if (typeof window.loadProjects === 'function') {
              await window.loadProjects();
              if (Array.isArray(window.projects) && window.projects.length > 0) {
                appState._liveProjectsFallback = window.projects;
              }
              if (typeof window.refreshActivePctsViews === 'function') {
                window.refreshActivePctsViews();
              } else if (typeof window.renderTables === 'function') {
                window.renderTables();
              }
            } else {
              const liveProjs = await fetchLivePctsProjectsDirect();
              if (liveProjs) {
                appState._liveProjectsFallback = liveProjs;
                window.syncPsctmWithLiveProjects({ projects: liveProjs, render: true, force: true });
              }
            }
          } else if (!appState._lastRemoteProjectsStamp) {
            appState._lastRemoteProjectsStamp = remoteStamp;
          }
        }
      } catch (_) { /* ignore */ } finally {
        isCheckingProjects = false;
      }
    }

    async function checkUpdate(forceProjects = false) {
      checkLiveProjectsRemoteStamp(forceProjects);
      if (!window.DashboardStorage || appState.viewingHistory || isSyncing) return;
      const currentSavedAt = appState.data ? (appState.data.savedAt || 0) : 0;
      const update = await window.DashboardStorage.checkServerStatus(currentSavedAt);

      if (update && update.hasCustomData) {
        handleAutoSync(update, 'Server Polling');
      }
    }

    window.checkPctsLiveSyncNow = function (forceProjects = false) {
      checkUpdate(forceProjects);
    };

    if (window.location.protocol.startsWith('http')) {
      // PERF: skip background polling while the tab is hidden (visibilitychange triggers a check on return)
      setInterval(() => { if (document.visibilityState !== 'hidden') checkUpdate(false); }, 10000);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkUpdate(false);
      });
      window.addEventListener('focus', () => checkUpdate(false));
      window.addEventListener('pageshow', (evt) => {
        // Mobile Safari / PWA bfcache restore: force-check live cloud status immediately
        checkUpdate(!!evt.persisted);
      });
      window.addEventListener('online', () => checkUpdate(true));
    }

    const btnReload = document.getElementById('btnReloadFromNetwork');
    if (btnReload) {
      btnReload.addEventListener('click', async () => {
        btnReload.disabled = true;
        try {
          await reloadLatestData(true);
        } catch (err) {
          showToast('เกิดข้อผิดพลาดในการโหลดข้อมูลใหม่', 'error');
        } finally {
          btnReload.disabled = false;
        }
      });
    }

    const btnDismiss = document.getElementById('btnDismissNetworkBanner');
    if (btnDismiss) {
      btnDismiss.addEventListener('click', () => {
        document.getElementById('networkUpdateBanner').style.display = 'none';
      });
    }
  }

  // Block browser password-manager autofill from injecting saved email into dashboard search boxes
  function guardDashboardSearchInputs() {
    const ids = ['searchPermitInput', 'searchTransInput', 'searchSubInput', 'stationModalSearch'];
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (!el || el.dataset.autofillGuarded === '1') return;
      el.dataset.autofillGuarded = '1';
      el.setAttribute('autocomplete', 'off');
      const markTyped = () => { el.dataset.userTyped = '1'; };
      el.addEventListener('keydown', markTyped);
      el.addEventListener('paste', markTyped);
      el.addEventListener('search', () => {
        if (!el.value) el.dataset.userTyped = '';
        if (id === 'searchPermitInput' && appState._filterPermits) appState._filterPermits();
        else if (id === 'searchTransInput' && appState._filterTransTable) appState._filterTransTable();
        else if (id === 'searchSubInput' && appState._filterSubTable) appState._filterSubTable();
      });
    });

    const clearAutofilled = () => {
      let clearedAny = false;
      ids.forEach((id) => {
        const el = document.getElementById(id);
        if (!el || !el.value || el.dataset.userTyped === '1') return;
        el.value = '';
        clearedAny = true;
      });
      if (clearedAny && appState.data) {
        if (typeof appState._filterPermits === 'function') appState._filterPermits();
        if (typeof appState._filterTransTable === 'function') appState._filterTransTable();
        if (typeof appState._filterSubTable === 'function') appState._filterSubTable();
      }
    };

    clearAutofilled();
    setTimeout(clearAutofilled, 350);
    setTimeout(clearAutofilled, 1200);
  }

  // App Initialization
  async function initDashboardApp() {
    initTheme();
    initTabs();
    guardDashboardSearchInputs();
    initDropzone();
    initNetworkSyncWatcher();

    let initialData = null;
    let isFromStorage = false;

    // 1. Check saved dashboard data & live project progress in parallel so initial render is 100% up-to-date
    const [savedData, directLiveProjects] = await Promise.all([
      (async () => {
        if (!window.DashboardStorage) return null;
        try {
          return await window.DashboardStorage.loadLatestData();
        } catch (err) {
          console.warn('Failed to load saved dashboard data:', err);
          return null;
        }
      })(),
      (Array.isArray(window.projects) && window.projects.length > 0)
        ? Promise.resolve(window.projects)
        : fetchLivePctsProjectsDirect()
    ]);

    if (savedData) {
      initialData = savedData;
      isFromStorage = true;
    }
    if (Array.isArray(directLiveProjects) && directLiveProjects.length > 0) {
      appState._liveProjectsFallback = directLiveProjects;
      appState._lastRemoteProjectsStamp = buildProjectsRemoteFingerprint(directLiveProjects);
    }

    // 2. Fallback to lazy-loaded default dataset ONLY if Supabase & local storage have no data
    if (!initialData) {
      if (typeof window.ensurePsctmDefaultData === 'function' && !window.DEFAULT_DASHBOARD_DATA) {
        try {
          await window.ensurePsctmDefaultData();
        } catch (err) {
          console.warn('Failed to lazy-load default dashboard dataset:', err);
        }
      }
      if (window.DEFAULT_DASHBOARD_DATA) {
        initialData = JSON.parse(JSON.stringify(window.DEFAULT_DASHBOARD_DATA));
        initialData.isCustomUpload = false;
      }
    }

    if (initialData) {
      // Guarantee permits array is hydrated even if cached/cloud payload lacked it
      await ensurePermitsHydrated(initialData);
      // Ensure Gantt timeline arrays are populated
      ensureGanttBaseline(initialData);

      appState.data = initialData;
      renderAll();
      appState._rendered = true;
      if (appState.activeTab && appState.activeTab !== 'tab-overview') {
        switchTab(appState.activeTab);
      }

      if (isFromStorage) {
        console.log(`[Dashboard Init] Loaded data from ${initialData._storageSource || 'storage'}: ${initialData.fileName}`);
      }
    }
  }

  // Expose global controllers for PCTS integration immediately
  window.renderPsctmDashboard = function () {
    if (appState.data) {
      let dataChanged = false;
      if (!appState.viewingHistory) {
        appState.data._lastSyncTickMs = 0;
        dataChanged = applyLiveProjectsToDashboardData(appState.data);
      }
      const currentYearStr = String(new Date().getFullYear() + 543);
      const syncedYear = window.currentYearFilter || appState.selectedYear || currentYearStr;
      let yearChanged = false;
      if (syncedYear && syncedYear !== appState.selectedYear) {
        appState.selectedYear = syncedYear;
        yearChanged = true;
      }
      populatePsctmYearOptions();

      if (!appState._rendered || dataChanged || yearChanged) {
        renderAll();
        appState._rendered = true;
      } else {
        renderHeaderAndKPIs();
        const activeTab = appState.activeTab || 'tab-overview';
        if (!appState._renderedTabs) appState._renderedTabs = new Set();
        if (!appState._renderedTabs.has(activeTab)) {
          if (activeTab === 'tab-overview') renderOverviewTab();
          else if (activeTab === 'tab-transmission') renderTransmissionTab();
          else if (activeTab === 'tab-substations') renderSubstationsTab();
          else if (activeTab === 'tab-permits') renderPermitsTab();
          appState._renderedTabs.add(activeTab);
        }
      }
    }
  };

  window.psctmSetTheme = function (theme) {
    appState.currentTheme = theme;
    updateThemeIcon();
    setTimeout(() => updateAllCharts(), 60);
  };

  // Export current synced Dashboard (with live Editor % & CLSD SAP status) as multi-sheet Excel (.xlsx)
  window.exportSyncedDashboardExcel = async function () {
    const d = appState.data;
    if (!d) {
      showToast('ยังไม่มีข้อมูลแดชบอร์ดสำหรับส่งออก', 'error');
      return;
    }
    try {
      if (typeof window.ensureXLSX === 'function') {
        await window.ensureXLSX();
      }
      if (typeof window.XLSX === 'undefined') {
        showToast('ไม่พบไลบรารี SheetJS กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่', 'error');
        return;
      }

      if (!appState.viewingHistory) {
        applyLiveProjectsToDashboardData(d);
      }

      const activeData = getActiveDataset() || d;
      const transList = activeData.activeTrans || d.transmissionLines || [];
      const subList = activeData.activeSubs || d.substationsDetail || [];
      const permitList = activeData.activePermits || d.permits || [];
      const clsdSummary = getClsdSummarySafe();
      const now = new Date();
      const dateStr = now.toISOString().slice(0, 10);
      const thaiNow = typeof window.formatDateTimeBE === 'function'
        ? window.formatDateTimeBE(now)
        : now.toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
      const yrText = (appState.selectedYear && appState.selectedYear !== 'all') ? `ปี ${appState.selectedYear}` : 'รวมทุกปี';

      const wb = XLSX.utils.book_new();

      // Sheet 1: สรุปภาพรวม
      const avgTrans = transList.length > 0
        ? (transList.reduce((acc, cur) => acc + Number(cur.displayProgress ?? cur.totalProgress), 0) / transList.length).toFixed(2)
        : '0.00';
      const transDone = transList.filter(t => Number(t.displayProgress ?? t.totalProgress) >= 100).length;
      const subDone = subList.filter(s => Number(s.displayProgress ?? s.progress) >= 100).length;
      const permitApproved = permitList.filter(p => p.statusGroup === 'approved').length;

      const overviewRows = [
        ['รายงานสรุปสถานะงานก่อสร้างระบบส่งและสถานีไฟฟ้า (ฉบับซิงค์ข้อมูลล่าสุด)'],
        ['แผนกจัดการงานก่อสร้างระบบส่งและสถานีไฟฟ้า กองก่อสร้างระบบไฟฟ้าและงานโยธา ฝ่ายวิศวกรรมและบริการ'],
        ['การไฟฟ้าส่วนภูมิภาค เขต 3 (ภาคกลาง) จังหวัดนครปฐม'],
        ['วันที่ส่งออก', thaiNow, 'ช่วงปีข้อมูล', yrText],
        ['ไฟล์ข้อมูลฐาน', d.fileName || '-', 'ซิงค์สดจาก Editor', `${Number(d._liveSyncedCount) || 0} โครงการ`],
        [],
        ['หมวดงาน', 'จำนวนทั้งหมด', 'แล้วเสร็จ / อนุมัติแล้ว', 'อยู่ระหว่างดำเนินการ / รอผล', 'หมายเหตุ'],
        ['งานก่อสร้างสายส่ง 115 kV', transList.length, transDone, Math.max(0, transList.length - transDone), `ความก้าวหน้าเฉลี่ย ${avgTrans}%`],
        ['งานก่อสร้างสถานีไฟฟ้า', subList.length, subDone, Math.max(0, subList.length - subDone), 'อัปเดต % แบบเรียลไทม์จาก Editor'],
        ['งานขออนุญาตก่อสร้าง', permitList.length, permitApproved, Math.max(0, permitList.length - permitApproved), 'รวมทุกหน่วยงานผู้อนุญาต'],
        ['ปิดงานบัญชี SAP (CLSD)', clsdSummary.total, clsdSummary.closedCount, clsdSummary.pendingCount, 'เชื่อมโยงจากระบบสถานะปิดงานก่อสร้าง SAP']
      ];
      const wsOverview = XLSX.utils.aoa_to_sheet(overviewRows);
      wsOverview['!cols'] = [{ wch: 30 }, { wch: 20 }, { wch: 22 }, { wch: 26 }, { wch: 42 }];
      XLSX.utils.book_append_sheet(wb, wsOverview, 'สรุปภาพรวม');

      // Sheet 2: สายส่ง 115 kV
      const transRows = transList.map((item, idx) => {
        const prog = Number(item.displayProgress ?? item.totalProgress) || 0;
        const progLabel = formatItemProgressLabel(item, prog);
        const clsd = findMatchingClsdProject(item, 'transmission');
        return {
          'ลำดับ': item.no || (idx + 1),
          'แผนงาน/โครงการ': item.project || '-',
          'ชื่องานก่อสร้างสายส่ง 115 kV': item.name || '-',
          'ระยะทาง (วงจร-กม.)': Number(item.circuitKm) || 0,
          'หน่วยงานก่อสร้าง': item.builder || '-',
          'ผลงานสะสมล่าสุด (%)': Number(progLabel) || prog,
          'สถานะงานก่อสร้าง': prog >= 100 ? 'แล้วเสร็จ' : 'อยู่ระหว่างก่อสร้าง',
          'แหล่งข้อมูล %': item._liveProjectId ? `ซิงค์สด Editor${item._liveUpdatedAt ? ' (' + formatShortSyncTime(item._liveUpdatedAt) + ')' : ''}` : 'ไฟล์ฐาน Dashboard',
          'สถานะปิดงาน SAP (CLSD)': clsd ? (clsd.isClosed ? 'ปิดงานแล้ว (CLSD)' : clsd.statusLabel) : (prog >= 100 ? 'รอตรวจสอบปิดงาน SAP' : '-'),
          'หมายเหตุ': (item.remarks || '').replace(/\r?\n/g, ' ')
        };
      });
      const wsTrans = XLSX.utils.json_to_sheet(transRows.length ? transRows : [{ 'หมายเหตุ': 'ไม่มีข้อมูลสายส่งในปีที่เลือก' }]);
      wsTrans['!cols'] = [{ wch: 8 }, { wch: 24 }, { wch: 44 }, { wch: 16 }, { wch: 20 }, { wch: 18 }, { wch: 20 }, { wch: 26 }, { wch: 28 }, { wch: 42 }];
      XLSX.utils.book_append_sheet(wb, wsTrans, 'สายส่ง_115kV');

      // Sheet 3: สถานีไฟฟ้า
      const subRows = subList.map((item, idx) => {
        const prog = Number(item.displayProgress ?? item.progress) || 0;
        const progLabel = formatItemProgressLabel(item, prog);
        const clsd = findMatchingClsdProject(item, 'substation');
        return {
          'ลำดับ': item.no || (idx + 1),
          'แผนงาน/โครงการ': item.project || '-',
          'ชื่อสถานีไฟฟ้า': item.name || '-',
          'รหัส WBS': item.wbs || '-',
          'ผู้รับจ้าง/ผู้ปฏิบัติงาน': item.contractor || '-',
          'ระยะเวลาสัญญา': item.contract || '-',
          'ผลงานสะสมล่าสุด (%)': Number(progLabel) || prog,
          'สถานะงานก่อสร้าง': prog >= 100 ? 'แล้วเสร็จ' : 'อยู่ระหว่างก่อสร้าง',
          'แหล่งข้อมูล %': item._liveProjectId ? `ซิงค์สด Editor${item._liveUpdatedAt ? ' (' + formatShortSyncTime(item._liveUpdatedAt) + ')' : ''}` : 'ไฟล์ฐาน Dashboard',
          'สถานะปิดงาน SAP (CLSD)': clsd ? (clsd.isClosed ? 'ปิดงานแล้ว (CLSD)' : clsd.statusLabel) : (prog >= 100 ? 'รอตรวจสอบปิดงาน SAP' : '-'),
          'ผู้ควบคุมงาน': (item.supervisor || '-').replace(/\r?\n/g, ' '),
          'รายละเอียดสถานะ': (item.statusText || '').replace(/\r?\n/g, ' ')
        };
      });
      const wsSub = XLSX.utils.json_to_sheet(subRows.length ? subRows : [{ 'หมายเหตุ': 'ไม่มีข้อมูลสถานีไฟฟ้าในปีที่เลือก' }]);
      wsSub['!cols'] = [{ wch: 8 }, { wch: 22 }, { wch: 36 }, { wch: 22 }, { wch: 22 }, { wch: 24 }, { wch: 18 }, { wch: 20 }, { wch: 26 }, { wch: 28 }, { wch: 24 }, { wch: 42 }];
      XLSX.utils.book_append_sheet(wb, wsSub, 'สถานีไฟฟ้า');

      // Sheet 4: งานขออนุญาตก่อสร้าง
      const permitRows = permitList.map((p, idx) => ({
        'ลำดับ': p.no || (idx + 1),
        'ประเภทงาน': p.workType || '-',
        'ชื่องาน/โครงการ': p.projectName || '-',
        'หน่วยงานที่ขออนุญาต': p.authority || '-',
        'สถานะ': p.statusLabel || '-',
        'รายละเอียด': (p.statusText || '').replace(/\r?\n/g, ' ')
      }));
      const wsPermit = XLSX.utils.json_to_sheet(permitRows.length ? permitRows : [{ 'หมายเหตุ': 'ไม่มีข้อมูลงานขออนุญาต' }]);
      wsPermit['!cols'] = [{ wch: 8 }, { wch: 16 }, { wch: 40 }, { wch: 28 }, { wch: 18 }, { wch: 48 }];
      XLSX.utils.book_append_sheet(wb, wsPermit, 'งานขออนุญาต');

      // Sheet 5: สถานะปิดงาน SAP (CLSD) (filtered by selected year)
      const selYr = appState.selectedYear || 'all';
      const clsdExportList = (selYr && selYr !== 'all')
        ? (clsdSummary.projects || []).filter(c => String(c.yearBe || '') === String(selYr))
        : (clsdSummary.projects || []);
      if (clsdExportList.length > 0) {
        const clsdRows = clsdExportList.map((c, idx) => ({
          'ลำดับ': idx + 1,
          'ปีเป้าหมาย (พ.ศ.)': c.yearBe || '-',
          'รหัส WBS': c.wbs || '-',
          'ชื่อโครงการ': c.name || '-',
          'สถานะปิดงาน SAP': c.statusLabel || '-',
          'เป้าหมายปิดงาน': c.targetMonth || '-',
          'งบเกิน/ขาด': c.isDeficit ? 'ต้องโอนงบประมาณ' : 'ปกติ',
          'พัสดุต้องคืน (รายการ)': c.needReturnCount || 0,
          'ผู้รับผิดชอบ': c.officer || '-'
        }));
        const wsClsd = XLSX.utils.json_to_sheet(clsdRows);
        wsClsd['!cols'] = [{ wch: 8 }, { wch: 16 }, { wch: 24 }, { wch: 42 }, { wch: 38 }, { wch: 18 }, { wch: 18 }, { wch: 20 }, { wch: 24 }];
        XLSX.utils.book_append_sheet(wb, wsClsd, 'ปิดงาน_SAP_CLSD');
      }

      XLSX.writeFile(wb, `PCTS_Dashboard_Synced_${dateStr}.xlsx`);
      showToast('ส่งออกไฟล์ Excel สรุปฉบับซิงค์ล่าสุดเรียบร้อยแล้ว', 'success');
    } catch (err) {
      console.error('Export synced dashboard Excel failed:', err);
      showToast('เกิดข้อผิดพลาดในการส่งออก Excel: ' + (err.message || err), 'error');
    }
  };

  // Export dropdown menu toggle (auto-aligns left/right so it never clips off-screen or behind sidebar)
  window.togglePsctmExportMenu = function (e) {
    if (e) e.stopPropagation();
    const wrap = document.getElementById('psctmExportDropdown');
    const btn = document.getElementById('btnExportMenuToggle');
    const menu = document.getElementById('psctmExportMenu');
    if (!wrap) return;
    const isOpen = wrap.classList.toggle('open');
    if (btn) btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    if (isOpen && menu && btn) {
      menu.classList.remove('align-right');
      const btnRect = btn.getBoundingClientRect();
      const menuW = menu.offsetWidth || 280;
      const mainEl = document.querySelector('.main-content') || document.body;
      const containerLeft = mainEl ? mainEl.getBoundingClientRect().left : 0;
      const wouldOverflowRight = (btnRect.left + menuW) > (window.innerWidth - 16);
      const fitsOnLeft = (btnRect.right - menuW) >= (containerLeft + 8);
      if (wouldOverflowRight && fitsOnLeft) {
        menu.classList.add('align-right');
      }
    }
  };

  window.closePsctmExportMenu = function () {
    const wrap = document.getElementById('psctmExportDropdown');
    const btn = document.getElementById('btnExportMenuToggle');
    if (wrap) wrap.classList.remove('open');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  };

  document.addEventListener('click', (e) => {
    const wrap = document.getElementById('psctmExportDropdown');
    if (wrap && wrap.classList.contains('open') && !wrap.contains(e.target)) {
      window.closePsctmExportMenu();
    }
  });

  // Re-render Dashboard KPI & table CLSD badges when CLSD module finishes loading or updates
  // PERF: update KPIs + only the active tab's table (charts do not display CLSD badges!)
  window.addEventListener('clsd-projects-updated', () => {
    if (!appState.data || !appState._rendered) return;
    appState._renderedTabs = new Set();
    renderHeaderAndKPIs();
    if (!isDashboardVisible()) return;
    const activeTab = appState.activeTab || 'tab-overview';
    if (activeTab === 'tab-overview') {
      renderOverviewTableOnly();
      // Keep tab-overview marked rendered if its charts already exist
      if (appState.charts?.overviewProgress) appState._renderedTabs.add('tab-overview');
    } else if (activeTab === 'tab-transmission' && typeof appState._filterTransTable === 'function') {
      appState._filterTransTable();
      if (appState.charts?.transKmProgress) appState._renderedTabs.add('tab-transmission');
    } else if (activeTab === 'tab-substations' && typeof appState._filterSubTable === 'function') {
      appState._filterSubTable();
      if (appState.charts?.subSummaryDonut) appState._renderedTabs.add('tab-substations');
    } else if (activeTab === 'tab-permits') {
      if (appState.charts?.permitsStatusDonut) appState._renderedTabs.add('tab-permits');
    }
  });

  window.psctmDashboard = {
    getState: () => appState,
    renderAll: renderAll,
    updateAllCharts: updateAllCharts,
    switchTab: switchTab,
    exportSyncedExcel: window.exportSyncedDashboardExcel
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDashboardApp);
  } else {
    initDashboardApp();
  }

})();
