/**
 * ==============================================================================
 * PCTS (PEA Construction Tracking System)
 * Module: clsd-closing.js
 * สถานะการปิดงานก่อสร้าง (SAP ZPSR018 / ZBUDR018)
 * Built using the exact architecture, Supabase Realtime sync, 10-category network
 * analysis, 5-step operational closing statuses, and transfer engine of D:\CLSD_SAP,
 * plus a 100% browser-side PDF.js fallback parser for static hosting.
 * ==============================================================================
 */

window.CLSDClosing = (function () {
  'use strict';

  // --------------------------------------------------------------------------
  // State & Configuration
  // --------------------------------------------------------------------------
  let currentProject = null;
  let allProjects = [];
  let budgetChart = null;
  let selectedPdfFile = null;
  let projectsViewMode = 'cards';
  let currentNetworkFilter = 'all';
  let postTransferFilterMode = 'transfer_only';
  let statusModalTargetProjectId = null;
  let projectPendingDelete = null;
  let updateTargetProjectId = null;
  let initialized = false;

  // Unified Primary PCTS Supabase Cloud Configuration (consolidated single DB + shared Auth/RLS)
  const CLSD_SUPABASE_CONFIG = {
    get url() {
      return (window.SUPABASE_CONFIG && window.SUPABASE_CONFIG.url) || 'https://maefwoecoortrvgbpmyp.supabase.co';
    },
    get anonKey() {
      return (window.SUPABASE_CONFIG && window.SUPABASE_CONFIG.anonKey) || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1hZWZ3b2Vjb29ydHJ2Z2JwbXlwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY2MjAwMTUsImV4cCI6MjEwMjE5NjAxNX0.oPDRRSfAo93CE4vHBErcxbBItJuN2OzWQrT3Yj6zmJo';
    },
    table: 'clsd_projects'
  };

  let clsdSupabase = null;
  let clsdSupabaseStatus = 'checking';
  let clsdRealtimeChannel = null;

  const STORAGE_KEY = 'pcts_clsd_sap_projects_cache_v2';
  const DELETED_IDS_KEY = 'pcts_clsd_sap_deleted_ids';
  const IDB_NAME = 'pcts_clsd_sap_db';
  const IDB_STORE = 'projects_store';
  const IDB_KEY = 'projects_data_v2';

  // 5 Operational Closing Statuses + READY (matching D:\CLSD_SAP)
  const STATUS_DEFINITIONS = {
    STATUS_1: {
      key: 'STATUS_1',
      label: '1. อยู่ระหว่างดำเนินการโอนงบประมาณ',
      shortLabel: '1. โอนงบประมาณ',
      badgeClass: 'badge-status-transfer',
      cardClass: 'card-status-transfer',
      icon: 'fa-solid fa-money-bill-transfer',
      color: '#0284c7'
    },
    STATUS_2: {
      key: 'STATUS_2',
      label: '2. อยู่ระหว่างคืนพัสดุ',
      shortLabel: '2. คืนพัสดุ',
      badgeClass: 'badge-status-return',
      cardClass: 'card-status-return',
      icon: 'fa-solid fa-boxes-packing',
      color: '#d97706'
    },
    STATUS_3: {
      key: 'STATUS_3',
      label: '3. อยู่ระหว่างดำเนินการโอนงบประมาณ และคืนพัสดุ',
      shortLabel: '3. โอนงบและคืนพัสดุ',
      badgeClass: 'badge-status-both',
      cardClass: 'card-status-both',
      icon: 'fa-solid fa-triangle-exclamation',
      color: '#e11d48'
    },
    STATUS_4: {
      key: 'STATUS_4',
      label: '4. ส่งเอกสารปิดงานแล้ว อยู่ระหว่างส่วนเกี่ยวข้องตรวจสอบ',
      shortLabel: '4. ส่งเอกสาร/รอตรวจสอบ',
      badgeClass: 'badge-status-docs',
      cardClass: 'card-status-docs',
      icon: 'fa-solid fa-file-circle-check',
      color: '#7c3aed'
    },
    STATUS_5: {
      key: 'STATUS_5',
      label: '5. ปิดงานแล้ว CLSD F4',
      shortLabel: '5. ปิดงานแล้ว CLSD F4',
      badgeClass: 'badge-status-closed',
      cardClass: 'card-status-closed',
      icon: 'fa-solid fa-circle-check',
      color: '#059669'
    },
    READY: {
      key: 'READY',
      label: 'พร้อมปิดงาน (งบประมาณสมบูรณ์)',
      shortLabel: 'พร้อมปิดงาน',
      badgeClass: 'badge-status-ready',
      cardClass: 'card-ready',
      icon: 'fa-solid fa-circle-check',
      color: '#16a34a'
    }
  };

  function el(id) {
    return document.getElementById(id);
  }

  function canUploadClsd() {
    const role = String(window.currentRole || window.authenticatedRole || 'viewer').toLowerCase();
    return role === 'admin' || role === 'editor';
  }

  function isClsdViewActive() {
    const sec = el('clsd-closing-view');
    return !!(sec && sec.classList.contains('active'));
  }

  let clsdPendingUiRender = false;
  let lastDispatchedClsdSig = '';

  function buildClsdSummarySig() {
    if (!Array.isArray(allProjects) || !allProjects.length) return `0|${selectedClsdYear}`;
    let parts = `${allProjects.length}|${selectedClsdYear}`;
    for (let i = 0; i < allProjects.length; i++) {
      const p = allProjects[i];
      if (!p) continue;
      const st = p.custom_status || p.closing_status || '';
      const def = p.budget_summary?.is_deficit ? '1' : '0';
      const ret = p.materials_summary?.need_return_count || 0;
      parts += `;${p.id}:${p.wbs || ''}:${st}:${def}:${ret}:${p.target_month || ''}`;
    }
    return parts;
  }

  function updateClsdBadgesAndDispatch() {
    const sidebarBadge = el('badgeClsdCount');
    if (sidebarBadge) sidebarBadge.textContent = allProjects.length;
    const quickBadge = el('quickModBadgeClsd');
    if (quickBadge) quickBadge.textContent = allProjects.length;

    const sig = buildClsdSummarySig();
    if (sig !== lastDispatchedClsdSig) {
      lastDispatchedClsdSig = sig;
      let c5 = 0;
      for (let i = 0; i < allProjects.length; i++) {
        if (allProjects[i] && getProjectStatusInfo(allProjects[i]).key === 'STATUS_5') c5++;
      }
      try {
        window.dispatchEvent(new CustomEvent('clsd-projects-updated', { detail: { total: allProjects.length, closedCount: c5, year: selectedClsdYear } }));
      } catch (_) { }
    }
  }

  function updateUploadRoleUI(shouldRender = true) {
    const allowed = canUploadClsd();
    document.querySelectorAll('#clsd-closing-view .clsd-upload-only').forEach(btn => {
      btn.style.display = allowed ? '' : 'none';
    });
    if (!allowed) {
      el('clsdUploadModal')?.classList.remove('show');
      el('clsdUpdateZpsr018Modal')?.classList.remove('show');
    }
    if (initialized && shouldRender && isClsdViewActive()) {
      renderProjectsCardsAndDirectory();
    }
  }
  window.clsdUpdateUploadRole = updateUploadRoleUI;

  const CLSD_MONEY_FMT = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const CLSD_COMPACT_FMT = new Intl.NumberFormat('th-TH', { notation: 'compact', compactDisplay: 'short' });
  let clsdDetailUiDirty = true;

  function isClsdProjectsHubTabActive() {
    const hub = el('clsd-tab-projects');
    return !!(hub && hub.classList.contains('active'));
  }

  function formatMoney(amount) {
    const num = Number(amount);
    if (!Number.isFinite(num)) return '0.00';
    return CLSD_MONEY_FMT.format(num);
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function notify(message, type = 'info') {
    if (typeof window.Toastify === 'function') {
      const bg = type === 'success'
        ? 'linear-gradient(135deg, #059669, #10b981)'
        : (type === 'danger' ? 'linear-gradient(135deg, #dc2626, #ef4444)' : 'linear-gradient(135deg, #5e1784, #7b1fa2)');
      window.Toastify({
        text: message,
        duration: 3200,
        gravity: 'bottom',
        position: 'right',
        style: { background: bg, borderRadius: '10px', fontFamily: "'Prompt', sans-serif", fontSize: '13px', fontWeight: '500' }
      }).showToast();
      return;
    }
    const toast = document.createElement('div');
    toast.style.cssText = `position:fixed;bottom:24px;right:24px;background:${type === 'success' ? '#10b981' : (type === 'danger' ? '#ef4444' : '#5e1784')};color:#fff;padding:12px 18px;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,0.2);font-family:'Prompt',sans-serif;font-size:13px;z-index:10099;`;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3200);
  }

  function getFriendlyNetworkDesc(netNo, rawDesc) {
    const s = String(netNo || '').trim();
    if (s.includes('6001322332')) return 'แผนกฐานรากสถานี';
    if (s.includes('6001322483')) return 'แผนกระบบกราวด์';
    if (s.includes('6001322333')) return 'สถานีไฟฟ้าแรงสูง';
    if (s.includes('6001322334')) return 'ระบบไฟฟ้าแรงต่ำ';
    if (s.includes('6001322341')) return 'สายส่งระบบ 1';
    if (s.includes('6001322342')) return 'สายส่งระบบ 2';
    if (rawDesc) {
      const clean = String(rawDesc).replace(/แผนก/g, '').replace(/^งาน/, '').trim();
      if (clean) return clean;
    }
    return `โครงข่าย ${netNo}`;
  }

  function getProjectStatusInfo(p) {
    if (!p) return STATUS_DEFINITIONS.READY;
    const custom = p.custom_status;
    if (custom && STATUS_DEFINITIONS[custom]) {
      return { ...STATUS_DEFINITIONS[custom], isManual: true };
    }
    if (custom) {
      for (const k in STATUS_DEFINITIONS) {
        if (custom.includes(STATUS_DEFINITIONS[k].label) || custom === k) {
          return { ...STATUS_DEFINITIONS[k], isManual: true };
        }
      }
    }
    const isDef = p.budget_summary && p.budget_summary.is_deficit;
    const retCount = p.materials_summary ? (p.materials_summary.need_return_count || 0) : 0;
    if (isDef && retCount > 0) return { ...STATUS_DEFINITIONS.STATUS_3, isManual: false };
    if (isDef) return { ...STATUS_DEFINITIONS.STATUS_1, isManual: false };
    if (retCount > 0) return { ...STATUS_DEFINITIONS.STATUS_2, isManual: false };
    return { ...STATUS_DEFINITIONS.READY, isManual: false };
  }

  // --------------------------------------------------------------------------
  // Supabase Cloud & Local Cache Persistence
  // --------------------------------------------------------------------------
  function initClsdSupabase() {
    // Prefer the shared authenticated PCTS Supabase client (window.db) so JWT & RLS apply seamlessly
    if (window.db && typeof window.db.from === 'function') {
      clsdSupabase = window.db;
      return clsdSupabase;
    }
    if (window.DashboardStorage && typeof window.DashboardStorage.getSupabase === 'function') {
      const shared = window.DashboardStorage.getSupabase();
      if (shared && typeof shared.from === 'function') {
        clsdSupabase = shared;
        return clsdSupabase;
      }
    }
    if (clsdSupabase) return clsdSupabase;
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      try {
        clsdSupabase = window.supabase.createClient(CLSD_SUPABASE_CONFIG.url, CLSD_SUPABASE_CONFIG.anonKey, {
          auth: { persistSession: true }
        });
      } catch (e) {
        console.warn('CLSD Supabase init error:', e);
      }
    }
    return clsdSupabase;
  }

  async function supabaseRest(endpoint, options = {}) {
    const url = `${CLSD_SUPABASE_CONFIG.url.replace(/\/$/, '')}/rest/v1/${endpoint.replace(/^\//, '')}`;
    const method = String(options.method || 'GET').toUpperCase();
    let bearer = CLSD_SUPABASE_CONFIG.anonKey;
    // For public GET queries, use anonKey directly if getSession is slow or use fast cached token; for writes, attach active JWT
    if (method !== 'GET') {
      try {
        const sb = initClsdSupabase();
        if (sb && sb.auth && typeof sb.auth.getSession === 'function') {
          const sessRes = await Promise.race([
            sb.auth.getSession(),
            new Promise(resolve => setTimeout(() => resolve(null), 2000))
          ]);
          if (sessRes && sessRes.data && sessRes.data.session && sessRes.data.session.access_token) {
            bearer = sessRes.data.session.access_token;
          }
        }
      } catch (_) { }
    }
    const headers = {
      apikey: CLSD_SUPABASE_CONFIG.anonKey,
      Authorization: `Bearer ${bearer}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };
    const fetchWithAbort = async (hdrs, ms = 7000) => {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const tid = ctrl ? setTimeout(() => ctrl.abort(), ms) : null;
      try {
        return await fetch(url, { ...options, headers: hdrs, ...(ctrl ? { signal: ctrl.signal } : {}) });
      } finally {
        if (tid) clearTimeout(tid);
      }
    };
    try {
      const res = await fetchWithAbort(headers, 7000);
      if (res && (res.status === 401 || res.status === 403) && method === 'GET' && bearer !== CLSD_SUPABASE_CONFIG.anonKey) {
        return await fetchWithAbort({
          ...headers,
          Authorization: `Bearer ${CLSD_SUPABASE_CONFIG.anonKey}`
        }, 7000);
      }
      return res;
    } catch (e) {
      return null;
    }
  }

  function normalizeSupabaseRow(row) {
    if (!row) return row;
    const p = row.data && typeof row.data === 'object' ? { ...row.data } : { ...row };
    p.id = row.id || p.id;
    if (row.wbs) p.wbs = row.wbs;
    if (row.name) p.name = row.name;
    if (row.target_month) p.target_month = row.target_month;
    if (row.target_year_be) p.target_year_be = row.target_year_be;
    if (row.target_month_num) p.target_month_num = row.target_month_num;
    if (row.custom_status) {
      p.custom_status = row.custom_status;
      if (row.status_text) p.status_text = row.status_text;
    } else if (row.custom_status === null) {
      delete p.custom_status;
      delete p.status_text;
    }
    return p;
  }

  async function fetchProjectsFromSupabase() {
    initClsdSupabase();
    // Fast direct REST SELECT (bypasses any auth lock overhead since clsd_projects has public SELECT RLS)
    try {
      const res = await supabaseRest(`${CLSD_SUPABASE_CONFIG.table}?select=*&order=updated_at.desc`);
      if (res && res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          return { success: true, projects: data.map(normalizeSupabaseRow), status: 'connected' };
        }
      } else if (res && res.status === 404) {
        return { success: false, status: 'table_missing' };
      }
    } catch (_) { }
    // Secondary SDK fallback with strict 5s timeout so UI never hangs on "กำลังซิงค์ Cloud..."
    if (clsdSupabase) {
      try {
        const sdkRes = await Promise.race([
          clsdSupabase.from(CLSD_SUPABASE_CONFIG.table).select('*').order('updated_at', { ascending: false }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('CLSD SDK timeout')), 5000))
        ]);
        const { data, error, status } = sdkRes || {};
        if (!error && Array.isArray(data)) {
          return { success: true, projects: data.map(normalizeSupabaseRow), status: 'connected' };
        }
        if (error && (status === 404 || error.code === 'PGRST205')) {
          return { success: false, status: 'table_missing' };
        }
      } catch (_) { }
    }
    return { success: false, status: 'offline' };
  }

  async function upsertProjectToSupabase(project) {
    if (!project || !project.id) return false;
    initClsdSupabase();
    const row = {
      id: project.id,
      wbs: project.wbs || project.id,
      name: project.name || '',
      target_month: project.target_month || '',
      target_year_be: project.target_year_be || null,
      target_month_num: project.target_month_num || null,
      custom_status: project.custom_status || null,
      status_text: project.status_text || null,
      data: project,
      updated_at: new Date().toISOString()
    };
    if (clsdSupabase) {
      try {
        const { error } = await clsdSupabase.from(CLSD_SUPABASE_CONFIG.table).upsert(row, { onConflict: 'id' });
        if (!error) return true;
      } catch (_) { }
    }
    const res = await supabaseRest(CLSD_SUPABASE_CONFIG.table, {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify(row)
    });
    return !!(res && res.ok);
  }

  async function updateProjectFieldInSupabase(projectId, fields) {
    if (!projectId || !fields) return false;
    initClsdSupabase();
    const patchPayload = { ...fields, updated_at: new Date().toISOString() };
    const currentProj = allProjects.find(p => p.id === projectId || p.wbs === projectId);
    if (currentProj) {
      patchPayload.data = { ...currentProj, ...fields };
    }
    if (clsdSupabase) {
      try {
        const { error } = await clsdSupabase.from(CLSD_SUPABASE_CONFIG.table).update(patchPayload).eq('id', projectId);
        if (!error) return true;
      } catch (_) { }
    }
    const res = await supabaseRest(`${CLSD_SUPABASE_CONFIG.table}?id=eq.${encodeURIComponent(projectId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patchPayload)
    });
    return !!(res && res.ok);
  }

  async function deleteProjectFromSupabase(projectId) {
    if (!projectId) return false;
    initClsdSupabase();
    if (clsdSupabase) {
      try {
        const { error } = await clsdSupabase.from(CLSD_SUPABASE_CONFIG.table).delete().eq('id', projectId);
        if (!error) return true;
      } catch (_) { }
    }
    const res = await supabaseRest(`${CLSD_SUPABASE_CONFIG.table}?id=eq.${encodeURIComponent(projectId)}`, { method: 'DELETE' });
    return !!(res && res.ok);
  }

  function subscribeToClsdRealtime() {
    initClsdSupabase();
    if (!clsdSupabase || clsdRealtimeChannel) return;
    try {
      clsdRealtimeChannel = clsdSupabase
        .channel('pcts-clsd-projects-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: CLSD_SUPABASE_CONFIG.table }, (payload) => {
          if (!payload || !payload.eventType) return;
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const row = payload.new;
            if (!row || !row.id) return;
            const project = normalizeSupabaseRow(row);
            const idx = allProjects.findIndex(p => p.id === project.id || (project.wbs && p.wbs === project.wbs));
            if (idx >= 0) {
              allProjects[idx] = project;
              if (currentProject && (currentProject.id === project.id || currentProject.wbs === project.wbs)) {
                currentProject = project;
                renderProjectUI();
              }
            } else {
              allProjects.unshift(project);
            }
            saveProjectsToCache(allProjects);
            populateProjectSelect();
            renderProjectsCardsAndDirectory();
          } else if (payload.eventType === 'DELETE') {
            const oldId = payload.old?.id;
            if (!oldId) return;
            allProjects = allProjects.filter(p => p.id !== oldId && p.wbs !== oldId);
            saveProjectsToCache(allProjects);
            if (currentProject && (currentProject.id === oldId || currentProject.wbs === oldId)) {
              if (allProjects.length > 0) setCurrentProject(allProjects[0]);
              else renderEmptyProjectState();
            }
            populateProjectSelect();
            renderProjectsCardsAndDirectory();
          }
        })
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') updateCloudSyncBadge('connected');
        });
    } catch (e) {
      console.warn('CLSD realtime subscribe error:', e);
    }
  }

  function updateCloudSyncBadge(status) {
    clsdSupabaseStatus = status;
    const badge = el('clsdCloudSyncBadge');
    const text = el('clsdCloudSyncText');
    const modalBadge = el('clsdModalSupabaseBadge');
    const modalMsg = el('clsdModalSupabaseMsg');
    const guide = el('clsdSupabaseGuideSection');
    if (badge && text) {
      badge.className = 'clsd-sync-badge';
      if (status === 'connected') {
        badge.classList.add('sync-connected');
        text.textContent = 'Supabase Cloud: เชื่อมต่อแล้ว';
      } else if (status === 'table_missing') {
        badge.classList.add('sync-warning');
        text.textContent = 'Supabase: รอตั้งค่า SQL';
      } else if (status === 'offline') {
        badge.classList.add('sync-offline');
        text.textContent = 'โหมดข้อมูลในเครื่อง';
      } else {
        text.textContent = 'กำลังซิงค์ Cloud...';
      }
    }
    if (modalBadge) {
      modalBadge.textContent = status === 'connected' ? 'เชื่อมต่อแล้ว (Unified DB)' : (status === 'table_missing' ? 'ยังไม่พบตาราง clsd_projects' : 'โหมดออฟไลน์');
    }
    if (modalMsg) {
      modalMsg.innerHTML = status === 'connected'
        ? '<span class="text-success"><i class="fa-solid fa-circle-check"></i> เชื่อมต่อฐานข้อมูลหลัก PCTS Supabase Cloud (<code>public.clsd_projects</code> + RLS) เรียบร้อยแล้ว</span>'
        : '<span class="text-warning"><i class="fa-solid fa-circle-info"></i> ระบบกำลังใช้ข้อมูลสำรองในเครื่อง / เซิร์ฟเวอร์</span>';
    }
    if (guide) guide.style.display = status === 'table_missing' ? 'block' : 'none';
  }

  function openProjectsDB() {
    return new Promise((resolve) => {
      if (!window.indexedDB) { resolve(null); return; }
      try {
        const req = window.indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (_) { resolve(null); }
    });
  }

  async function getCachedProjectsAsync() {
    try {
      const db = await openProjectsDB();
      if (db) {
        const res = await new Promise((resolve) => {
          try {
            const tx = db.transaction(IDB_STORE, 'readonly');
            const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => resolve(null);
          } catch (_) { resolve(null); }
        });
        if (Array.isArray(res)) return res;
      }
    } catch (_) { }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_) { }
    return null;
  }

  async function saveProjectsToCache(projects) {
    if (!Array.isArray(projects)) return;
    try {
      const db = await openProjectsDB();
      if (db) {
        await new Promise((resolve) => {
          try {
            const tx = db.transaction(IDB_STORE, 'readwrite');
            tx.objectStore(IDB_STORE).put(projects, IDB_KEY);
            tx.oncomplete = () => resolve(true);
            tx.onerror = () => resolve(false);
          } catch (_) { resolve(false); }
        });
      }
    } catch (_) { }
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(projects)); } catch (_) { }
  }

  function getDeletedIds() {
    try { return JSON.parse(localStorage.getItem(DELETED_IDS_KEY) || '[]'); } catch (_) { return []; }
  }
  function addDeletedId(id) {
    if (!id) return;
    const ids = getDeletedIds();
    if (!ids.includes(id)) {
      ids.push(id);
      try { localStorage.setItem(DELETED_IDS_KEY, JSON.stringify(ids)); } catch (_) { }
    }
  }
  function removeDeletedId(id) {
    if (!id) return;
    const ids = getDeletedIds().filter(x => x !== id);
    try { localStorage.setItem(DELETED_IDS_KEY, JSON.stringify(ids)); } catch (_) { }
  }

  async function loadProjectsData() {
    updateCloudSyncBadge('checking');
    // 0. Instant local cache pre-hydration (< 20ms) so CLSD cards & counts appear immediately while Cloud verifies
    if (allProjects.length === 0) {
      try {
        const rawSyncCache = localStorage.getItem(STORAGE_KEY);
        const syncParsed = rawSyncCache ? JSON.parse(rawSyncCache) : null;
        const deletedInit = getDeletedIds();
        if (Array.isArray(syncParsed) && syncParsed.length > 0) {
          allProjects = syncParsed.filter(p => p && !deletedInit.includes(p.id));
          updateClsdBadgesAndDispatch();
          if (isClsdViewActive()) {
            populateProjectSelect();
            if (!currentProject && allProjects.length > 0) setCurrentProject(allProjects[0]);
            renderProjectsCardsAndDirectory();
          } else {
            if (!currentProject && allProjects.length > 0) currentProject = allProjects[0];
            clsdPendingUiRender = true;
          }
        }
      } catch (_) { }
    }

    // 1. Supabase Cloud (Primary Authoritative Source)
    const sbRes = await fetchProjectsFromSupabase();
    if (sbRes.success && Array.isArray(sbRes.projects) && sbRes.projects.length > 0) {
      updateCloudSyncBadge('connected');
      subscribeToClsdRealtime();
      allProjects = sbRes.projects;
      await saveProjectsToCache(allProjects);
      updateClsdBadgesAndDispatch();
      if (isClsdViewActive()) {
        populateProjectSelect();
        if (!currentProject && allProjects.length > 0) setCurrentProject(allProjects[0]);
        renderProjectsCardsAndDirectory();
      } else {
        if (!currentProject && allProjects.length > 0) currentProject = allProjects[0];
        clsdPendingUiRender = true;
      }
      return;
    }

    // 2. Local server API (/api/clsd/projects) or static seed (data/clsd_projects.json)
    let serverProjects = null;
    for (const url of ['/api/clsd/projects', 'data/clsd_projects.json']) {
      try {
        const resp = await fetch(url, { cache: 'no-store' });
        if (resp.ok) {
          const data = await resp.json();
          if (Array.isArray(data) && data.length > 0) {
            serverProjects = data;
            break;
          }
        }
      } catch (_) { }
    }

    const cached = await getCachedProjectsAsync();
    const deleted = getDeletedIds();
    if (cached && cached.length > 0) {
      const seen = new Set(cached.map(p => p.id));
      const merged = [...cached];
      if (serverProjects) {
        serverProjects.forEach(sp => {
          if (!seen.has(sp.id) && !deleted.includes(sp.id)) merged.push(sp);
        });
      }
      allProjects = merged.filter(p => !deleted.includes(p.id));
    } else if (serverProjects) {
      allProjects = serverProjects.filter(p => !deleted.includes(p.id));
    } else {
      allProjects = [];
    }

    updateCloudSyncBadge(sbRes.status === 'table_missing' ? 'table_missing' : (sbRes.success ? 'connected' : 'offline'));
    await saveProjectsToCache(allProjects);
    updateClsdBadgesAndDispatch();
    if (isClsdViewActive()) {
      populateProjectSelect();
      if (allProjects.length > 0) setCurrentProject(allProjects[0]);
      else renderEmptyProjectState();
      renderProjectsCardsAndDirectory();
    } else {
      if (allProjects.length > 0) currentProject = allProjects[0];
      clsdPendingUiRender = true;
    }
  }

  // --------------------------------------------------------------------------
  // Client-Side PDF.js SAP ZPSR018 / ZBUDR018 Parser Fallback
  // (Ensures 100% functionality even on static GitHub Pages without Python)
  // --------------------------------------------------------------------------
  function cleanThaiTextJs(text) {
    if (!text) return '';
    let t = String(text)
      .replace(/ชื\fองาน|ชื องาน|ชืองาน/g, 'ชื่องาน')
      .replace(/สั\fง|สั ง/g, 'สั่ง')
      .replace(/เรื\fอง|เรื อง/g, 'เรื่อง')
      .replace(/สถานที\f|สถานที /g, 'สถานที่ ')
      .replace(/วันที\f|วันที /g, 'วันที่ ')
      .replace(/\f/g, '');
    const map = {
      '\xc9': '\u0e48', '\xca': '\u0e49', '\xcb': '\u0e4a', '\xcc': '\u0e4b', '\xcd': '\u0e4c',
      'É': '\u0e48', 'Ê': '\u0e49', 'Ë': '\u0e4a', 'Ì': '\u0e4b', 'Í': '\u0e4c',
      'ř': '1', 'Ŝ': '4', 'ŝ': '4', 'ํา': 'ำ', 'ชหมายเลขงาน': ' หมายเลขงาน'
    };
    for (const [k, v] of Object.entries(map)) {
      t = t.split(k).join(v);
    }
    return t.replace(/อ้อมน้อย1/g, 'อ้อมน้อย 1');
  }

  function suggestProjectNameFromFilename(filename) {
    if (!filename) return '';
    let base = filename.replace(/\.[^/.]+$/, '');
    base = base.replace(/^(?:ZPSR018|ZBUDR018|018|รายงานการปิดงาน|รายงานปิดงาน|ปิดงาน)[-_ ]*/i, '');
    base = base.replace(/[-_ ]*\d{1,2}[-_\.]\d{1,2}[-_\.]\d{2,4}$/, '').trim();
    const numMatch = base.match(/(\d+)\s*(\((?:ชค|ช|ชั่วคราว)?\))?/);
    const num = numMatch ? numMatch[1] : '';
    const suffix = (numMatch && numMatch[2] && numMatch[2].includes('ช')) ? '(ช)' : (numMatch && numMatch[2] ? numMatch[2] : '(ช)');
    if (base.includes('สมุทรสาคร') || base.includes('สค.')) return num ? `งานก่อสร้างสฟฟ.สค. ${num}${suffix}` : 'งานก่อสร้างสฟฟ.สค.';
    if (base.includes('อ้อมน้อย') || base.includes('อน.')) return num ? `งานก่อสร้างระบบไฟฟ้าภายในสฟฟ.อ้อมน้อย ${num}` : 'งานก่อสร้างระบบไฟฟ้าภายในสฟฟ.อ้อมน้อย';
    if (base.includes('ท่าม่วง') || base.includes('ทมง.')) return num ? `งานด้านสถานีไฟฟ้าทมง.${num}` : 'งานด้านสถานีไฟฟ้าทมง.';
    if (base.includes('กระทุ่มแบน') || base.includes('กบ.')) return num ? `งานก่อสร้างสฟฟ.กบ. ${num}${suffix}` : 'งานก่อสร้างสฟฟ.กบ.';
    if (base.includes('ดำเนินสะดวก') || base.includes('ดน.')) return num ? `งานก่อสร้างสฟฟ.ดน. ${num}${suffix}` : 'งานก่อสร้างสฟฟ.ดน.';
    if (base.length > 0) {
      const clean = base.replace(/^(?:งานก่อสร้าง|งาน)/, '').trim();
      return `งานก่อสร้าง ${clean}`;
    }
    return '';
  }

  function generateSmartNetworkTransfersJs(networks, isOmns) {
    const runningDiffs = {};
    const runningEsts = {};
    const netMap = {};
    networks.forEach(n => {
      const netNo = String(n.network_no);
      netMap[netNo] = n;
      (n.site_categories || []).forEach(c => {
        runningDiffs[`${netNo}|${c.name}`] = Number(c.diff || 0);
        runningEsts[`${netNo}|${c.name}`] = Number(c.estimate || 0);
      });
    });

    const recs = [];
    const deficits = [];
    Object.entries(runningDiffs).forEach(([k, diff]) => {
      if (diff < 0) {
        const [netNo, catName] = k.split('|');
        deficits.push({ netNo, catName, absDiff: Math.abs(diff) });
      }
    });
    deficits.sort((a, b) => b.absDiff - a.absDiff);

    deficits.forEach(({ netNo, catName: targetCat }) => {
      let needed = Math.max(0, -runningDiffs[`${netNo}|${targetCat}`]);
      if (needed <= 0) return;
      const targetNet = netMap[netNo] || {};
      const targetDesc = getFriendlyNetworkDesc(netNo, targetNet.description || '');

      if (isOmns && netNo === '6001322483' && targetCat.includes('เบ็ดเตล็ด') && netMap['6001322332']) {
        const supKey = '6001322332|ค่าควบคุมงาน';
        const supAvail = runningDiffs[supKey] || 0;
        const interAmt = Math.min(50000, Math.max(0, supAvail - 1000));
        if (interAmt > 0) {
          const initEst = runningEsts[`${netNo}|${targetCat}`];
          const newEst = initEst + interAmt;
          runningEsts[`${netNo}|${targetCat}`] = newEst;
          runningDiffs[supKey] = +(runningDiffs[supKey] - interAmt).toFixed(2);
          runningDiffs[`${netNo}|${targetCat}`] = +(runningDiffs[`${netNo}|${targetCat}`] + interAmt).toFixed(2);
          needed = Math.max(0, -runningDiffs[`${netNo}|${targetCat}`]);
          recs.push({
            step: recs.length + 1,
            type: 'inter_network',
            title: 'ขาที่ 1: โอนข้ามโครงข่าย (Inter-Network)',
            tag: 'โอนข้ามโครงข่าย',
            tagClass: 'bg-purple',
            network_no: netNo,
            donor_network: '6001322332',
            donor_desc: getFriendlyNetworkDesc('6001322332', netMap['6001322332'].description),
            donor_category: 'ค่าควบคุมงาน',
            donor_available: supAvail,
            donor_remaining: Math.max(0, runningDiffs[supKey]),
            target_network: netNo,
            target_desc: targetDesc,
            target_category: targetCat,
            initial_estimate: initEst,
            amount: interAmt,
            new_estimate: newEst,
            reason: `อนุมัติให้โอนงบค่าควบคุมงาน แผนกฐานรากสถานี จำนวน ${formatMoney(interAmt)} บาท ไปเป็น${targetCat} ${targetDesc} ซึ่งเมื่อโอนงบค่าใช้จ่ายในครั้งนี้แล้วงบ${targetCat} เพิ่มขึ้น เป็นเงิน (${formatMoney(initEst)} + ${formatMoney(interAmt)}) = ${formatMoney(newEst)} บาท`
          });
        }
      }

      const intraOrder = ['ค่าแรงงาน / ค่าจ้างเหมา', 'ค่าควบคุมงาน', 'ค่าขนส่ง / ยานพาหนะ', 'ค่าดำเนินการ'];
      const intraCands = intraOrder
        .filter(c => c !== targetCat && (runningDiffs[`${netNo}|${c}`] || 0) > 1000)
        .map(c => ({ c, avail: runningDiffs[`${netNo}|${c}`] }))
        .sort((a, b) => b.avail - a.avail);

      for (const { c: donorCat } of intraCands) {
        if (needed <= 0) break;
        const curAvail = runningDiffs[`${netNo}|${donorCat}`] || 0;
        const cap100 = Math.floor(Math.max(0, curAvail - 1000) / 100) * 100;
        if (cap100 <= 0) continue;
        const amt = Math.min(Math.ceil(needed / 100) * 100, cap100);
        if (amt <= 0) continue;
        const initEst = runningEsts[`${netNo}|${targetCat}`];
        const newEst = initEst + amt;
        runningEsts[`${netNo}|${targetCat}`] = newEst;
        runningDiffs[`${netNo}|${donorCat}`] = +(curAvail - amt).toFixed(2);
        runningDiffs[`${netNo}|${targetCat}`] = +(runningDiffs[`${netNo}|${targetCat}`] + amt).toFixed(2);
        needed = Math.max(0, -runningDiffs[`${netNo}|${targetCat}`]);
        recs.push({
          step: recs.length + 1,
          type: 'intra_network',
          title: `ขาที่ ${recs.length + 1}: โอนภายในโครงข่าย ${netNo}`,
          tag: 'โอนภายในโครงข่าย',
          tagClass: 'bg-gold text-dark',
          network_no: netNo,
          donor_network: netNo,
          donor_desc: targetDesc,
          donor_category: donorCat,
          donor_available: curAvail,
          donor_remaining: Math.max(0, runningDiffs[`${netNo}|${donorCat}`]),
          target_network: netNo,
          target_desc: targetDesc,
          target_category: targetCat,
          initial_estimate: initEst,
          amount: amt,
          new_estimate: newEst,
          reason: `อนุมัติให้โอนงบ${donorCat} ${targetDesc} จำนวน ${formatMoney(amt)} บาท ไปเป็น${targetCat} ${targetDesc} ซึ่งเมื่อโอนงบค่าใช้จ่ายในครั้งนี้แล้วงบ${targetCat} เพิ่มขึ้น เป็นเงิน (${formatMoney(initEst)} + ${formatMoney(amt)}) = ${formatMoney(newEst)} บาท`
        });
      }

      if (needed > 0) {
        const interCands = [];
        Object.entries(runningDiffs).forEach(([k, avail]) => {
          const [oNet, oCat] = k.split('|');
          if (oNet !== netNo && avail > 1000) interCands.push({ oNet, oCat, avail });
        });
        interCands.sort((a, b) => b.avail - a.avail);
        for (const { oNet, oCat } of interCands) {
          if (needed <= 0) break;
          const curAvail = runningDiffs[`${oNet}|${oCat}`] || 0;
          const cap100 = Math.floor(Math.max(0, curAvail - 1000) / 100) * 100;
          if (cap100 <= 0) continue;
          const amt = Math.min(Math.ceil(needed / 100) * 100, cap100);
          if (amt <= 0) continue;
          const donorDesc = getFriendlyNetworkDesc(oNet, (netMap[oNet] || {}).description || '');
          const initEst = runningEsts[`${netNo}|${targetCat}`];
          const newEst = initEst + amt;
          runningEsts[`${netNo}|${targetCat}`] = newEst;
          runningDiffs[`${oNet}|${oCat}`] = +(curAvail - amt).toFixed(2);
          runningDiffs[`${netNo}|${targetCat}`] = +(runningDiffs[`${netNo}|${targetCat}`] + amt).toFixed(2);
          needed = Math.max(0, -runningDiffs[`${netNo}|${targetCat}`]);
          recs.push({
            step: recs.length + 1,
            type: 'inter_network',
            title: `ขาที่ ${recs.length + 1}: โอนข้ามโครงข่าย (${oNet} -> ${netNo})`,
            tag: 'โอนข้ามโครงข่าย',
            tagClass: 'bg-purple',
            network_no: netNo,
            donor_network: oNet,
            donor_desc: donorDesc,
            donor_category: oCat,
            donor_available: curAvail,
            donor_remaining: Math.max(0, runningDiffs[`${oNet}|${oCat}`]),
            target_network: netNo,
            target_desc: targetDesc,
            target_category: targetCat,
            initial_estimate: initEst,
            amount: amt,
            new_estimate: newEst,
            reason: `อนุมัติให้โอนงบ${oCat} ${donorDesc} จำนวน ${formatMoney(amt)} บาท ไปเป็น${targetCat} ${targetDesc} ซึ่งเมื่อโอนงบค่าใช้จ่ายในครั้งนี้แล้วงบ${targetCat} เพิ่มขึ้น เป็นเงิน (${formatMoney(initEst)} + ${formatMoney(amt)}) = ${formatMoney(newEst)} บาท`
          });
        }
      }
    });
    return recs;
  }

  async function parseSapPdfInBrowser(file, customName) {
    if (typeof window.ensurePdfJs === 'function') {
      await window.ensurePdfJs();
    }
    if (!window.pdfjsLib) {
      throw new Error('ไม่สามารถโหลด PDF.js สำหรับอ่านไฟล์ PDF บนเบราว์เซอร์ได้');
    }
    const buf = await file.arrayBuffer();
    const pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;

    // Exact SAP ZPSR018 / ZBUDR018 Material Table X-Columns
    const matCols = [
      ['code', 10, 71], ['desc', 71, 227], ['unit', 227, 258],
      ['estimated', 258, 320], ['withdrawn', 320, 382], ['returned', 382, 445],
      ['damaged', 445, 507], ['installed', 507, 570], ['withdrawn_cost', 570, 638],
      ['dismantled_cost', 638, 700], ['audited_qty', 700, 815]
    ];
    const getMatCol = (x) => {
      for (const [n, mn, mx] of matCols) if (x >= mn && x < mx) return n;
      return null;
    };

    // Exact SAP ZPSR018 / ZBUDR018 Network Financial Table 11 X-Columns (c1..c10 + total)
    const netNumCols = [
      [0, 118.0, 184.2],   // c1 ค่าพัสดุ
      [1, 184.2, 249.5],   // c2 พัสดุเข้างาน
      [2, 249.5, 314.6],   // c3 ค่าแรงงาน / ค่าจ้างเหมา
      [3, 314.6, 379.8],   // c4 ค่าควบคุมงาน
      [4, 379.8, 444.9],   // c5 ค่าขนส่ง / ยานพาหนะ
      [5, 444.9, 510.2],   // c6 ค่าเบ็ดเตล็ด
      [6, 510.2, 575.4],   // c7 ค่าดำเนินการ
      [7, 575.4, 634.9],   // c8 บันทึกเวลา / ปันส่วน
      [8, 634.9, 691.7],   // c9 ค่าดอกเบี้ยฯ / ทางอ้อม
      [9, 691.7, 748.3],   // c10 ค่าใช้จ่ายทางอ้อม / อื่นๆ
      [10, 748.3, 835.0]   // total รวมทั้งสิ้น
    ];
    const getNetNumCol = (x) => {
      for (const [idx, mn, mx] of netNumCols) if (x >= mn && x < mx) return idx;
      return -1;
    };

    const parseSapNumberToken = (tok) => {
      if (!tok) return null;
      const s = tok.trim();
      if (!/^-?[\d,]+(?:\.\d+)?-?$/.test(s)) return null;
      const isNeg = s.endsWith('-') || s.startsWith('-');
      const v = parseFloat(s.replace(/[,-]/g, ''));
      if (isNaN(v)) return null;
      return isNeg ? -v : v;
    };

    let fullText = '';
    const pagesWords = [];
    const pagesText = [];

    for (let pNum = 1; pNum <= pdf.numPages; pNum++) {
      const page = await pdf.getPage(pNum);
      const viewport = page.getViewport({ scale: 1.0 });
      const tc = await page.getTextContent();
      const words = [];
      const lineBuckets = [];

      tc.items.forEach(it => {
        const rawStr = cleanThaiTextJs(it.str || '');
        if (!rawStr.trim()) return;
        const itemX = it.transform[4];
        const yTop = viewport.height - it.transform[5];
        const itemW = (it.width && it.width > 0) ? it.width : (rawStr.length * 4.8);

        // Keep line text for fullText metadata extraction
        let bucket = lineBuckets.find(b => Math.abs(b.y - yTop) <= 4.5);
        if (!bucket) {
          bucket = { y: yTop, items: [] };
          lineBuckets.push(bucket);
        }
        bucket.items.push({ x: itemX, str: rawStr });

        // Split merged PDF.js text runs by '|' and whitespace while preserving exact proportional X positions
        const noPipe = rawStr.replace(/\|/g, ' ');
        const totalLen = Math.max(1, noPipe.length);
        const tokenRegex = /\S+/g;
        let match;
        while ((match = tokenRegex.exec(noPipe)) !== null) {
          const tok = match[0];
          if (/^_+$/.test(tok)) continue;
          const x0 = itemX + (match.index / totalLen) * itemW;
          const x1 = itemX + ((match.index + tok.length) / totalLen) * itemW;
          words.push({ text: tok, x0, x1, xMid: (x0 + x1) / 2, y: yTop });
        }
      });

      words.sort((a, b) => (Math.abs(a.y - b.y) <= 3.0 ? a.x0 - b.x0 : a.y - b.y));
      lineBuckets.sort((a, b) => a.y - b.y);
      const pTxt = lineBuckets.map(b => {
        b.items.sort((a, c) => a.x - c.x);
        return b.items.map(i => i.str).join(' ').trim();
      }).filter(Boolean).join('\n');

      pagesWords.push(words);
      pagesText.push(pTxt);
      fullText += pTxt + '\n';
    }

    if (!fullText.trim()) {
      return {
        success: false,
        error: 'ไฟล์ PDF นี้เป็นไฟล์สแกนรูปภาพ (ไม่มีข้อความดิจิทัลจากระบบ SAP) กรุณาใช้ไฟล์ PDF ที่ Export โดยตรงจากระบบ SAP (ZPSR018 / ZBUDR018)'
      };
    }

    const upper = fullText.toUpperCase().replace(/[\s-]/g, '');
    let templateCode = 'UNKNOWN';
    if (upper.includes('ZPSR018') || upper.includes('ZPSR')) templateCode = 'ZPSR018';
    else if (upper.includes('ZBUDR018') || upper.includes('ZBUD')) templateCode = 'ZBUDR018';
    else if (['การปิดงานก่อสร้าง', 'ปิดงานก่อสร้าง', 'ใบส่งคืนพัสดุ', 'หมายเลขงาน'].some(k => fullText.includes(k))) {
      templateCode = 'ZPSR018';
    } else {
      return {
        success: false,
        error: 'ไฟล์นี้ไม่ใช่ไฟล์รายงานปิดงานก่อสร้างจากระบบ SAP (ต้องเป็น Template ZPSR018 หรือ ZBUDR018 ของ กฟภ.)'
      };
    }

    // Extract Metadata
    const wbsMatch = fullText.match(/หมายเลขงาน\s*([A-Za-z0-9.\-_]+)/);
    const projectId = wbsMatch ? wbsMatch[1].trim() : ('P-' + Date.now());

    let rawTitle = '';
    const titleMatch = fullText.match(/ชื[่É\s]*องาน\s*(?:งาน)?\s*([^\n\r]+?)(?=\s*[ก-ฮa-zA-Z]?หมายเลขงาน|\s*REL|\s*C1|\s*TECO|\n|$)/);
    if (titleMatch) rawTitle = titleMatch[1].trim();
    const projectName = (customName && customName.trim())
      || suggestProjectNameFromFilename(file.name)
      || (rawTitle ? (rawTitle.startsWith('งาน') ? rawTitle : 'งาน' + rawTitle) : `โครงการก่อสร้างระบบไฟฟ้า ${projectId}`);

    let officerName = '-';
    let officerId = '-';
    const offMatch = fullText.match(/ให้นาย([^\n\r\d]+?)\s*รหัสประ[จํจำ]*ตัว\s*(\d+)/);
    if (offMatch) {
      const cleanOff = offMatch[1].trim().replace('จักรพันธ์นรเหรียญ', 'จักรพันธ์ นรเหรียญ');
      officerName = cleanOff.startsWith('นาย') ? cleanOff : ('นาย' + cleanOff);
      officerId = offMatch[2].trim();
    }
    const dateMatch = fullText.match(/วันที[่É]?พิมพ์\s*([\d./-]+)/);
    const rawPrintDate = dateMatch ? dateMatch[1].trim() : new Date();
    const printDate = typeof window.formatDateBE === 'function' ? window.formatDateBE(rawPrintDate) : new Date().toLocaleDateString('th-TH');

    // Helper: Extract 11 numbers across a horizontal band [yMin, yMax]
    const extract11ColsInBand = (words, yMin, yMax) => {
      const vals = new Array(11).fill(0);
      let foundCount = 0;
      words.forEach(w => {
        if (w.y < yMin || w.y > yMax || w.xMid < 118) return;
        const num = parseSapNumberToken(w.text);
        if (num === null) return;
        const cIdx = getNetNumCol(w.xMid);
        if (cIdx >= 0 && cIdx < 11) {
          vals[cIdx] = num;
          foundCount++;
        }
      });
      return { vals, foundCount };
    };

    const categoryDefs = [
      ['c1', 'ค่าพัสดุ', 'material', 'หมวดพัสดุ'],
      ['c2', 'พัสดุเข้างาน', 'material', 'หมวดพัสดุ'],
      ['c3', 'ค่าแรงงาน / ค่าจ้างเหมา', 'site', 'ค่าใช้จ่ายหน้างาน'],
      ['c4', 'ค่าควบคุมงาน', 'site', 'ค่าใช้จ่ายหน้างาน'],
      ['c5', 'ค่าขนส่ง / ยานพาหนะ', 'site', 'ค่าใช้จ่ายหน้างาน'],
      ['c6', 'ค่าเบ็ดเตล็ด', 'site', 'ค่าใช้จ่ายหน้างาน'],
      ['c7', 'ค่าดำเนินการ', 'site', 'ค่าใช้จ่ายหน้างาน'],
      ['c8', 'บันทึกเวลา / ปันส่วน', 'allocated', 'ค่าใช้จ่ายปันส่วนทางบัญชี'],
      ['c9', 'ค่าดอกเบี้ยฯ / ทางอ้อม', 'allocated', 'ค่าใช้จ่ายปันส่วนทางบัญชี'],
      ['c10', 'ค่าใช้จ่ายทางอ้อม / อื่นๆ', 'allocated', 'ค่าใช้จ่ายปันส่วนทางบัญชี']
    ];

    // Step 1: Parse Network Financial Table across all pages using exact coordinate geometry
    const networks = [];
    const seenNetKeys = new Set();
    let firstNetPageIdx = -1;
    let firstNetY = Infinity;
    let summaryEst = null;
    let summaryAct = null;
    let summaryDiff = null;

    for (let pIdx = 0; pIdx < pagesWords.length; pIdx++) {
      const words = pagesWords[pIdx];

      // Locate network header anchors on this page:
      // Either 10-digit network code at x0 in [27..60], OR direct WBS code at x0 < 60,
      // verified by having a 'ค่าจริง' label 6..22pt below (or wrapped onto the top of pIdx + 1).
      words.forEach(anchor => {
        const isTenDigitNet = /^\d{10}$/.test(anchor.text) && anchor.x0 >= 27 && anchor.x0 <= 60;
        const isDirectWbs = anchor.text === projectId && anchor.x0 >= 12 && anchor.x0 <= 60;
        if (!isTenDigitNet && !isDirectWbs) return;

        let actPageWords = words;
        let actWord = words.find(w => w.text === 'ค่าจริง' && w.x0 < 120 && w.y >= anchor.y + 5 && w.y <= anchor.y + 22);
        if (!actWord && anchor.y > 470 && pIdx + 1 < pagesWords.length) {
          const nextWords = pagesWords[pIdx + 1];
          const nextFirstAnchorY = nextWords.reduce((minY, nw) => {
            const nwNet = (/^\d{10}$/.test(nw.text) && nw.x0 >= 27 && nw.x0 <= 60) || (nw.text === projectId && nw.x0 >= 12 && nw.x0 <= 60);
            return nwNet ? Math.min(minY, nw.y) : minY;
          }, Infinity);
          actWord = nextWords.find(w => w.text === 'ค่าจริง' && w.x0 < 120 && w.y < Math.min(145, nextFirstAnchorY));
          if (actWord) actPageWords = nextWords;
        }
        if (!actWord) return;

        let diffPageWords = actPageWords;
        let diffWord = actPageWords.find(w => w.text === 'ผลต่าง' && w.x0 < 120 && w.y >= actWord.y + 5 && w.y <= actWord.y + 22);
        if (!diffWord && actPageWords === words && actWord.y > 470 && pIdx + 1 < pagesWords.length) {
          const nextWords = pagesWords[pIdx + 1];
          diffWord = nextWords.find(w => w.text === 'ผลต่าง' && w.x0 < 120 && w.y < 145);
          if (diffWord) diffPageWords = nextWords;
        }

        if (firstNetPageIdx === -1 || (pIdx === firstNetPageIdx && anchor.y < firstNetY)) {
          firstNetPageIdx = pIdx;
          firstNetY = anchor.y;
        }

        const seqWord = words.find(w => /^\d{1,3}$/.test(w.text) && w.x0 < 30 && Math.abs(w.y - anchor.y) <= 5);
        const seq = seqWord ? parseInt(seqWord.text, 10) : (networks.length + 1);
        const netNo = anchor.text;
        const netKey = `${seq}_${netNo}`;
        if (seenNetKeys.has(netKey)) return;
        seenNetKeys.add(netKey);

        const descTokens = words
          .filter(w => w.x0 >= 68 && w.x0 < 118 && Math.abs(w.y - anchor.y) <= 5 && w.text !== 'ประมาณการ')
          .map(w => w.text);
        const netDesc = descTokens.join(' ').trim() || (isDirectWbs ? 'ค่าใช้จ่ายตรงระดับ WBS (ไม่ระบุโครงข่าย)' : `โครงข่าย ${netNo}`);

        const estRow = extract11ColsInBand(words, anchor.y - 5.5, anchor.y + 5.5);
        const actRow = extract11ColsInBand(actPageWords, actWord.y - 5.5, actWord.y + 5.5);
        const diffRow = diffWord
          ? extract11ColsInBand(diffPageWords, diffWord.y - 5.5, diffWord.y + 5.5)
          : { vals: estRow.vals.map((v, idx) => +(v - actRow.vals[idx]).toFixed(2)), foundCount: 11 };

        const cats = [];
        const siteCats = [];
        for (let cIdx = 0; cIdx < 10; cIdx++) {
          const [cid, cname, cgrp, cgrpName] = categoryDefs[cIdx];
          const e = +(estRow.vals[cIdx] || 0).toFixed(2);
          const a = +(actRow.vals[cIdx] || 0).toFixed(2);
          const d = +(diffRow.foundCount > 0 ? diffRow.vals[cIdx] : (e - a)).toFixed(2);
          const cObj = { id: cid, name: cname, group: cgrp, group_name: cgrpName, estimate: e, actual: a, diff: d, is_deficit: d < 0 };
          cats.push(cObj);
          if (cgrp === 'site') siteCats.push(cObj);
        }

        const siteDeficits = siteCats.filter(c => c.diff < 0);
        const totEst = +(estRow.vals[10] || cats.reduce((s, c) => s + c.estimate, 0)).toFixed(2);
        const totAct = +(actRow.vals[10] || cats.reduce((s, c) => s + c.actual, 0)).toFixed(2);
        const totDiff = +(diffRow.foundCount > 0 ? diffRow.vals[10] : (totEst - totAct)).toFixed(2);
        const siteEst = +siteCats.reduce((s, c) => s + c.estimate, 0).toFixed(2);
        const siteAct = +siteCats.reduce((s, c) => s + c.actual, 0).toFixed(2);
        const siteDiff = +siteCats.reduce((s, c) => s + c.diff, 0).toFixed(2);
        const hasDef = (totDiff < 0) || (siteDeficits.length > 0);

        networks.push({
          seq,
          network_no: netNo,
          description: netDesc,
          categories: cats,
          site_categories: siteCats,
          total_estimate: totEst,
          total_actual: totAct,
          total_diff: totDiff,
          site_estimate: siteEst,
          site_actual: siteAct,
          site_diff: siteDiff,
          site_deficits: siteDeficits,
          site_surpluses: siteCats.filter(c => c.diff > 0),
          has_deficit: hasDef,
          status: hasDef ? 'DEFICIT' : 'READY'
        });
      });

      // Check for Grand Summary rows ('รวมประมาณการ', 'รวมค่าจริง', 'รวมผลต่าง')
      // Note: In SAP ZPSR018, summary numbers sit 0..7.5pt below the summary label
      words.forEach(w => {
        if (w.x0 > 80) return;
        if (w.text.includes('รวมประมาณการ')) {
          const r = extract11ColsInBand(words, w.y - 2.5, w.y + 8.5);
          if (r.foundCount >= 5) summaryEst = r.vals;
        } else if (w.text.includes('รวมค่าจริง')) {
          const r = extract11ColsInBand(words, w.y - 2.5, w.y + 8.5);
          if (r.foundCount >= 5) summaryAct = r.vals;
        } else if (w.text.includes('รวมผลต่าง')) {
          const r = extract11ColsInBand(words, w.y - 2.5, w.y + 8.5);
          if (r.foundCount >= 5) summaryDiff = r.vals;
        }
      });
    }

    // Step 2: Parse Materials Table (only before Network Financial Table & excluding Asset serial pages)
    const materials = [];
    let currentSection = 'งานก่อสร้างระบบไฟฟ้า';
    for (let pIdx = 0; pIdx < pagesWords.length; pIdx++) {
      if (firstNetPageIdx !== -1 && pIdx > firstNetPageIdx) break;
      const pTxt = pagesText[pIdx] || '';
      if (pTxt.includes('รายละเอียดข้อมูลอุปกรณ์หลัก')) continue;

      const maxAllowedY = (pIdx === firstNetPageIdx) ? (firstNetY - 20) : Infinity;
      const words = pagesWords[pIdx];

      words.forEach(w => {
        if (w.y < maxAllowedY && w.x0 < 35 && /^\d{10}$/.test(w.text)) {
          currentSection = w.text;
        }
      });

      const codeWords = words.filter(w => w.y < maxAllowedY && w.x0 < 45 && /^\d-\d{2}-\d{3}-\d{4}$/.test(w.text));
      codeWords.forEach(mc => {
        const codeStr = mc.text;
        // Page 1 of SAP ZPSR018 uses 0pt left margin vs 14.2pt on subsequent pages
        const xShift = mc.x0 < 10 ? 14.2 : 0;
        const rowWords = words.filter(w => Math.abs(w.y - mc.y) <= 5.5);
        const item = {
          id: `${codeStr}_${materials.length + 1}`,
          page: pIdx + 1,
          section: currentSection,
          code: codeStr,
          desc: '',
          unit: 'EA',
          estimated: 0, withdrawn: 0, returned: 0, damaged: 0,
          installed: 0, withdrawn_cost: 0, dismantled_cost: 0, audited_qty: 0,
          status: 'complete', to_return: 0, to_withdraw: 0
        };
        const descParts = [];
        rowWords.forEach(rw => {
          const wt = rw.text.trim();
          if (!wt || wt === 'NA' || wt === 'SL' || wt === codeStr) return;
          const col = getMatCol(rw.xMid + xShift);
          if (col === 'desc') descParts.push(wt);
          else if (col === 'unit') item.unit = wt;
          else if (col && col in item) {
            const num = parseSapNumberToken(wt);
            if (num !== null) item[col] = num;
          }
        });
        item.desc = descParts.join(' ') || `พัสดุรหัส ${codeStr}`;
        const excess = +(item.withdrawn - item.installed - item.returned - item.damaged).toFixed(4);
        if (excess > 0 || item.returned > 0 || item.dismantled_cost > 0) {
          item.status = 'need_return';
          item.to_return = Math.max(0, excess);
        } else if (item.estimated > item.withdrawn) {
          item.status = 'need_withdraw';
          item.to_withdraw = +(item.estimated - item.withdrawn).toFixed(4);
        }
        materials.push(item);
      });
    }

    // Step 3: Build 10 Cost Categories (from Grand Summary or summed across Networks)
    const categories = categoryDefs.map(([cid, cname, cgrp, cgrpName], idx) => {
      const e = summaryEst ? +(summaryEst[idx] || 0).toFixed(2) : +networks.reduce((s, n) => s + ((n.categories[idx]?.estimate) || 0), 0).toFixed(2);
      const a = summaryAct ? +(summaryAct[idx] || 0).toFixed(2) : +networks.reduce((s, n) => s + ((n.categories[idx]?.actual) || 0), 0).toFixed(2);
      const d = summaryDiff ? +(summaryDiff[idx] || 0).toFixed(2) : +(e - a).toFixed(2);
      return { id: cid, name: cname, group: cgrp, group_name: cgrpName, estimate: e, actual: a, diff: d, is_deficit: d < 0 };
    });

    const siteItems = categories.filter(c => c.group === 'site');
    const materialItems = categories.filter(c => c.group === 'material');
    const allocatedItems = categories.filter(c => c.group === 'allocated');
    const siteDeficits = siteItems.filter(c => c.diff < 0);
    const siteSurpluses = siteItems.filter(c => c.diff > 0).sort((a, b) => b.diff - a.diff);
    const totalDef = +siteDeficits.reduce((s, c) => s + Math.abs(c.diff), 0).toFixed(2);

    // Extract official SAP budget allocation summary if present in section 3
    let allocBudget = +siteItems.reduce((s, c) => s + c.estimate, 0).toFixed(2);
    let ctrlActual = +siteItems.reduce((s, c) => s + c.actual, 0).toFixed(2);
    let remBudget = +siteItems.reduce((s, c) => s + c.diff, 0).toFixed(2);
    const budMatch = fullText.match(/ได้รับจัดสรรงบประมาณจำนวน\s*([\d,]+\.?\d*)\s*บาท[\s\S]*?ค่าใช้จ่ายจริง[\s\S]*?(?:จำนวน)?\s*([\d,]+\.?\d*)\s*บาท[\s\S]*?งบประมาณคงเหลือ\s*(-?[\d,]+\.?\d*-?)/);
    if (budMatch) {
      const bAlloc = parseSapNumberToken(budMatch[1]);
      const bAct = parseSapNumberToken(budMatch[2]);
      const bRem = parseSapNumberToken(budMatch[3]);
      if (bAlloc !== null) allocBudget = bAlloc;
      if (bAct !== null) ctrlActual = bAct;
      if (bRem !== null) remBudget = bRem;
    }

    // Category-level fallback transfer recommendations
    const regularDonors = siteSurpluses.filter(c => !c.name.includes('ดำเนินการ'));
    const opDonor = siteSurpluses.find(c => c.name.includes('ดำเนินการ'));
    const totalRegSurplus = regularDonors.reduce((s, c) => s + c.diff, 0);
    const siteRecs = [];
    siteDeficits.forEach(defItem => {
      const roundNeeded = Math.ceil(Math.abs(defItem.diff) / 100) * 100;
      if (regularDonors[0]) {
        const cap = Math.floor(Math.max(0, regularDonors[0].diff - 1000) / 100) * 100;
        const amt = Math.min(roundNeeded, cap);
        if (amt > 0) {
          siteRecs.push({
            option_title: 'แผนที่ 1: โอนภายในค่าใช้จ่ายหน้างานทั่วไป (แนะนำสูงสุด)',
            from_category: regularDonors[0].name,
            to_category: defItem.name,
            amount: amt,
            donor_remaining: +(regularDonors[0].diff - amt).toFixed(2),
            reason: `โอนจากหมวด ${regularDonors[0].name} (คงเหลือ ${formatMoney(regularDonors[0].diff)} ฿) มาชดเชยหมวด ${defItem.name} จำนวน ${formatMoney(amt)} บาท`
          });
        }
      }
      if (totalRegSurplus < Math.abs(defItem.diff) && opDonor) {
        const cap = Math.floor(Math.max(0, opDonor.diff - 1000) / 100) * 100;
        const amt = Math.min(roundNeeded, cap);
        if (amt > 0) {
          siteRecs.push({
            option_title: 'แผนสำรอง: โอนจากหมวดค่าดำเนินการ',
            from_category: opDonor.name,
            to_category: defItem.name,
            amount: amt,
            donor_remaining: +(opDonor.diff - amt).toFixed(2),
            reason: `โอนจากหมวด ${opDonor.name} มาชดเชยหมวด ${defItem.name} จำนวน ${formatMoney(amt)} บาท`
          });
        }
      }
    });

    const isOmns = projectId.includes('OMNS') || networks.some(n => String(n.network_no).includes('6001322332'));
    const netRecs = generateSmartNetworkTransfersJs(networks, isOmns);

    return {
      success: true,
      id: projectId,
      template: templateCode,
      name: projectName,
      wbs: projectId,
      officer: officerName,
      officer_id: officerId,
      print_date: printDate,
      target_month: `กันยายน ${new Date().getFullYear() + 543}`,
      target_year_be: new Date().getFullYear() + 543,
      target_month_num: 9,
      status: (siteDeficits.length > 0 || networks.some(n => n.has_deficit)) ? 'CANNOT_CLOSE' : 'READY_TO_CLOSE',
      networks,
      networks_summary: {
        total_count: networks.length,
        ready_count: networks.filter(n => !n.has_deficit).length,
        deficit_count: networks.filter(n => n.has_deficit).length,
        deficit_networks: networks.filter(n => n.has_deficit),
        transfer_recommendations: netRecs
      },
      budget_summary: {
        focus: 'site_expenses',
        allocated_budget: allocBudget,
        controlled_actual: ctrlActual,
        remaining_budget: remBudget,
        disbursement_rate_pct: allocBudget > 0 ? +((ctrlActual / allocBudget) * 100).toFixed(2) : 0,
        site_expenses: {
          title: 'ค่าใช้จ่ายหน้างาน (เฉพาะที่ควบคุมงบฯ 5 หมวด)',
          allocated: allocBudget,
          estimate_total: +siteItems.reduce((s, c) => s + c.estimate, 0).toFixed(2),
          actual_total: +siteItems.reduce((s, c) => s + c.actual, 0).toFixed(2),
          diff_total: +siteItems.reduce((s, c) => s + c.diff, 0).toFixed(2),
          total_deficit: totalDef,
          is_deficit: siteDeficits.length > 0,
          items: siteItems,
          deficits: siteDeficits,
          surpluses: siteSurpluses,
          recommendations: siteRecs
        },
        materials: {
          title: 'หมวดพัสดุและพัสดุเข้างาน',
          estimate_total: +materialItems.reduce((s, c) => s + c.estimate, 0).toFixed(2),
          actual_total: +materialItems.reduce((s, c) => s + c.actual, 0).toFixed(2),
          diff_total: +materialItems.reduce((s, c) => s + c.diff, 0).toFixed(2),
          items: materialItems
        },
        allocated: {
          title: 'ค่าใช้จ่ายปันส่วนทางบัญชี/ทางอ้อม',
          items: allocatedItems
        },
        categories,
        deficits: siteDeficits,
        total_deficit: totalDef,
        is_deficit: siteDeficits.length > 0,
        recommendations: siteRecs
      },
      materials_summary: {
        total_count: materials.length,
        need_return_count: materials.filter(m => m.status === 'need_return').length,
        need_withdraw_count: materials.filter(m => m.status === 'need_withdraw').length,
        complete_count: materials.filter(m => m.status === 'complete').length,
        need_return_items: materials.filter(m => m.status === 'need_return'),
        need_withdraw_items: materials.filter(m => m.status === 'need_withdraw'),
        all_items: materials
      },
      created_at: new Date().toISOString()
    };
  }

  // --------------------------------------------------------------------------
  // Navigation & View Switching inside CLSD Module
  // --------------------------------------------------------------------------
  function switchTab(tabId) {
    document.querySelectorAll('#clsd-closing-view .clsd-tab-btn').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-clsd-tab') === tabId);
    });
    document.querySelectorAll('#clsd-closing-view .clsd-tab-content').forEach(c => {
      c.classList.toggle('active', c.id === tabId);
    });
    const hero = el('clsdProjectDetailHero');
    if (hero) {
      hero.style.display = tabId === 'clsd-tab-projects' ? 'none' : 'block';
    }
    const topPrintBtn = el('clsdBtnTopPrintReport');
    if (topPrintBtn) {
      topPrintBtn.style.display = tabId === 'clsd-tab-projects' ? 'none' : 'inline-flex';
    }
    if (tabId === 'clsd-tab-projects') {
      renderProjectsCardsAndDirectory();
    } else {
      if (clsdDetailUiDirty && currentProject) {
        renderProjectUI();
      } else if (tabId === 'clsd-tab-overview' && budgetChart) {
        setTimeout(() => { try { budgetChart.resize(); } catch (_) { } }, 60);
      }
    }
  }

  function setProjectsViewMode(mode) {
    projectsViewMode = mode;
    const btnCards = el('clsdBtnViewCards');
    const btnTable = el('clsdBtnViewTable');
    const cardsBox = el('clsdProjectsCardsContainer');
    const tableBox = el('clsdProjectsTableContainer');
    if (mode === 'cards') {
      if (btnCards) btnCards.className = 'clsd-btn clsd-btn-xs clsd-btn-purple active';
      if (btnTable) btnTable.className = 'clsd-btn clsd-btn-xs clsd-btn-outline-purple';
      if (cardsBox) cardsBox.style.display = 'grid';
      if (tableBox) tableBox.style.display = 'none';
    } else {
      if (btnCards) btnCards.className = 'clsd-btn clsd-btn-xs clsd-btn-outline-purple';
      if (btnTable) btnTable.className = 'clsd-btn clsd-btn-xs clsd-btn-purple active';
      if (cardsBox) cardsBox.style.display = 'none';
      if (tableBox) tableBox.style.display = 'block';
    }
  }

  function setStatusFilter(statusKey) {
    const sel = el('clsdHubStatusFilter');
    if (sel) sel.value = statusKey;
    document.querySelectorAll('#clsd-closing-view .status-pill-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-status') === statusKey);
    });
    renderProjectsCardsAndDirectory();
  }

  function selectProjectById(id) {
    const match = allProjects.find(p => p.id === id || p.wbs === id);
    if (match) {
      setCurrentProject(match);
      switchTab('clsd-tab-overview');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function populateProjectSelect() {
    const sel = el('clsdProjectSelect');
    if (!sel) return;
    sel.innerHTML = '';
    if (allProjects.length === 0) {
      sel.innerHTML = '<option value="">ไม่มีข้อมูลโครงการ (โปรดอัปโหลด)</option>';
      return;
    }
    allProjects.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = `${p.wbs || p.id} - ${p.name}`;
      sel.appendChild(opt);
    });
    if (currentProject) sel.value = currentProject.id;
  }

  function setCurrentProject(project) {
    currentProject = project;
    clsdDetailUiDirty = true;
    const sel = el('clsdProjectSelect');
    if (sel && project) sel.value = project.id;
    if (!isClsdProjectsHubTabActive()) {
      renderProjectUI();
    }
  }

  function renderEmptyProjectState() {
    currentProject = null;
    if (el('clsdHeroWbs')) el('clsdHeroWbs').textContent = '-';
    if (el('clsdHeroProjectName')) el('clsdHeroProjectName').textContent = 'ไม่มีโครงการในระบบ (โปรดอัปโหลดรายงาน SAP ZPSR018)';
    populateProjectSelect();
    renderProjectsCardsAndDirectory();
  }

  let selectedClsdYear = String(new Date().getFullYear() + 543);

  function extractClsdProjectYear(p) {
    const currentBe = String(new Date().getFullYear() + 543);
    if (!p) return currentBe;
    if (p.target_year_be && /^\d{4}$/.test(String(p.target_year_be).trim())) {
      return String(p.target_year_be).trim();
    }
    const tm = String(p.target_month || '');
    const mTm = tm.match(/(25\d{2})/);
    if (mTm) return mTm[1];
    const wbs = String(p.wbs || p.id || '');
    const mWbs = wbs.match(/^I-(\d{2})-/i);
    if (mWbs) return '25' + mWbs[1];
    return currentBe;
  }

  function populateClsdYearOptions() {
    const sel = el('clsdYearFilterSelect');
    if (!sel) return;
    const currentBe = String(new Date().getFullYear() + 543);
    const nextBe = String(Number(currentBe) + 1);
    const years = new Set([nextBe, currentBe, '2570', '2569', '2568']);
    allProjects.forEach(p => {
      const y = extractClsdProjectYear(p);
      if (y) years.add(y);
    });
    const sorted = Array.from(years).sort((a, b) => Number(b) - Number(a));
    if (selectedClsdYear !== 'all' && !years.has(selectedClsdYear)) {
      selectedClsdYear = 'all';
    }
    sel.innerHTML = sorted.map(y => {
      const label = y === currentBe
        ? `ปี ${y} (ปีปัจจุบัน)`
        : (y === nextBe ? `ปี ${y} (ปีถัดไป)` : `ปี ${y}`);
      return `<option value="${y}" style="color:#1e293b;">${label}</option>`;
    }).join('') + `<option value="all" style="color:#1e293b;">ทุกปี (ทั้งหมด)</option>`;
    sel.value = selectedClsdYear;
  }

  function setYearFilter(yearVal, syncOther = true) {
    selectedClsdYear = yearVal ? String(yearVal) : 'all';
    const sel = el('clsdYearFilterSelect');
    if (sel && sel.value !== selectedClsdYear) {
      populateClsdYearOptions();
      sel.value = selectedClsdYear;
    }
    renderProjectsCardsAndDirectory();
    if (syncOther && typeof window.onPsctmYearChange === 'function') {
      window.onPsctmYearChange(selectedClsdYear, true);
    }
  }

  function isClsdProjectInYear(p, yearVal) {
    if (!yearVal || yearVal === 'all') return true;
    const projYr = extractClsdProjectYear(p);
    if (projYr === String(yearVal)) return true;
    // Carry unclosed CLSD projects forward into current/next operational year until STATUS_5 (CLSD F4) is completed
    const curBe = new Date().getFullYear() + 543;
    const targetNum = parseInt(yearVal, 10);
    const projNum = parseInt(projYr, 10);
    const sInfo = getProjectStatusInfo(p);
    if (!isNaN(targetNum) && !isNaN(projNum) && targetNum > projNum && targetNum >= curBe && sInfo.key !== 'STATUS_5') {
      return true;
    }
    return false;
  }

  // --------------------------------------------------------------------------
  // Render Hub Cards & Directory Table
  // --------------------------------------------------------------------------
  function renderProjectsCardsAndDirectory() {
    populateClsdYearOptions();
    const sidebarBadge = el('badgeClsdCount');
    if (sidebarBadge) sidebarBadge.textContent = allProjects.length;
    const quickBadge = el('quickModBadgeClsd');
    if (quickBadge) quickBadge.textContent = allProjects.length;

    const cardsContainer = el('clsdProjectsCardsContainer');
    const tbody = el('clsdProjectsDirectoryBody');
    const query = (el('clsdHubSearchInput')?.value || '').trim().toLowerCase();
    const filterVal = el('clsdHubStatusFilter')?.value || 'ALL';

    const yearScopedProjects = (selectedClsdYear && selectedClsdYear !== 'all')
      ? allProjects.filter(p => isClsdProjectInYear(p, selectedClsdYear))
      : allProjects;

    let readyCount = 0, deficitCount = 0, missingCount = 0;
    let c1 = 0, c2 = 0, c3 = 0, c4 = 0, c5 = 0, cReady = 0;

    yearScopedProjects.forEach(p => {
      const sInfo = getProjectStatusInfo(p);
      if (sInfo.key === 'STATUS_1') c1++;
      else if (sInfo.key === 'STATUS_2') c2++;
      else if (sInfo.key === 'STATUS_3') c3++;
      else if (sInfo.key === 'STATUS_4') c4++;
      else if (sInfo.key === 'STATUS_5') c5++;
      else if (sInfo.key === 'READY') cReady++;

      if (p.budget_summary && p.budget_summary.is_deficit) deficitCount++;
      else readyCount++;

      if ((p.materials_summary?.need_withdraw_count || 0) > 0) missingCount++;
    });

    if (el('clsdHubTotalCount')) el('clsdHubTotalCount').textContent = yearScopedProjects.length;
    if (el('clsdHubReadyCount')) el('clsdHubReadyCount').textContent = readyCount;
    if (el('clsdHubDeficitCount')) el('clsdHubDeficitCount').textContent = deficitCount;
    if (el('clsdHubMissingCount')) el('clsdHubMissingCount').textContent = missingCount;

    if (el('clsdCountStatusAll')) el('clsdCountStatusAll').textContent = yearScopedProjects.length;
    if (el('clsdCountStatus1')) el('clsdCountStatus1').textContent = c1;
    if (el('clsdCountStatus2')) el('clsdCountStatus2').textContent = c2;
    if (el('clsdCountStatus3')) el('clsdCountStatus3').textContent = c3;
    if (el('clsdCountStatus4')) el('clsdCountStatus4').textContent = c4;
    if (el('clsdCountStatus5')) el('clsdCountStatus5').textContent = c5;
    if (el('clsdCountStatusReady')) el('clsdCountStatusReady').textContent = cReady;

    // PERF: only emit clsd-projects-updated when underlying CLSD data signature actually changed
    updateClsdBadgesAndDispatch();

    let filtered = yearScopedProjects.filter(p => {
      const k = getProjectStatusInfo(p).key;
      if (filterVal === 'READY') return k === 'READY' || k === 'STATUS_5';
      if (filterVal === 'DEFICIT') return !!(p.budget_summary && p.budget_summary.is_deficit);
      if (filterVal === 'WITHDRAW') return (p.materials_summary?.need_withdraw_count || 0) > 0;
      if (filterVal.startsWith('STATUS_')) return k === filterVal;
      return true;
    });

    if (query) {
      filtered = filtered.filter(p =>
        (p.wbs || p.id || '').toLowerCase().includes(query) ||
        (p.name || '').toLowerCase().includes(query) ||
        (p.officer || '').toLowerCase().includes(query)
      );
    }

    const allowUpload = canUploadClsd();

    if (cardsContainer) {
      cardsContainer.innerHTML = '';
      if (filtered.length === 0) {
        if (allProjects.length === 0) {
          cardsContainer.innerHTML = allowUpload
            ? `<div class="clsd-project-card project-card-add" onclick="window.CLSDClosing.openUploadModal()" style="grid-column:1/-1;">
                 <div class="add-card-inner">
                   <div class="add-icon"><i class="fa-solid fa-cloud-arrow-up"></i></div>
                   <h4>ยังไม่มีโครงการในระบบ</h4>
                   <p>คลิกที่นี่เพื่ออัปโหลดรายงานปิดงาน SAP ZPSR018 / ZBUDR018 (.pdf)</p>
                 </div>
               </div>`
            : `<div style="grid-column:1/-1;text-align:center;padding:2.5rem 1rem;color:var(--clsd-text-muted);">
                 <i class="fa-solid fa-folder-open" style="font-size:2rem;margin-bottom:0.5rem;opacity:0.5;"></i>
                 <h4>ยังไม่มีโครงการในระบบ</h4>
                 <p style="font-size:0.84rem;">เฉพาะผู้ดูแลระบบ (Admin) และผู้ควบคุมงาน (Editor) เท่านั้นที่สามารถอัปโหลดไฟล์ได้</p>
               </div>`;
        } else if (yearScopedProjects.length === 0 && selectedClsdYear !== 'all') {
          cardsContainer.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:2.2rem 1.25rem;background:rgba(116,44,129,0.05);border:1px dashed rgba(116,44,129,0.28);border-radius:14px;">
               <i class="fa-solid fa-calendar-check" style="font-size:1.9rem;margin-bottom:0.5rem;color:#742C81;"></i>
               <h4 style="margin:0 0 6px;color:var(--text-primary);">ไม่มีรายการปิดงานค้างในปี พ.ศ. ${escapeHtml(selectedClsdYear)}</h4>
               <p style="font-size:0.85rem;color:var(--clsd-text-muted);margin:0 0 12px;">พบข้อมูลการปิดงานก่อสร้างในระบบทั้งหมด <strong>${allProjects.length} โครงการ</strong> ในปีอื่น</p>
               <div style="display:inline-flex;gap:8px;flex-wrap:wrap;justify-content:center;">
                 <button type="button" class="clsd-btn clsd-btn-purple clsd-btn-sm" onclick="window.CLSDClosing.setYearFilter('all', false)"><i class="fa-solid fa-layer-group"></i> แสดงข้อมูลปิดงานทุกปี (${allProjects.length} โครงการ)</button>
                 <button type="button" class="clsd-btn clsd-btn-outline-purple clsd-btn-sm" onclick="window.CLSDClosing.setYearFilter('2569', false)"><i class="fa-solid fa-clock-rotate-left"></i> ดูปี 2569</button>
               </div>
             </div>`;
        } else {
          cardsContainer.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:2.5rem 1rem;color:var(--clsd-text-muted);">
               <i class="fa-solid fa-magnifying-glass" style="font-size:1.8rem;margin-bottom:0.5rem;opacity:0.5;"></i>
               <h4>ไม่พบโครงการที่ตรงกับเงื่อนไขการค้นหา</h4>
               <div style="margin-top:10px;">
                 <button type="button" class="clsd-btn clsd-btn-outline-purple clsd-btn-sm" onclick="window.CLSDClosing.setStatusFilter('ALL'); if(document.getElementById('clsdHubSearchInput')) { document.getElementById('clsdHubSearchInput').value=''; } window.CLSDClosing.setYearFilter('all', false);">ล้างตัวกรองและแสดงทั้งหมด (${allProjects.length})</button>
               </div>
             </div>`;
        }
      } else {
        const cardsFrag = document.createDocumentFragment();
        filtered.forEach(p => {
          const sInfo = getProjectStatusInfo(p);
          const isDef = p.budget_summary && p.budget_summary.is_deficit;
          const defSum = p.budget_summary ? (p.budget_summary.total_deficit || 0) : 0;
          const withCount = p.materials_summary ? (p.materials_summary.need_withdraw_count || 0) : 0;
          const retCount = p.materials_summary ? (p.materials_summary.need_return_count || 0) : 0;
          const isCurrent = currentProject && (currentProject.id === p.id || currentProject.wbs === p.wbs);

          let readiness = 100;
          if (isDef) readiness -= 40;
          if (retCount > 0) readiness -= 20;
          if (withCount > 0) readiness -= 15;
          if (sInfo.key === 'STATUS_5') readiness = 100;
          readiness = Math.max(0, readiness);

          const fillClass = readiness < 50 ? 'fill-danger' : (readiness < 90 ? 'fill-warning' : 'fill-success');
          const scoreColor = readiness < 50 ? 'text-danger' : (readiness < 90 ? 'text-warning' : 'text-success');
          const safeId = escapeHtml(p.id);
          const safeName = escapeHtml(p.name);
          const safeWbs = escapeHtml(p.wbs || p.id);

          const card = document.createElement('div');
          card.className = `clsd-project-card ${sInfo.cardClass} ${isCurrent ? 'card-current' : ''}`;
          card.innerHTML = `
            <div>
              <div class="project-card-header">
                <span class="project-card-wbs"><i class="fa-solid fa-hashtag"></i> ${safeWbs}</span>
                <span class="clsd-badge ${sInfo.badgeClass} clickable-status-pill" onclick="event.stopPropagation(); window.CLSDClosing.openChangeStatusModal('${safeId}')" title="คลิกเปลี่ยนสถานะปิดงาน">
                  <i class="${sInfo.icon}"></i> ${escapeHtml(sInfo.shortLabel)} <i class="fa-solid fa-pen" style="font-size:0.65rem;opacity:0.7;"></i>
                </span>
              </div>
              <h4 class="project-card-title" title="${safeName}">${safeName}</h4>
              <div class="project-card-meta">
                <span><i class="fa-solid fa-user-gear"></i> ${escapeHtml(p.officer || '-')} (รหัส ${escapeHtml(p.officer_id || '-')})</span>
                <span><i class="fa-solid fa-calendar-check text-gold"></i> แผนปิดงาน: <strong>${escapeHtml(p.target_month || 'ไม่ระบุ')}</strong></span>
              </div>
              <div class="project-card-readiness">
                <div class="readiness-bar-row">
                  <span>ความพร้อมปิดงาน</span>
                  <span class="${scoreColor} font-weight-bold">${readiness}%</span>
                </div>
                <div class="readiness-track">
                  <div class="readiness-fill ${fillClass}" style="width:${readiness}%;"></div>
                </div>
              </div>
              <div class="project-card-chips">
                <div class="metric-chip ${isDef ? 'chip-danger' : 'chip-success'}">
                  <span class="chip-label">งบหน้างาน</span>
                  <span class="chip-val">${isDef ? '-' + formatMoney(defSum) + ' ฿' : 'ปกติ (0 ฿)'}</span>
                </div>
                <div class="metric-chip ${withCount > 0 ? 'chip-warning' : 'chip-neutral'}">
                  <span class="chip-label">พัสดุขาดเบิก</span>
                  <span class="chip-val">${withCount} รายการ</span>
                </div>
                <div class="metric-chip ${retCount > 0 ? 'chip-warning' : 'chip-neutral'} chip-full">
                  <span class="chip-label">พัสดุค้างส่งคืน</span>
                  <span class="chip-val">${retCount > 0 ? 'ค้างส่งคืน ' + retCount + ' รายการ' : '✓ ไม่มีค้างส่งคืน'}</span>
                </div>
              </div>
            </div>
            <div class="project-card-actions">
              <button class="clsd-btn clsd-btn-purple clsd-btn-sm btn-open-detail" onclick="window.CLSDClosing.selectProjectById('${safeId}')">
                <i class="fa-solid fa-chart-pie"></i> เปิดดูโครงการ
              </button>
              <button class="clsd-btn clsd-btn-outline-purple clsd-btn-sm" onclick="window.CLSDClosing.openChangeStatusModal('${safeId}')" title="กำหนดสถานะปิดงาน">
                <i class="fa-solid fa-tags"></i> สถานะ
              </button>
              ${allowUpload ? `<button class="clsd-btn clsd-btn-outline-gold clsd-btn-sm" onclick="window.CLSDClosing.openUpdateZpsr018Modal('${safeId}')" title="อัพเดทไฟล์ ZPSR018 ใหม่">
                <i class="fa-solid fa-arrows-rotate"></i>
              </button>` : ''}
              <button class="clsd-btn clsd-btn-outline-purple clsd-btn-sm" onclick="window.CLSDClosing.openEditProjectNameModal('${safeId}')" title="แก้ไขชื่อโครงการ">
                <i class="fa-solid fa-pen-to-square"></i>
              </button>
              <button class="clsd-btn clsd-btn-outline-danger clsd-btn-sm" onclick="window.CLSDClosing.promptDeleteProject('${safeId}')" title="ลบโครงการ">
                <i class="fa-solid fa-trash-can"></i>
              </button>
            </div>
          `;
          cardsFrag.appendChild(card);
        });

        if (allowUpload) {
          const addCard = document.createElement('div');
          addCard.className = 'clsd-project-card project-card-add';
          addCard.onclick = openUploadModal;
          addCard.innerHTML = `
            <div class="add-card-inner">
              <div class="add-icon"><i class="fa-solid fa-plus"></i></div>
              <h4>เพิ่มโครงการใหม่</h4>
              <p>อัปโหลดรายงาน SAP ZPSR018 (.pdf)</p>
            </div>
          `;
          cardsFrag.appendChild(addCard);
        }
        cardsContainer.appendChild(cardsFrag);
      }
    }

    if (tbody) {
      tbody.innerHTML = '';
      if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="text-center">ไม่พบข้อมูลโครงการที่ตรงกับเงื่อนไขการค้นหา</td></tr>';
      } else {
        const rowsFrag = document.createDocumentFragment();
        filtered.forEach(p => {
          const sInfo = getProjectStatusInfo(p);
          const isDef = p.budget_summary && p.budget_summary.is_deficit;
          const defSum = p.budget_summary ? (p.budget_summary.total_deficit || 0) : 0;
          const withCount = p.materials_summary ? (p.materials_summary.need_withdraw_count || 0) : 0;
          const safeId = escapeHtml(p.id);
          const tr = document.createElement('tr');
          tr.innerHTML = `
            <td><code>${escapeHtml(p.wbs || p.id)}</code></td>
            <td><strong>${escapeHtml(p.name)}</strong></td>
            <td>${escapeHtml(p.officer || '-')}</td>
            <td><span class="clsd-badge badge-wbs"><i class="fa-solid fa-calendar-check text-gold"></i> ${escapeHtml(p.target_month || 'ไม่ระบุ')}</span></td>
            <td class="text-right ${isDef ? 'text-danger font-weight-bold' : 'text-success'}">${isDef ? '-' + formatMoney(defSum) + ' ฿' : '0.00 ฿'}</td>
            <td class="text-center">${withCount} รายการ</td>
            <td class="text-center">
              <span class="check-badge ${sInfo.badgeClass} clickable-status-pill" onclick="window.CLSDClosing.openChangeStatusModal('${safeId}')">
                <i class="${sInfo.icon}"></i> ${escapeHtml(sInfo.shortLabel)}
              </span>
            </td>
            <td class="text-center">
              <div style="display:inline-flex;gap:0.35rem;">
                <button class="clsd-btn clsd-btn-xs clsd-btn-purple" onclick="window.CLSDClosing.selectProjectById('${safeId}')"><i class="fa-solid fa-eye"></i> เปิดดู</button>
                <button class="clsd-btn clsd-btn-xs clsd-btn-outline-purple" onclick="window.CLSDClosing.openChangeStatusModal('${safeId}')"><i class="fa-solid fa-tags"></i></button>
                ${allowUpload ? `<button class="clsd-btn clsd-btn-xs clsd-btn-outline-gold" onclick="window.CLSDClosing.openUpdateZpsr018Modal('${safeId}')" title="อัพเดทไฟล์ ZPSR018"><i class="fa-solid fa-arrows-rotate"></i></button>` : ''}
                <button class="clsd-btn clsd-btn-xs clsd-btn-outline-danger" onclick="window.CLSDClosing.promptDeleteProject('${safeId}')"><i class="fa-solid fa-trash-can"></i></button>
              </div>
            </td>
          `;
          rowsFrag.appendChild(tr);
        });
        tbody.appendChild(rowsFrag);
      }
    }
  }

  // --------------------------------------------------------------------------
  // Render Selected Project Detail Workspace
  // --------------------------------------------------------------------------
  function renderProjectUI() {
    if (!currentProject) return;
    clsdDetailUiDirty = false;
    const p = currentProject;
    const b = p.budget_summary || {};
    const m = p.materials_summary || {};

    if (el('clsdHeroWbs')) el('clsdHeroWbs').textContent = p.wbs || p.id;
    if (el('clsdHeroProjectName')) el('clsdHeroProjectName').textContent = p.name || 'โครงการไม่มีชื่อ';
    if (el('clsdHeroOfficer')) el('clsdHeroOfficer').textContent = p.officer || '-';
    if (el('clsdHeroOfficerId')) el('clsdHeroOfficerId').textContent = p.officer_id || '-';
    if (el('clsdHeroPrintDate')) {
      el('clsdHeroPrintDate').textContent = (typeof window.formatDateBE === 'function' && p.print_date)
        ? window.formatDateBE(p.print_date)
        : (p.print_date || '-');
    }
    if (el('clsdTemplateBadge')) el('clsdTemplateBadge').innerHTML = `<i class="fa-solid fa-file-invoice"></i> TEMPLATE ${escapeHtml(p.template || 'ZPSR018')}`;

    if (p.target_month) {
      if (el('clsdTargetMonthDisplay')) el('clsdTargetMonthDisplay').textContent = p.target_month;
      if (el('clsdCheckTargetMonthText')) el('clsdCheckTargetMonthText').textContent = p.target_month;
      const parts = p.target_month.split(' ');
      if (parts.length >= 2) {
        if (el('clsdTargetMonthSelect')) el('clsdTargetMonthSelect').value = parts[0];
        if (el('clsdTargetYearSelect')) el('clsdTargetYearSelect').value = parts[1];
      }
    }

    const statusInfo = getProjectStatusInfo(p);
    const statusBadge = el('clsdClosingStatusBadge');
    if (statusBadge) {
      statusBadge.className = `clsd-badge clickable-status-pill ${statusInfo.badgeClass}`;
      statusBadge.innerHTML = `<i class="${statusInfo.icon}"></i> ${escapeHtml(statusInfo.label)} <i class="fa-solid fa-pen" style="font-size:0.65rem;"></i>`;
    }
    if (el('clsdOverallClosingBadge')) {
      el('clsdOverallClosingBadge').className = `clsd-badge ${statusInfo.badgeClass}`;
      el('clsdOverallClosingBadge').innerHTML = `<i class="${statusInfo.icon}"></i> ${escapeHtml(statusInfo.label)}`;
    }
    if (el('clsdHeroStatusSelect')) el('clsdHeroStatusSelect').value = p.custom_status || 'AUTO';
    if (el('clsdHeroStatusDisplayText')) {
      el('clsdHeroStatusDisplayText').textContent = `${statusInfo.label}${statusInfo.isManual ? ' (กำหนดเอง)' : ' (อัตโนมัติ)'}`;
    }

    // Budget Disbursement Banner
    const allocBudget = b.allocated_budget !== undefined ? b.allocated_budget : 0;
    const ctrlActual = b.controlled_actual !== undefined ? b.controlled_actual : 0;
    const remBudget = b.remaining_budget !== undefined ? b.remaining_budget : (allocBudget - ctrlActual);
    const disbRate = b.disbursement_rate_pct !== undefined ? b.disbursement_rate_pct : (allocBudget > 0 ? ((ctrlActual / allocBudget) * 100).toFixed(2) : 0);

    if (el('clsdProjAllocatedVal')) el('clsdProjAllocatedVal').textContent = `${formatMoney(allocBudget)} ฿`;
    if (el('clsdProjControlledVal')) el('clsdProjControlledVal').textContent = `${formatMoney(ctrlActual)} ฿`;
    if (el('clsdProjRemainingVal')) {
      el('clsdProjRemainingVal').textContent = `${remBudget < 0 ? '-' : ''}${formatMoney(Math.abs(remBudget))} ฿`;
      el('clsdProjRemainingVal').className = `budget-metric-val ${remBudget < 0 ? 'text-danger' : 'text-success'}`;
    }
    if (el('clsdProjDisbRateVal')) el('clsdProjDisbRateVal').textContent = `${Number(disbRate).toFixed(2)}%`;

    const siteNames = ['ค่าแรงงาน / ค่าจ้างเหมา', 'ค่าควบคุมงาน', 'ค่าขนส่ง / ยานพาหนะ', 'ค่าเบ็ดเตล็ด', 'ค่าดำเนินการ'];
    const cats = b.categories || [];
    const siteItems = cats.filter(c => siteNames.includes(c.name));
    const siteDeficits = siteItems.filter(c => c.diff < 0);
    const siteTotalDef = siteDeficits.reduce((s, d) => s + Math.abs(d.diff), 0);
    const siteTotalDiff = siteItems.reduce((s, c) => s + c.diff, 0);
    const isSiteDef = siteDeficits.length > 0;

    if (el('clsdKpiBudgetVal')) el('clsdKpiBudgetVal').textContent = isSiteDef ? `-${formatMoney(siteTotalDef)} ฿` : '0.00 ฿';
    if (el('clsdKpiBudgetTag')) {
      el('clsdKpiBudgetTag').className = `kpi-status-tag ${isSiteDef ? 'tag-danger' : 'tag-success'}`;
      el('clsdKpiBudgetTag').textContent = isSiteDef ? `ติดลบ ${siteDeficits.length} หมวด` : 'งบหน้างานสมบูรณ์';
    }
    if (el('clsdKpiBudgetDesc')) {
      el('clsdKpiBudgetDesc').textContent = isSiteDef
        ? `ติดลบในหมวด ${siteDeficits.map(d => d.name).join(', ')} ต้องโอนงบชดเชย`
        : 'ไม่มีหมวดค่าใช้จ่ายหน้างานที่ติดลบ';
    }

    const returnCount = m.need_return_count || 0;
    const withdrawCount = m.need_withdraw_count || 0;
    if (el('clsdKpiReturnCount')) el('clsdKpiReturnCount').textContent = returnCount;
    if (el('clsdKpiWithdrawCount')) el('clsdKpiWithdrawCount').textContent = withdrawCount;
    if (el('clsdKpiReturnTag')) {
      el('clsdKpiReturnTag').className = `kpi-status-tag ${returnCount > 0 ? 'tag-warning' : 'tag-neutral'}`;
      el('clsdKpiReturnTag').textContent = returnCount > 0 ? 'มีพัสดุค้างส่งคืน' : 'ไม่มีค้างส่งคืน';
    }
    if (el('clsdKpiWithdrawTag')) {
      el('clsdKpiWithdrawTag').className = `kpi-status-tag ${withdrawCount > 0 ? 'tag-warning' : 'tag-success'}`;
      el('clsdKpiWithdrawTag').textContent = withdrawCount > 0 ? 'มีรายการขาดเบิก' : 'เบิกครบตามแผน';
    }

    let readiness = 100;
    if (isSiteDef) readiness -= 40;
    if (returnCount > 0) readiness -= 20;
    if (withdrawCount > 0) readiness -= 15;
    if (statusInfo.key === 'STATUS_5') readiness = 100;
    if (el('clsdKpiReadinessPct')) el('clsdKpiReadinessPct').textContent = `${Math.max(0, readiness)}%`;
    if (el('clsdKpiReadinessTag')) {
      el('clsdKpiReadinessTag').className = `kpi-status-tag ${readiness >= 90 ? 'tag-success' : (readiness >= 50 ? 'tag-warning' : 'tag-danger')}`;
      el('clsdKpiReadinessTag').textContent = readiness >= 90 ? 'พร้อมปิดงาน' : 'ต้องแก้ไขข้อมูล';
    }

    if (el('clsdBudgetTabBadge')) {
      el('clsdBudgetTabBadge').className = `check-badge ${isSiteDef ? 'bg-danger' : 'bg-success'}`;
      el('clsdBudgetTabBadge').textContent = isSiteDef ? `ติดลบ ${siteDeficits.length} หมวด` : 'ปกติ';
    }
    if (el('clsdMatTabBadge')) el('clsdMatTabBadge').textContent = `${withdrawCount} ขาดเบิก`;

    // Checklist items
    const chkBud = el('clsdCheckItemBudget');
    if (chkBud) {
      chkBud.className = isSiteDef ? 'check-item' : 'check-item check-pass';
      if (el('clsdCheckBudgetDesc')) {
        el('clsdCheckBudgetDesc').textContent = isSiteDef
          ? `พบหมวดค่าใช้จ่ายหน้างานติดลบ ${siteDeficits.length} หมวด: ${siteDeficits.map(d => `${d.name} (-${formatMoney(Math.abs(d.diff))} ฿)`).join(', ')}`
          : 'ค่าใช้จ่ายหน้างานทุกหมวดมียอดคงเหลือเป็นบวก ผ่านเกณฑ์ปิดงาน';
      }
      if (el('clsdCheckBudgetBadge')) {
        el('clsdCheckBudgetBadge').className = `check-badge ${isSiteDef ? 'bg-danger' : 'bg-success'}`;
        el('clsdCheckBudgetBadge').textContent = isSiteDef ? 'ไม่ผ่าน' : 'ผ่าน';
      }
    }

    const chkRet = el('clsdCheckItemReturn');
    if (chkRet) {
      chkRet.className = returnCount > 0 ? 'check-item' : 'check-item check-pass';
      if (el('clsdCheckReturnDesc')) el('clsdCheckReturnDesc').textContent = returnCount > 0 ? `มีอุปกรณ์เบิกเกินค้างส่งคืนคลัง ${returnCount} รายการ` : 'ไม่มีพัสดุเบิกเกินค้างส่งคืนคลัง';
      if (el('clsdCheckReturnBadge')) {
        el('clsdCheckReturnBadge').className = `check-badge ${returnCount > 0 ? 'bg-warning' : 'bg-success'}`;
        el('clsdCheckReturnBadge').textContent = returnCount > 0 ? 'ต้องคืนคลัง' : 'ผ่าน';
      }
    }

    const chkWith = el('clsdCheckItemWithdraw');
    if (chkWith) {
      chkWith.className = withdrawCount > 0 ? 'check-item' : 'check-item check-pass';
      if (el('clsdCheckWithdrawDesc')) el('clsdCheckWithdrawDesc').textContent = withdrawCount > 0 ? `มีพัสดุตามแบบที่ยังไม่ได้เบิก ${withdrawCount} รายการ (ตรวจสอบเพื่อปลดจอง)` : 'พัสดุเบิกจ่ายครบถ้วนตามประมาณการ';
      if (el('clsdCheckWithdrawBadge')) {
        el('clsdCheckWithdrawBadge').className = `check-badge ${withdrawCount > 0 ? 'bg-warning' : 'bg-success'}`;
        el('clsdCheckWithdrawBadge').textContent = withdrawCount > 0 ? 'แจ้งเตือน' : 'ผ่าน';
      }
    }

    if (el('clsdActionSummary')) {
      el('clsdActionSummary').innerHTML = isSiteDef
        ? `โครงการนี้ยังไม่สามารถปิดงานได้เนื่องจาก <strong>ค่าใช้จ่ายหน้างานติดลบ (${siteDeficits.map(d => `${escapeHtml(d.name)} -${formatMoney(Math.abs(d.diff))} ฿`).join(', ')})</strong> แต่ภาพรวมหน้างานยังมีงบเหลือสุทธิ ${siteTotalDiff >= 0 ? '+' : ''}${formatMoney(siteTotalDiff)} บาท ให้ดำเนินการโอนงบประมาณชดเชย ${formatMoney(siteTotalDef)} บาท และตรวจสอบพัสดุขาดเบิก ${withdrawCount} รายการก่อนส่ง กส.3`
        : `โครงการมีความพร้อมด้านงบประมาณค่าใช้จ่ายหน้างานสมบูรณ์ <strong>(ไม่มีหมวดติดลบ)</strong> โปรดตรวจสอบรายการพัสดุและจัดทำรายงาน กส.3 ตามแผนเดือน ${escapeHtml(p.target_month || '-')}`;
    }

    renderBudgetChart();
    renderSiteBudgetTable();
    renderMaterialBudgetTable();
    renderNetworksTable();
    renderNetworkTransferGuide();
    renderTransferRecommendations();
    renderSimulationTables();
    renderAllocatedBudgetTable();
    renderMaterialsTables();
    renderAllMaterialsTable();
  }

  function renderBudgetChart() {
    const canvas = el('clsdBudgetDiffChart');
    if (!canvas || !currentProject || typeof window.Chart === 'undefined') return;
    const cats = currentProject.budget_summary?.categories || [];
    const displayNames = ['ค่าแรงงาน / ค่าจ้างเหมา', 'ค่าควบคุมงาน', 'ค่าขนส่ง / ยานพาหนะ', 'ค่าเบ็ดเตล็ด', 'ค่าดำเนินการ', 'ค่าพัสดุ', 'พัสดุเข้างาน'];
    const filtered = cats.filter(c => displayNames.includes(c.name));
    if (budgetChart) budgetChart.destroy();
    const fullCatNames = filtered.map(c => c.name);
    budgetChart = new window.Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels: fullCatNames,
        fullLabels: fullCatNames,
        datasets: [{
          label: 'ผลต่างงบประมาณ (บาท)',
          data: filtered.map(c => c.diff),
          fullNames: fullCatNames,
          backgroundColor: filtered.map(c => c.diff < 0 ? '#ef4444' : '#10b981'),
          borderRadius: 8
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            ticks: {
              callback: (v) => CLSD_COMPACT_FMT.format(v)
            }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => `${formatMoney(ctx.raw)} บาท (${ctx.raw < 0 ? 'ติดลบ' : 'คงเหลือ'})`
            }
          }
        }
      }
    });
  }

  function renderSiteBudgetTable() {
    const tbody = el('clsdSiteBudgetBody');
    const tfoot = el('clsdSiteBudgetFoot');
    if (!tbody || !currentProject) return;
    const siteNames = ['ค่าแรงงาน / ค่าจ้างเหมา', 'ค่าควบคุมงาน', 'ค่าขนส่ง / ยานพาหนะ', 'ค่าเบ็ดเตล็ด', 'ค่าดำเนินการ'];
    const items = (currentProject.budget_summary?.categories || []).filter(c => siteNames.includes(c.name));
    const totEst = items.reduce((s, c) => s + (c.estimate || 0), 0);
    const totAct = items.reduce((s, c) => s + (c.actual || 0), 0);
    const totDiff = items.reduce((s, c) => s + (c.diff || 0), 0);
    const totDef = items.filter(c => c.diff < 0).reduce((s, c) => s + Math.abs(c.diff), 0);

    const header = el('clsdSiteBudgetHeader');
    if (header) {
      header.classList.toggle('header-gradient-danger', totDef > 0);
      header.classList.toggle('header-gradient-success', totDef === 0);
    }
    if (el('clsdSiteTotalDeficitText')) {
      el('clsdSiteTotalDeficitText').textContent = totDef > 0 ? `ยอดติดลบหน้างาน: -${formatMoney(totDef)} ฿` : 'ปกติ ไม่มียอดติดลบ (0.00 ฿)';
    }

    tbody.innerHTML = items.map((c, idx) => {
      const pct = totAct > 0 ? ((c.actual / totAct) * 100).toFixed(1) : '0.0';
      const neg = c.diff < 0;
      return `<tr>
        <td class="text-center">${idx + 1}</td>
        <td><strong>${escapeHtml(c.name)}</strong></td>
        <td class="text-right font-weight-bold">${formatMoney(c.estimate)}</td>
        <td class="text-right">${formatMoney(c.actual)}</td>
        <td class="text-right ${neg ? 'text-danger' : 'text-success'} font-weight-bold">${neg ? '-' : '+'}${formatMoney(Math.abs(c.diff))}</td>
        <td class="text-center">${pct}%</td>
        <td class="text-center"><span class="check-badge ${neg ? 'bg-danger' : 'bg-success'}">${neg ? 'ติดลบ (ปิดงานไม่ได้)' : 'ปกติ (มีงบเหลือ)'}</span></td>
      </tr>`;
    }).join('');

    if (tfoot) {
      tfoot.innerHTML = `<tr>
        <td colspan="2" class="text-center"><strong>รวมค่าใช้จ่ายหน้างาน (5 หมวด)</strong></td>
        <td class="text-right"><strong>${formatMoney(totEst)} ฿</strong></td>
        <td class="text-right"><strong>${formatMoney(totAct)} ฿</strong></td>
        <td class="text-right ${totDiff < 0 ? 'text-danger' : 'text-success'} font-weight-bold">${totDiff < 0 ? '-' : '+'}${formatMoney(Math.abs(totDiff))} ฿</td>
        <td class="text-center"><strong>100%</strong></td>
        <td class="text-center"><span class="check-badge ${totDef > 0 ? 'bg-danger' : 'bg-success'}">${totDef > 0 ? `ติดลบ ${formatMoney(totDef)} ฿` : 'พร้อมปิดงาน'}</span></td>
      </tr>`;
    }
  }

  function renderMaterialBudgetTable() {
    const tbody = el('clsdMatBudgetBody');
    const tfoot = el('clsdMatBudgetFoot');
    if (!tbody || !currentProject) return;
    const items = (currentProject.budget_summary?.categories || []).filter(c => ['ค่าพัสดุ', 'พัสดุเข้างาน'].includes(c.name));
    const totEst = items.reduce((s, c) => s + (c.estimate || 0), 0);
    const totAct = items.reduce((s, c) => s + (c.actual || 0), 0);
    const totDiff = items.reduce((s, c) => s + (c.diff || 0), 0);
    if (el('clsdMatSurplusBadge')) el('clsdMatSurplusBadge').textContent = `งบพัสดุคงเหลือ: ${totDiff < 0 ? '-' : '+'}${formatMoney(Math.abs(totDiff))} ฿`;

    tbody.innerHTML = items.map((c, idx) => {
      const neg = c.diff < 0;
      return `<tr>
        <td class="text-center">${idx + 1}</td>
        <td><strong>${escapeHtml(c.name)}</strong></td>
        <td class="text-right">${formatMoney(c.estimate)}</td>
        <td class="text-right">${formatMoney(c.actual)}</td>
        <td class="text-right ${neg ? 'text-danger' : 'text-success'} font-weight-bold">${neg ? '-' : '+'}${formatMoney(Math.abs(c.diff))}</td>
        <td class="text-center">${totAct > 0 ? ((c.actual / totAct) * 100).toFixed(1) + '%' : '0.0%'}</td>
        <td class="text-center"><span class="check-badge ${neg ? 'bg-danger' : 'bg-success'}">${neg ? 'ติดลบ' : 'งบพัสดุคงเหลือ'}</span></td>
      </tr>`;
    }).join('');

    if (tfoot) {
      tfoot.innerHTML = `<tr>
        <td colspan="2" class="text-center"><strong>รวมหมวดพัสดุ</strong></td>
        <td class="text-right"><strong>${formatMoney(totEst)} ฿</strong></td>
        <td class="text-right"><strong>${formatMoney(totAct)} ฿</strong></td>
        <td class="text-right ${totDiff < 0 ? 'text-danger' : 'text-success'} font-weight-bold">${totDiff < 0 ? '-' : '+'}${formatMoney(Math.abs(totDiff))} ฿</td>
        <td class="text-center"><strong>100%</strong></td>
        <td class="text-center"><span class="check-badge ${totDiff < 0 ? 'bg-danger' : 'bg-success'}">${totDiff < 0 ? 'ติดลบ' : 'สมบูรณ์'}</span></td>
      </tr>`;
    }
  }

  function renderNetworksTable() {
    const tbody = el('clsdNetworksBody');
    const tfoot = el('clsdNetworksFoot');
    if (!tbody || !currentProject) return;
    const nets = currentProject.networks || [];
    const defNets = nets.filter(n => n.has_deficit);
    const readyNets = nets.filter(n => !n.has_deficit);

    if (el('clsdNetCountTotal')) el('clsdNetCountTotal').textContent = nets.length;
    if (el('clsdNetCountPass')) el('clsdNetCountPass').textContent = readyNets.length;
    if (el('clsdNetCountDeficit')) el('clsdNetCountDeficit').textContent = defNets.length;
    if (el('clsdFilterNetAllCount')) el('clsdFilterNetAllCount').textContent = nets.length;
    if (el('clsdFilterNetDeficitCount')) el('clsdFilterNetDeficitCount').textContent = defNets.length;
    if (el('clsdFilterNetReadyCount')) el('clsdFilterNetReadyCount').textContent = readyNets.length;

    const alertBox = el('clsdNetworkAlertBox');
    const alertDesc = el('clsdNetworkAlertDesc');
    if (alertBox && alertDesc) {
      alertBox.className = defNets.length > 0 ? 'network-alert-box' : 'network-alert-box alert-success';
      alertDesc.innerHTML = defNets.length > 0
        ? `พบโครงข่ายที่มียอดเงินติดลบ <strong>${defNets.length} โครงข่าย</strong> ได้แก่ ${defNets.map(n => `<strong>โครงข่าย ${escapeHtml(n.network_no)} (${escapeHtml(n.description || '-')})</strong>`).join(', ')} ต้องดำเนินการเกลี่ย/โอนงบประมาณก่อนส่งปิดงาน กส.3`
        : `โครงข่ายทั้งหมด (${nets.length} โครงข่าย) มีค่าใช้จ่ายจริงไม่เกินวงเงินประมาณการ พร้อมสำหรับการปิดงานด้านการเงิน`;
    }

    let displayNets = nets;
    if (currentNetworkFilter === 'deficit') displayNets = defNets;
    else if (currentNetworkFilter === 'ready') displayNets = readyNets;

    tbody.innerHTML = displayNets.length === 0
      ? '<tr><td colspan="11" class="text-center">ไม่พบข้อมูลโครงข่ายตามเงื่อนไขที่เลือก</td></tr>'
      : displayNets.map(n => {
          const isDef = n.has_deficit;
          const prob = isDef && n.site_deficits?.length
            ? n.site_deficits.map(d => `<span class="check-badge bg-danger">${escapeHtml(d.name)} (-${formatMoney(Math.abs(d.diff))} ฿)</span>`).join(' ')
            : (isDef ? '<span class="check-badge bg-danger">ติดลบ</span>' : '<span class="text-success"><i class="fa-solid fa-circle-check"></i> ปกติ</span>');
          return `<tr>
            <td class="text-center font-weight-bold">${n.seq}</td>
            <td><code>${escapeHtml(n.network_no)}</code></td>
            <td><strong>${escapeHtml(n.description)}</strong></td>
            <td class="text-right">${formatMoney(n.total_estimate)}</td>
            <td class="text-right">${formatMoney(n.total_actual)}</td>
            <td class="text-right ${n.total_diff < 0 ? 'text-danger' : 'text-success'} font-weight-bold">${n.total_diff < 0 ? '-' : '+'}${formatMoney(Math.abs(n.total_diff))}</td>
            <td class="text-right">${formatMoney(n.site_actual)}</td>
            <td class="text-right ${n.site_diff < 0 ? 'text-danger' : 'text-success'} font-weight-bold">${n.site_diff < 0 ? '-' : '+'}${formatMoney(Math.abs(n.site_diff))}</td>
            <td>${prob}</td>
            <td class="text-center"><span class="check-badge ${isDef ? 'bg-danger' : 'bg-success'}">${isDef ? 'ติดลบ' : 'พร้อมปิด'}</span></td>
            <td class="text-center"><button class="clsd-btn clsd-btn-xs clsd-btn-purple" onclick="window.CLSDClosing.openNetworkModal('${escapeHtml(n.network_no)}')"><i class="fa-solid fa-magnifying-glass-chart"></i> ดู 10 หมวด</button></td>
          </tr>`;
        }).join('');

    if (tfoot) {
      const sEst = nets.reduce((s, n) => s + (n.total_estimate || 0), 0);
      const sAct = nets.reduce((s, n) => s + (n.total_actual || 0), 0);
      const sDiff = nets.reduce((s, n) => s + (n.total_diff || 0), 0);
      const sSiteAct = nets.reduce((s, n) => s + (n.site_actual || 0), 0);
      const sSiteDiff = nets.reduce((s, n) => s + (n.site_diff || 0), 0);
      tfoot.innerHTML = `<tr>
        <td colspan="3" class="text-center"><strong>รวมทุกโครงข่าย (${nets.length} โครงข่าย)</strong></td>
        <td class="text-right"><strong>${formatMoney(sEst)} ฿</strong></td>
        <td class="text-right"><strong>${formatMoney(sAct)} ฿</strong></td>
        <td class="text-right ${sDiff < 0 ? 'text-danger' : 'text-success'} font-weight-bold">${sDiff < 0 ? '-' : '+'}${formatMoney(Math.abs(sDiff))} ฿</td>
        <td class="text-right"><strong>${formatMoney(sSiteAct)} ฿</strong></td>
        <td class="text-right ${sSiteDiff < 0 ? 'text-danger' : 'text-success'} font-weight-bold">${sSiteDiff < 0 ? '-' : '+'}${formatMoney(Math.abs(sSiteDiff))} ฿</td>
        <td colspan="3" class="text-center"><span class="check-badge ${defNets.length > 0 ? 'bg-danger' : 'bg-success'}">${defNets.length > 0 ? `ติดลบ ${defNets.length} โครงข่าย` : 'ทุกโครงข่ายพร้อมปิดงาน'}</span></td>
      </tr>`;
    }
  }

  function renderNetworkTransferGuide() {
    const grid = el('clsdNetTransferGuideGrid');
    if (!grid || !currentProject) return;
    const recs = currentProject.networks_summary?.transfer_recommendations || [];
    const hasDef = (currentProject.networks || []).some(n => n.has_deficit);
    if (!hasDef || recs.length === 0) {
      grid.innerHTML = `<div class="net-guide-card" style="grid-column:1/-1;border-left:4px solid #10b981;">
        <strong class="text-success"><i class="fa-solid fa-circle-check"></i> งบประมาณทุกโครงข่ายสมดุล ไม่จำเป็นต้องโอนงบประมาณระหว่างโครงข่าย</strong>
      </div>`;
      return;
    }
    grid.innerHTML = recs.map(rec => {
      const isIntra = rec.type === 'intra_network';
      return `<div class="net-guide-card ${isIntra ? 'card-intra' : 'card-inter'}">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.45rem;">
          <strong>${escapeHtml(rec.title)}</strong>
          <span class="check-badge ${isIntra ? 'bg-gold' : 'bg-purple'}">${formatMoney(rec.amount)} ฿</span>
        </div>
        <p style="font-size:0.8rem;color:var(--clsd-text-muted);margin:0 0 0.5rem 0;">${escapeHtml(rec.reason)}</p>
        <div class="guide-flow-box">
          ${isIntra
            ? `<span><strong>จากหมวด:</strong> [${escapeHtml(rec.donor_category)}]</span> <i class="fa-solid fa-arrow-right text-gold"></i> <span><strong>เข้าหมวด:</strong> [${escapeHtml(rec.target_category)}]</span>`
            : `<span><strong>จากโครงข่าย:</strong> ${escapeHtml(rec.donor_network)} (${escapeHtml(rec.donor_desc)})</span> <i class="fa-solid fa-arrow-right text-purple"></i> <span><strong>เข้าโครงข่าย:</strong> ${escapeHtml(rec.target_network)} (${escapeHtml(rec.target_desc)})</span>`
          }
        </div>
      </div>`;
    }).join('');
  }

  function renderTransferRecommendations() {
    const grid = el('clsdTransferCardsGrid');
    if (!grid || !currentProject) return;
    const cats = currentProject.budget_summary?.categories || [];
    const siteItems = cats.filter(c => ['ค่าแรงงาน / ค่าจ้างเหมา', 'ค่าควบคุมงาน', 'ค่าขนส่ง / ยานพาหนะ', 'ค่าเบ็ดเตล็ด', 'ค่าดำเนินการ'].includes(c.name));
    const siteDefs = siteItems.filter(c => c.diff < 0);
    const netDefs = (currentProject.networks || []).filter(n => n.has_deficit);
    const netRecs = currentProject.networks_summary?.transfer_recommendations || [];

    const simSec = el('clsdSimulationSection');
    const btnDocx = el('clsdBtnExportApprovalDocx');
    const btnMemo = el('clsdBtnCopyTransferMemo');
    if (siteDefs.length === 0 && netDefs.length === 0) {
      if (simSec) simSec.style.display = 'none';
      if (btnDocx) btnDocx.style.display = 'none';
      if (btnMemo) btnMemo.style.display = 'none';
      grid.innerHTML = `<div class="transfer-card" style="grid-column:1/-1;border-left:4px solid #10b981;">
        <strong class="text-success"><i class="fa-solid fa-check-double"></i> ค่าใช้จ่ายหน้างานทุกหมวดไม่ติดลบ — ไม่ต้องโอนงบประมาณในระบบ SAP พร้อมจัดพิมพ์รายงาน กส.3 ได้ทันที</strong>
      </div>`;
      return;
    }

    if (simSec) simSec.style.display = 'block';
    if (btnDocx) btnDocx.style.display = 'inline-flex';
    if (btnMemo) btnMemo.style.display = 'inline-flex';

    const recsToShow = netRecs.length > 0 ? netRecs : (currentProject.budget_summary?.recommendations || []).map((r, idx) => ({
      title: r.option_title || `แผนที่ ${idx + 1}`,
      tag: 'แนะนำ',
      tagClass: 'bg-success',
      donor_category: r.from_category,
      donor_network: 'รวม',
      target_category: r.to_category,
      target_network: 'รวม',
      amount: r.amount,
      reason: r.reason
    }));

    grid.innerHTML = recsToShow.map(r => `
      <div class="transfer-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.55rem;">
          <strong><i class="fa-solid fa-arrows-turn-right text-purple"></i> ${escapeHtml(r.title)}</strong>
          <span class="check-badge ${r.tagClass || 'bg-purple'}">${escapeHtml(r.tag || 'โอนงบ')}</span>
        </div>
        <div class="guide-flow-box" style="margin-bottom:0.55rem;">
          <span><strong>ต้นทาง:</strong> ${escapeHtml(r.donor_category)} (${escapeHtml(r.donor_network)})</span>
          <i class="fa-solid fa-arrow-right text-gold"></i>
          <span><strong>ปลายทาง:</strong> ${escapeHtml(r.target_category)} (${escapeHtml(r.target_network)})</span>
        </div>
        <div style="font-weight:700;color:#059669;margin-bottom:0.35rem;">ยอดโอน: +${formatMoney(r.amount)} บาท</div>
        <div style="font-size:0.78rem;color:var(--clsd-text-muted);">${escapeHtml(r.reason)}</div>
      </div>
    `).join('');
  }

  function renderSimulationTables() {
    const simBody = el('clsdSimulationBody');
    const postBody = el('clsdPostTransferBody');
    if (!simBody || !postBody || !currentProject) return;
    const netRecs = currentProject.networks_summary?.transfer_recommendations || [];
    simBody.innerHTML = netRecs.length === 0
      ? '<tr><td colspan="8" class="text-center">ไม่มีรายการโอนงบประมาณ</td></tr>'
      : netRecs.map((r, idx) => `<tr>
          <td class="text-center font-weight-bold">${idx + 1}</td>
          <td><span class="check-badge ${r.type === 'intra_network' ? 'bg-gold' : 'bg-purple'}">${escapeHtml(r.tag || r.type)}</span></td>
          <td><code>${escapeHtml(r.donor_network)}</code> (${escapeHtml(r.donor_desc || '-')})</td>
          <td><strong>${escapeHtml(r.donor_category)}</strong></td>
          <td><code>${escapeHtml(r.target_network)}</code> (${escapeHtml(r.target_desc || '-')})</td>
          <td><strong class="text-danger">${escapeHtml(r.target_category)}</strong></td>
          <td class="text-right text-success font-weight-bold">${formatMoney(r.amount)} ฿</td>
          <td class="text-center"><span class="check-badge bg-success">โอนได้</span></td>
        </tr>`).join('');

    const networks = currentProject.networks || [];
    let rowsHtml = '';
    networks.forEach(net => {
      const netNo = String(net.network_no || '').trim();
      const friendly = getFriendlyNetworkDesc(netNo, net.description);
      const siteCats = net.site_categories || (net.categories || []).filter(c => c.group === 'site');
      const adj = {};
      siteCats.forEach(c => { adj[c.name] = 0; });
      let touched = false;
      netRecs.forEach(r => {
        if (String(r.donor_network).trim() === netNo) {
          siteCats.forEach(c => { if (c.name.includes(r.donor_category) || r.donor_category.includes(c.name)) { adj[c.name] -= Number(r.amount || 0); touched = true; } });
        }
        if (String(r.target_network).trim() === netNo) {
          siteCats.forEach(c => { if (c.name.includes(r.target_category) || r.target_category.includes(c.name)) { adj[c.name] += Number(r.amount || 0); touched = true; } });
        }
      });
      if (postTransferFilterMode === 'transfer_only' && !touched && !net.has_deficit) return;
      siteCats.forEach(c => {
        const orig = Number(c.diff || 0);
        const a = adj[c.name] || 0;
        const post = orig + a;
        rowsHtml += `<tr>
          <td><code>${escapeHtml(netNo)}</code></td>
          <td><strong>${escapeHtml(friendly)}</strong></td>
          <td>${escapeHtml(c.name)}</td>
          <td class="text-right ${orig < 0 ? 'text-danger font-weight-bold' : 'text-success'}">${orig < 0 ? '-' : '+'}${formatMoney(Math.abs(orig))}</td>
          <td class="text-center font-weight-bold ${a > 0 ? 'text-success' : (a < 0 ? 'text-danger' : '')}">${a === 0 ? '-' : (a > 0 ? '+' : '-') + formatMoney(Math.abs(a))}</td>
          <td class="text-right font-weight-bold ${post >= 0 ? 'text-success' : 'text-danger'}">${post < 0 ? '-' : '+'}${formatMoney(Math.abs(post))}</td>
          <td class="text-center"><span class="check-badge ${post >= 0 ? 'bg-success' : 'bg-danger'}">${post >= 0 ? '✓ ไม่ติดลบ' : 'ยังติดลบ'}</span></td>
        </tr>`;
      });
    });
    postBody.innerHTML = rowsHtml || '<tr><td colspan="7" class="text-center">ไม่พบข้อมูลโครงข่ายที่ต้องโอนงบ</td></tr>';
  }

  function renderAllocatedBudgetTable() {
    const tbody = el('clsdAllocatedBudgetBody');
    if (!tbody || !currentProject) return;
    const allocItems = (currentProject.budget_summary?.categories || []).filter(c =>
      c.group === 'allocated' || ['c8', 'c9', 'c10'].includes((c.id || '').toLowerCase())
    );
    tbody.innerHTML = allocItems.length === 0
      ? '<tr><td colspan="6" class="text-center">ไม่พบข้อมูลค่าใช้จ่ายปันส่วนทางบัญชี</td></tr>'
      : allocItems.map(c => {
          const d = Number(c.diff || 0);
          return `<tr>
            <td class="text-center"><code>${escapeHtml((c.id || '').toUpperCase())}</code></td>
            <td><strong>${escapeHtml(c.name)}</strong></td>
            <td class="text-right">${formatMoney(c.estimate)}</td>
            <td class="text-right">${formatMoney(c.actual)}</td>
            <td class="text-right ${d < 0 ? 'text-danger' : 'text-success'} font-weight-bold">${d < 0 ? '-' : '+'}${formatMoney(Math.abs(d))}</td>
            <td style="font-size:0.78rem;color:var(--clsd-text-muted);">ระบบกลางปันส่วนอัตโนมัติ (ไม่กระทบการปิดงานหน้างาน)</td>
          </tr>`;
        }).join('');
  }

  function renderMaterialsTables() {
    const retBody = el('clsdReturnMaterialsBody');
    const withBody = el('clsdWithdrawMaterialsBody');
    if (!currentProject) return;
    const retItems = currentProject.materials_summary?.need_return_items || [];
    const withItems = currentProject.materials_summary?.need_withdraw_items || [];
    if (el('clsdReturnItemBadge')) el('clsdReturnItemBadge').textContent = `${retItems.length} รายการ`;
    if (el('clsdWithdrawItemBadge')) el('clsdWithdrawItemBadge').textContent = `${withItems.length} รายการ`;

    if (retBody) {
      retBody.innerHTML = retItems.length === 0
        ? '<tr><td colspan="6" class="text-center text-success"><i class="fa-solid fa-circle-check"></i> ไม่พบอุปกรณ์ค้างส่งคืนคลังพัสดุ</td></tr>'
        : retItems.map(i => `<tr>
            <td><code>${escapeHtml(i.code)}</code></td>
            <td>${escapeHtml(i.desc)}</td>
            <td class="text-right">${i.withdrawn}</td>
            <td class="text-right">${i.installed}</td>
            <td class="text-right text-danger font-weight-bold">${i.to_return}</td>
            <td>${escapeHtml(i.unit)}</td>
          </tr>`).join('');
    }
    if (withBody) {
      withBody.innerHTML = withItems.length === 0
        ? '<tr><td colspan="6" class="text-center text-success"><i class="fa-solid fa-circle-check"></i> พัสดุเบิกจ่ายครบถ้วนตามแบบประมาณการ</td></tr>'
        : withItems.map(i => `<tr>
            <td><code>${escapeHtml(i.code)}</code></td>
            <td>${escapeHtml(i.desc)}</td>
            <td class="text-right">${i.estimated}</td>
            <td class="text-right">${i.withdrawn}</td>
            <td class="text-right text-warning font-weight-bold">${i.to_withdraw}</td>
            <td>${escapeHtml(i.unit)}</td>
          </tr>`).join('');
    }
  }

  function renderAllMaterialsTable() {
    const tbody = el('clsdAllMaterialsBody');
    if (!tbody || !currentProject) return;
    const allItems = currentProject.materials_summary?.all_items || [];
    const fVal = el('clsdMaterialFilterSelect')?.value || 'ALL';
    const qVal = (el('clsdMaterialSearchInput')?.value || '').trim().toLowerCase();

    let filtered = allItems;
    if (fVal !== 'ALL') filtered = filtered.filter(i => i.status === fVal);
    if (qVal) {
      filtered = filtered.filter(i =>
        (i.code || '').toLowerCase().includes(qVal) ||
        (i.desc || '').toLowerCase().includes(qVal)
      );
    }
    if (el('clsdTotalMaterialsCountTag')) el('clsdTotalMaterialsCountTag').textContent = `${filtered.length} จาก ${allItems.length} รายการ`;
    tbody.innerHTML = filtered.length === 0
      ? '<tr><td colspan="10" class="text-center">ไม่พบข้อมูลพัสดุที่ค้นหา</td></tr>'
      : filtered.map(i => {
          let badge = '<span class="check-badge bg-success">ติดตั้งครบ</span>';
          if (i.status === 'need_withdraw') badge = `<span class="check-badge bg-warning">ขาดเบิก ${i.to_withdraw}</span>`;
          else if (i.status === 'need_return') badge = `<span class="check-badge bg-danger">ต้องคืน ${i.to_return}</span>`;
          return `<tr>
            <td class="text-center">${i.page}</td>
            <td><code>${escapeHtml(i.code)}</code></td>
            <td>${escapeHtml(i.desc)}</td>
            <td class="text-center">${escapeHtml(i.unit)}</td>
            <td class="text-right">${i.estimated}</td>
            <td class="text-right">${i.withdrawn}</td>
            <td class="text-right">${i.returned}</td>
            <td class="text-right font-weight-bold">${i.installed}</td>
            <td class="text-right">${formatMoney(i.withdrawn_cost)}</td>
            <td class="text-center">${badge}</td>
          </tr>`;
        }).join('');
  }

  // --------------------------------------------------------------------------
  // Modals & Interactive Actions
  // --------------------------------------------------------------------------
  function openNetworkModal(networkNo) {
    if (!currentProject) return;
    const net = (currentProject.networks || []).find(n => String(n.network_no) === String(networkNo));
    if (!net) return;
    if (el('clsdModalNetNo')) el('clsdModalNetNo').textContent = net.network_no;
    if (el('clsdModalNetDesc')) el('clsdModalNetDesc').textContent = `${net.description} (ลำดับที่ ${net.seq})`;
    if (el('clsdModalNetEst')) el('clsdModalNetEst').textContent = `${formatMoney(net.total_estimate)} ฿`;
    if (el('clsdModalNetAct')) el('clsdModalNetAct').textContent = `${formatMoney(net.total_actual)} ฿`;
    if (el('clsdModalNetDiff')) el('clsdModalNetDiff').textContent = `${net.total_diff < 0 ? '-' : '+'}${formatMoney(Math.abs(net.total_diff))} ฿`;
    if (el('clsdModalNetSiteDiff')) el('clsdModalNetSiteDiff').textContent = `${net.site_diff < 0 ? '-' : '+'}${formatMoney(Math.abs(net.site_diff))} ฿`;
    const tbody = el('clsdModalNetCatBody');
    if (tbody) {
      tbody.innerHTML = (net.categories || []).map((c, idx) => {
        const neg = c.diff < 0;
        return `<tr>
          <td class="text-center">${idx + 1}</td>
          <td><strong>${escapeHtml(c.name)}</strong></td>
          <td>${escapeHtml(c.group_name || c.group)}</td>
          <td class="text-right">${formatMoney(c.estimate)}</td>
          <td class="text-right">${formatMoney(c.actual)}</td>
          <td class="text-right ${neg ? 'text-danger' : 'text-success'} font-weight-bold">${neg ? '-' : '+'}${formatMoney(Math.abs(c.diff))}</td>
          <td class="text-center"><span class="check-badge ${neg ? 'bg-danger' : 'bg-success'}">${neg ? 'ติดลบ' : 'คงเหลือ'}</span></td>
        </tr>`;
      }).join('');
    }
    el('clsdNetworkModal')?.classList.add('show');
  }

  async function saveTargetMonth() {
    if (!currentProject) return;
    const m = el('clsdTargetMonthSelect')?.value || 'กันยายน';
    const y = el('clsdTargetYearSelect')?.value || String(new Date().getFullYear() + 543);
    const newTarget = `${m} ${y}`;
    currentProject.target_month = newTarget;
    if (el('clsdTargetMonthDisplay')) el('clsdTargetMonthDisplay').textContent = newTarget;
    if (el('clsdCheckTargetMonthText')) el('clsdCheckTargetMonthText').textContent = newTarget;
    await saveProjectsToCache(allProjects);
    updateProjectFieldInSupabase(currentProject.id, { target_month: newTarget });
    fetch('/api/clsd/projects/update-target', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: currentProject.id, target_month: newTarget })
    }).catch(() => { });
    renderProjectsCardsAndDirectory();
    notify(`บันทึกแผนเดือนปิดงานเป็น "${newTarget}" เรียบร้อยแล้ว`, 'success');
  }

  function openChangeStatusModal(projectId = null) {
    const pid = projectId || currentProject?.id;
    const project = allProjects.find(p => p.id === pid || p.wbs === pid) || currentProject;
    if (!project) return;
    statusModalTargetProjectId = project.id;
    if (el('clsdStatusModalWbs')) el('clsdStatusModalWbs').textContent = project.wbs || project.id;
    if (el('clsdStatusModalName')) el('clsdStatusModalName').textContent = project.name;
    const curVal = project.custom_status || 'AUTO';
    document.querySelectorAll("input[name='clsdProjectStatusOpt']").forEach(r => {
      r.checked = (r.value === curVal);
      r.closest('.clsd-status-option-card')?.classList.toggle('selected', r.checked);
    });
    el('clsdChangeStatusModal')?.classList.add('show');
  }

  async function saveProjectStatus(projectId, statusKey) {
    const project = allProjects.find(p => p.id === projectId || p.wbs === projectId);
    if (!project) return;
    const prevStatusText = project.status_text || 'อัตโนมัติตามงบ/พัสดุ';
    const isAuto = !statusKey || statusKey === 'AUTO';
    if (isAuto) {
      delete project.custom_status;
      delete project.status_text;
    } else {
      project.custom_status = statusKey;
      project.status_text = STATUS_DEFINITIONS[statusKey]?.label || statusKey;
    }
    if (window.PCTSAuditLog && typeof window.PCTSAuditLog.record === 'function') {
      window.PCTSAuditLog.record({
        module: 'clsd',
        action: 'update',
        targetName: `${project.name || project.id} (${project.wbs || '-'})`,
        summary: 'ปรับปรุงสถานะการดำเนินงานปิดงานบัญชี SAP (CLSD)',
        beforeVal: prevStatusText,
        afterVal: project.status_text || 'อัตโนมัติตามงบ/พัสดุ'
      });
    }
    if (currentProject && (currentProject.id === project.id || currentProject.wbs === project.wbs)) {
      currentProject = project;
      renderProjectUI();
    }
    await saveProjectsToCache(allProjects);
    updateProjectFieldInSupabase(project.id, {
      custom_status: isAuto ? null : statusKey,
      status_text: isAuto ? null : project.status_text
    });
    fetch('/api/clsd/projects/update-status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: project.id, custom_status: isAuto ? 'AUTO' : statusKey, status_text: project.status_text || '' })
    }).catch(() => { });
    if (window.EmployeeWork && typeof window.EmployeeWork.recordActivityFromSystem === 'function') {
      window.EmployeeWork.recordActivityFromSystem({
        source: 'clsd_status',
        projectId: project.id,
        projectName: project.name,
        taskId: statusKey || 'AUTO',
        title: `ตรวจสอบและอัปเดตสถานะการปิดงานก่อสร้าง SAP: ${project.name}`,
        location: project.name || 'กฟก.3',
        category: 'other',
        description: `ปรับปรุงสถานะการปิดงานบัญชี SAP (${project.wbs || project.id}) เป็น: ${project.status_text || 'อัตโนมัติตามงบ/พัสดุ'}`
      });
    }
    renderProjectsCardsAndDirectory();
    notify('บันทึกสถานะการดำเนินงานปิดงานเรียบร้อยแล้ว', 'success');
  }

  function openUploadModal() {
    if (!canUploadClsd()) {
      notify('เฉพาะผู้ดูแลระบบ (Admin) และผู้ควบคุมงาน (Editor) เท่านั้นที่สามารถอัปโหลดไฟล์ได้', 'danger');
      return;
    }
    selectedPdfFile = null;
    if (el('clsdPdfFileInput')) el('clsdPdfFileInput').value = '';
    if (el('clsdSelectedFileCard')) el('clsdSelectedFileCard').style.display = 'none';
    if (el('clsdUploadProjectNameGroup')) el('clsdUploadProjectNameGroup').style.display = 'none';
    if (el('clsdUploadProgress')) el('clsdUploadProgress').style.display = 'none';
    if (el('clsdBtnConfirmUpload')) el('clsdBtnConfirmUpload').disabled = true;
    el('clsdUploadModal')?.classList.add('show');
  }

  function handleFileSelected(file) {
    if (!canUploadClsd()) {
      notify('เฉพาะผู้ดูแลระบบ (Admin) และผู้ควบคุมงาน (Editor) เท่านั้นที่สามารถอัปโหลดไฟล์ได้', 'danger');
      return;
    }
    if (!file || !file.name.toLowerCase().endsWith('.pdf')) {
      showInvalidModal('โปรดเลือกไฟล์เอกสาร .pdf จากระบบ SAP เท่านั้น');
      return;
    }
    selectedPdfFile = file;
    if (el('clsdSelectedFileName')) el('clsdSelectedFileName').textContent = file.name;
    if (el('clsdSelectedFileSize')) el('clsdSelectedFileSize').textContent = `${(file.size / 1024).toFixed(1)} KB`;
    if (el('clsdSelectedFileCard')) el('clsdSelectedFileCard').style.display = 'flex';
    if (el('clsdUploadProjectNameGroup')) el('clsdUploadProjectNameGroup').style.display = 'block';
    if (el('clsdUploadCustomName')) el('clsdUploadCustomName').value = suggestProjectNameFromFilename(file.name);
    if (el('clsdBtnConfirmUpload')) el('clsdBtnConfirmUpload').disabled = false;
  }

  async function submitPdfUpload(file, customName, targetProjectId = null) {
    if (!canUploadClsd()) {
      throw new Error('ไม่มีสิทธิ์อัปโหลดไฟล์ (เฉพาะ Admin และ Editor เท่านั้น)');
    }
    // 1. Try Python PyMuPDF server endpoint first
    const fd = new FormData();
    fd.append('file', file);
    fd.append('filename', file.name);
    if (customName) fd.append('custom_project_name', customName);
    if (targetProjectId) fd.append('target_project_id', targetProjectId);

    try {
      const res = await fetch('/api/clsd/upload-pdf', {
        method: 'POST',
        headers: {
          'X-Filename': encodeURIComponent(file.name),
          'X-Project-Name': encodeURIComponent(customName || ''),
          'X-Project-Id': encodeURIComponent(targetProjectId || ''),
          'X-User-Role': String(window.currentRole || window.authenticatedRole || 'viewer').toLowerCase()
        },
        body: fd
      });
      if (res.ok || res.status === 400 || res.status === 403) {
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const data = await res.json();
          if (data && !(data.error && String(data.error).includes('PyMuPDF'))) {
            return data;
          }
        }
      }
    } catch (_) {
      // Fallback to client-side PDF.js parser
    }
    return await parseSapPdfInBrowser(file, customName);
  }

  async function handleConfirmUpload() {
    if (!canUploadClsd()) {
      el('clsdUploadModal')?.classList.remove('show');
      notify('เฉพาะผู้ดูแลระบบ (Admin) และผู้ควบคุมงาน (Editor) เท่านั้นที่สามารถอัปโหลดไฟล์ได้', 'danger');
      return;
    }
    if (!selectedPdfFile) return;
    if (el('clsdUploadProgress')) el('clsdUploadProgress').style.display = 'block';
    if (el('clsdBtnConfirmUpload')) el('clsdBtnConfirmUpload').disabled = true;
    const customName = (el('clsdUploadCustomName')?.value || '').trim();
    try {
      const result = await submitPdfUpload(selectedPdfFile, customName, null);
      if (el('clsdUploadProgress')) el('clsdUploadProgress').style.display = 'none';
      if (!result || !result.success) {
        el('clsdUploadModal')?.classList.remove('show');
        showInvalidModal(result?.error || 'ไฟล์นี้ไม่ใช่รายงานปิดงานจากระบบ SAP (ZPSR018 / ZBUDR018)');
        return;
      }
      el('clsdUploadModal')?.classList.remove('show');
      const idx = allProjects.findIndex(p => p.id === result.id || (result.wbs && p.wbs === result.wbs));
      if (idx >= 0) allProjects[idx] = result;
      else allProjects.unshift(result);
      removeDeletedId(result.id);
      await saveProjectsToCache(allProjects);
      upsertProjectToSupabase(result);
      populateProjectSelect();
      setCurrentProject(result);
      renderProjectsCardsAndDirectory();
      switchTab('clsd-tab-overview');
      notify('นำเข้าและวิเคราะห์ไฟล์ SAP ZPSR018 เรียบร้อยแล้ว!', 'success');
      if (window.EmployeeWork && typeof window.EmployeeWork.recordActivityFromSystem === 'function') {
        window.EmployeeWork.recordActivityFromSystem({
          source: 'clsd_upload',
          projectId: result.id,
          projectName: result.name,
          taskId: result.wbs || result.id,
          title: `ตรวจสอบงบประมาณและพัสดุเพื่อปิดงานก่อสร้าง SAP (ZPSR018): ${result.name}`,
          location: result.name || 'กฟก.3',
          category: 'other',
          description: `นำเข้าและวิเคราะห์รายงาน SAP ZPSR018 รหัส WBS: ${result.wbs || result.id}`
        });
      }
    } catch (err) {
      if (el('clsdUploadProgress')) el('clsdUploadProgress').style.display = 'none';
      el('clsdUploadModal')?.classList.remove('show');
      showInvalidModal('เกิดข้อผิดพลาดในการอ่านไฟล์ PDF: ' + err.message);
    } finally {
      if (el('clsdBtnConfirmUpload')) el('clsdBtnConfirmUpload').disabled = false;
    }
  }

  function openUpdateZpsr018Modal(projectId) {
    if (!canUploadClsd()) {
      notify('เฉพาะผู้ดูแลระบบ (Admin) และผู้ควบคุมงาน (Editor) เท่านั้นที่สามารถอัปโหลดไฟล์ได้', 'danger');
      return;
    }
    const p = allProjects.find(x => x.id === projectId || x.wbs === projectId) || currentProject;
    if (!p) return;
    updateTargetProjectId = p.id;
    if (el('clsdUpdateModalWbs')) el('clsdUpdateModalWbs').textContent = p.wbs || p.id;
    if (el('clsdUpdateModalName')) el('clsdUpdateModalName').textContent = p.name;
    const inp = el('clsdUpdatePdfInput');
    if (inp) { inp.value = ''; inp._file = null; }
    if (el('clsdUpdateFileCard')) el('clsdUpdateFileCard').style.display = 'none';
    if (el('clsdBtnConfirmUpdate')) el('clsdBtnConfirmUpdate').disabled = true;
    el('clsdUpdateZpsr018Modal')?.classList.add('show');
  }

  async function handleConfirmUpdateZpsr018() {
    if (!canUploadClsd()) {
      el('clsdUpdateZpsr018Modal')?.classList.remove('show');
      notify('เฉพาะผู้ดูแลระบบ (Admin) และผู้ควบคุมงาน (Editor) เท่านั้นที่สามารถอัปโหลดไฟล์ได้', 'danger');
      return;
    }
    const inp = el('clsdUpdatePdfInput');
    const file = inp?._file;
    if (!file || !updateTargetProjectId) return;
    const prev = allProjects.find(p => p.id === updateTargetProjectId);
    if (el('clsdBtnConfirmUpdate')) el('clsdBtnConfirmUpdate').disabled = true;
    try {
      const result = await submitPdfUpload(file, prev?.name || '', updateTargetProjectId);
      if (!result || !result.success) {
        el('clsdUpdateZpsr018Modal')?.classList.remove('show');
        showInvalidModal(result?.error || 'ไม่สามารถอัพเดทไฟล์ ZPSR018 ได้');
        return;
      }
      if (prev) {
        result.id = prev.id;
        if (prev.name) result.name = prev.name;
        if (prev.target_month) result.target_month = prev.target_month;
        if (prev.custom_status) {
          result.custom_status = prev.custom_status;
          result.status_text = prev.status_text;
        }
      }
      const idx = allProjects.findIndex(p => p.id === updateTargetProjectId);
      if (idx >= 0) allProjects[idx] = result;
      await saveProjectsToCache(allProjects);
      upsertProjectToSupabase(result);
      el('clsdUpdateZpsr018Modal')?.classList.remove('show');
      populateProjectSelect();
      setCurrentProject(result);
      renderProjectsCardsAndDirectory();
      notify('อัพเดทข้อมูลงบประมาณจากไฟล์ ZPSR018 ฉบับใหม่สำเร็จ!', 'success');
    } catch (err) {
      notify('เกิดข้อผิดพลาด: ' + err.message, 'danger');
    } finally {
      if (el('clsdBtnConfirmUpdate')) el('clsdBtnConfirmUpdate').disabled = false;
    }
  }

  function showInvalidModal(msg) {
    if (el('clsdInvalidErrorText')) el('clsdInvalidErrorText').textContent = msg;
    el('clsdInvalidModal')?.classList.add('show');
  }

  function openEditProjectNameModal(projectId = null) {
    const p = projectId ? allProjects.find(x => x.id === projectId || x.wbs === projectId) : currentProject;
    if (!p) return;
    const inp = el('clsdInputEditProjectName');
    if (inp) {
      inp.value = p.name || '';
      inp.dataset.projectId = p.id;
    }
    el('clsdEditNameModal')?.classList.add('show');
  }

  async function saveEditedProjectName() {
    const inp = el('clsdInputEditProjectName');
    if (!inp) return;
    const newName = inp.value.trim();
    const pid = inp.dataset.projectId;
    if (!newName) { notify('กรุณาระบุชื่อโครงการ', 'danger'); return; }
    const p = allProjects.find(x => x.id === pid);
    if (p) p.name = newName;
    if (currentProject && currentProject.id === pid) {
      currentProject.name = newName;
      if (el('clsdHeroProjectName')) el('clsdHeroProjectName').textContent = newName;
    }
    await saveProjectsToCache(allProjects);
    updateProjectFieldInSupabase(pid, { name: newName });
    fetch('/api/clsd/projects/update-name', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: pid, name: newName })
    }).catch(() => { });
    populateProjectSelect();
    renderProjectsCardsAndDirectory();
    el('clsdEditNameModal')?.classList.remove('show');
    notify('บันทึกชื่อโครงการเรียบร้อยแล้ว', 'success');
  }

  function promptDeleteProject(projectId = null) {
    const p = projectId ? allProjects.find(x => x.id === projectId || x.wbs === projectId) : currentProject;
    if (!p) return;
    projectPendingDelete = p;
    if (el('clsdDeleteModalWbs')) el('clsdDeleteModalWbs').textContent = p.wbs || p.id;
    if (el('clsdDeleteModalName')) el('clsdDeleteModalName').textContent = p.name;
    el('clsdDeleteModal')?.classList.add('show');
  }

  async function confirmDeleteProject() {
    if (!projectPendingDelete) return;
    const delId = projectPendingDelete.id;
    const delName = projectPendingDelete.name;
    allProjects = allProjects.filter(p => p.id !== delId && p.wbs !== delId);
    addDeletedId(delId);
    await saveProjectsToCache(allProjects);
    deleteProjectFromSupabase(delId);
    fetch('/api/clsd/projects/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: delId })
    }).catch(() => { });
    el('clsdDeleteModal')?.classList.remove('show');
    projectPendingDelete = null;
    if (currentProject && currentProject.id === delId) {
      if (allProjects.length > 0) setCurrentProject(allProjects[0]);
      else renderEmptyProjectState();
      switchTab('clsd-tab-projects');
    }
    populateProjectSelect();
    renderProjectsCardsAndDirectory();
    notify(`ลบโครงการ "${delName}" เรียบร้อยแล้ว`, 'success');
  }

  // --------------------------------------------------------------------------
  // Official Memo, Word (.docx) Export & กส.3 Print Report
  // --------------------------------------------------------------------------
  function openMemoModal() {
    if (!currentProject) return;
    const p = currentProject;
    const b = p.budget_summary || {};
    const netRecs = p.networks_summary?.transfer_recommendations || [];
    let lines = '';
    let sumAmt = 0;
    netRecs.forEach((r, idx) => {
      lines += `    3.${idx + 1} ${r.reason}\n`;
      sumAmt += Number(r.amount || 0);
    });
    const memoYear = extractClsdProjectYear(p);
    const text = `บันทึกข้อความ
ส่วนงาน: กรย.(ก3) แผนกจัดการงานก่อสร้างระบบส่งและสถานีไฟฟ้า การไฟฟ้าส่วนภูมิภาค
ที่: ก.3 กรย.(จส)          /${memoYear}                  วันที่: ${typeof window.formatDateBE === 'function' ? window.formatDateBE(p.print_date || new Date()) : (p.print_date || new Date().toLocaleDateString('th-TH'))}
เรื่อง: ขออนุมัติโอนงบประมาณค่าใช้จ่ายหน้างานเพื่อปิดงานก่อสร้าง ${p.name}

เรียน  ผชก.(ก3) ผ่าน อฝ.วบ.(ก3)

1. เรื่องเดิม
ตามที่ได้ดำเนินการก่อสร้างโครงการ "${p.name}" หมายเลขงาน (WBS): ${p.wbs || p.id} ผู้ควบคุมงาน: ${p.officer || '-'} (รหัส ${p.officer_id || '-'}) แล้วเสร็จนั้น

2. ข้อมูล
จากการตรวจสอบรายงานการปิดงานก่อสร้างในระบบ SAP (คีย์โค้ด ${p.template || 'ZPSR018'}) พบหมวดค่าใช้จ่ายหน้างานติดลบ จำนวน ${(b.deficits || []).length} หมวด รวมเป็นเงิน -${formatMoney(b.total_deficit || 0)} บาท ทำให้ยังไม่สามารถปิดงาน (CLSD) ในระบบ SAP ได้

3. ข้อพิจารณา - สรุป
เพื่อให้สามารถดำเนินการปิดงานก่อสร้าง (กส.3) และขึ้นทะเบียนทรัพย์สินได้ตามระเบียบ กฟภ. จึงเห็นควรอนุมัติโอนงบประมาณดังนี้:
${lines || '    - ไม่มีรายการโอนงบประมาณ -\n'}
รวมจำนวนเงินที่ขออนุมัติโอนทั้งสิ้น: ${formatMoney(sumAmt || b.total_deficit || 0)} บาท

จึงเรียนมาเพื่อโปรดพิจารณาอนุมัติ


                                        (${p.officer || 'ผู้ควบคุมงาน'})
                                       ผู้ควบคุมงาน กฟภ.`;
    if (el('clsdMemoTextarea')) el('clsdMemoTextarea').value = text;
    el('clsdMemoModal')?.classList.add('show');
  }

  async function exportApprovalDocx() {
    if (!currentProject) return;
    try {
      const res = await fetch('/api/clsd/export-approval-docx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: currentProject.id, project: currentProject })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.download_url) {
          const a = document.createElement('a');
          a.href = data.download_url;
          a.download = '';
          document.body.appendChild(a);
          a.click();
          a.remove();
          notify('ดาวน์โหลดแบบฟอร์มขออนุมัติค่าใช้จ่ายหน้างาน (.docx) สำเร็จ!', 'success');
          return;
        }
      }
    } catch (_) { }
    // Fallback Word-compatible HTML document download if running static without Python
    const htmlDoc = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>แบบฟอร์มขออนุมัติค่าใช้จ่ายหน้างาน</title></head><body>${buildReportHtml(currentProject)}</body></html>`;
    const blob = new Blob(['\ufeff', htmlDoc], { type: 'application/msword' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `แบบฟอร์มขออนุมัติค่าใช้จ่ายหน้างาน_${currentProject.wbs || currentProject.id}.doc`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    notify('สร้างไฟล์เอกสารขออนุมัติค่าใช้จ่ายหน้างานเรียบร้อยแล้ว', 'success');
  }

  function buildReportHtml(p) {
    if (!p) return '';
    const b = p.budget_summary || {};
    const netRecs = p.networks_summary?.transfer_recommendations || [];
    const networks = p.networks || [];
    const statusInfo = getProjectStatusInfo(p);
    const totalTransfer = netRecs.reduce((s, r) => s + Number(r.amount || 0), 0);
    const printDateTxt = typeof window.formatDateBE === 'function' && p.print_date
      ? window.formatDateBE(p.print_date)
      : (p.print_date || (typeof window.formatDateBE === 'function' ? window.formatDateBE(new Date()) : new Date().toLocaleDateString('th-TH')));

    return `
      <div class="clsd-doc-wrap">
        <div class="clsd-doc-hdr">
          <div class="clsd-doc-brand">การไฟฟ้าส่วนภูมิภาค &bull; PROVINCIAL ELECTRICITY AUTHORITY</div>
          <h2 class="clsd-doc-title">รายงานผลการตรวจสอบการปิดงานก่อสร้างระบบไฟฟ้า และแผนการโอนงบประมาณ (กส.3)</h2>
          <div class="clsd-doc-sub">แผนกจัดการงานก่อสร้างระบบส่งและสถานีไฟฟ้า (ผจส.กรย.(ก3)) กฟก.3 &bull; อ้างอิง SAP ${escapeHtml(p.template || 'ZPSR018')} &bull; วันที่พิมพ์: ${escapeHtml(printDateTxt)}</div>
        </div>

        <table class="clsd-meta-tbl">
          <tr>
            <td class="lbl">หมายเลขงาน (WBS)</td>
            <td><code>${escapeHtml(p.wbs || p.id)}</code></td>
            <td class="lbl">แผนเดือนปิดงาน</td>
            <td><strong>${escapeHtml(p.target_month || '-')}</strong></td>
          </tr>
          <tr>
            <td class="lbl">ชื่องานก่อสร้าง</td>
            <td colspan="3"><strong>${escapeHtml(p.name)}</strong></td>
          </tr>
          <tr>
            <td class="lbl">ผู้ควบคุมงาน</td>
            <td>${escapeHtml(p.officer || '-')} (รหัส ${escapeHtml(p.officer_id || '-')})</td>
            <td class="lbl">สถานะปิดงาน</td>
            <td><strong style="color:${statusInfo.color};">${escapeHtml(statusInfo.label)}</strong></td>
          </tr>
        </table>

        <div class="clsd-sec">
          <h4 class="clsd-sec-hdr">1. สรุปงบประมาณ 10 หมวดค่าใช้จ่ายในระบบ SAP</h4>
          <table class="clsd-data-tbl">
            <thead>
              <tr>
                <th style="text-align:left;">หมวดค่าใช้จ่าย</th>
                <th style="width:95px;">กลุ่ม</th>
                <th style="width:110px;text-align:right;">ประมาณการ (฿)</th>
                <th style="width:110px;text-align:right;">ใช้จริง (฿)</th>
                <th style="width:110px;text-align:right;">ผลต่างเดิม (฿)</th>
              </tr>
            </thead>
            <tbody>
              ${(b.categories || []).map(c => `<tr>
                <td>${escapeHtml(c.name)}</td>
                <td class="c">${escapeHtml(c.group_name || '-')}</td>
                <td class="r">${formatMoney(c.estimate)}</td>
                <td class="r">${formatMoney(c.actual)}</td>
                <td class="r" style="font-weight:700;color:${c.diff < 0 ? '#b91c1c' : '#047857'};">${c.diff < 0 ? '-' : '+'}${formatMoney(Math.abs(c.diff))}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>

        <div class="clsd-sec">
          <h4 class="clsd-sec-hdr">2. สรุปสถานะการเงินรายโครงข่าย (${networks.length} โครงข่าย)</h4>
          <table class="clsd-data-tbl">
            <thead>
              <tr>
                <th style="width:36px;">ที่</th>
                <th style="width:108px;">เลขที่โครงข่าย</th>
                <th style="text-align:left;">รายการ</th>
                <th style="width:102px;text-align:right;">ประมาณการรวม</th>
                <th style="width:102px;text-align:right;">ใช้จริงรวม</th>
                <th style="width:102px;text-align:right;">ผลต่างสุทธิ</th>
              </tr>
            </thead>
            <tbody>
              ${networks.map(n => `<tr>
                <td class="c">${n.seq}</td>
                <td class="c" style="font-family:monospace;">${escapeHtml(n.network_no)}</td>
                <td>${escapeHtml(n.description)}</td>
                <td class="r">${formatMoney(n.total_estimate)}</td>
                <td class="r">${formatMoney(n.total_actual)}</td>
                <td class="r" style="font-weight:700;color:${n.total_diff < 0 ? '#b91c1c' : '#047857'};">${n.total_diff < 0 ? '-' : '+'}${formatMoney(Math.abs(n.total_diff))}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>

        <div class="clsd-sec">
          <h4 class="clsd-sec-hdr">3. แผนการโอนงบประมาณเพื่อแก้ไขยอดติดลบหน้างาน</h4>
          ${netRecs.length === 0
            ? '<div class="clsd-ok-box">✓ ค่าใช้จ่ายหน้างานไม่มีหมวดติดลบ พร้อมดำเนินการปิดงานก่อสร้าง (CLSD) ได้ทันที</div>'
            : `<table class="clsd-data-tbl">
                 <thead>
                   <tr>
                     <th style="width:42px;">ขาที่</th>
                     <th style="width:92px;">ประเภท</th>
                     <th style="text-align:left;">ต้นทาง</th>
                     <th style="text-align:left;">ปลายทาง</th>
                     <th style="width:110px;text-align:right;">ยอดโอน (฿)</th>
                   </tr>
                 </thead>
                 <tbody>
                   ${netRecs.map((r, i) => `<tr>
                     <td class="c">${i + 1}</td>
                     <td class="c">${escapeHtml(r.tag || r.type)}</td>
                     <td>${escapeHtml(r.donor_category)} (${escapeHtml(r.donor_network)})</td>
                     <td>${escapeHtml(r.target_category)} (${escapeHtml(r.target_network)})</td>
                     <td class="r" style="font-weight:700;color:#047857;">+${formatMoney(r.amount)}</td>
                   </tr>`).join('')}
                 </tbody>
                 <tfoot>
                   <tr class="clsd-total-row">
                     <td colspan="4" class="r">รวมยอดขออนุมัติโอนทั้งสิ้น:</td>
                     <td class="r" style="color:#047857;">+${formatMoney(totalTransfer)} บาท</td>
                   </tr>
                 </tfoot>
               </table>`
          }
        </div>

        <div class="clsd-sig-grid">
          <div class="clsd-sig-card">
            <div class="clsd-sig-role">ผู้ตรวจสอบ / ผู้ควบคุมงาน</div>
            <div class="clsd-sig-dots">..............................................................</div>
            <div class="clsd-sig-name">( ${escapeHtml(p.officer || '................................................')} )</div>
            <div class="clsd-sig-pos">ผู้ควบคุมงาน การไฟฟ้าส่วนภูมิภาค</div>
            <div class="clsd-sig-date">วันที่ ......... / ................... / พ.ศ. ............</div>
          </div>
          <div class="clsd-sig-card">
            <div class="clsd-sig-role">ผู้รับรองรายงานการปิดงาน (กส.3)</div>
            <div class="clsd-sig-dots">..............................................................</div>
            <div class="clsd-sig-name">( ................................................ )</div>
            <div class="clsd-sig-pos">หัวหน้าแผนกจัดการงานก่อสร้างระบบส่งและสถานีไฟฟ้า</div>
            <div class="clsd-sig-date">วันที่ ......... / ................... / พ.ศ. ............</div>
          </div>
        </div>
      </div>
    `;
  }

  function getClsdReportStylesCss() {
    return `
      .clsd-doc-wrap { font-family: 'Sarabun', 'Prompt', sans-serif; color: #0f172a; font-size: 10.8px; line-height: 1.48; font-variant-numeric: tabular-nums; }
      .clsd-doc-hdr { text-align: center; border-bottom: 2.5px solid #742C81; padding-bottom: 9px; margin-bottom: 13px; }
      .clsd-doc-brand { font-family: 'Prompt', sans-serif; font-size: 10.5px; font-weight: 700; color: #742C81; letter-spacing: 0.4px; }
      .clsd-doc-title { font-family: 'Prompt', sans-serif; margin: 3px 0 4px; font-size: 14.5px; font-weight: 700; color: #0f172a; line-height: 1.35; }
      .clsd-doc-sub { font-size: 9.8px; color: #475569; }
      .clsd-meta-tbl { width: 100%; border-collapse: collapse; margin-bottom: 13px; font-size: 10.5px; border: 1px solid #cbd5e1; page-break-inside: avoid; break-inside: avoid; }
      .clsd-meta-tbl td { padding: 5.5px 9px; border: 1px solid #e2e8f0; vertical-align: top; }
      .clsd-meta-tbl .lbl { background: #f8fafc; color: #475569; font-family: 'Prompt', sans-serif; font-weight: 600; width: 125px; white-space: nowrap; }
      .clsd-sec { margin-bottom: 13px; page-break-inside: auto; break-inside: auto; }
      .clsd-sec-hdr { font-family: 'Prompt', sans-serif; font-size: 11.5px; font-weight: 700; color: #742C81; margin: 0 0 6px; padding-bottom: 4px; border-bottom: 1.5px solid #e2e8f0; page-break-after: avoid; break-after: avoid; }
      .clsd-data-tbl { width: 100%; border-collapse: collapse; font-size: 10px; border: 1px solid #cbd5e1; }
      .clsd-data-tbl thead { display: table-header-group; }
      .clsd-data-tbl tfoot { display: table-row-group; page-break-inside: avoid; break-inside: avoid; }
      .clsd-data-tbl th { background: #742C81; color: #ffffff; font-family: 'Prompt', sans-serif; font-weight: 600; padding: 6px 7px; border: 1px solid rgba(255,255,255,0.2); font-size: 9.8px; }
      .clsd-data-tbl td { padding: 5px 7px; border: 1px solid #e2e8f0; vertical-align: top; word-break: break-word; }
      .clsd-data-tbl tbody tr:nth-child(even) { background: #f8fafc; }
      .clsd-data-tbl tr { page-break-inside: avoid; break-inside: avoid; }
      .clsd-total-row td { background: #f1f5f9; font-weight: 700; border-top: 2px solid #94a3b8; padding: 6px 7px; }
      .clsd-data-tbl .c { text-align: center; }
      .clsd-data-tbl .r { text-align: right; white-space: nowrap; }
      .clsd-ok-box { padding: 9px 12px; background: #ecfdf5; border: 1px solid #6ee7b7; border-left: 4px solid #10b981; border-radius: 6px; font-size: 10.5px; font-weight: 600; color: #065f46; page-break-inside: avoid; break-inside: avoid; }
      .clsd-sig-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-top: 18px; page-break-inside: avoid; break-inside: avoid; }
      .clsd-sig-card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 12px 10px; text-align: center; background: #ffffff; display: flex; flex-direction: column; justify-content: space-between; min-height: 138px; }
      .clsd-sig-role { font-family: 'Prompt', sans-serif; font-weight: 700; font-size: 10.8px; color: #742C81; margin-bottom: 26px; }
      .clsd-sig-dots { color: #94a3b8; font-size: 10px; margin-bottom: 4px; }
      .clsd-sig-name { font-weight: 600; color: #0f172a; font-size: 10.5px; margin-bottom: 2px; }
      .clsd-sig-pos { font-size: 9.5px; color: #64748b; margin-bottom: 4px; }
      .clsd-sig-date { font-size: 9.2px; color: #64748b; }
    `;
  }

  function openReportPreviewModal() {
    if (!currentProject) { notify('กรุณาเลือกโครงการก่อนพิมพ์รายงาน', 'warning'); return; }
    const html = `<style>${getClsdReportStylesCss()}</style>${buildReportHtml(currentProject)}`;
    if (el('clsdReportPreviewPaper')) el('clsdReportPreviewPaper').innerHTML = html;
    if (el('clsdPrintArea')) el('clsdPrintArea').innerHTML = html;
    el('clsdReportPreviewModal')?.classList.add('show');
  }

  function executePrintReport() {
    if (!currentProject) return;
    let printWin = null;
    try { printWin = window.open('', '_blank', 'width=980,height=860'); } catch (_) { printWin = null; }

    const p = currentProject;
    const fullDocHtml = `<!DOCTYPE html>
      <html lang="th">
      <head>
        <meta charset="UTF-8">
        <title>รายงานผลการตรวจสอบปิดงาน กส.3 - ${escapeHtml(p.name || p.wbs || '')}</title>
        <link href="https://fonts.googleapis.com/css2?family=Prompt:wght@400;500;600;700&family=Sarabun:wght@400;500;600;700&display=swap" rel="stylesheet">
        <style>
          @page { size: A4 portrait; margin: 11mm 12mm 13mm 12mm; }
          * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          body { margin: 0; font-family: 'Sarabun', 'Prompt', sans-serif; background: #e2e8f0; padding: 60px 16px 28px; color: #0f172a; }
          .print-action-bar { position: fixed; top: 0; left: 0; right: 0; background: linear-gradient(135deg, #742C81, #531B5E); color: #fff; padding: 10px 20px; display: flex; justify-content: space-between; align-items: center; z-index: 999; box-shadow: 0 4px 14px rgba(15,23,42,0.22); }
          .print-action-bar button { border: none; border-radius: 7px; padding: 6px 14px; font-family: 'Prompt', sans-serif; font-size: 12px; font-weight: 600; cursor: pointer; margin-left: 6px; }
          .paper { max-width: 800px; margin: 0 auto; background: #ffffff; padding: 24px 26px; border-radius: 10px; box-shadow: 0 10px 28px rgba(15,23,42,0.12); }
          ${getClsdReportStylesCss()}
          @media print {
            body { background: #ffffff; padding: 0; }
            .print-action-bar { display: none !important; }
            .paper { max-width: 100%; padding: 0; border-radius: 0; box-shadow: none; }
          }
        </style>
      </head>
      <body>
        <div class="print-action-bar">
          <strong style="font-family:'Prompt',sans-serif;font-size:13.5px;">รายงานผลการตรวจสอบการปิดงานก่อสร้าง (กส.3) • ${escapeHtml(p.wbs || '')}</strong>
          <div>
            <button style="background:#f59e0b;color:#1e1e2d;" onclick="window.print()">พิมพ์ (Print)</button>
            <button style="background:rgba(255,255,255,0.2);color:#fff;border:1px solid rgba(255,255,255,0.35);" onclick="window.close()">ปิดหน้าต่าง</button>
          </div>
        </div>
        <div class="paper">${buildReportHtml(p)}</div>
        <script>
          (function() {
            var waitFonts = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
            waitFonts.then(function() { setTimeout(function() { window.print(); }, 260); });
          })();
        <\/script>
      </body>
      </html>`;

    el('clsdReportPreviewModal')?.classList.remove('show');
    if (typeof window.openPctsPrintDocument === 'function') {
      window.openPctsPrintDocument(fullDocHtml, `รายงานตรวจสอบปิดงาน กส.3 - ${p.name || p.wbs || ''}`, printWin);
    } else if (printWin && !printWin.closed) {
      printWin.document.open();
      printWin.document.write(fullDocHtml);
      printWin.document.close();
      printWin.focus();
    }
  }

  function exportBudgetCsv() {
    if (!currentProject) return;
    const cats = currentProject.budget_summary?.categories || [];
    let csv = '\uFEFFรหัส,หมวดค่าใช้จ่าย,กลุ่ม,ประมาณการ(บาท),ค่าใช้จ่ายจริง(บาท),ผลต่าง(บาท),สถานะ\n';
    cats.forEach(c => {
      csv += `"${(c.id || '').toUpperCase()}","${c.name}","${c.group_name || ''}",${c.estimate || 0},${c.actual || 0},${c.diff || 0},"${c.diff < 0 ? 'ติดลบ' : 'คงเหลือ'}"\n`;
    });
    downloadCsv(csv, `PEA_SAP_Budget_${currentProject.wbs || currentProject.id}.csv`);
  }

  function exportMaterialsCsv() {
    if (!currentProject) return;
    const mats = currentProject.materials_summary?.all_items || [];
    let csv = '\uFEFFหน้า,รหัสพัสดุ,รายการ,หน่วย,ประมาณการ,เบิกจริง,ส่งคืน,ติดตั้งจริง,ค่าพัสดุเบิก(บาท),สถานะ\n';
    mats.forEach(m => {
      csv += `${m.page},"${m.code}","${String(m.desc || '').replace(/"/g, '""')}","${m.unit}",${m.estimated},${m.withdrawn},${m.returned},${m.installed},${m.withdrawn_cost},"${m.status}"\n`;
    });
    downloadCsv(csv, `PEA_SAP_Materials_${currentProject.wbs || currentProject.id}.csv`);
  }

  function downloadCsv(content, filename) {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function syncAllToCloud() {
    let okCount = 0;
    for (const p of allProjects) {
      if (await upsertProjectToSupabase(p)) okCount++;
    }
    if (okCount > 0) {
      updateCloudSyncBadge('connected');
      notify(`ซิงค์ข้อมูลขึ้น Supabase Cloud สำเร็จ ${okCount}/${allProjects.length} โครงการ`, 'success');
    } else {
      notify('ไม่สามารถซิงค์ขึ้น Supabase ได้ในขณะนี้', 'danger');
    }
  }

  // --------------------------------------------------------------------------
  // Initialization & Event Binding
  // --------------------------------------------------------------------------
  function init() {
    if (initialized) return;
    if (!el('clsd-closing-view')) return;
    initialized = true;

    // Detail workspace segmented tabs
    document.querySelectorAll('#clsd-closing-view .clsd-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-clsd-tab')));
    });

    // Quick project switcher
    el('clsdProjectSelect')?.addEventListener('change', (e) => {
      const p = allProjects.find(x => x.id === e.target.value);
      if (p) setCurrentProject(p);
    });

    // Search & status filters (PERF: rAF-coalesced input filtering)
    let clsdHubSearchRaf = null;
    el('clsdHubSearchInput')?.addEventListener('input', () => {
      if (clsdHubSearchRaf) cancelAnimationFrame(clsdHubSearchRaf);
      clsdHubSearchRaf = requestAnimationFrame(() => { clsdHubSearchRaf = null; renderProjectsCardsAndDirectory(); });
    });
    el('clsdHubStatusFilter')?.addEventListener('change', (e) => setStatusFilter(e.target.value));

    // Network filter buttons
    document.querySelectorAll('#clsd-closing-view .net-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#clsd-closing-view .net-filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentNetworkFilter = btn.getAttribute('data-filter') || 'all';
        renderNetworksTable();
      });
    });

    // Materials search & filter (PERF: rAF-coalesced input filtering)
    el('clsdMaterialFilterSelect')?.addEventListener('change', renderAllMaterialsTable);
    let clsdMatSearchRaf = null;
    el('clsdMaterialSearchInput')?.addEventListener('input', () => {
      if (clsdMatSearchRaf) cancelAnimationFrame(clsdMatSearchRaf);
      clsdMatSearchRaf = requestAnimationFrame(() => { clsdMatSearchRaf = null; renderAllMaterialsTable(); });
    });

    // Dropzone for new PDF upload
    const dz = el('clsdPdfDropzone');
    if (dz) {
      dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('dragover'); });
      dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
      dz.addEventListener('drop', (e) => {
        e.preventDefault();
        dz.classList.remove('dragover');
        if (e.dataTransfer?.files?.[0]) handleFileSelected(e.dataTransfer.files[0]);
      });
    }
    el('clsdPdfFileInput')?.addEventListener('change', (e) => {
      if (e.target.files?.[0]) handleFileSelected(e.target.files[0]);
    });

    // Update ZPSR018 file input
    el('clsdUpdatePdfInput')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      e.target._file = f;
      if (el('clsdUpdateFileName')) el('clsdUpdateFileName').textContent = f.name;
      if (el('clsdUpdateFileSize')) el('clsdUpdateFileSize').textContent = `${(f.size / 1024).toFixed(1)} KB`;
      if (el('clsdUpdateFileCard')) el('clsdUpdateFileCard').style.display = 'flex';
      if (el('clsdBtnConfirmUpdate')) el('clsdBtnConfirmUpdate').disabled = false;
    });

    // Backdrop click to close CLSD modals
    document.querySelectorAll('.clsd-modal-backdrop').forEach(bd => {
      bd.addEventListener('click', (e) => {
        if (e.target === bd) bd.classList.remove('show');
      });
    });

    updateUploadRoleUI(false);
    loadProjectsData();
  }

  function onActivate() {
    init();
    updateUploadRoleUI(false);
    if (clsdPendingUiRender) {
      clsdPendingUiRender = false;
      populateProjectSelect();
      if (!currentProject && allProjects.length > 0) currentProject = allProjects[0];
      clsdDetailUiDirty = true;
      if (currentProject && !isClsdProjectsHubTabActive()) renderProjectUI();
      else if (allProjects.length === 0) renderEmptyProjectState();
    }
    renderProjectsCardsAndDirectory();
    if (budgetChart) {
      setTimeout(() => { try { budgetChart.resize(); } catch (_) { } }, 80);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    setTimeout(init, 50);
  }

  return {
    init,
    onActivate,
    switchTab,
    setProjectsViewMode,
    setStatusFilter,
    setYearFilter,
    selectProjectById,
    openUploadModal,
    handleConfirmUpload,
    openUpdateZpsr018Modal,
    handleConfirmUpdateZpsr018,
    openChangeStatusModal,
    saveStatusFromModal: async () => {
      const sel = document.querySelector("input[name='clsdProjectStatusOpt']:checked");
      if (statusModalTargetProjectId) {
        await saveProjectStatus(statusModalTargetProjectId, sel ? sel.value : 'AUTO');
      }
      el('clsdChangeStatusModal')?.classList.remove('show');
    },
    saveHeroStatus: async () => {
      if (!currentProject) return;
      await saveProjectStatus(currentProject.id, el('clsdHeroStatusSelect')?.value || 'AUTO');
    },
    saveTargetMonth,
    openEditProjectNameModal,
    saveEditedProjectName,
    promptDeleteProject,
    confirmDeleteProject,
    openNetworkModal,
    setPostTransferView: (mode) => {
      postTransferFilterMode = mode;
      el('clsdBtnFilterTransferOnly')?.classList.toggle('clsd-btn-purple', mode === 'transfer_only');
      el('clsdBtnFilterTransferOnly')?.classList.toggle('clsd-btn-outline-dark', mode !== 'transfer_only');
      el('clsdBtnFilterAllNets')?.classList.toggle('clsd-btn-purple', mode === 'all');
      el('clsdBtnFilterAllNets')?.classList.toggle('clsd-btn-outline-dark', mode !== 'all');
      renderSimulationTables();
    },
    openMemoModal,
    copyMemo: () => {
      const ta = el('clsdMemoTextarea');
      if (ta && ta.value) {
        navigator.clipboard.writeText(ta.value).then(() => notify('คัดลอกบันทึกข้อความขอโอนงบ SAP เรียบร้อยแล้ว', 'success'));
      }
    },
    exportApprovalDocx,
    openReportPreviewModal,
    executePrintReport,
    exportBudgetCsv,
    exportMaterialsCsv,
    openSupabaseModal: () => {
      updateCloudSyncBadge(clsdSupabaseStatus);
      el('clsdSupabaseModal')?.classList.add('show');
    },
    syncAllToCloud,
    reload: loadProjectsData,
    getSummary: () => window.CLSDClosing.getProjectsSummary(),
    getProjectsSummary: (() => {
      let cachedSig = '';
      let cachedRes = null;
      return () => {
        const sig = buildClsdSummarySig();
        if (cachedRes && cachedSig === sig) return cachedRes;
        const list = Array.isArray(allProjects) ? allProjects : [];
        const mapped = list.map(p => {
          const info = getProjectStatusInfo(p);
          return {
            id: p.id,
            wbs: p.wbs || p.id || '',
            name: p.name || '',
            officer: p.officer || '',
            targetMonth: p.target_month || '',
            yearBe: extractClsdProjectYear(p),
            statusKey: info.key,
            statusLabel: info.label,
            shortLabel: info.shortLabel || info.label,
            color: info.color || '#7c3aed',
            isClosed: info.key === 'STATUS_5',
            isDeficit: !!(p.budget_summary && p.budget_summary.is_deficit),
            needReturnCount: p.materials_summary ? (p.materials_summary.need_return_count || 0) : 0
          };
        });
        const closedCount = mapped.filter(x => x.isClosed).length;
        cachedSig = sig;
        cachedRes = {
          total: mapped.length,
          closedCount,
          pendingCount: Math.max(0, mapped.length - closedCount),
          projects: mapped
        };
        return cachedRes;
      };
    })(),
    openProjectFromDashboard: (projectId) => {
      if (typeof window.switchToViewSection === 'function') {
        window.switchToViewSection('clsd-closing-view');
      }
      if (projectId) {
        setTimeout(() => {
          selectProjectById(projectId);
        }, 60);
      }
    },
    updateRoleUI: updateUploadRoleUI,
    canUpload: canUploadClsd,
    closeModal: (id) => el(id)?.classList.remove('show')
  };
})();
