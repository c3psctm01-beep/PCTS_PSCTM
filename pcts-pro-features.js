/**
 * ==============================================================================
 * PCTS v8.37 — Pro Operational & Executive Features Engine
 *  - Feature 2: Direct Web Permit Management (CRUD + SLA Tracker + Attachments)
 *  - Feature 4: Weekly Executive Digest -> LINE Broadcast (via Secure line-proxy)
 *  - Feature 6: Audit Log / Change Timeline (Cloud Supabase + Local + CSV Export)
 *  - Feature 7: Visual Progress Replay Slideshow & Before/After Compare Slider
 * ==============================================================================
 */

(function () {
  'use strict';

  const AUDIT_ROW_ID = 'pcts_audit_log_v1';
  const AUDIT_LOCAL_KEY = 'pcts_audit_log_cache_v1';
  const MAX_AUDIT_ENTRIES = 300;
  const PERMIT_BUCKET = 'project-images';

  function escHtml(str) {
    if (typeof window.escapeHtml === 'function') return window.escapeHtml(str);
    return String(str ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function safeUrl(url) {
    if (typeof window.sanitizeUrl === 'function') return window.sanitizeUrl(url);
    const s = String(url || '').trim();
    if (!s) return '';
    if (/^(https?:|data:image\/|blob:|\/|\.)/i.test(s)) return s;
    return '';
  }

  function isEditorOrAdmin() {
    const r = String(window.currentRole || window.authenticatedRole || 'viewer').toLowerCase();
    return r === 'admin' || r === 'editor';
  }

  function getActorInfo() {
    const info = (typeof window.getCurrentUserInfo === 'function') ? (window.getCurrentUserInfo() || {}) : {};
    return {
      name: info.name || window.currentUserName || (isEditorOrAdmin() ? 'ผู้ปฏิบัติงาน ผจส.กรย.(ก3)' : 'ผู้ใช้งาน'),
      email: info.email || window.currentUserEmail || '',
      empId: info.employee_id || window.currentUserEmpId || '',
      role: String(window.currentRole || window.authenticatedRole || 'viewer').toLowerCase()
    };
  }

  function getSupabaseClient() {
    if (window.db && typeof window.db.from === 'function') return window.db;
    if (window.DashboardStorage && typeof window.DashboardStorage.getSupabase === 'function') {
      return window.DashboardStorage.getSupabase();
    }
    return null;
  }

  function toast(msg, type = 'success') {
    if (typeof window.Toastify === 'function') {
      const bg = type === 'error'
        ? 'linear-gradient(135deg,#ef4444,#dc2626)'
        : (type === 'warning'
          ? 'linear-gradient(135deg,#f59e0b,#d97706)'
          : 'linear-gradient(135deg,#6b21a8,#742C81)');
      window.Toastify({
        text: msg,
        duration: 3200,
        gravity: 'top',
        position: 'right',
        style: {
          background: bg,
          borderRadius: '10px',
          fontFamily: "'Prompt','Sarabun',sans-serif",
          fontSize: '13px',
          fontWeight: '600'
        }
      }).showToast();
    }
  }

  function fmtDateBE(val) {
    if (!val) return '-';
    if (typeof window.formatDateBE === 'function') return window.formatDateBE(val);
    const d = new Date(val);
    if (isNaN(d.getTime())) return String(val);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear() + 543}`;
  }

  function fmtDateTimeBE(val) {
    const d = val ? new Date(val) : new Date();
    if (typeof window.formatDateTimeBE === 'function') return window.formatDateTimeBE(d);
    if (isNaN(d.getTime())) return String(val || '-');
    return `${fmtDateBE(d)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  // ============================================================================
  // FEATURE 6: AUDIT LOG / CHANGE TIMELINE (window.PCTSAuditLog)
  // ============================================================================
  const MODULE_META = {
    project: { label: 'โครงการ / WBS', icon: 'fa-solid fa-diagram-project', cls: 'mod-project' },
    permit:  { label: 'งานขออนุญาต',   icon: 'fa-solid fa-file-circle-check', cls: 'mod-permit' },
    clsd:    { label: 'ปิดงาน SAP',    icon: 'fa-solid fa-clipboard-check', cls: 'mod-clsd' },
    excel:   { label: 'อัปโหลด Excel', icon: 'fa-solid fa-file-excel', cls: 'mod-excel' },
    line:    { label: 'แจ้งเตือน LINE', icon: 'fa-brands fa-line', cls: 'mod-line' }
  };

  let auditEntries = [];
  let auditLoadedFromCloud = false;
  let auditActiveModule = 'all';

  function loadLocalAudit() {
    try {
      const raw = localStorage.getItem(AUDIT_LOCAL_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveLocalAudit(arr) {
    try {
      localStorage.setItem(AUDIT_LOCAL_KEY, JSON.stringify((arr || []).slice(0, MAX_AUDIT_ENTRIES)));
    } catch (_) { }
  }

  const PCTSAuditLog = {
    async load(force = false) {
      if (!force && auditLoadedFromCloud && auditEntries.length > 0) return auditEntries;
      const localList = loadLocalAudit();
      if (localList.length > auditEntries.length) auditEntries = localList;

      const sb = getSupabaseClient();
      if (sb && isEditorOrAdmin()) {
        try {
          const { data: row, error } = await sb
            .from('dashboard_data')
            .select('data')
            .eq('id', AUDIT_ROW_ID)
            .maybeSingle();
          if (!error && row && row.data && Array.isArray(row.data.entries)) {
            const merged = new Map();
            [...row.data.entries, ...localList].forEach(it => {
              if (it && it.id) merged.set(it.id, it);
            });
            auditEntries = Array.from(merged.values())
              .sort((a, b) => (b.tsMs || 0) - (a.tsMs || 0))
              .slice(0, MAX_AUDIT_ENTRIES);
            saveLocalAudit(auditEntries);
            auditLoadedFromCloud = true;
          }
        } catch (err) {
          console.warn('[AuditLog] Cloud load note:', err?.message || err);
        }
      }
      return auditEntries;
    },

    async record(payload) {
      if (!payload || !payload.targetName) return;
      const actor = getActorInfo();
      const now = new Date();
      const entry = {
        id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        tsMs: now.getTime(),
        iso: now.toISOString(),
        timeText: fmtDateTimeBE(now),
        module: MODULE_META[payload.module] ? payload.module : 'project',
        action: String(payload.action || 'update'),
        targetName: String(payload.targetName).trim(),
        summary: String(payload.summary || '').trim(),
        beforeVal: payload.beforeVal !== undefined && payload.beforeVal !== null && String(payload.beforeVal) !== '' ? String(payload.beforeVal) : '',
        afterVal: payload.afterVal !== undefined && payload.afterVal !== null && String(payload.afterVal) !== '' ? String(payload.afterVal) : '',
        actorName: actor.name,
        actorEmail: actor.email,
        actorEmpId: actor.empId,
        actorRole: actor.role
      };

      const cur = loadLocalAudit();
      auditEntries = [entry, ...cur.filter(x => x && x.id !== entry.id)].slice(0, MAX_AUDIT_ENTRIES);
      saveLocalAudit(auditEntries);

      // Persist to Supabase dashboard_data row pcts_audit_log_v1 (only when active Cloud Auth session exists)
      const sb = getSupabaseClient();
      let hasCloudSession = true;
      if (typeof window.ensureCloudAuthSession === 'function') {
        const authRes = await window.ensureCloudAuthSession();
        hasCloudSession = Boolean(authRes.hasSession);
      }
      if (sb && isEditorOrAdmin() && hasCloudSession) {
        try {
          const { data: existing } = await sb.from('dashboard_data').select('data').eq('id', AUDIT_ROW_ID).maybeSingle();
          const cloudPrev = (existing && existing.data && Array.isArray(existing.data.entries)) ? existing.data.entries : [];
          const merged = [entry, ...cloudPrev.filter(x => x && x.id !== entry.id)].slice(0, MAX_AUDIT_ENTRIES);
          auditEntries = merged;
          saveLocalAudit(merged);
          await sb.from('dashboard_data').upsert({
            id: AUDIT_ROW_ID,
            file_name: 'PCTS Audit Log',
            last_updated: entry.timeText,
            saved_at: entry.tsMs,
            saved_at_text: entry.timeText,
            uploaded_by: actor.name,
            data: { version: 1, entries: merged }
          });
        } catch (err) {
          console.warn('[AuditLog] Cloud sync skipped:', err?.message || err);
        }
      }
    },

    getRecentEntries(days = 7) {
      const cutoff = Date.now() - days * 86400000;
      const list = auditEntries.length ? auditEntries : loadLocalAudit();
      return list.filter(e => e && (e.tsMs || 0) >= cutoff);
    },

    ensureModal() {
      let backdrop = document.getElementById('pctsAuditLogModal');
      if (backdrop) return backdrop;

      backdrop = document.createElement('div');
      backdrop.id = 'pctsAuditLogModal';
      backdrop.className = 'pcts-pro-backdrop';
      backdrop.innerHTML = `
        <div class="pcts-pro-dialog wide" onclick="event.stopPropagation()">
          <div class="pcts-pro-hdr">
            <div class="pcts-pro-hdr-title">
              <i class="fa-solid fa-clock-rotate-left" style="font-size:20px;"></i>
              <div>
                <h3>ประวัติการแก้ไขข้อมูลระบบ (Audit Log &amp; Change Timeline)</h3>
                <p>บันทึกการอัปเดตโครงการ WBS, งานขออนุญาต, สถานะ CLSD SAP, อัปโหลด Excel และแจ้งเตือน LINE</p>
              </div>
            </div>
            <button type="button" class="pcts-pro-close" onclick="window.PCTSAuditLog.closeModal()">&times;</button>
          </div>
          <div class="pcts-pro-body">
            <div class="audit-toolbar">
              <div class="audit-filter-pills" id="auditModulePills">
                <button type="button" class="audit-pill active" data-mod="all">ทั้งหมด</button>
                <button type="button" class="audit-pill" data-mod="project">โครงการ / WBS</button>
                <button type="button" class="audit-pill" data-mod="permit">งานขออนุญาต</button>
                <button type="button" class="audit-pill" data-mod="clsd">ปิดงาน SAP</button>
                <button type="button" class="audit-pill" data-mod="excel">อัปโหลด Excel</button>
                <button type="button" class="audit-pill" data-mod="line">แจ้งเตือน LINE</button>
              </div>
              <input type="search" id="auditSearchInput" name="pcts_audit_search" autocomplete="off" spellcheck="false" data-lpignore="true" readonly onfocus="this.removeAttribute('readonly')" placeholder="ค้นหาชื่อโครงการ, ผู้แก้ไข..." style="padding:6px 11px;border:1px solid #cbd5e1;border-radius:9px;font-size:12.5px;min-width:200px;font-family:inherit;">
            </div>
            <div id="auditTimelineContainer" class="audit-timeline"></div>
          </div>
          <div class="pcts-pro-ftr">
            <span id="auditCountLabel" style="font-size:12px;color:#64748b;">0 รายการ</span>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="pcts-pro-btn pcts-pro-btn-secondary" onclick="window.PCTSAuditLog.refreshModal()">
                <i class="fa-solid fa-rotate"></i> รีเฟรช
              </button>
              <button type="button" class="pcts-pro-btn pcts-pro-btn-primary" onclick="window.PCTSAuditLog.exportCsv()">
                <i class="fa-solid fa-file-csv"></i> ส่งออก CSV
              </button>
              <button type="button" class="pcts-pro-btn pcts-pro-btn-secondary" onclick="window.PCTSAuditLog.closeModal()">ปิด</button>
            </div>
          </div>
        </div>
      `;
      backdrop.addEventListener('click', () => this.closeModal());
      document.body.appendChild(backdrop);

      backdrop.querySelectorAll('#auditModulePills .audit-pill').forEach(btn => {
        btn.addEventListener('click', () => {
          backdrop.querySelectorAll('#auditModulePills .audit-pill').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          auditActiveModule = btn.getAttribute('data-mod') || 'all';
          this.renderList();
        });
      });
      const searchEl = backdrop.querySelector('#auditSearchInput');
      if (searchEl) searchEl.addEventListener('input', () => this.renderList());
      return backdrop;
    },

    renderList() {
      const container = document.getElementById('auditTimelineContainer');
      const countEl = document.getElementById('auditCountLabel');
      const searchEl = document.getElementById('auditSearchInput');
      if (!container) return;

      const q = (searchEl ? searchEl.value : '').trim().toLowerCase();
      const filtered = (auditEntries || []).filter(it => {
        if (!it) return false;
        if (auditActiveModule !== 'all' && it.module !== auditActiveModule) return false;
        if (!q) return true;
        const hay = `${it.targetName} ${it.summary} ${it.actorName} ${it.actorEmail} ${it.beforeVal} ${it.afterVal}`.toLowerCase();
        return hay.includes(q);
      });

      if (countEl) countEl.textContent = `แสดง ${filtered.length} จากทั้งหมด ${auditEntries.length} รายการ`;

      if (filtered.length === 0) {
        container.innerHTML = `
          <div style="text-align:center;padding:38px 16px;color:#94a3b8;">
            <i class="fa-solid fa-clock-rotate-left" style="font-size:32px;opacity:0.4;margin-bottom:8px;display:block;"></i>
            ยังไม่มีประวัติการแก้ไขในหมวดนี้ — ระบบจะบันทึกอัตโนมัติทุกครั้งที่มีการอัปเดตข้อมูล
          </div>
        `;
        return;
      }

      container.innerHTML = filtered.map(it => {
        const meta = MODULE_META[it.module] || MODULE_META.project;
        const diffHtml = (it.beforeVal || it.afterVal) ? `
          <div class="audit-diff-row">
            ${it.beforeVal ? `<span class="audit-diff-before">${escHtml(it.beforeVal)}</span>` : ''}
            ${it.beforeVal && it.afterVal ? `<i class="fa-solid fa-arrow-right" style="font-size:10px;color:#94a3b8;"></i>` : ''}
            ${it.afterVal ? `<span class="audit-diff-after">${escHtml(it.afterVal)}</span>` : ''}
          </div>
        ` : '';

        return `
          <div class="audit-item ${meta.cls}">
            <div class="audit-item-icon"><i class="${meta.icon}"></i></div>
            <div class="audit-item-body">
              <div class="audit-item-top">
                <span class="audit-item-target">${escHtml(it.targetName)}</span>
                <span class="audit-item-time"><i class="fa-regular fa-clock"></i> ${escHtml(it.timeText || fmtDateTimeBE(it.iso))}</span>
              </div>
              <div class="audit-item-summary">${escHtml(it.summary || '-')}</div>
              ${diffHtml}
              <div class="audit-item-actor">
                <span><i class="fa-solid fa-user-pen"></i> ${escHtml(it.actorName || '-')}</span>
                ${it.actorEmail ? `<span>(${escHtml(it.actorEmail)})</span>` : ''}
                <span style="padding:1px 7px;border-radius:999px;background:rgba(116,44,129,0.09);color:#742C81;font-weight:700;">${escHtml(meta.label)}</span>
              </div>
            </div>
          </div>
        `;
      }).join('');
    },

    async openModal() {
      if (!isEditorOrAdmin()) {
        toast('เฉพาะสิทธิ์ Editor และ Admin เท่านั้นที่สามารถดูประวัติการแก้ไขได้', 'warning');
        return;
      }
      const backdrop = this.ensureModal();
      backdrop.classList.add('open');
      const container = document.getElementById('auditTimelineContainer');
      if (container) container.innerHTML = '<div style="text-align:center;padding:30px;color:#64748b;"><i class="fa-solid fa-spinner fa-spin"></i> กำลังโหลดประวัติการแก้ไข...</div>';
      await this.load(true);
      this.renderList();
    },

    async refreshModal() {
      await this.load(true);
      this.renderList();
      toast('อัปเดตประวัติการแก้ไขล่าสุดแล้ว');
    },

    closeModal() {
      document.getElementById('pctsAuditLogModal')?.classList.remove('open');
    },

    exportCsv() {
      const list = auditEntries || [];
      if (!list.length) {
        toast('ยังไม่มีข้อมูลประวัติการแก้ไขสำหรับส่งออก', 'warning');
        return;
      }
      const escCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const headers = ['วันเวลา (พ.ศ.)', 'หมวดหมู่', 'การดำเนินการ', 'เป้าหมาย/โครงการ', 'รายละเอียด', 'ค่าเดิม', 'ค่าใหม่', 'ผู้บันทึก', 'อีเมล'];
      const rows = list.map(it => [
        it.timeText || fmtDateTimeBE(it.iso),
        (MODULE_META[it.module] || {}).label || it.module,
        it.action,
        it.targetName,
        it.summary,
        it.beforeVal || '',
        it.afterVal || '',
        it.actorName || '',
        it.actorEmail || ''
      ].map(escCsv).join(','));
      const csv = '\uFEFF' + [headers.map(escCsv).join(','), ...rows].join('\r\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `PCTS_Audit_Log_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('ส่งออกไฟล์ CSV ประวัติการแก้ไขเรียบร้อยแล้ว');
    }
  };

  // ============================================================================
  // FEATURE 2: PERMITS DIRECT WEB CRUD + SLA TRACKER (window.PCTSPermitManager)
  // ============================================================================
  let editingPermitIndex = -1;

  const PCTSPermitManager = {
    computeSLA(item) {
      if (!item || item.statusGroup === 'approved' || !item.submittedDate) return null;
      const start = new Date(item.submittedDate);
      if (isNaN(start.getTime())) return null;
      const now = new Date();
      const days = Math.max(0, Math.floor((now.getTime() - start.getTime()) / 86400000));
      let tone = 'sla-ok';
      let label = `รอผล ${days} วัน`;
      if (days > 45) {
        tone = 'sla-overdue';
        label = `เกิน SLA ${days} วัน`;
      } else if (days >= 30) {
        tone = 'sla-warn';
        label = `รอผล ${days} วัน (ใกล้ครบ SLA)`;
      }
      return { days, tone, label, submittedBE: fmtDateBE(item.submittedDate) };
    },

    renderMetaRowHtml(item, rawIndex) {
      const sla = this.computeSLA(item);
      const parts = [];
      if (sla) {
        parts.push(`<span class="permit-sla-pill ${sla.tone}" title="ยื่นขออนุญาตเมื่อ ${escHtml(sla.submittedBE)}"><i class="fa-regular fa-hourglass-half"></i> ${escHtml(sla.label)}</span>`);
      }
      if (item.docNumber) {
        parts.push(`<span class="permit-sla-pill sla-ok" title="เลขที่หนังสือราชการ"><i class="fa-regular fa-file-lines"></i> ${escHtml(item.docNumber)}</span>`);
      }
      const docUrl = safeUrl(item.attachmentUrl);
      if (docUrl) {
        parts.push(`<a class="permit-doc-link" href="${escHtml(docUrl)}" target="_blank" rel="noopener noreferrer" title="เปิดเอกสารหนังสืออนุญาต: ${escHtml(item.attachmentName || 'ไฟล์แนบ')}"><i class="fa-solid fa-paperclip"></i> ${escHtml(item.attachmentName || 'ดูหนังสืออนุญาต')}</a>`);
      }
      if (isEditorOrAdmin() && typeof rawIndex === 'number' && rawIndex >= 0) {
        parts.push(`<button type="button" class="permit-row-edit-btn" onclick="window.PCTSPermitManager.openEditModal(${rawIndex})" title="แก้ไขสถานะ / แนบเอกสาร / ตั้งวันที่ยื่น SLA"><i class="fa-solid fa-pen-to-square"></i> แก้ไข</button>`);
      }
      return parts.length ? `<div class="permit-meta-badges">${parts.join('')}</div>` : '';
    },

    ensureModal() {
      let backdrop = document.getElementById('pctsPermitEditorModal');
      if (backdrop) return backdrop;

      backdrop = document.createElement('div');
      backdrop.id = 'pctsPermitEditorModal';
      backdrop.className = 'pcts-pro-backdrop';
      backdrop.innerHTML = `
        <div class="pcts-pro-dialog" onclick="event.stopPropagation()">
          <div class="pcts-pro-hdr">
            <div class="pcts-pro-hdr-title">
              <i class="fa-solid fa-file-circle-check" style="font-size:20px;"></i>
              <div>
                <h3 id="permitModalHeading">เพิ่มรายการงานขออนุญาตก่อสร้าง</h3>
                <p>บันทึกตรงขึ้น Supabase Cloud อัปเดตแดชบอร์ดทุกเครื่องทันทีโดยไม่ต้องแก้ไฟล์ Excel</p>
              </div>
            </div>
            <button type="button" class="pcts-pro-close" onclick="window.PCTSPermitManager.closeModal()">&times;</button>
          </div>
          <form id="pctsPermitEditorForm" style="display:flex;flex-direction:column;min-height:0;flex:1;">
            <div class="pcts-pro-body">
              <div class="pcts-pro-grid-2">
                <div class="pcts-pro-field">
                  <label for="pmWorkType">ประเภทงาน *</label>
                  <select id="pmWorkType" required>
                    <option value="สถานีไฟฟ้า">สถานีไฟฟ้า</option>
                    <option value="สายส่ง 115 kV">สายส่ง 115 kV</option>
                  </select>
                </div>
                <div class="pcts-pro-field">
                  <label for="pmStatusGroup">สถานะการขออนุญาต *</label>
                  <select id="pmStatusGroup" required>
                    <option value="pending">อยู่ระหว่างพิจารณา</option>
                    <option value="revising">แก้ไขปรับแบบ</option>
                    <option value="approved">ได้รับอนุญาตแล้ว</option>
                  </select>
                </div>
              </div>

              <div class="pcts-pro-field">
                <label for="pmProjectName">รายชื่องานก่อสร้าง / โครงการ *</label>
                <input type="text" id="pmProjectName" required placeholder="เช่น งานก่อสร้างสถานีไฟฟ้าสมุทรสาคร 18 หรือ สายส่ง 115 kV...">
              </div>

              <div class="pcts-pro-grid-2">
                <div class="pcts-pro-field">
                  <label for="pmPermitDetail">รายละเอียดงานที่ขออนุญาต *</label>
                  <input type="text" id="pmPermitDetail" required placeholder="เช่น แจ้งก่อสร้างสถานี, ขอปักเสาพาดสาย, ขอดันท่อลอด">
                </div>
                <div class="pcts-pro-field">
                  <label for="pmAuthority">หน่วยงานเจ้าของพื้นที่ *</label>
                  <input type="text" id="pmAuthority" list="pmAuthorityDatalist" required placeholder="เช่น แขวงทางหลวง..., เทศบาล...">
                  <datalist id="pmAuthorityDatalist"></datalist>
                </div>
              </div>

              <div class="pcts-pro-grid-2">
                <div class="pcts-pro-field">
                  <label for="pmSubmittedDate">วันที่ยื่นขออนุญาต (ใช้คำนวณ SLA รอผล)</label>
                  <input type="date" id="pmSubmittedDate">
                </div>
                <div class="pcts-pro-field">
                  <label for="pmDocNumber">เลขที่หนังสือราชการ (ถ้ามี)</label>
                  <input type="text" id="pmDocNumber" placeholder="เช่น คค 06143/59/2302">
                </div>
              </div>

              <div class="pcts-pro-field">
                <label for="pmStatusText">รายละเอียดความคืบหน้า / หมายเหตุสถานะ *</label>
                <textarea id="pmStatusText" rows="3" required placeholder="ระบุรายละเอียดสถานะ เลขที่หนังสือ วันที่ได้รับอนุญาต หรือประเด็นที่ต้องแก้ไข..."></textarea>
              </div>

              <div class="pcts-pro-field" style="margin-bottom:4px;">
                <label for="pmAttachmentFile">แนบเอกสารหนังสืออนุญาต / แบบผัง (PDF หรือรูปภาพ ไม่เกิน 15 MB)</label>
                <input type="file" id="pmAttachmentFile" accept=".pdf,image/*" style="padding:7px;">
                <div id="pmCurrentAttachmentBox" style="font-size:11.5px;color:#64748b;margin-top:4px;"></div>
              </div>
            </div>
            <div class="pcts-pro-ftr">
              <div>
                <button type="button" id="btnDeletePermitWeb" class="pcts-pro-btn pcts-pro-btn-danger" style="display:none;" onclick="window.PCTSPermitManager.deleteCurrent()">
                  <i class="fa-solid fa-trash-can"></i> ลบรายการ
                </button>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="pcts-pro-btn pcts-pro-btn-secondary" onclick="window.PCTSPermitManager.closeModal()">ยกเลิก</button>
                <button type="submit" id="btnSavePermitWeb" class="pcts-pro-btn pcts-pro-btn-primary">
                  <i class="fa-solid fa-floppy-disk"></i> บันทึกขึ้น Cloud
                </button>
              </div>
            </div>
          </form>
        </div>
      `;
      backdrop.addEventListener('click', () => this.closeModal());
      document.body.appendChild(backdrop);

      backdrop.querySelector('#pctsPermitEditorForm').addEventListener('submit', (e) => {
        e.preventDefault();
        this.saveFromModal();
      });
      return backdrop;
    },

    populateAuthorityDatalist() {
      const dl = document.getElementById('pmAuthorityDatalist');
      if (!dl || !window.appState || !window.appState.data) return;
      const set = new Set((window.appState.data.permits || []).map(p => p && p.authority).filter(Boolean));
      dl.innerHTML = Array.from(set).sort().map(a => `<option value="${escHtml(a)}"></option>`).join('');
    },

    openAddModal() {
      if (!isEditorOrAdmin()) {
        toast('เฉพาะสิทธิ์ Editor หรือ Admin เท่านั้นที่สามารถเพิ่มงานขออนุญาตได้', 'warning');
        return;
      }
      editingPermitIndex = -1;
      const backdrop = this.ensureModal();
      this.populateAuthorityDatalist();
      document.getElementById('permitModalHeading').textContent = 'เพิ่มรายการงานขออนุญาตก่อสร้างใหม่';
      document.getElementById('pmWorkType').value = 'สถานีไฟฟ้า';
      document.getElementById('pmStatusGroup').value = 'pending';
      document.getElementById('pmProjectName').value = '';
      document.getElementById('pmPermitDetail').value = '';
      document.getElementById('pmAuthority').value = '';
      document.getElementById('pmSubmittedDate').value = new Date().toLocaleDateString('en-CA');
      document.getElementById('pmDocNumber').value = '';
      document.getElementById('pmStatusText').value = '';
      document.getElementById('pmAttachmentFile').value = '';
      document.getElementById('pmCurrentAttachmentBox').innerHTML = '';
      document.getElementById('btnDeletePermitWeb').style.display = 'none';
      backdrop.classList.add('open');
    },

    openEditModal(rawIndex) {
      if (!isEditorOrAdmin()) {
        toast('เฉพาะสิทธิ์ Editor หรือ Admin เท่านั้นที่สามารถแก้ไขงานขออนุญาตได้', 'warning');
        return;
      }
      const list = window.appState?.data?.permits;
      if (!Array.isArray(list) || !list[rawIndex]) return;
      const item = list[rawIndex];
      editingPermitIndex = rawIndex;

      const backdrop = this.ensureModal();
      this.populateAuthorityDatalist();
      document.getElementById('permitModalHeading').textContent = `แก้ไขงานขออนุญาต ลำดับที่ ${item.no || (rawIndex + 1)}`;
      document.getElementById('pmWorkType').value = String(item.workType || '').includes('สายส่ง') ? 'สายส่ง 115 kV' : 'สถานีไฟฟ้า';
      document.getElementById('pmStatusGroup').value = item.statusGroup || 'pending';
      document.getElementById('pmProjectName').value = item.projectName || '';
      document.getElementById('pmPermitDetail').value = item.permitDetail || '';
      document.getElementById('pmAuthority').value = item.authority || '';
      document.getElementById('pmSubmittedDate').value = item.submittedDate || '';
      document.getElementById('pmDocNumber').value = item.docNumber || '';
      document.getElementById('pmStatusText').value = item.statusText || '';
      document.getElementById('pmAttachmentFile').value = '';

      const attBox = document.getElementById('pmCurrentAttachmentBox');
      const attUrl = safeUrl(item.attachmentUrl);
      if (attUrl) {
        attBox.innerHTML = `ไฟล์แนบปัจจุบัน: <a href="${escHtml(attUrl)}" target="_blank" rel="noopener noreferrer" style="color:#742C81;font-weight:600;">${escHtml(item.attachmentName || 'เปิดเอกสารแนบ')}</a>`;
      } else {
        attBox.innerHTML = 'ยังไม่มีเอกสารแนบ';
      }
      document.getElementById('btnDeletePermitWeb').style.display = 'inline-flex';
      backdrop.classList.add('open');
    },

    closeModal() {
      document.getElementById('pctsPermitEditorModal')?.classList.remove('open');
    },

    async uploadAttachment(file) {
      if (!file) return null;
      if (file.size > 15 * 1024 * 1024) {
        throw new Error('ขนาดไฟล์เกิน 15 MB กรุณาย่อขนาดไฟล์ก่อนอัปโหลด');
      }
      const sb = getSupabaseClient();
      if (!sb || !sb.storage) {
        throw new Error('ไม่พบการเชื่อมต่อ Supabase Storage');
      }
      const ext = (file.name.split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `permits/${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
      const { error } = await sb.storage.from(PERMIT_BUCKET).upload(path, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type || (ext === 'pdf' ? 'application/pdf' : 'application/octet-stream')
      });
      if (error) throw error;
      const { data: pub } = sb.storage.from(PERMIT_BUCKET).getPublicUrl(path);
      return { url: pub?.publicUrl || '', name: file.name };
    },

    async saveFromModal() {
      if (!isEditorOrAdmin()) return;
      const d = window.appState?.data;
      if (!d) return;
      if (!Array.isArray(d.permits)) d.permits = [];

      const saveBtn = document.getElementById('btnSavePermitWeb');
      const origHtml = saveBtn.innerHTML;
      saveBtn.disabled = true;
      saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังบันทึก...';

      try {
        const statusGroup = document.getElementById('pmStatusGroup').value;
        const statusLabelMap = {
          approved: 'ได้รับอนุญาตแล้ว',
          pending: 'อยู่ระหว่างพิจารณา',
          revising: 'แก้ไขปรับแบบ'
        };
        const prevItem = editingPermitIndex >= 0 ? d.permits[editingPermitIndex] : null;
        let attachmentUrl = prevItem ? (prevItem.attachmentUrl || '') : '';
        let attachmentName = prevItem ? (prevItem.attachmentName || '') : '';

        const fileInput = document.getElementById('pmAttachmentFile');
        if (fileInput && fileInput.files && fileInput.files[0]) {
          const uploaded = await this.uploadAttachment(fileInput.files[0]);
          if (uploaded && uploaded.url) {
            attachmentUrl = uploaded.url;
            attachmentName = uploaded.name;
          }
        }

        const nextItem = {
          no: prevItem ? prevItem.no : (d.permits.length + 1),
          workType: document.getElementById('pmWorkType').value,
          projectName: document.getElementById('pmProjectName').value.trim(),
          permitDetail: document.getElementById('pmPermitDetail').value.trim(),
          authority: document.getElementById('pmAuthority').value.trim(),
          statusGroup,
          statusLabel: statusLabelMap[statusGroup] || 'อยู่ระหว่างพิจารณา',
          statusText: document.getElementById('pmStatusText').value.trim(),
          submittedDate: document.getElementById('pmSubmittedDate').value || '',
          docNumber: document.getElementById('pmDocNumber').value.trim(),
          attachmentUrl,
          attachmentName,
          updatedAt: new Date().toISOString(),
          _webEditedAt: new Date().toISOString(),
          _webEditedBy: getActorInfo().name
        };

        if (editingPermitIndex >= 0) {
          d.permits[editingPermitIndex] = nextItem;
        } else {
          d.permits.push(nextItem);
        }
        d.permits.forEach((p, idx) => { p.no = idx + 1; });
        d.lastUpdated = fmtDateTimeBE(new Date());

        if (window.DashboardStorage && typeof window.DashboardStorage.saveLatestData === 'function') {
          const actor = getActorInfo();
          await window.DashboardStorage.saveLatestData(d, null, actor.name);
        }

        await PCTSAuditLog.record({
          module: 'permit',
          action: prevItem ? 'update' : 'create',
          targetName: `${nextItem.projectName} (${nextItem.permitDetail})`,
          summary: `${prevItem ? 'แก้ไข' : 'เพิ่ม'}งานขออนุญาต หน่วยงาน: ${nextItem.authority}`,
          beforeVal: prevItem ? prevItem.statusLabel : '',
          afterVal: nextItem.statusLabel
        });

        if (window.psctmDashboard && typeof window.psctmDashboard.renderAll === 'function') {
          window.psctmDashboard.renderAll();
        }
        this.closeModal();
        toast(prevItem ? 'บันทึกการแก้ไขงานขออนุญาตเรียบร้อยแล้ว' : 'เพิ่มรายการงานขออนุญาตใหม่เรียบร้อยแล้ว');
      } catch (err) {
        console.error('[PermitManager] Save error:', err);
        toast('บันทึกไม่สำเร็จ: ' + (err?.message || err), 'error');
      } finally {
        saveBtn.disabled = false;
        saveBtn.innerHTML = origHtml;
      }
    },

    async deleteCurrent() {
      if (!isEditorOrAdmin()) return;
      const d = window.appState?.data;
      if (!d || !Array.isArray(d.permits) || editingPermitIndex < 0 || !d.permits[editingPermitIndex]) return;
      const target = d.permits[editingPermitIndex];
      if (!confirm(`ยืนยันลบรายการขออนุญาต "${target.projectName} (${target.permitDetail})" หรือไม่?`)) return;

      try {
        d.permits.splice(editingPermitIndex, 1);
        d.permits.forEach((p, idx) => { p.no = idx + 1; });
        d.lastUpdated = fmtDateTimeBE(new Date());

        if (window.DashboardStorage && typeof window.DashboardStorage.saveLatestData === 'function') {
          await window.DashboardStorage.saveLatestData(d, null, getActorInfo().name);
        }

        await PCTSAuditLog.record({
          module: 'permit',
          action: 'delete',
          targetName: `${target.projectName} (${target.permitDetail})`,
          summary: `ลบรายการงานขออนุญาต (หน่วยงาน: ${target.authority || '-'})`,
          beforeVal: target.statusLabel || '',
          afterVal: 'ลบรายการแล้ว'
        });

        if (window.psctmDashboard && typeof window.psctmDashboard.renderAll === 'function') {
          window.psctmDashboard.renderAll();
        }
        this.closeModal();
        toast('ลบรายการงานขออนุญาตเรียบร้อยแล้ว');
      } catch (err) {
        toast('ลบรายการไม่สำเร็จ: ' + (err?.message || err), 'error');
      }
    }
  };

  // ============================================================================
  // FEATURE 4: WEEKLY EXECUTIVE DIGEST -> LINE (window.PCTSWeeklyDigest)
  // ============================================================================
  const PCTSWeeklyDigest = {
    buildSummary() {
      const st = window.psctmDashboard ? window.psctmDashboard.getState() : (window.appState || {});
      const d = st.data || {};
      const selYr = st.selectedYear || String(new Date().getFullYear() + 543);
      const yrLabel = selYr === 'all' ? 'รวมทุกปีโครงการ' : `ปี ${selYr}`;

      const trans = Array.isArray(d.transmissionLines) ? d.transmissionLines : [];
      const subs = Array.isArray(d.substationsDetail) ? d.substationsDetail : [];
      const permits = Array.isArray(d.permits) ? d.permits : [];

      const avgTrans = trans.length
        ? (trans.reduce((a, b) => a + (Number(b.displayProgress ?? b.totalProgress) || 0), 0) / trans.length).toFixed(1)
        : '0.0';
      const transActive = trans.filter(t => (Number(t.displayProgress ?? t.totalProgress) || 0) < 100);

      const subDone = subs.filter(s => (Number(s.displayProgress ?? s.progress) || 0) >= 100).length;
      const subActive = subs.filter(s => (Number(s.displayProgress ?? s.progress) || 0) < 100);

      const permApp = permits.filter(p => p.statusGroup === 'approved').length;
      const permPend = permits.filter(p => p.statusGroup === 'pending').length;
      const permRev = permits.filter(p => p.statusGroup === 'revising').length;
      const permOverdue = permits.filter(p => {
        const sla = PCTSPermitManager.computeSLA(p);
        return sla && sla.days > 45;
      });

      let clsdSummary = { total: 0, closedCount: 0, pendingCount: 0, deficitCount: 0 };
      if (window.CLSDClosing && typeof (window.CLSDClosing.getProjectsSummary || window.CLSDClosing.getSummary) === 'function') {
        try { clsdSummary = (window.CLSDClosing.getProjectsSummary || window.CLSDClosing.getSummary)() || clsdSummary; } catch (_) { }
      }

      const recentLogs = PCTSAuditLog.getRecentEntries(7).slice(0, 5);
      const nowStr = fmtDateTimeBE(new Date());

      const lines = [
        `📊 สรุปสถานะงานก่อสร้างประจำสัปดาห์ (${yrLabel})`,
        `แผนกจัดการงานก่อสร้างระบบส่งและสถานีไฟฟ้า กองก่อสร้างระบบไฟฟ้าและงานโยธา กฟก.3`,
        `ข้อมูล ณ วันที่ ${nowStr} น.`,
        ``,
        `⚡ 1. งานก่อสร้างสายส่ง 115 kV (${trans.length} งาน | เฉลี่ย ${avgTrans}%)`,
        transActive.length
          ? transActive.map(t => `   • ${t.name}: ${Number(t.displayProgress ?? t.totalProgress).toFixed(1)}%`).join('\n')
          : `   • แล้วเสร็จครบทุกสายส่ง (100%)`,
        ``,
        `🏭 2. งานก่อสร้างสถานีไฟฟ้า (${subs.length} แห่ง | แล้วเสร็จ ${subDone} / ระหว่างก่อสร้าง ${subActive.length})`,
        subActive.length
          ? subActive.map(s => `   • ${s.name}: ${Number(s.displayProgress ?? s.progress).toFixed(1)}%`).join('\n')
          : `   • แล้วเสร็จครบทุกสถานีไฟฟ้า (100%)`,
        ``,
        `📋 3. งานขออนุญาตก่อสร้าง (${permApp}/${permits.length} อนุมัติแล้ว)`,
        `   • รอพิจารณา ${permPend} งาน | แก้ไขปรับแบบ ${permRev} งาน${permOverdue.length ? ` | ⚠️ เกิน SLA (>45 วัน) ${permOverdue.length} งาน` : ''}`,
        ``,
        `📁 4. สถานะปิดงานบัญชี SAP (CLSD)`,
        `   • ปิดงานแล้ว ${clsdSummary.closedCount}/${clsdSummary.total} โครงการ | รอปิดงาน ${clsdSummary.pendingCount} โครงการ`
      ];

      if (recentLogs.length > 0) {
        lines.push('', `🕒 ความเคลื่อนไหวล่าสุด (7 วัน):`);
        recentLogs.forEach(lg => {
          lines.push(`   • ${lg.targetName}${lg.afterVal ? ` → ${lg.afterVal}` : ''}`);
        });
      }

      return {
        text: lines.join('\n'),
        kpis: {
          trans: `${trans.length} งาน (${avgTrans}%)`,
          subs: `${subDone}/${subs.length} เสร็จ`,
          permits: `${permApp}/${permits.length} อนุมัติ`,
          clsd: `${clsdSummary.closedCount}/${clsdSummary.total} ปิดงาน`
        }
      };
    },

    ensureModal() {
      let backdrop = document.getElementById('pctsWeeklyDigestModal');
      if (backdrop) return backdrop;

      backdrop = document.createElement('div');
      backdrop.id = 'pctsWeeklyDigestModal';
      backdrop.className = 'pcts-pro-backdrop';
      backdrop.innerHTML = `
        <div class="pcts-pro-dialog" onclick="event.stopPropagation()">
          <div class="pcts-pro-hdr line-theme">
            <div class="pcts-pro-hdr-title">
              <i class="fa-brands fa-line" style="font-size:24px;"></i>
              <div>
                <h3>ส่งสรุปรายงานประจำสัปดาห์เข้ากลุ่ม LINE (Weekly Executive Digest)</h3>
                <p>ตรวจสอบและแก้ไขข้อความสรุปก่อนส่งผ่าน Supabase Secure LINE Proxy</p>
              </div>
            </div>
            <button type="button" class="pcts-pro-close" onclick="window.PCTSWeeklyDigest.closeModal()">&times;</button>
          </div>
          <div class="pcts-pro-body">
            <div class="digest-kpi-strip" id="weeklyDigestKpiStrip"></div>
            <div class="pcts-pro-field" style="margin-bottom:0;">
              <label for="weeklyDigestText">ข้อความสรุปสำหรับส่งเข้ากลุ่ม LINE (แก้ไขเพิ่มเติมได้ก่อนส่ง)</label>
              <textarea id="weeklyDigestText" class="digest-textarea"></textarea>
            </div>
          </div>
          <div class="pcts-pro-ftr">
            <button type="button" class="pcts-pro-btn pcts-pro-btn-secondary" onclick="window.PCTSWeeklyDigest.copyText()">
              <i class="fa-regular fa-copy"></i> คัดลอกข้อความ
            </button>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="pcts-pro-btn pcts-pro-btn-secondary" onclick="window.PCTSWeeklyDigest.closeModal()">ปิด</button>
              <button type="button" id="btnSendWeeklyDigestLine" class="pcts-pro-btn pcts-pro-btn-line" onclick="window.PCTSWeeklyDigest.sendToLine()">
                <i class="fa-solid fa-paper-plane"></i> ส่งเข้ากลุ่ม LINE ทันที
              </button>
            </div>
          </div>
        </div>
      `;
      backdrop.addEventListener('click', () => this.closeModal());
      document.body.appendChild(backdrop);
      return backdrop;
    },

    openModal() {
      if (!isEditorOrAdmin()) {
        toast('เฉพาะสิทธิ์ Editor หรือ Admin เท่านั้นที่สามารถส่งสรุปรายสัปดาห์เข้า LINE ได้', 'warning');
        return;
      }
      const backdrop = this.ensureModal();
      const summary = this.buildSummary();
      const strip = document.getElementById('weeklyDigestKpiStrip');
      if (strip) {
        strip.innerHTML = `
          <div class="digest-kpi-mini"><span>สายส่ง 115 kV</span><strong>${escHtml(summary.kpis.trans)}</strong></div>
          <div class="digest-kpi-mini"><span>สถานีไฟฟ้า</span><strong>${escHtml(summary.kpis.subs)}</strong></div>
          <div class="digest-kpi-mini"><span>งานขออนุญาต</span><strong>${escHtml(summary.kpis.permits)}</strong></div>
          <div class="digest-kpi-mini"><span>ปิดงาน SAP</span><strong>${escHtml(summary.kpis.clsd)}</strong></div>
        `;
      }
      const ta = document.getElementById('weeklyDigestText');
      if (ta) ta.value = summary.text;
      backdrop.classList.add('open');
    },

    closeModal() {
      document.getElementById('pctsWeeklyDigestModal')?.classList.remove('open');
    },

    async copyText() {
      const text = document.getElementById('weeklyDigestText')?.value || '';
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        toast('คัดลอกข้อความสรุปรายสัปดาห์แล้ว');
      } catch (_) {
        const ta = document.getElementById('weeklyDigestText');
        if (ta) { ta.select(); document.execCommand('copy'); toast('คัดลอกข้อความแล้ว'); }
      }
    },

    async sendToLine() {
      if (!isEditorOrAdmin()) return;
      const text = (document.getElementById('weeklyDigestText')?.value || '').trim();
      if (!text) {
        toast('กรุณากรอกข้อความก่อนส่ง', 'warning');
        return;
      }
      if (!window.PEALineNotifier || typeof window.PEALineNotifier.sendNotification !== 'function') {
        toast('ไม่พบโมดูลแจ้งเตือน LINE (PEALineNotifier)', 'error');
        return;
      }
      const btn = document.getElementById('btnSendWeeklyDigestLine');
      const orig = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังส่งเข้า LINE...';

      try {
        const actor = getActorInfo();
        const res = await window.PEALineNotifier.sendNotification({
          title: `📊 สรุปความก้าวหน้างานก่อสร้างประจำสัปดาห์ ผจส.กรย.(ก3)`,
          message: text,
          fields: [
            { label: 'ผู้ส่งรายงาน', value: actor.empId ? `${actor.name} (${actor.empId})` : actor.name },
            { label: 'เวลาที่ส่ง', value: fmtDateTimeBE(new Date()) + ' น.' }
          ],
          tag: 'weekly_executive_digest',
          authorName: actor.name,
          silentToast: true
        });
        if (res && res.success) {
          await PCTSAuditLog.record({
            module: 'line',
            action: 'notify',
            targetName: 'สรุปความก้าวหน้าประจำสัปดาห์ (LINE Digest)',
            summary: 'ส่งรายงานสรุปผู้บริหารประจำสัปดาห์เข้ากลุ่ม LINE แผนกสำเร็จ',
            afterVal: 'ส่ง LINE สำเร็จ'
          });
          toast('ส่งสรุปรายสัปดาห์เข้ากลุ่ม LINE เรียบร้อยแล้ว');
          this.closeModal();
        } else {
          toast('ส่งเข้า LINE ไม่สำเร็จ กรุณาตรวจสอบว่าเข้าสู่ระบบแล้วและมีสิทธิ์ Admin/Editor', 'error');
        }
      } catch (err) {
        toast('เกิดข้อผิดพลาดในการส่ง LINE: ' + (err?.message || err), 'error');
      } finally {
        btn.disabled = false;
        btn.innerHTML = orig;
      }
    }
  };

  // ============================================================================
  // FEATURE 7: VISUAL PROGRESS REPLAY & COMPARE SLIDER (window.PCTSProgressReplay)
  // ============================================================================
  let replayProject = null;
  let replayAllPhotos = [];
  let replayFiltered = [];
  let replayIdx = 0;
  let replayTimer = null;
  let replaySpeedMs = 3000;
  let replayMode = 'slideshow'; // 'slideshow' | 'compare'
  let compareSplitPct = 50;
  let compareDragging = false;

  const PCTSProgressReplay = {
    stopTimer() {
      if (replayTimer) {
        clearInterval(replayTimer);
        replayTimer = null;
      }
      const btn = document.getElementById('btnReplayPlayToggle');
      if (btn) btn.innerHTML = '<i class="fa-solid fa-play"></i> เล่นอัตโนมัติ';
    },

    togglePlay() {
      if (replayTimer) {
        this.stopTimer();
        return;
      }
      if (replayFiltered.length <= 1) return;
      const btn = document.getElementById('btnReplayPlayToggle');
      if (btn) btn.innerHTML = '<i class="fa-solid fa-pause"></i> หยุดชั่วคราว';
      replayTimer = setInterval(() => {
        replayIdx = (replayIdx + 1) % replayFiltered.length;
        this.renderCurrentSlide();
      }, replaySpeedMs);
    },

    ensureModal() {
      let el = document.getElementById('pctsProgressReplayModal');
      if (el) return el;

      el = document.createElement('div');
      el.id = 'pctsProgressReplayModal';
      el.className = 'replay-backdrop';
      el.innerHTML = `
        <div class="replay-topbar">
          <div class="replay-title-group">
            <h3 id="replayProjectTitle">ไทม์ไลน์ความก้าวหน้าภาพหน้างาน</h3>
            <p id="replayProjectSub">เรียงตามลำดับวันที่ถ่ายภาพ (ก่อนเริ่มงาน → ปัจจุบัน)</p>
          </div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <div class="replay-mode-tabs">
              <button type="button" class="replay-mode-btn active" id="btnReplayModeSlide" onclick="window.PCTSProgressReplay.setMode('slideshow')">
                <i class="fa-solid fa-film"></i> เล่นไทม์ไลน์
              </button>
              <button type="button" class="replay-mode-btn" id="btnReplayModeCompare" onclick="window.PCTSProgressReplay.setMode('compare')">
                <i class="fa-solid fa-code-compare"></i> เปรียบเทียบ ก่อน↔หลัง
              </button>
            </div>
            <button type="button" class="pcts-pro-close" onclick="window.PCTSProgressReplay.close()" title="ปิด (Esc)">&times;</button>
          </div>
        </div>

        <div class="replay-stage">
          <!-- Mode 1: Chronological Slideshow -->
          <div id="replaySlideView" class="replay-slide-frame">
            <button type="button" class="replay-nav-arrow prev" onclick="window.PCTSProgressReplay.step(-1)" title="ภาพก่อนหน้า (←)">
              <i class="fa-solid fa-chevron-left"></i>
            </button>
            <img id="replayMainImg" class="replay-main-img" src="" alt="ภาพความก้าวหน้า">
            <button type="button" class="replay-nav-arrow next" onclick="window.PCTSProgressReplay.step(1)" title="ภาพถัดไป (→)">
              <i class="fa-solid fa-chevron-right"></i>
            </button>
            <div class="replay-caption-bar">
              <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;min-width:0;">
                <span class="replay-date-pill" id="replayDateBadge">-</span>
                <div style="min-width:0;">
                  <div id="replayTaskTitle" style="font-size:13px;font-weight:700;color:#ffffff;">-</div>
                  <div id="replayDescText" style="font-size:12px;color:#cbd5e1;">-</div>
                </div>
              </div>
              <span id="replayCounterBadge" style="font-size:12px;font-weight:700;color:#fde047;white-space:nowrap;">1 / 1</span>
            </div>
          </div>

          <!-- Mode 2: Interactive Before / After Split Slider -->
          <div id="replayCompareView" class="replay-compare-wrap" style="display:none;">
            <div class="replay-compare-pickers">
              <label style="color:#fde68a;font-weight:700;">ภาพก่อน (ซ้าย):</label>
              <select id="replayBeforeSelect" class="replay-select" onchange="window.PCTSProgressReplay.renderCompare()"></select>
              <i class="fa-solid fa-arrows-left-right" style="color:#a855f7;"></i>
              <label style="color:#6ee7b7;font-weight:700;">ภาพหลัง (ขวา):</label>
              <select id="replayAfterSelect" class="replay-select" onchange="window.PCTSProgressReplay.renderCompare()"></select>
            </div>
            <div id="replayCompareBox" class="replay-compare-box">
              <img id="replayAfterImg" class="replay-compare-img" src="" alt="หลังดำเนินการ">
              <div id="replayBeforeClip" class="replay-compare-before-clip">
                <img id="replayBeforeImg" class="replay-compare-img" src="" alt="ก่อนดำเนินการ">
              </div>
              <div id="replayCompareDivider" class="replay-compare-divider"></div>
              <div id="replayCompareHandle" class="replay-compare-handle"><i class="fa-solid fa-arrows-left-right"></i></div>
              <span id="replayBeforeTag" class="replay-compare-tag left">ก่อน: -</span>
              <span id="replayAfterTag" class="replay-compare-tag right">หลัง: -</span>
            </div>
          </div>
        </div>

        <div id="replayControlsBar" class="replay-controls">
          <div class="replay-scrubber-row">
            <span id="replayFirstDate" style="font-size:11.5px;color:#94a3b8;white-space:nowrap;">-</span>
            <input type="range" id="replayScrubber" class="replay-scrubber" min="0" max="0" value="0">
            <span id="replayLastDate" style="font-size:11.5px;color:#94a3b8;white-space:nowrap;">-</span>
          </div>
          <div class="replay-btn-row">
            <div class="replay-ctrl-group">
              <button type="button" id="btnReplayPlayToggle" class="pcts-pro-btn pcts-pro-btn-primary" onclick="window.PCTSProgressReplay.togglePlay()">
                <i class="fa-solid fa-play"></i> เล่นอัตโนมัติ
              </button>
              <select id="replaySpeedSelect" class="replay-select" onchange="window.PCTSProgressReplay.setSpeed(this.value)">
                <option value="1500">เร็ว (1.5 วินาที)</option>
                <option value="3000" selected>ปกติ (3 วินาที)</option>
                <option value="5000">ช้า (5 วินาที)</option>
              </select>
            </div>
            <div class="replay-ctrl-group">
              <label style="font-size:12px;color:#cbd5e1;">กรองแผนงาน:</label>
              <select id="replayTaskFilter" class="replay-select" onchange="window.PCTSProgressReplay.applyTaskFilter(this.value)"></select>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(el);

      const scrubber = el.querySelector('#replayScrubber');
      scrubber.addEventListener('input', () => {
        this.stopTimer();
        replayIdx = parseInt(scrubber.value, 10) || 0;
        this.renderCurrentSlide();
      });

      // Drag handlers for Compare Split Slider (Mouse + Touch)
      const cmpBox = el.querySelector('#replayCompareBox');
      const updateSplitFromClientX = (clientX) => {
        const r = cmpBox.getBoundingClientRect();
        if (r.width <= 0) return;
        const pct = Math.max(4, Math.min(96, ((clientX - r.left) / r.width) * 100));
        compareSplitPct = pct;
        this.applyCompareSplit(pct);
      };
      cmpBox.addEventListener('pointerdown', (e) => {
        compareDragging = true;
        try { cmpBox.setPointerCapture(e.pointerId); } catch (_) { }
        updateSplitFromClientX(e.clientX);
      });
      cmpBox.addEventListener('pointermove', (e) => {
        if (!compareDragging) return;
        updateSplitFromClientX(e.clientX);
      });
      cmpBox.addEventListener('pointerup', () => { compareDragging = false; });
      cmpBox.addEventListener('pointercancel', () => { compareDragging = false; });

      document.addEventListener('keydown', (e) => {
        const m = document.getElementById('pctsProgressReplayModal');
        if (!m || !m.classList.contains('open')) return;
        if (e.key === 'Escape') { e.preventDefault(); this.close(); }
        else if (replayMode === 'slideshow' && e.key === 'ArrowRight') { e.preventDefault(); this.step(1); }
        else if (replayMode === 'slideshow' && e.key === 'ArrowLeft') { e.preventDefault(); this.step(-1); }
        else if (replayMode === 'slideshow' && e.key === ' ') { e.preventDefault(); this.togglePlay(); }
      });

      return el;
    },

    applyCompareSplit(pct) {
      const clip = document.getElementById('replayBeforeClip');
      const div = document.getElementById('replayCompareDivider');
      const hdl = document.getElementById('replayCompareHandle');
      if (clip) clip.style.clipPath = `inset(0 ${(100 - pct).toFixed(2)}% 0 0)`;
      if (div) div.style.left = `${pct.toFixed(2)}%`;
      if (hdl) hdl.style.left = `${pct.toFixed(2)}%`;
    },

    open(project, initialTaskId = 'all') {
      const p = project || window.currentProjectViewData;
      if (!p) return;
      const gallery = (p.gallery || []).filter(g => g && safeUrl(g.url));
      if (gallery.length === 0) {
        toast('โครงการนี้ยังไม่มีรูปภาพความก้าวหน้าสำหรับเล่นไทม์ไลน์', 'warning');
        return;
      }

      replayProject = p;
      const taskNameMap = new Map();
      (p.tasks || []).forEach(t => taskNameMap.set(String(t.id), t.name));

      replayAllPhotos = gallery.map((g, i) => ({
        idx: i,
        url: safeUrl(g.url),
        date: String(g.date || ''),
        dateBE: fmtDateBE(g.date),
        desc: g.desc || 'ภาพถ่ายความก้าวหน้าหน้างาน',
        taskId: g.taskId ? String(g.taskId) : '0',
        taskName: (g.taskId && taskNameMap.get(String(g.taskId))) || 'ภาพหน้างานทั่วไป',
        uploader: g.uploaderName || ''
      })).sort((a, b) => a.date.localeCompare(b.date));

      const modal = this.ensureModal();
      document.getElementById('replayProjectTitle').textContent = `ไทม์ไลน์ความก้าวหน้า: ${p.name || 'โครงการก่อสร้าง'}`;
      document.getElementById('replayProjectSub').textContent = `ทั้งหมด ${replayAllPhotos.length} ภาพ • ใช้ปุ่ม ← / → เลื่อนภาพ หรือ Space เล่นอัตโนมัติ`;

      // Populate Task filter
      const taskSel = document.getElementById('replayTaskFilter');
      const taskCounts = new Map();
      replayAllPhotos.forEach(ph => taskCounts.set(ph.taskId, (taskCounts.get(ph.taskId) || 0) + 1));
      let opts = `<option value="all">ทุกแผนงานย่อย (${replayAllPhotos.length} ภาพ)</option>`;
      taskCounts.forEach((cnt, tid) => {
        const tName = taskNameMap.get(tid) || 'ภาพหน้างานทั่วไป';
        opts += `<option value="${escHtml(tid)}">${escHtml(tName)} (${cnt} ภาพ)</option>`;
      });
      taskSel.innerHTML = opts;
      const startTask = (initialTaskId && taskCounts.has(String(initialTaskId))) ? String(initialTaskId) : 'all';
      taskSel.value = startTask;

      this.setMode('slideshow');
      this.applyTaskFilter(startTask);
      modal.classList.add('open');
    },

    applyTaskFilter(taskId) {
      this.stopTimer();
      replayFiltered = (taskId === 'all')
        ? replayAllPhotos.slice()
        : replayAllPhotos.filter(ph => ph.taskId === String(taskId));
      if (replayFiltered.length === 0) replayFiltered = replayAllPhotos.slice();
      replayIdx = 0;

      const scrubber = document.getElementById('replayScrubber');
      if (scrubber) {
        scrubber.max = String(Math.max(0, replayFiltered.length - 1));
        scrubber.value = '0';
      }
      document.getElementById('replayFirstDate').textContent = replayFiltered[0]?.dateBE || '-';
      document.getElementById('replayLastDate').textContent = replayFiltered[replayFiltered.length - 1]?.dateBE || '-';

      // Populate Before/After compare pickers (default oldest vs newest!)
      const bSel = document.getElementById('replayBeforeSelect');
      const aSel = document.getElementById('replayAfterSelect');
      const optHtml = replayFiltered.map((ph, i) => `<option value="${i}">#${i + 1} (${escHtml(ph.dateBE)}) ${escHtml(ph.desc.slice(0, 32))}</option>`).join('');
      if (bSel) { bSel.innerHTML = optHtml; bSel.value = '0'; }
      if (aSel) { aSel.innerHTML = optHtml; aSel.value = String(Math.max(0, replayFiltered.length - 1)); }

      this.renderCurrentSlide();
      this.renderCompare();
    },

    renderCurrentSlide() {
      const ph = replayFiltered[replayIdx];
      if (!ph) return;
      const img = document.getElementById('replayMainImg');
      if (img) img.src = ph.url;
      document.getElementById('replayDateBadge').innerHTML = `<i class="fa-regular fa-calendar"></i> ${escHtml(ph.dateBE)}`;
      document.getElementById('replayTaskTitle').textContent = ph.taskName;
      document.getElementById('replayDescText').textContent = ph.desc + (ph.uploader ? ` • ผู้รายงาน: ${ph.uploader}` : '');
      document.getElementById('replayCounterBadge').textContent = `${replayIdx + 1} / ${replayFiltered.length}`;
      const scrubber = document.getElementById('replayScrubber');
      if (scrubber) scrubber.value = String(replayIdx);
    },

    renderCompare() {
      const bIdx = parseInt(document.getElementById('replayBeforeSelect')?.value || '0', 10) || 0;
      const aIdx = parseInt(document.getElementById('replayAfterSelect')?.value || String(Math.max(0, replayFiltered.length - 1)), 10) || 0;
      const beforePh = replayFiltered[bIdx] || replayFiltered[0];
      const afterPh = replayFiltered[aIdx] || replayFiltered[replayFiltered.length - 1];
      if (!beforePh || !afterPh) return;

      document.getElementById('replayBeforeImg').src = beforePh.url;
      document.getElementById('replayAfterImg').src = afterPh.url;
      document.getElementById('replayBeforeTag').textContent = `ก่อน: ${beforePh.dateBE}`;
      document.getElementById('replayAfterTag').textContent = `หลัง: ${afterPh.dateBE}`;
      this.applyCompareSplit(compareSplitPct);
    },

    step(delta) {
      if (!replayFiltered.length) return;
      this.stopTimer();
      replayIdx = (replayIdx + delta + replayFiltered.length) % replayFiltered.length;
      this.renderCurrentSlide();
    },

    setSpeed(ms) {
      replaySpeedMs = Math.max(800, parseInt(ms, 10) || 3000);
      if (replayTimer) {
        this.stopTimer();
        this.togglePlay();
      }
    },

    setMode(mode) {
      replayMode = mode;
      this.stopTimer();
      document.getElementById('btnReplayModeSlide')?.classList.toggle('active', mode === 'slideshow');
      document.getElementById('btnReplayModeCompare')?.classList.toggle('active', mode === 'compare');
      const slideV = document.getElementById('replaySlideView');
      const cmpV = document.getElementById('replayCompareView');
      const ctrl = document.getElementById('replayControlsBar');
      if (slideV) slideV.style.display = mode === 'slideshow' ? 'flex' : 'none';
      if (cmpV) cmpV.style.display = mode === 'compare' ? 'flex' : 'none';
      if (ctrl) ctrl.style.display = mode === 'slideshow' ? 'flex' : 'none';
      if (mode === 'compare') {
        compareSplitPct = 50;
        this.renderCompare();
      }
    },

    close() {
      this.stopTimer();
      document.getElementById('pctsProgressReplayModal')?.classList.remove('open');
    }
  };

  window.PCTSAuditLog = PCTSAuditLog;
  window.PCTSPermitManager = PCTSPermitManager;
  window.PCTSWeeklyDigest = PCTSWeeklyDigest;
  window.PCTSProgressReplay = PCTSProgressReplay;

  // Preload Audit Log cache in background after load
  window.addEventListener('load', () => {
    setTimeout(() => { PCTSAuditLog.load(false).catch(() => { }); }, 2000);
  });
})();
