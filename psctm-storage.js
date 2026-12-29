/**
 * storage.js
 * PEA Construction & Disbursement Dashboard
 * Cloud Realtime Persistence Engine powered by Supabase & Local Cache
 *
 * 1. Primary: Supabase Cloud Database (Instant real-time sync for everyone)
 * 2. Secondary: LAN Server persistence (server.py)
 * 3. Fallback: IndexedDB / localStorage (offline cache)
 */

window.DashboardStorage = (function () {
  'use strict';

  const DB_NAME = 'PEA_Dashboard_DB';
  const DB_VERSION = 1;
  const STORE_NAME = 'dashboard_state';
  const RECORD_KEY = 'latest_uploaded_data';
  const LOCAL_STORAGE_KEY = 'pea_dashboard_latest_data';
  const PREFS_STORAGE_KEY = 'pea_dashboard_preferences';

  const isHttp = window.location.protocol.startsWith('http');
  let dbPromise = null;
  let serverInfoPromise = null;
  let supabaseClient = null;
  let realtimeChannel = null;

  // ------------------------------------------------------------- Supabase Client
  function getSupabase() {
    if (window.db && typeof window.db.from === 'function') {
      return window.db;
    }
    if (supabaseClient) return supabaseClient;
    if (window.supabase && window.SUPABASE_CONFIG && window.SUPABASE_CONFIG.url && window.SUPABASE_CONFIG.anonKey) {
      try {
        supabaseClient = window.supabase.createClient(
          window.SUPABASE_CONFIG.url,
          window.SUPABASE_CONFIG.anonKey,
          {
            auth: { persistSession: true }
          }
        );
      } catch (err) {
        console.warn('Supabase initialization failed:', err);
      }
    }
    return supabaseClient;
  }

  function getTableName() {
    return (window.SUPABASE_CONFIG && window.SUPABASE_CONFIG.tableName) || 'dashboard_data';
  }

  function getHistoryTableName() {
    return (window.SUPABASE_CONFIG && window.SUPABASE_CONFIG.historyTable) || 'dashboard_history';
  }

  // ---------------------------------------------------------------- helpers
  function withTimeout(promise, ms = 2000) {
    return Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error('Network timeout (' + ms + 'ms)')), ms))
    ]);
  }

  function bust(url) {
    return `${url}${url.includes('?') ? '&' : '?'}_t=${Date.now()}`;
  }

  async function fetchJson(url) {
    if (!isHttp) return null;
    try {
      const res = await fetch(bust(url), { cache: 'no-store' });
      if (!res.ok) return null;
      const type = res.headers.get('content-type') || '';
      if (!type.includes('json')) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  }

  async function postJson(url, body, contentType = 'application/json', extraHeaders) {
    if (!isHttp) return null;
    const role = (typeof window !== 'undefined' && (window.authenticatedRole || window.currentRole)) || 'viewer';
    const headers = { 'Content-Type': contentType || 'application/json', 'X-User-Role': role, ...(extraHeaders || {}) };
    const res = await fetch(url, {
      method: 'POST',
      headers: headers,
      body: body === undefined ? '{}' : body
    });
    if (!res.ok) {
      let errText = '';
      try {
        const errJson = await res.json();
        errText = errJson.error || res.statusText;
      } catch (e) {
        errText = await res.text();
      }
      throw new Error(errText || `Server responded with status ${res.status}`);
    }
    const type = res.headers.get('content-type') || '';
    if (type.includes('json')) {
      return await res.json();
    }
    return { success: true };
  }

  function isDataset(obj) {
    return !!(obj && (obj.transmissionLines || obj.substationsDetail));
  }

  // ------------------------------------------------------------ IndexedDB
  function getDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve) => {
      if (!window.indexedDB) { resolve(null); return; }
      try {
        const request = window.indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = (event) => {
          const db = event.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
        };
        request.onsuccess = (event) => resolve(event.target.result);
        request.onerror = () => resolve(null);
      } catch (err) {
        resolve(null);
      }
    });
    return dbPromise;
  }

  async function idbRequest(mode, fn) {
    const db = await getDB();
    if (!db) return null;
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_NAME], mode);
      const req = fn(tx.objectStore(STORE_NAME));
      req.onsuccess = (e) => resolve(e.target.result || null);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async function saveToLocal(payload) {
    if (!payload) return;
    try { await idbRequest('readwrite', s => s.put(payload, RECORD_KEY)); } catch (e) { /* ignore */ }
    try { localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload)); } catch (e) { /* quota */ }
  }

  async function loadFromLocal() {
    let data = null;
    try { data = await idbRequest('readonly', s => s.get(RECORD_KEY)); } catch (e) { /* ignore */ }
    if (!data) {
      try {
        const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (raw) data = JSON.parse(raw);
      } catch (e) { /* ignore */ }
    }
    return data;
  }

  async function clearLocal() {
    try { await idbRequest('readwrite', s => s.delete(RECORD_KEY)); } catch (e) { /* ignore */ }
    try { localStorage.removeItem(LOCAL_STORAGE_KEY); } catch (e) { /* ignore */ }
  }

  // ---------------------------------------------------------- server mode
  function isLikelyLanOrLocalHost() {
    if (!isHttp) return false;
    const h = String(window.location.hostname || '').toLowerCase();
    return h === 'localhost' || h === '127.0.0.1' || /^10\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\./.test(h);
  }

  function getServerInfo() {
    if (!serverInfoPromise) {
      if (!isLikelyLanOrLocalHost()) {
        serverInfoPromise = Promise.resolve(null);
      } else {
        serverInfoPromise = fetchJson('/api/server-info').then(info => (info && info.serverMode) ? info : null);
      }
    }
    return serverInfoPromise;
  }

  async function isServerMode() {
    return !!(await getServerInfo());
  }

  // ------------------------------------------------------------ public API
  /**
   * Upload raw Excel workbook to Supabase Storage (report-attachments/dashboard-excel/)
   * so dashboard_data JSON stays lightweight (~19 KB instead of embedding base64).
   */
  async function uploadExcelToStorage(file) {
    if (!file) return null;
    const sb = getSupabase();
    if (!sb || !sb.storage) return null;
    try {
      const ext = (String(file.name || '').split('.').pop() || 'xlsx').toLowerCase().replace(/[^a-z0-9]/g, '') || 'xlsx';
      const storagePath = `dashboard-excel/${Date.now()}_original.${ext}`;
      const { error } = await withTimeout(
        sb.storage.from('report-attachments').upload(storagePath, file, {
          cacheControl: '3600',
          upsert: true,
          contentType: file.type || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        }),
        8000
      );
      if (error) {
        console.warn('[DashboardStorage] Storage Excel upload skipped:', error.message || error);
        return null;
      }
      const { data: pub } = sb.storage.from('report-attachments').getPublicUrl(storagePath);
      return pub && pub.publicUrl ? pub.publicUrl : null;
    } catch (err) {
      console.warn('[DashboardStorage] Storage Excel upload warning:', err?.message || err);
      return null;
    }
  }

  /**
   * Save an uploaded dataset directly to Supabase Cloud, LAN server, and local cache.
   */
  async function saveLatestData(data, rawFile, uploadedBy) {
    if (!data) return { success: false, serverSaved: false };

    const isAuth = typeof window !== 'undefined' && (
      window.authenticatedRole === 'admin' || window.authenticatedRole === 'editor' ||
      window.currentRole === 'admin' || window.currentRole === 'editor'
    );
    if (!isAuth) {
      throw new Error('เฉพาะผู้ใช้สิทธิ์ Editor หรือ Admin เท่านั้นที่สามารถบันทึกข้อมูลได้');
    }

    const nowMs = Date.now();
    const nowText = typeof window.formatDateTimeBE === 'function'
      ? window.formatDateTimeBE(new Date())
      : new Date().toLocaleDateString('th-TH', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    const uploadId = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 15);

    const payload = {
      ...data,
      isCustomUpload: true,
      savedAt: nowMs,
      uploadId: uploadId,
      uploadedBy: uploadedBy || 'แผนกจัดการงานก่อสร้างระบบส่งและสถานีไฟฟ้า กฟก.3'
    };
    // Keep dashboard_data lightweight whenever raw Excel is stored in Supabase Storage
    if (payload.excelStorageUrl) {
      delete payload.excelBase64;
    }
    delete payload._storageSource;
    delete payload.passcode;

    let supabaseSaved = false;
    let supabaseError = '';
    let serverSaved = false;

    // 1. Direct Save to Supabase Cloud (generous timeout for mobile 4G/5G networks)
    const sb = getSupabase();
    if (sb) {
      let hasCloudSession = true;
      if (typeof window.ensureCloudAuthSession === 'function') {
        const authRes = await window.ensureCloudAuthSession();
        hasCloudSession = Boolean(authRes.hasSession);
      }
      if (!hasCloudSession) {
        supabaseError = 'เซสชันเข้าสู่ระบบ Cloud หมดอายุหรือยังไม่ได้เข้าสู่ระบบ กรุณากดเข้าสู่ระบบใหม่อีกครั้ง';
      } else {
      try {
        const { error: upsertErr } = await withTimeout(
          sb.from(getTableName()).upsert({
            id: 'latest',
            file_name: payload.fileName || 'สถานะงานก่อสร้าง.xlsx',
            last_updated: payload.lastUpdated || nowText,
            saved_at: nowMs,
            saved_at_text: nowText,
            uploaded_by: payload.uploadedBy,
            data: payload
          }),
          10000
        );

        if (upsertErr) {
          supabaseError = (typeof window.formatCloudSaveErrorThai === 'function')
            ? window.formatCloudSaveErrorThai(upsertErr)
            : (upsertErr.message || String(upsertErr));
          console.warn('Supabase upsert error:', upsertErr.message || upsertErr);
        } else {
          supabaseSaved = true;
        }

        // Insert into history table only if latest upsert succeeded
        if (supabaseSaved) {
          const stats = {
            transmissionLines: (payload.transmissionLines || []).length,
            substations: (payload.substationsDetail || []).length,
            permits: (payload.permits || []).length
          };
          await withTimeout(
            sb.from(getHistoryTableName()).insert({
              id: uploadId,
              file_name: payload.fileName || 'สถานะงานก่อสร้าง.xlsx',
              last_updated: payload.lastUpdated || nowText,
              saved_at: nowMs,
              saved_at_text: nowText,
              uploaded_by: payload.uploadedBy,
              stats: stats
            }),
            4000
          );
        }
      } catch (sbErr) {
        if (!supabaseSaved) {
          supabaseError = (typeof window.formatCloudSaveErrorThai === 'function')
            ? window.formatCloudSaveErrorThai(sbErr)
            : (sbErr?.message || String(sbErr));
        }
        console.warn('Supabase save error or timeout:', sbErr?.message || sbErr);
      }
      }
    }

    // 2. Also sync to local server if running
    if (await isServerMode()) {
      try {
        const res = await postJson('/api/save-data', JSON.stringify(payload));
        if (rawFile && res.id) {
          try {
            await postJson(`/api/upload-excel?id=${encodeURIComponent(res.id)}`, rawFile, 'application/octet-stream');
          } catch (e) { /* ignore */ }
        }
        serverSaved = true;
      } catch (e) {
        console.warn('LAN server save error:', e);
      }
    }

    // 3. Cache in local storage
    payload._storageSource = supabaseSaved ? 'supabase' : (serverSaved ? 'server' : 'local');
    await saveToLocal(payload);

    // 4. Broadcast event to all other tabs and windows immediately
    if (typeof window !== 'undefined') {
      try {
        if (window.BroadcastChannel) {
          const bc = new BroadcastChannel('pea_dashboard_channel');
          bc.postMessage({
            type: 'DASHBOARD_DATA_UPDATED',
            id: uploadId,
            savedAt: nowMs,
            fileName: payload.fileName,
            uploadedBy: payload.uploadedBy
          });
          setTimeout(() => { try { bc.close(); } catch (e) {} }, 1500);
        }
      } catch (e) { /* ignore */ }

      try {
        localStorage.setItem('pea_dashboard_sync_event', JSON.stringify({
          id: uploadId,
          savedAt: nowMs,
          fileName: payload.fileName,
          uploadedBy: payload.uploadedBy,
          t: Date.now()
        }));
      } catch (e) { /* ignore */ }
    }

    return {
      success: true,
      supabaseSaved: supabaseSaved,
      supabaseError: supabaseError,
      serverSaved: serverSaved,
      id: uploadId,
      savedAt: nowMs
    };
  }

  /**
   * Load the dataset to display.
   * Priority:
   * 1. Supabase Cloud (authoritative source of truth with mobile-safe 8s timeout) for instant cross-device sync.
   * 2. LAN Central server (data/latest_data.json) if Supabase unavailable.
   * 3. Local Cache (IndexedDB / localStorage) for offline fallback.
   */
  async function loadLatestData() {
    // 1. Check Supabase Cloud FIRST so mobile never blocks on local files or gets trapped by clock-skewed local cache
    const sb = getSupabase();
    if (sb) {
      try {
        const { data: row, error: sbErr } = await withTimeout(
          sb.from(getTableName()).select('*').eq('id', 'latest').maybeSingle(),
          8000
        );

        if (sbErr) {
          console.warn('Supabase fetch note:', sbErr.message);
        } else if (row && row.data && isDataset(row.data)) {
          const cloudData = row.data;
          cloudData._storageSource = 'supabase';
          cloudData.savedAt = row.saved_at || cloudData.savedAt;
          cloudData.lastUpdated = row.last_updated || cloudData.lastUpdated;
          cloudData.fileName = row.file_name || cloudData.fileName;
          cloudData.isCustomUpload = true;

          saveToLocal(cloudData).catch(() => {});
          return cloudData;
        }
      } catch (err) {
        console.warn('Supabase load failed or timed out:', err);
      }
    }

    // 1b. Clean anonymous REST fallback in case browser localStorage held an expired/corrupt JWT
    const cfg = window.SUPABASE_CONFIG;
    if (cfg && cfg.url && cfg.anonKey) {
      try {
        const restUrl = `${cfg.url.replace(/\/$/, '')}/rest/v1/${getTableName()}?id=eq.latest&select=*`;
        const restRes = await withTimeout(
          fetch(restUrl, {
            cache: 'no-store',
            headers: {
              apikey: cfg.anonKey,
              Authorization: `Bearer ${cfg.anonKey}`
            }
          }),
          7000
        );
        if (restRes && restRes.ok) {
          const rows = await restRes.json();
          const row = Array.isArray(rows) ? rows[0] : null;
          if (row && row.data && isDataset(row.data)) {
            const cloudData = row.data;
            cloudData._storageSource = 'supabase';
            cloudData.savedAt = row.saved_at || cloudData.savedAt;
            cloudData.lastUpdated = row.last_updated || cloudData.lastUpdated;
            cloudData.fileName = row.file_name || cloudData.fileName;
            cloudData.isCustomUpload = true;

            saveToLocal(cloudData).catch(() => {});
            return cloudData;
          }
        }
      } catch (_) {}
    }

    let central = null;
    let local = null;

    try {
      central = await fetchJson('data/latest_data.json');
    } catch (e) {}

    try {
      local = await loadFromLocal();
    } catch (e) {}

    // 2. Fallback: Central file /data/latest_data.json
    if (isDataset(central)) {
      if (local && local._localOnly && (local.savedAt || 0) > (central.savedAt || 0)) {
        local._storageSource = 'local';
        return local;
      }
      central._storageSource = 'server';
      central.isCustomUpload = true;
      saveToLocal(central).catch(() => {});
      return central;
    }

    // 3. Fallback: Local Cache
    if (local) {
      local._storageSource = 'local';
      return local;
    }

    return null;
  }

  /**
   * Get metadata to detect new uploads
   */
  async function checkServerStatus(currentSavedAt) {
    // 1. Supabase status first (mobile-safe 5000ms timeout)
    const sb = getSupabase();
    if (sb) {
      try {
        const { data: row } = await withTimeout(
          sb.from(getTableName()).select('saved_at, file_name, last_updated, uploaded_by').eq('id', 'latest').maybeSingle(),
          5000
        );

        if (row && row.saved_at && (!currentSavedAt || Number(row.saved_at) !== Number(currentSavedAt))) {
          return {
            hasCustomData: true,
            savedAt: row.saved_at,
            fileName: row.file_name,
            lastUpdated: row.last_updated,
            uploadedBy: row.uploaded_by,
            source: 'supabase'
          };
        }
      } catch (e) { /* ignore */ }
    }

    // 2. Fallback: Fast LAN Central Server check via metadata.json
    const meta = await fetchJson('data/metadata.json');
    if (meta && meta.savedAt && (!currentSavedAt || meta.savedAt > currentSavedAt + 500)) {
      return { ...meta, hasCustomData: true, source: 'server' };
    }

    return null;
  }

  /**
   * Get current server / cloud status
   */
  async function getStatus() {
    const sb = getSupabase();
    if (sb) {
      try {
        const { data: row } = await sb
          .from(getTableName())
          .select('saved_at, file_name, last_updated, uploaded_by')
          .eq('id', 'latest')
          .maybeSingle();

        if (row && row.saved_at) {
          return {
            hasCustomData: true,
            id: 'latest',
            savedAt: row.saved_at,
            fileName: row.file_name,
            lastUpdated: row.last_updated,
            uploadedBy: row.uploaded_by,
            source: 'supabase'
          };
        }
      } catch (e) { /* ignore */ }
    }
    const meta = await fetchJson('data/metadata.json');
    if (meta) return meta;
    const local = await loadFromLocal();
    if (local) return { hasCustomData: true, id: local.uploadId || 'latest', ...local };
    return null;
  }

  function isSupabaseConfigured() {
    return !!(window.SUPABASE_CONFIG && window.SUPABASE_CONFIG.url && window.SUPABASE_CONFIG.anonKey);
  }

  /**
   * Get upload history list
   */
  async function getHistory() {
    // 1. Check Supabase
    const sb = getSupabase();
    if (sb) {
      try {
        const { data: rows, error } = await sb
          .from(getHistoryTableName())
          .select('*')
          .order('saved_at', { ascending: false })
          .limit(30);

        if (Array.isArray(rows) && rows.length > 0) {
          return rows.map(r => ({
            id: r.id,
            fileName: r.file_name,
            lastUpdated: r.last_updated,
            savedAt: r.saved_at,
            savedAtText: r.saved_at_text,
            uploadedBy: r.uploaded_by,
            stats: r.stats
          }));
        }
      } catch (e) { /* ignore */ }
    }

    // 2. Fallback to data/upload_history.json
    const list = await fetchJson('data/upload_history.json');
    return Array.isArray(list) ? list : [];
  }

  async function loadHistorySnapshot(id) {
    const snap = await fetchJson(`data/history/${encodeURIComponent(id)}.json`);
    return isDataset(snap) ? snap : null;
  }

  function historyExcelUrl(id) {
    return `data/history/${encodeURIComponent(id)}.xlsx`;
  }

  function latestExcelUrl() {
    return 'data/latest_uploaded.xlsx';
  }

  async function restoreHistory(id) {
    const snap = await loadHistorySnapshot(id);
    if (snap) {
      const sb = getSupabase();
      if (sb) {
        try {
          const nowMs = Date.now();
          const nowText = typeof window.formatDateTimeBE === 'function'
            ? window.formatDateTimeBE(new Date())
            : new Date().toLocaleDateString('th-TH', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
          await sb
            .from(getTableName())
            .upsert({
              id: 'latest',
              file_name: snap.fileName || 'สถานะงานก่อสร้าง.xlsx',
              last_updated: snap.lastUpdated || nowText,
              saved_at: nowMs,
              saved_at_text: nowText,
              uploaded_by: snap.uploadedBy || 'แผนกจัดการงานก่อสร้างระบบส่งและสถานีไฟฟ้า กฟก.3',
              data: snap
            });
        } catch (e) { /* ignore */ }
      }
    }
    if (await isServerMode()) {
      return postJson(`/api/restore?id=${encodeURIComponent(id)}`);
    }
    return { success: true };
  }

  async function publish() {
    return { success: true, message: 'ข้อมูลซิงค์กับระบบคลาวด์ Supabase เรียบร้อยแล้ว' };
  }

  async function clearLatestData() {
    await clearLocal();
    const sb = getSupabase();
    if (sb) {
      try {
        await sb.from(getTableName()).delete().eq('id', 'latest');
      } catch (e) { /* ignore */ }
    }
    if (await isServerMode()) {
      try { await postJson('/api/reset'); } catch (e) { /* ignore */ }
    }
    return true;
  }

  /**
   * Subscribe to live Realtime updates from Supabase Cloud
   */
  function subscribeRealtime(onUpdateCallback) {
    const sb = getSupabase();
    if (!sb) return null;

    try {
      if (realtimeChannel) {
        try { sb.removeChannel(realtimeChannel); } catch (e) { /* ignore */ }
      }

      realtimeChannel = sb
        .channel('dashboard_realtime_channel')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: getTableName(), filter: 'id=eq.latest' },
          (payload) => {
            if (payload.new && payload.new.id && payload.new.id !== 'latest') return;
            console.log('⚡ [Supabase Realtime] Event:', payload);
            if (payload.new && payload.new.data) {
              if (onUpdateCallback) onUpdateCallback(payload.new);
            }
          }
        )
        .subscribe((status) => {
          console.log('⚡ [Supabase Realtime] Status:', status);
        });

      return realtimeChannel;
    } catch (e) {
      console.warn('Realtime subscription error:', e);
      return null;
    }
  }

  function savePreferences(prefs) {
    try {
      const updated = { ...(loadPreferences() || {}), ...prefs };
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(updated));
    } catch (e) { /* ignore */ }
  }

  function loadPreferences() {
    try {
      const raw = localStorage.getItem(PREFS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  return {
    saveLatestData,
    uploadExcelToStorage,
    loadLatestData,
    clearLatestData,
    clearLocal,
    checkServerStatus,
    getStatus,
    getHistory,
    loadHistorySnapshot,
    historyExcelUrl,
    latestExcelUrl,
    restoreHistory,
    publish,
    subscribeRealtime,
    isSupabaseConfigured,
    savePreferences,
    loadPreferences,
    getSupabase,
    isServerMode,
    getServerInfo
  };
})();
