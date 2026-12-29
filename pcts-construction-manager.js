/**
 * ==============================================================================
 * PCTS v8.38 — Direct Web Construction Manager (Full Suite)
 *  - Transmission Lines 115 kV CRUD + 12-Month Progress Grid + Live-Sync Guard
 *  - Active Substations Detail CRUD + Bi-Directional 30-Station Macro Sync
 *  - 30-Station Macro Summary Station Editor & Auto-Promotion to Active Construction
 *  - Row-Level Cloud Merge (Prevents Concurrent Multi-User Overwrites)
 *  - Excel Upload Smart Merge Guard (Protects Web Edits, SLA Dates & PDF Attachments)
 * ==============================================================================
 */

(function () {
  'use strict';

  const THAI_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const STATUS_LABELS = {
    completed: 'แล้วเสร็จ',
    inProgress: 'อยู่ระหว่างก่อสร้าง',
    procuring: 'รอจัดจ้าง / ดำเนินการ',
    cancelled: 'ยกเลิกโครงการ'
  };

  function escHtml(str) {
    if (typeof window.escapeHtml === 'function') return window.escapeHtml(str);
    return String(str ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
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
      empId: info.employee_id || window.currentUserEmpId || ''
    };
  }

  function fmtDateTimeBE(val) {
    const d = val ? new Date(val) : new Date();
    if (typeof window.formatDateTimeBE === 'function') return window.formatDateTimeBE(d);
    if (isNaN(d.getTime())) return String(val || '-');
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear() + 543} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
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
        duration: 3400,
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

  function normKey(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/สถานีไฟฟ้าแรงสูง|สถานีไฟฟ้าย่อย|สถานีไฟฟ้า|สฟฟ\.|สฟ\.|งานก่อสร้าง/g, '')
      .replace(/\(ชั่วคราว\)/g, '(ช)')
      .replace(/\s+/g, '')
      .trim();
  }

  function getSelectedYearInt() {
    const st = window.psctmDashboard ? window.psctmDashboard.getState() : (window.appState || {});
    const y = parseInt(st.selectedYear, 10);
    return (!isNaN(y) && y > 2500) ? y : (new Date().getFullYear() + 543);
  }

  // Recomputes all program-level & macro-level substation counts cleanly
  function recomputeMacroSummaryTotals(d) {
    if (window.psctmProjectSyncHelpers && typeof window.psctmProjectSyncHelpers.recomputeSubstationsSummaryTotals === 'function') {
      window.psctmProjectSyncHelpers.recomputeSubstationsSummaryTotals(d);
      return;
    }
    if (!d || !d.substationsSummary || !Array.isArray(d.substationsSummary.programs)) return;
    d.substationsSummary.programs = d.substationsSummary.programs.filter(pr =>
      pr && (!pr._autoCreatedProgram || (Array.isArray(pr.stations) && pr.stations.length > 0))
    );
    let totTarget = 0, totComp = 0, totInProg = 0, totProc = 0;
    d.substationsSummary.programs.forEach(prog => {
      if (Array.isArray(prog.stations) && (prog.stations.length > 0 || prog._autoCreatedProgram)) {
        const active = prog.stations.filter(s => s && s.status !== 'cancelled');
        prog.target = active.length;
        prog.completed = active.filter(s => s.status === 'completed').length;
        prog.inProgress = active.filter(s => s.status === 'inProgress').length;
        prog.procuring = active.filter(s => s.status === 'procuring').length;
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

  // Syncs an active substation detail item back into the matching station inside 30-Station Macro Summary
  function syncDetailItemToMacro(d, detailIdx, item) {
    if (!d || !d.substationsSummary || !Array.isArray(d.substationsSummary.programs) || !item) return;
    const itemNorm = normKey(item.name);
    let matchedStation = null;

    for (const prog of d.substationsSummary.programs) {
      if (!Array.isArray(prog.stations)) continue;
      for (const st of prog.stations) {
        if (st.detailIndex === detailIdx || (itemNorm && normKey(st.name) === itemNorm)) {
          matchedStation = st;
          st.detailIndex = detailIdx;
          break;
        }
      }
      if (matchedStation) break;
    }

    if (matchedStation) {
      const progNum = Number(item.progress) || 0;
      if (progNum >= 100) {
        matchedStation.status = 'completed';
        matchedStation.statusLabel = STATUS_LABELS.completed;
      } else {
        matchedStation.status = 'inProgress';
        matchedStation.statusLabel = STATUS_LABELS.inProgress;
      }
      if (matchedStation.notes && /ความก้าวหน้า\s*[\d.]+\s*%/.test(matchedStation.notes)) {
        matchedStation.notes = matchedStation.notes.replace(/ความก้าวหน้า\s*[\d.]+\s*%/, `ความก้าวหน้า ${progNum}%`);
      }
      matchedStation._webEditedAt = item._webEditedAt || new Date().toISOString();
      recomputeMacroSummaryTotals(d);
    }
  }

  // ============================================================================
  // ROW-LEVEL MERGE CLOUD PERSISTENCE (Protects against concurrent edits)
  // ============================================================================
  async function saveWithRowMerge(mutatorFn, auditPayload) {
    if (!isEditorOrAdmin()) {
      throw new Error('เฉพาะสิทธิ์ Editor หรือ Admin เท่านั้นที่สามารถบันทึกข้อมูลได้');
    }
    const localData = window.appState?.data || null;

    let workingData = localData;
    // Fetch latest cloud snapshot before applying our row-level mutation so other users' concurrent edits are preserved
    if (window.DashboardStorage && typeof window.DashboardStorage.loadLatestData === 'function') {
      try {
        const freshCloud = await Promise.race([
          window.DashboardStorage.loadLatestData(),
          new Promise(resolve => setTimeout(() => resolve(null), 6000))
        ]);
        if (freshCloud && (Array.isArray(freshCloud.transmissionLines) || Array.isArray(freshCloud.substationsDetail))) {
          // Ensure permits / substationsSummary aren't lost if cloud lacked them
          if ((!Array.isArray(freshCloud.permits) || freshCloud.permits.length === 0) && Array.isArray(localData?.permits)) {
            freshCloud.permits = JSON.parse(JSON.stringify(localData.permits));
          }
          if (!freshCloud.substationsSummary && localData?.substationsSummary) {
            freshCloud.substationsSummary = JSON.parse(JSON.stringify(localData.substationsSummary));
          }
          workingData = freshCloud;
        }
      } catch (err) {
        console.warn('[ConstructionManager] Row-merge preload skipped, using local state:', err?.message || err);
      }
    }
    if (!workingData) throw new Error('ยังไม่ได้โหลดข้อมูลแดชบอร์ด');

    const resultInfo = mutatorFn(workingData);
    workingData.lastUpdated = fmtDateTimeBE(new Date());
    workingData._lastWebMutationAt = new Date().toISOString();
    delete workingData._lastLiveProjectSyncSig;

    const actor = getActorInfo();
    let saveRes = null;
    if (window.DashboardStorage && typeof window.DashboardStorage.saveLatestData === 'function') {
      saveRes = await window.DashboardStorage.saveLatestData(workingData, null, actor.name);
    }

    if (window.appState) {
      window.appState.data = workingData;
    }

    if (auditPayload && window.PCTSAuditLog && typeof window.PCTSAuditLog.record === 'function') {
      await window.PCTSAuditLog.record(auditPayload);
    }

    if (window.psctmDashboard && typeof window.psctmDashboard.renderAll === 'function') {
      window.psctmDashboard.renderAll();
    }
    if (typeof window.refreshStationListModalIfOpen === 'function') {
      window.refreshStationListModalIfOpen();
    }
    if (saveRes && saveRes.supabaseSaved === false && window.DashboardStorage?.isSupabaseConfigured?.()) {
      console.warn('[ConstructionManager] Cloud dashboard sync warning:', saveRes.supabaseError || 'timeout/RLS');
    }
    return { resultInfo, saveRes };
  }

  // Bi-directional helper: push dashboard status changes back to linked live PCTS project so applyLiveProjects doesn't revert them
  async function syncStatusBackToLiveProject(liveProjectId, pctsStatus) {
    if (liveProjectId === undefined || liveProjectId === null || !pctsStatus) return false;
    if (!Array.isArray(window.projects)) return false;
    const matched = window.projects.find(p => p && String(p.id) === String(liveProjectId));
    if (!matched || matched.status === pctsStatus) return false;
    matched.status = pctsStatus;
    if (window.currentProjectViewData && String(window.currentProjectViewData.id) === String(matched.id)) {
      window.currentProjectViewData.status = pctsStatus;
    }
    if (typeof window.saveProjects === 'function') {
      await window.saveProjects(matched.id);
    }
    if (typeof window.refreshActivePctsViews === 'function') {
      window.refreshActivePctsViews(matched.id);
    }
    return true;
  }

  // ============================================================================
  // 1. TRANSMISSION LINES 115 kV WEB MANAGER
  // ============================================================================
  let editingTransIndex = -1;
  let editingTransOriginalKey = '';
  let editingTransLiveSynced = false;
  let editingTransMeta = null;

  const TransmissionUI = {
    ensureModal() {
      let backdrop = document.getElementById('pctsTransEditorModal');
      if (backdrop) return backdrop;

      backdrop = document.createElement('div');
      backdrop.id = 'pctsTransEditorModal';
      backdrop.className = 'pcts-pro-backdrop';
      backdrop.innerHTML = `
        <div class="pcts-pro-dialog wide" onclick="event.stopPropagation()">
          <div class="pcts-pro-hdr">
            <div class="pcts-pro-hdr-title">
              <i class="fa-solid fa-tower-broadcast" style="font-size:20px;"></i>
              <div>
                <h3 id="transModalHeading">เพิ่มงานก่อสร้างสายส่ง 115 kV</h3>
                <p>แก้ไขข้อมูล ผลงานรายเดือน และหมายเหตุหน้างานได้โดยตรง ซิงค์ขึ้น Supabase Cloud ทันที</p>
              </div>
            </div>
            <button type="button" class="pcts-pro-close" onclick="window.PCTSConstructionManager.closeTransModal()">&times;</button>
          </div>
          <form id="pctsTransEditorForm" style="display:flex;flex-direction:column;min-height:0;flex:1;">
            <div class="pcts-pro-body">
              <div id="tmLiveSyncBanner" class="cm-live-sync-banner" style="display:none;"></div>

              <div class="pcts-pro-grid-2">
                <div class="pcts-pro-field">
                  <label for="tmProject">แผนงาน / โครงการ *</label>
                  <input type="text" id="tmProject" list="tmProjectDatalist" required placeholder="เช่น คพจ.1, คพจ.2, ปผส.3">
                  <datalist id="tmProjectDatalist"></datalist>
                </div>
                <div class="pcts-pro-field">
                  <label for="tmBuilder">ผู้ก่อสร้าง / หน่วยงานดำเนินการ *</label>
                  <input type="text" id="tmBuilder" list="tmBuilderDatalist" required placeholder="เช่น กกฟ.2, ผจส.กรย.(ก3), ผู้รับจ้าง">
                  <datalist id="tmBuilderDatalist"></datalist>
                </div>
              </div>

              <div class="pcts-pro-field">
                <label for="tmName">ชื่องานก่อสร้าง สายส่ง 115 kV *</label>
                <input type="text" id="tmName" required placeholder="เช่น สถานีไฟฟ้า... - สถานีไฟฟ้า... (สายส่ง 115 kV)">
              </div>

              <div class="cm-grid-3">
                <div class="pcts-pro-field">
                  <label for="tmCircuitKm">ระยะทาง (วงจร-กม.) *</label>
                  <input type="number" id="tmCircuitKm" step="0.01" min="0" required placeholder="0.00">
                </div>
                <div class="pcts-pro-field">
                  <label for="tmReportYear">ปีรายงานผลงาน (พ.ศ.) *</label>
                  <input type="number" id="tmReportYear" min="2565" max="2580" required>
                </div>
                <div class="pcts-pro-field">
                  <label for="tmPrevCarry" id="tmPrevCarryLabel">สะสมปีก่อน (%)</label>
                  <input type="number" id="tmPrevCarry" step="0.01" min="0" max="100" value="0">
                </div>
              </div>

              <div class="cm-monthly-card">
                <div class="cm-monthly-header">
                  <span id="tmMonthlyHeading"><i class="fa-regular fa-calendar-days"></i> ผลงานรายเดือน (%) — ป้อนเฉพาะเดือนที่มีผลงาน</span>
                  <label class="cm-auto-calc-label">
                    <input type="checkbox" id="tmAutoCalcTotal" checked>
                    <span>คำนวณ % สะสมรวมอัตโนมัติ</span>
                  </label>
                </div>
                <div class="cm-monthly-grid" id="tmMonthlyGrid">
                  ${THAI_MONTHS.map((m, idx) => `
                    <div class="cm-month-cell">
                      <label for="tmMonth_${idx}">${m}</label>
                      <input type="number" id="tmMonth_${idx}" data-month="${m}" step="0.01" min="0" max="100" placeholder="0">
                    </div>
                  `).join('')}
                </div>
              </div>

              <div class="pcts-pro-grid-2" style="align-items:end;">
                <div class="pcts-pro-field">
                  <label for="tmTotalProgress">ผลงานสะสมปัจจุบัน (%) *</label>
                  <input type="number" id="tmTotalProgress" step="0.01" min="0" max="100" required>
                </div>
                <div class="pcts-pro-field">
                  <div class="cm-preset-row" id="tmPresetRow">
                    <button type="button" class="cm-preset-btn" data-val="25">25%</button>
                    <button type="button" class="cm-preset-btn" data-val="50">50%</button>
                    <button type="button" class="cm-preset-btn" data-val="75">75%</button>
                    <button type="button" class="cm-preset-btn done" data-val="100">100% แล้วเสร็จ</button>
                  </div>
                </div>
              </div>

              <div class="pcts-pro-field" style="margin-bottom:4px;">
                <label for="tmRemarks">หมายเหตุ / รายละเอียดหน้างาน (ขึ้นบรรทัดใหม่เพื่อแยกแต่ละข้อย่อย)</label>
                <textarea id="tmRemarks" rows="4" placeholder="เช่น งานก่อสร้างฐานรากดำเนินการแล้ว 50 ฐาน&#10;งานปักเสา คอร. 22 เมตร ดำเนินการแล้ว 30 ต้น"></textarea>
              </div>
            </div>
            <div class="pcts-pro-ftr">
              <div>
                <button type="button" id="btnDeleteTransWeb" class="pcts-pro-btn pcts-pro-btn-danger" style="display:none;" onclick="window.PCTSConstructionManager.deleteCurrentTrans()">
                  <i class="fa-solid fa-trash-can"></i> ลบรายการ
                </button>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="pcts-pro-btn pcts-pro-btn-secondary" onclick="window.PCTSConstructionManager.closeTransModal()">ยกเลิก</button>
                <button type="submit" id="btnSaveTransWeb" class="pcts-pro-btn pcts-pro-btn-primary">
                  <i class="fa-solid fa-floppy-disk"></i> บันทึกขึ้น Cloud
                </button>
              </div>
            </div>
          </form>
        </div>
      `;
      backdrop.addEventListener('click', () => PCTSConstructionManager.closeTransModal());
      document.body.appendChild(backdrop);

      const recalc = () => {
        if (editingTransLiveSynced) return;
        const autoChk = document.getElementById('tmAutoCalcTotal');
        if (!autoChk || !autoChk.checked) return;
        const carry = parseFloat(document.getElementById('tmPrevCarry').value) || 0;
        let sumM = 0;
        backdrop.querySelectorAll('#tmMonthlyGrid input').forEach(inp => {
          sumM += parseFloat(inp.value) || 0;
        });
        const total = Math.min(100, Math.round((carry + sumM) * 100) / 100);
        document.getElementById('tmTotalProgress').value = String(total);
      };

      backdrop.querySelector('#tmPrevCarry').addEventListener('input', recalc);
      backdrop.querySelectorAll('#tmMonthlyGrid input').forEach(inp => inp.addEventListener('input', recalc));
      backdrop.querySelector('#tmReportYear').addEventListener('input', () => {
        const yr = parseInt(document.getElementById('tmReportYear').value, 10) || getSelectedYearInt();
        document.getElementById('tmPrevCarryLabel').textContent = `สะสมปี ${yr - 1} (%)`;
        document.getElementById('tmMonthlyHeading').innerHTML = `<i class="fa-regular fa-calendar-days"></i> ผลงานรายเดือน ปี ${yr} (%) — ป้อนเฉพาะเดือนที่มีผลงาน`;
      });

      backdrop.querySelectorAll('#tmPresetRow .cm-preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          if (editingTransLiveSynced) return;
          document.getElementById('tmAutoCalcTotal').checked = false;
          document.getElementById('tmTotalProgress').value = btn.getAttribute('data-val');
        });
      });

      backdrop.querySelector('#pctsTransEditorForm').addEventListener('submit', (e) => {
        e.preventDefault();
        PCTSConstructionManager.saveTransFromModal();
      });

      return backdrop;
    },

    populateDatalists() {
      const list = window.appState?.data?.transmissionLines || [];
      const projDl = document.getElementById('tmProjectDatalist');
      const bldDl = document.getElementById('tmBuilderDatalist');
      if (projDl) {
        const set = new Set(list.map(x => x && x.project).filter(Boolean));
        projDl.innerHTML = Array.from(set).sort().map(v => `<option value="${escHtml(v)}"></option>`).join('');
      }
      if (bldDl) {
        const set = new Set(list.map(x => x && x.builder).filter(Boolean));
        ['ผจส.กรย.(ก3)', 'กกฟ.2', 'ผู้รับจ้าง'].forEach(v => set.add(v));
        bldDl.innerHTML = Array.from(set).sort().map(v => `<option value="${escHtml(v)}"></option>`).join('');
      }
    }
  };

  // ============================================================================
  // 2. ACTIVE SUBSTATIONS DETAIL WEB MANAGER
  // ============================================================================
  let editingSubIndex = -1;
  let editingSubOriginalKey = '';
  let editingSubLiveSynced = false;
  let editingSubMeta = null;

  const SubstationUI = {
    ensureModal() {
      let backdrop = document.getElementById('pctsSubEditorModal');
      if (backdrop) return backdrop;

      backdrop = document.createElement('div');
      backdrop.id = 'pctsSubEditorModal';
      backdrop.className = 'pcts-pro-backdrop';
      backdrop.innerHTML = `
        <div class="pcts-pro-dialog wide" onclick="event.stopPropagation()">
          <div class="pcts-pro-hdr">
            <div class="pcts-pro-hdr-title">
              <i class="fa-solid fa-industry" style="font-size:20px;"></i>
              <div>
                <h3 id="subModalHeading">เพิ่มงานก่อสร้างสถานีไฟฟ้า</h3>
                <p>อัปเดตสถานะ สัญญา ผู้ควบคุมงาน และซิงค์เข้าตารางภาพรวม 30 สถานีโดยอัตโนมัติ</p>
              </div>
            </div>
            <button type="button" class="pcts-pro-close" onclick="window.PCTSConstructionManager.closeSubModal()">&times;</button>
          </div>
          <form id="pctsSubEditorForm" style="display:flex;flex-direction:column;min-height:0;flex:1;">
            <div class="pcts-pro-body">
              <div id="smLiveSyncBanner" class="cm-live-sync-banner" style="display:none;"></div>

              <div class="pcts-pro-grid-2">
                <div class="pcts-pro-field">
                  <label for="smProject">แผนงานโครงการ *</label>
                  <input type="text" id="smProject" list="smProjectDatalist" required placeholder="เช่น คพจ.1, คพจ.2, ชั่วคราว">
                  <datalist id="smProjectDatalist"></datalist>
                </div>
                <div class="pcts-pro-field">
                  <label for="smWbs">รหัส WBS</label>
                  <input type="text" id="smWbs" placeholder="เช่น I-68-I-SKCXX.IS.1000">
                </div>
              </div>

              <div class="pcts-pro-field">
                <label for="smName">ชื่อสถานีไฟฟ้า *</label>
                <input type="text" id="smName" required placeholder="เช่น สถานีไฟฟ้าสมุทรสาคร 18 (ชั่วคราว)">
              </div>

              <div class="cm-grid-3">
                <div class="pcts-pro-field">
                  <label for="smContractor">ผู้รับจ้าง / ดำเนินการ *</label>
                  <input type="text" id="smContractor" required placeholder="เช่น กฟภ. ดำเนินการเอง หรือ บริษัท...">
                </div>
                <div class="pcts-pro-field">
                  <label for="smContract">สัญญา / ช่วงระยะเวลา</label>
                  <input type="text" id="smContract" placeholder="เช่น 01/06/69 - 31/12/69">
                </div>
                <div class="pcts-pro-field">
                  <label for="smDuration">ระยะเวลา (วัน)</label>
                  <input type="text" id="smDuration" placeholder="เช่น 180">
                </div>
              </div>

              <div class="pcts-pro-grid-2" style="align-items:end;">
                <div class="pcts-pro-field">
                  <label for="smProgress">ความก้าวหน้าปัจจุบัน (%) *</label>
                  <input type="number" id="smProgress" step="0.01" min="0" max="100" required>
                </div>
                <div class="pcts-pro-field">
                  <div class="cm-preset-row" id="smPresetRow">
                    <button type="button" class="cm-preset-btn" data-val="25">25%</button>
                    <button type="button" class="cm-preset-btn" data-val="50">50%</button>
                    <button type="button" class="cm-preset-btn" data-val="75">75%</button>
                    <button type="button" class="cm-preset-btn done" data-val="100">100% แล้วเสร็จ</button>
                  </div>
                </div>
              </div>

              <div class="pcts-pro-grid-2">
                <div class="pcts-pro-field">
                  <label for="smSupervisor">ผู้ควบคุมงาน</label>
                  <textarea id="smSupervisor" rows="2" placeholder="ระบุชื่อ-ตำแหน่งผู้ควบคุมงาน"></textarea>
                </div>
                <div class="pcts-pro-field">
                  <label for="smCommittee">คณะกรรมการตรวจรับ (ถ้ามี)</label>
                  <textarea id="smCommittee" rows="2" placeholder="ระบุรายชื่อคณะกรรมการตรวจรับ"></textarea>
                </div>
              </div>

              <div class="pcts-pro-field" style="margin-bottom:4px;">
                <label for="smStatusText">สถานะงานก่อสร้าง / การทดสอบระบบ (ขึ้นบรรทัดใหม่เพื่อแยกข้อ) *</label>
                <textarea id="smStatusText" rows="4" required placeholder="เช่น งานฐานรากแล้วเสร็จ 100%&#10;อยู่ระหว่างติดตั้ง Switchgear และทดสอบ AC Withstand"></textarea>
              </div>
            </div>
            <div class="pcts-pro-ftr">
              <div>
                <button type="button" id="btnDeleteSubWeb" class="pcts-pro-btn pcts-pro-btn-danger" style="display:none;" onclick="window.PCTSConstructionManager.deleteCurrentSub()">
                  <i class="fa-solid fa-trash-can"></i> ลบรายการ
                </button>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="pcts-pro-btn pcts-pro-btn-secondary" onclick="window.PCTSConstructionManager.closeSubModal()">ยกเลิก</button>
                <button type="submit" id="btnSaveSubWeb" class="pcts-pro-btn pcts-pro-btn-primary">
                  <i class="fa-solid fa-floppy-disk"></i> บันทึกขึ้น Cloud
                </button>
              </div>
            </div>
          </form>
        </div>
      `;
      backdrop.addEventListener('click', () => PCTSConstructionManager.closeSubModal());
      document.body.appendChild(backdrop);

      backdrop.querySelectorAll('#smPresetRow .cm-preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          if (editingSubLiveSynced) return;
          document.getElementById('smProgress').value = btn.getAttribute('data-val');
        });
      });

      backdrop.querySelector('#pctsSubEditorForm').addEventListener('submit', (e) => {
        e.preventDefault();
        PCTSConstructionManager.saveSubFromModal();
      });
      return backdrop;
    },

    populateDatalist() {
      const dl = document.getElementById('smProjectDatalist');
      if (!dl) return;
      const set = new Set();
      (window.appState?.data?.substationsDetail || []).forEach(s => { if (s && s.project) set.add(s.project); });
      (window.appState?.data?.substationsSummary?.programs || []).forEach(p => { if (p && p.name) set.add(p.name); });
      dl.innerHTML = Array.from(set).map(v => `<option value="${escHtml(v)}"></option>`).join('');
    }
  };

  // ============================================================================
  // 3. 30-STATION MACRO SUMMARY STATION MANAGER
  // ============================================================================
  let editingMacroProgIdx = -1;
  let editingMacroStationIdx = -1;
  let editingMacroOrigName = '';

  const MacroStationUI = {
    ensureModal() {
      let backdrop = document.getElementById('pctsMacroStationModal');
      if (backdrop) return backdrop;

      backdrop = document.createElement('div');
      backdrop.id = 'pctsMacroStationModal';
      backdrop.className = 'pcts-pro-backdrop';
      backdrop.style.zIndex = '10095';
      backdrop.innerHTML = `
        <div class="pcts-pro-dialog" onclick="event.stopPropagation()">
          <div class="pcts-pro-hdr">
            <div class="pcts-pro-hdr-title">
              <i class="fa-solid fa-layer-group" style="font-size:20px;"></i>
              <div>
                <h3 id="macroStationHeading">แก้ไขสถานะสถานีไฟฟ้าในแผนงาน (ภาพรวม 30 สถานี)</h3>
                <p>ปรับสถานะ รอจัดจ้าง → อยู่ระหว่างก่อสร้าง → แล้วเสร็จ พร้อมคำนวณกราฟและยอดรวมอัตโนมัติ</p>
              </div>
            </div>
            <button type="button" class="pcts-pro-close" onclick="window.PCTSConstructionManager.closeMacroModal()">&times;</button>
          </div>
          <form id="pctsMacroStationForm" style="display:flex;flex-direction:column;min-height:0;flex:1;">
            <div class="pcts-pro-body">
              <div class="pcts-pro-grid-2">
                <div class="pcts-pro-field">
                  <label for="msProgramSelect">แผนงานโครงการ *</label>
                  <select id="msProgramSelect" required></select>
                </div>
                <div class="pcts-pro-field">
                  <label for="msStatusSelect">สถานะปัจจุบัน *</label>
                  <select id="msStatusSelect" required>
                    <option value="procuring">รอจัดจ้าง / ดำเนินการ</option>
                    <option value="inProgress">อยู่ระหว่างก่อสร้าง</option>
                    <option value="completed">แล้วเสร็จ (100%)</option>
                    <option value="cancelled">ยกเลิกโครงการ</option>
                  </select>
                </div>
              </div>

              <div class="pcts-pro-grid-2">
                <div class="pcts-pro-field">
                  <label for="msName">ชื่อสถานีไฟฟ้า *</label>
                  <input type="text" id="msName" required placeholder="เช่น สถานีไฟฟ้า...">
                </div>
                <div class="pcts-pro-field">
                  <label for="msCategory">ประเภทงานสถานี</label>
                  <input type="text" id="msCategory" placeholder="เช่น ก่อสร้างใหม่, ปรับปรุง, ชั่วคราว">
                </div>
              </div>

              <div id="msPromoteBox" class="cm-promote-box" style="display:none;">
                <label class="cm-auto-calc-label" style="font-weight:700;color:#6b21a8;margin-bottom:8px;">
                  <input type="checkbox" id="msPromoteToDetail" checked>
                  <span>เพิ่มเข้าตาราง "สถานีไฟฟ้าที่อยู่ระหว่างดำเนินการ" ด้านล่างโดยอัตโนมัติ</span>
                </label>
                <div class="pcts-pro-grid-2">
                  <div class="pcts-pro-field" style="margin-bottom:0;">
                    <label for="msPromoteWbs">รหัส WBS (ถ้ามี)</label>
                    <input type="text" id="msPromoteWbs" placeholder="เช่น I-69-...">
                  </div>
                  <div class="pcts-pro-field" style="margin-bottom:0;">
                    <label for="msPromoteContractor">ผู้รับจ้าง / ดำเนินการ</label>
                    <input type="text" id="msPromoteContractor" placeholder="เช่น กฟภ. ดำเนินการเอง">
                  </div>
                </div>
              </div>

              <div class="pcts-pro-field" style="margin-bottom:4px;">
                <label for="msNotes">หมายเหตุ / รายละเอียดความคืบหน้า</label>
                <textarea id="msNotes" rows="3" placeholder="ระบุสถานะปัจจุบันหรือความคืบหน้า..."></textarea>
              </div>
            </div>
            <div class="pcts-pro-ftr">
              <div>
                <button type="button" id="btnDeleteMacroStation" class="pcts-pro-btn pcts-pro-btn-danger" style="display:none;" onclick="window.PCTSConstructionManager.deleteCurrentMacroStation()">
                  <i class="fa-solid fa-trash-can"></i> ลบสถานี
                </button>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="pcts-pro-btn pcts-pro-btn-secondary" onclick="window.PCTSConstructionManager.closeMacroModal()">ยกเลิก</button>
                <button type="submit" id="btnSaveMacroStation" class="pcts-pro-btn pcts-pro-btn-primary">
                  <i class="fa-solid fa-floppy-disk"></i> บันทึกสถานะ
                </button>
              </div>
            </div>
          </form>
        </div>
      `;
      backdrop.addEventListener('click', () => PCTSConstructionManager.closeMacroModal());
      document.body.appendChild(backdrop);

      const togglePromoteVisibility = () => {
        const stVal = document.getElementById('msStatusSelect').value;
        const pBox = document.getElementById('msPromoteBox');
        const progs = window.appState?.data?.substationsSummary?.programs || [];
        const existingSt = (editingMacroProgIdx >= 0 && editingMacroStationIdx >= 0)
          ? progs[editingMacroProgIdx]?.stations?.[editingMacroStationIdx]
          : null;
        const alreadyInDetail = existingSt && typeof existingSt.detailIndex === 'number' && window.appState?.data?.substationsDetail?.[existingSt.detailIndex];
        if (pBox) {
          pBox.style.display = (stVal === 'inProgress' && !alreadyInDetail) ? 'block' : 'none';
        }
      };
      backdrop.querySelector('#msStatusSelect').addEventListener('change', togglePromoteVisibility);
      backdrop.querySelector('#pctsMacroStationForm').addEventListener('submit', (e) => {
        e.preventDefault();
        PCTSConstructionManager.saveMacroFromModal();
      });
      backdrop._togglePromoteVisibility = togglePromoteVisibility;
      return backdrop;
    }
  };

  // ============================================================================
  // 4. EXCEL UPLOAD SMART MERGE GUARD
  // ============================================================================
  function countProtectedWebEdits(curData) {
    const counts = { permitsEnhanced: 0, webPermits: 0, webTrans: 0, webSubs: 0, webMacro: 0 };
    if (!curData) return counts;
    (curData.permits || []).forEach(p => {
      if (!p) return;
      if (p.submittedDate || p.docNumber || p.attachmentUrl) counts.permitsEnhanced++;
      if (p._webEditedAt) counts.webPermits++;
    });
    (curData.transmissionLines || []).forEach(t => { if (t && t._webEditedAt) counts.webTrans++; });
    (curData.substationsDetail || []).forEach(s => { if (s && s._webEditedAt) counts.webSubs++; });
    (curData.substationsSummary?.programs || []).forEach(pr => {
      (pr.stations || []).forEach(st => { if (st && st._webEditedAt) counts.webMacro++; });
    });
    return counts;
  }

  function applySmartMerge(existingData, incomingParsed) {
    if (!existingData || !incomingParsed) return incomingParsed;
    const merged = JSON.parse(JSON.stringify(incomingParsed));

    // 1. Preserve Permits SLA / Doc Number / PDF Attachments & web-added permits
    const oldPermits = Array.isArray(existingData.permits) ? existingData.permits : [];
    const newPermits = Array.isArray(merged.permits) ? merged.permits : [];
    const permitKey = (p) => `${normKey(p.projectName)}|${normKey(p.permitDetail)}|${normKey(p.authority)}`;
    const matchedOldPermitKeys = new Set();

    newPermits.forEach((np, i) => {
      const k = permitKey(np);
      const old = oldPermits.find(op => op && permitKey(op) === k);
      if (old) {
        matchedOldPermitKeys.add(k);
        if (old.submittedDate && !np.submittedDate) np.submittedDate = old.submittedDate;
        if (old.docNumber && !np.docNumber) np.docNumber = old.docNumber;
        if (old.attachmentUrl && !np.attachmentUrl) {
          np.attachmentUrl = old.attachmentUrl;
          np.attachmentName = old.attachmentName || '';
        }
        if (old._webEditedAt) {
          // Keep web-edited permit status/text as authoritative if edited on web
          newPermits[i] = { ...np, ...old, no: i + 1 };
        }
      }
    });
    oldPermits.forEach(op => {
      if (!op || !op._webEditedAt) return;
      const k = permitKey(op);
      if (!matchedOldPermitKeys.has(k)) {
        newPermits.push({ ...op, no: newPermits.length + 1 });
      }
    });
    newPermits.forEach((p, idx) => { p.no = idx + 1; });
    merged.permits = newPermits;

    // 2. Preserve web-edited or web-added Transmission Lines
    const oldTrans = Array.isArray(existingData.transmissionLines) ? existingData.transmissionLines : [];
    const newTrans = Array.isArray(merged.transmissionLines) ? merged.transmissionLines : [];
    const matchedTransKeys = new Set();
    newTrans.forEach((nt, i) => {
      const k = normKey(nt.name);
      const old = oldTrans.find(ot => ot && normKey(ot.name) === k);
      if (old && old._webEditedAt) {
        matchedTransKeys.add(k);
        newTrans[i] = { ...nt, ...old, no: i + 1 };
      }
    });
    oldTrans.forEach(ot => {
      if (!ot || (!ot._webEditedAt && !ot._autoFromProject)) return;
      const k = normKey(ot.name);
      if (!matchedTransKeys.has(k) && !newTrans.some(nt => normKey(nt.name) === k)) {
        newTrans.push({ ...ot, no: newTrans.length + 1 });
      }
    });
    newTrans.forEach((t, idx) => { t.no = idx + 1; });
    merged.transmissionLines = newTrans;

    // 3. Preserve web-edited or web-added Substations Detail
    const oldSubs = Array.isArray(existingData.substationsDetail) ? existingData.substationsDetail : [];
    const newSubs = Array.isArray(merged.substationsDetail) ? merged.substationsDetail : [];
    const matchedSubKeys = new Set();
    newSubs.forEach((ns, i) => {
      const k = normKey(ns.name);
      const old = oldSubs.find(os => os && normKey(os.name) === k);
      if (old && old._webEditedAt) {
        matchedSubKeys.add(k);
        newSubs[i] = { ...ns, ...old, no: i + 1 };
      }
    });
    oldSubs.forEach(os => {
      if (!os || (!os._webEditedAt && !os._autoFromProject)) return;
      const k = normKey(os.name);
      if (!matchedSubKeys.has(k) && !newSubs.some(ns => normKey(ns.name) === k)) {
        newSubs.push({ ...os, no: newSubs.length + 1 });
      }
    });
    newSubs.forEach((s, idx) => { s.no = idx + 1; });
    merged.substationsDetail = newSubs;

    // 4. Preserve web-edited Macro station statuses & auto-created programs
    if (existingData.substationsSummary?.programs && merged.substationsSummary?.programs) {
      existingData.substationsSummary.programs.forEach(oldProg => {
        let newProg = merged.substationsSummary.programs.find(p => p.name === oldProg.name);
        if (!newProg && oldProg._autoCreatedProgram && Array.isArray(oldProg.stations) && oldProg.stations.length > 0) {
          newProg = { ...JSON.parse(JSON.stringify(oldProg)), stations: [] };
          merged.substationsSummary.programs.push(newProg);
        }
        if (!newProg || !Array.isArray(oldProg.stations)) return;
        if (!Array.isArray(newProg.stations)) newProg.stations = [];
        oldProg.stations.forEach(oldSt => {
          if (!oldSt || (!oldSt._webEditedAt && !oldSt._autoFromProject)) return;
          const k = normKey(oldSt.name);
          const idx = newProg.stations.findIndex(ns => normKey(ns.name) === k);
          if (idx >= 0) {
            newProg.stations[idx] = { ...newProg.stations[idx], ...oldSt };
          } else {
            newProg.stations.push({ ...oldSt });
          }
        });
      });
      // Re-link detailIndex cleanly and recompute totals
      merged.substationsSummary.programs.forEach(prog => {
        (prog.stations || []).forEach(st => {
          const dIdx = merged.substationsDetail.findIndex(sd => normKey(sd.name) === normKey(st.name));
          if (dIdx >= 0) st.detailIndex = dIdx;
          else delete st.detailIndex;
        });
      });
      recomputeMacroSummaryTotals(merged);
    }

    if (Array.isArray(existingData._excludedLiveProjectIds) && existingData._excludedLiveProjectIds.length > 0) {
      merged._excludedLiveProjectIds = Array.from(new Set(existingData._excludedLiveProjectIds.map(String)));
    }

    return merged;
  }

  // ============================================================================
  // PUBLIC API (window.PCTSConstructionManager)
  // ============================================================================
  const PCTSConstructionManager = {
    isEditorOrAdmin,
    recomputeMacroSummaryTotals,
    applySmartMerge,
    countProtectedWebEdits,

    renderTransEditButtonHtml(rawIndex) {
      if (!isEditorOrAdmin() || typeof rawIndex !== 'number' || rawIndex < 0) return '';
      return `<div class="cm-row-actions"><button type="button" class="permit-row-edit-btn" onclick="event.stopPropagation(); window.PCTSConstructionManager.openTransEditModal(${rawIndex})" title="แก้ไขสถานะ / ผลงานรายเดือน / หมายเหตุสายส่ง"><i class="fa-solid fa-pen-to-square"></i> แก้ไข</button></div>`;
    },

    renderSubEditButtonHtml(rawIndex) {
      if (!isEditorOrAdmin() || typeof rawIndex !== 'number' || rawIndex < 0) return '';
      return `<div class="cm-row-actions"><button type="button" class="permit-row-edit-btn" onclick="event.stopPropagation(); window.PCTSConstructionManager.openSubEditModal(${rawIndex})" title="แก้ไขสถานะ / สัญญา / ผู้ควบคุมงานสถานีไฟฟ้า"><i class="fa-solid fa-pen-to-square"></i> แก้ไข</button></div>`;
    },

    renderMacroCardEditButtonHtml(progIndex, stationIndex) {
      if (!isEditorOrAdmin() || progIndex < 0 || stationIndex < 0) return '';
      return `<button type="button" class="station-card-edit-btn" onclick="event.stopPropagation(); window.PCTSConstructionManager.openMacroStationEditModal(${progIndex}, ${stationIndex})" title="แก้ไขสถานะสถานีไฟฟ้านี้"><i class="fa-solid fa-pen-to-square"></i> แก้ไขสถานะ</button>`;
    },

    // --- Transmission Modal Handlers ---
    openTransAddModal() {
      if (!isEditorOrAdmin()) {
        toast('เฉพาะสิทธิ์ Editor หรือ Admin เท่านั้นที่สามารถเพิ่มงานสายส่งได้', 'warning');
        return;
      }
      editingTransIndex = -1;
      editingTransOriginalKey = '';
      editingTransLiveSynced = false;
      editingTransMeta = null;

      const backdrop = TransmissionUI.ensureModal();
      TransmissionUI.populateDatalists();

      const yr = getSelectedYearInt();
      document.getElementById('transModalHeading').textContent = 'เพิ่มงานก่อสร้างสายส่ง 115 kV ใหม่';
      document.getElementById('tmLiveSyncBanner').style.display = 'none';
      document.getElementById('tmProject').value = '';
      document.getElementById('tmBuilder').value = 'ผจส.กรย.(ก3)';
      document.getElementById('tmName').value = '';
      document.getElementById('tmCircuitKm').value = '';
      document.getElementById('tmReportYear').value = String(yr);
      document.getElementById('tmPrevCarryLabel').textContent = `สะสมปี ${yr - 1} (%)`;
      document.getElementById('tmMonthlyHeading').innerHTML = `<i class="fa-regular fa-calendar-days"></i> ผลงานรายเดือน ปี ${yr} (%) — ป้อนเฉพาะเดือนที่มีผลงาน`;
      document.getElementById('tmPrevCarry').value = '0';
      backdrop.querySelectorAll('#tmMonthlyGrid input').forEach(inp => { inp.value = ''; });
      document.getElementById('tmAutoCalcTotal').checked = true;
      document.getElementById('tmAutoCalcTotal').disabled = false;
      document.getElementById('tmTotalProgress').disabled = false;
      document.getElementById('tmTotalProgress').value = '0';
      document.getElementById('tmPresetRow').style.display = 'flex';
      document.getElementById('tmRemarks').value = '';
      document.getElementById('btnDeleteTransWeb').style.display = 'none';
      backdrop.classList.add('open');
    },

    openTransEditModal(rawIndex) {
      if (!isEditorOrAdmin()) {
        toast('เฉพาะสิทธิ์ Editor หรือ Admin เท่านั้นที่สามารถแก้ไขงานสายส่งได้', 'warning');
        return;
      }
      const list = window.appState?.data?.transmissionLines;
      if (!Array.isArray(list) || !list[rawIndex]) return;
      const item = list[rawIndex];
      editingTransIndex = rawIndex;
      editingTransOriginalKey = normKey(item.name);
      editingTransLiveSynced = !!(item._liveProjectId && item._liveProgressSynced);
      editingTransMeta = {
        _liveProjectId: item._liveProjectId,
        _autoFromProject: item._autoFromProject,
        _liveActiveYears: item._liveActiveYears,
        _liveStatus: item._liveStatus,
        workCategory: item.workCategory
      };

      const backdrop = TransmissionUI.ensureModal();
      TransmissionUI.populateDatalists();

      const yr = Number(item.reportYear) || getSelectedYearInt();
      const prevKey = `progress${yr - 1}`;
      const monthlyKey = `monthly${yr}`;
      const mObj = (item[monthlyKey] && typeof item[monthlyKey] === 'object') ? item[monthlyKey] : (item.monthly2569 || {});
      const prevVal = item[prevKey] !== undefined ? Number(item[prevKey]) : (Number(item.progress2568) || 0);

      document.getElementById('transModalHeading').textContent = `แก้ไขสายส่ง 115 kV ลำดับที่ ${item.no || (rawIndex + 1)}`;
      document.getElementById('tmProject').value = item.project || '';
      document.getElementById('tmBuilder').value = item.builder || '';
      document.getElementById('tmName').value = item.name || '';
      document.getElementById('tmCircuitKm').value = item.circuitKm !== undefined ? String(item.circuitKm) : '0';
      document.getElementById('tmReportYear').value = String(yr);
      document.getElementById('tmPrevCarryLabel').textContent = `สะสมปี ${yr - 1} (%)`;
      document.getElementById('tmMonthlyHeading').innerHTML = `<i class="fa-regular fa-calendar-days"></i> ผลงานรายเดือน ปี ${yr} (%) — ป้อนเฉพาะเดือนที่มีผลงาน`;
      document.getElementById('tmPrevCarry').value = String(prevVal);

      let sumM = 0;
      backdrop.querySelectorAll('#tmMonthlyGrid input').forEach(inp => {
        const m = inp.getAttribute('data-month');
        const v = Number(mObj[m]) || 0;
        sumM += v;
        inp.value = v > 0 ? String(v) : '';
      });

      const curTotal = Number(item.displayProgress ?? item.totalProgress) || 0;
      const totalInput = document.getElementById('tmTotalProgress');
      const autoChk = document.getElementById('tmAutoCalcTotal');
      const banner = document.getElementById('tmLiveSyncBanner');
      const presetRow = document.getElementById('tmPresetRow');

      if (editingTransLiveSynced) {
        banner.style.display = 'flex';
        const safeName = escHtml(item.name).replace(/'/g, "\\'");
        banner.innerHTML = `
          <div>
            <strong><i class="fa-solid fa-arrows-rotate"></i> โครงการนี้ซิงค์ความก้าวหน้าสดจากแผนงานย่อย (WBS)</strong>
            <span>ระบบคำนวณ % สะสม (${curTotal}%) จากหน้า "รายละเอียดรายโครงการ" อัตโนมัติ — คุณยังแก้ไขผลงานรายเดือน ผู้ก่อสร้าง และหมายเหตุหน้างานที่นี่ได้</span>
          </div>
          <button type="button" class="pcts-pro-btn pcts-pro-btn-secondary" style="white-space:nowrap;padding:5px 10px;font-size:12px;" onclick="window.PCTSConstructionManager.closeTransModal(); if(window.openPsctmItemProjectDetail) window.openPsctmItemProjectDetail('${safeName}', 'transmission');">
            <i class="fa-solid fa-arrow-up-right-from-square"></i> เปิดแก้ WBS
          </button>
        `;
        totalInput.value = String(curTotal);
        totalInput.disabled = true;
        autoChk.checked = false;
        autoChk.disabled = true;
        presetRow.style.display = 'none';
      } else {
        banner.style.display = 'none';
        totalInput.disabled = false;
        totalInput.value = String(curTotal);
        autoChk.disabled = false;
        autoChk.checked = Math.abs(Math.min(100, prevVal + sumM) - curTotal) < 0.05;
        presetRow.style.display = 'flex';
      }

      document.getElementById('tmRemarks').value = item.remarks || '';
      document.getElementById('btnDeleteTransWeb').style.display = 'inline-flex';
      backdrop.classList.add('open');
    },

    closeTransModal() {
      document.getElementById('pctsTransEditorModal')?.classList.remove('open');
    },

    async saveTransFromModal() {
      if (!isEditorOrAdmin()) return;
      const btn = document.getElementById('btnSaveTransWeb');
      const origHtml = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังบันทึก...';

      try {
        const yr = parseInt(document.getElementById('tmReportYear').value, 10) || getSelectedYearInt();
        const prevYr = yr - 1;
        const carryVal = Math.max(0, Math.min(100, parseFloat(document.getElementById('tmPrevCarry').value) || 0));
        const monthlyObj = {};
        document.querySelectorAll('#tmMonthlyGrid input').forEach(inp => {
          const m = inp.getAttribute('data-month');
          const v = parseFloat(inp.value);
          if (!isNaN(v) && v > 0) monthlyObj[m] = Math.round(v * 100) / 100;
        });

        const payload = {
          project: document.getElementById('tmProject').value.trim(),
          name: document.getElementById('tmName').value.trim(),
          circuitKm: Math.max(0, parseFloat(document.getElementById('tmCircuitKm').value) || 0),
          builder: document.getElementById('tmBuilder').value.trim(),
          reportYear: yr,
          prevYear: prevYr,
          totalProgress: Math.max(0, Math.min(100, parseFloat(document.getElementById('tmTotalProgress').value) || 0)),
          remarks: document.getElementById('tmRemarks').value.trim(),
          _webEditedAt: new Date().toISOString(),
          _webEditedBy: getActorInfo().name,
          _dashboardManualOverride: true
        };
        if (editingTransMeta && editingTransMeta._liveProjectId !== undefined) {
          payload._liveProjectId = editingTransMeta._liveProjectId;
          if (editingTransMeta._autoFromProject) payload._autoFromProject = true;
          if (editingTransMeta._liveActiveYears) payload._liveActiveYears = editingTransMeta._liveActiveYears;
          if (editingTransMeta._liveStatus) payload._liveStatus = editingTransMeta._liveStatus;
          if (editingTransMeta.workCategory) payload.workCategory = editingTransMeta.workCategory;
        }

        if (editingTransMeta && editingTransMeta._liveProjectId !== undefined && !editingTransLiveSynced) {
          const derivedStatus = payload.totalProgress >= 100 ? 'แล้วเสร็จ' : 'อยู่ระหว่างก่อสร้าง';
          payload._liveStatus = derivedStatus;
          await syncStatusBackToLiveProject(editingTransMeta._liveProjectId, derivedStatus);
        }

        let beforePct = '';
        const transOut = await saveWithRowMerge((fresh) => {
          if (!Array.isArray(fresh.transmissionLines)) fresh.transmissionLines = [];
          let targetIdx = editingTransIndex;
          if (editingTransMeta && editingTransMeta._liveProjectId !== undefined) {
            const byPid = fresh.transmissionLines.findIndex(x => x && String(x._liveProjectId) === String(editingTransMeta._liveProjectId));
            if (byPid >= 0) targetIdx = byPid;
          }
          if (editingTransOriginalKey && (!fresh.transmissionLines[targetIdx] || normKey(fresh.transmissionLines[targetIdx].name) !== editingTransOriginalKey)) {
            const found = fresh.transmissionLines.findIndex(x => x && normKey(x.name) === editingTransOriginalKey);
            if (found >= 0) targetIdx = found;
          }

          if (editingTransIndex >= 0 && fresh.transmissionLines[targetIdx]) {
            const prev = fresh.transmissionLines[targetIdx];
            beforePct = `${Number(prev.totalProgress || 0)}%`;
            const mergedItem = {
              ...prev,
              ...payload,
              no: prev.no || (targetIdx + 1)
            };
            mergedItem[`progress${prevYr}`] = carryVal;
            if (prevYr === 2568) mergedItem.progress2568 = carryVal;
            mergedItem[`monthly${yr}`] = monthlyObj;
            if (yr === 2569) mergedItem.monthly2569 = monthlyObj;
            if (editingTransLiveSynced) {
              mergedItem.totalProgress = prev.totalProgress;
            }
            fresh.transmissionLines[targetIdx] = mergedItem;
          } else {
            const newItem = {
              no: fresh.transmissionLines.length + 1,
              ...payload
            };
            newItem[`progress${prevYr}`] = carryVal;
            if (prevYr === 2568) newItem.progress2568 = carryVal;
            newItem[`monthly${yr}`] = monthlyObj;
            if (yr === 2569) newItem.monthly2569 = monthlyObj;
            fresh.transmissionLines.push(newItem);
          }
          fresh.transmissionLines.forEach((t, i) => { t.no = i + 1; });
        }, {
          module: 'project',
          action: editingTransIndex >= 0 ? 'update' : 'create',
          targetName: `[สายส่ง 115 kV] ${payload.name}`,
          summary: `${editingTransIndex >= 0 ? 'อัปเดต' : 'เพิ่ม'}สถานะงานก่อสร้างสายส่ง 115 kV (${payload.project} • ${payload.circuitKm} วงจร-กม.)`,
          beforeVal: beforePct,
          afterVal: `${payload.totalProgress}%`
        });

        this.closeTransModal();
        if (transOut?.saveRes?.supabaseSaved === false && window.DashboardStorage?.isSupabaseConfigured?.()) {
          const reason = transOut?.saveRes?.supabaseError || 'กรุณาตรวจสอบการเข้าสู่ระบบหรืออินเทอร์เน็ตแล้วลองใหม่';
          toast(`บันทึกในเครื่องแล้ว แต่ซิงค์แดชบอร์ดขึ้น Cloud ไม่สำเร็จ: ${reason}`, 'warning');
        } else {
          toast(editingTransIndex >= 0 ? 'บันทึกการแก้ไขงานสายส่ง 115 kV เรียบร้อยแล้ว' : 'เพิ่มงานก่อสร้างสายส่ง 115 kV เรียบร้อยแล้ว');
        }
      } catch (err) {
        console.error('[ConstructionManager] Save trans error:', err);
        toast('บันทึกไม่สำเร็จ: ' + (err?.message || err), 'error');
      } finally {
        btn.disabled = false;
        btn.innerHTML = origHtml;
      }
    },

    async deleteCurrentTrans() {
      if (!isEditorOrAdmin() || editingTransIndex < 0) return;
      const item = window.appState?.data?.transmissionLines?.[editingTransIndex];
      if (!item) return;
      if (!confirm(`ยืนยันลบรายการสายส่ง 115 kV "${item.name}" ออกจากแดชบอร์ดหรือไม่?`)) return;

      try {
        const targetKey = normKey(item.name);
        const targetLiveId = (item._liveProjectId !== undefined && item._liveProjectId !== null) ? String(item._liveProjectId) : '';
        await saveWithRowMerge((fresh) => {
          if (!Array.isArray(fresh.transmissionLines)) fresh.transmissionLines = [];
          const idx = fresh.transmissionLines.findIndex(x => x && (
            (targetLiveId && String(x._liveProjectId) === targetLiveId) ||
            normKey(x.name) === targetKey
          ));
          if (idx >= 0) fresh.transmissionLines.splice(idx, 1);
          fresh.transmissionLines.forEach((t, i) => { t.no = i + 1; });
          if (targetLiveId) {
            if (!Array.isArray(fresh._excludedLiveProjectIds)) fresh._excludedLiveProjectIds = [];
            if (!fresh._excludedLiveProjectIds.includes(targetLiveId)) fresh._excludedLiveProjectIds.push(targetLiveId);
          }
        }, {
          module: 'project',
          action: 'delete',
          targetName: `[สายส่ง 115 kV] ${item.name}`,
          summary: `ลบรายการงานสายส่ง 115 kV ออกจากแดชบอร์ด (${item.project || '-'})`,
          beforeVal: `${Number(item.totalProgress || 0)}%`,
          afterVal: 'ลบรายการแล้ว'
        });
        this.closeTransModal();
        toast('ลบรายการสายส่ง 115 kV เรียบร้อยแล้ว');
      } catch (err) {
        toast('ลบไม่สำเร็จ: ' + (err?.message || err), 'error');
      }
    },

    // --- Substation Detail Modal Handlers ---
    openSubAddModal() {
      if (!isEditorOrAdmin()) {
        toast('เฉพาะสิทธิ์ Editor หรือ Admin เท่านั้นที่สามารถเพิ่มงานสถานีไฟฟ้าได้', 'warning');
        return;
      }
      editingSubIndex = -1;
      editingSubOriginalKey = '';
      editingSubLiveSynced = false;
      editingSubMeta = null;

      const backdrop = SubstationUI.ensureModal();
      SubstationUI.populateDatalist();
      document.getElementById('subModalHeading').textContent = 'เพิ่มงานก่อสร้างสถานีไฟฟ้าใหม่';
      document.getElementById('smLiveSyncBanner').style.display = 'none';
      document.getElementById('smProject').value = '';
      document.getElementById('smWbs').value = '';
      document.getElementById('smName').value = '';
      document.getElementById('smContractor').value = 'กฟภ. ดำเนินการเอง';
      document.getElementById('smContract').value = '';
      document.getElementById('smDuration').value = '';
      document.getElementById('smProgress').disabled = false;
      document.getElementById('smProgress').value = '0';
      document.getElementById('smPresetRow').style.display = 'flex';
      document.getElementById('smSupervisor').value = '';
      document.getElementById('smCommittee').value = '';
      document.getElementById('smStatusText').value = '';
      document.getElementById('btnDeleteSubWeb').style.display = 'none';
      backdrop.classList.add('open');
    },

    openSubEditModal(rawIndex) {
      if (!isEditorOrAdmin()) {
        toast('เฉพาะสิทธิ์ Editor หรือ Admin เท่านั้นที่สามารถแก้ไขงานสถานีไฟฟ้าได้', 'warning');
        return;
      }
      const list = window.appState?.data?.substationsDetail;
      if (!Array.isArray(list) || !list[rawIndex]) return;
      const item = list[rawIndex];
      editingSubIndex = rawIndex;
      editingSubOriginalKey = normKey(item.name);
      editingSubLiveSynced = !!(item._liveProjectId && item._liveProgressSynced);
      editingSubMeta = {
        _liveProjectId: item._liveProjectId,
        _autoFromProject: item._autoFromProject,
        _liveActiveYears: item._liveActiveYears,
        _liveStatus: item._liveStatus
      };

      const backdrop = SubstationUI.ensureModal();
      SubstationUI.populateDatalist();
      const curProg = Number(item.displayProgress ?? item.progress) || 0;

      document.getElementById('subModalHeading').textContent = `แก้ไขสถานีไฟฟ้า ลำดับที่ ${item.no || (rawIndex + 1)}`;
      document.getElementById('smProject').value = item.project || '';
      document.getElementById('smWbs').value = item.wbs || '';
      document.getElementById('smName').value = item.name || '';
      document.getElementById('smContractor').value = item.contractor || '';
      document.getElementById('smContract').value = item.contract || '';
      document.getElementById('smDuration').value = item.duration !== undefined ? String(item.duration) : '';
      document.getElementById('smSupervisor').value = item.supervisor || '';
      document.getElementById('smCommittee').value = item.committee || '';
      document.getElementById('smStatusText').value = item.statusText || '';

      const progInput = document.getElementById('smProgress');
      const banner = document.getElementById('smLiveSyncBanner');
      const presetRow = document.getElementById('smPresetRow');

      if (editingSubLiveSynced) {
        banner.style.display = 'flex';
        const safeName = escHtml(item.name).replace(/'/g, "\\'");
        banner.innerHTML = `
          <div>
            <strong><i class="fa-solid fa-arrows-rotate"></i> สถานีนี้ซิงค์ความก้าวหน้าสดจากแผนงานย่อย (WBS)</strong>
            <span>ระบบคำนวณ % (${curProg}%) จากเมนู "รายละเอียดรายโครงการ" อัตโนมัติ — คุณยังแก้ไขสัญญา ผู้ควบคุมงาน และสถานะหน้างานที่นี่ได้</span>
          </div>
          <button type="button" class="pcts-pro-btn pcts-pro-btn-secondary" style="white-space:nowrap;padding:5px 10px;font-size:12px;" onclick="window.PCTSConstructionManager.closeSubModal(); if(window.openPsctmItemProjectDetail) window.openPsctmItemProjectDetail('${safeName}', 'substation');">
            <i class="fa-solid fa-arrow-up-right-from-square"></i> เปิดแก้ WBS
          </button>
        `;
        progInput.value = String(curProg);
        progInput.disabled = true;
        presetRow.style.display = 'none';
      } else {
        banner.style.display = 'none';
        progInput.disabled = false;
        progInput.value = String(curProg);
        presetRow.style.display = 'flex';
      }

      document.getElementById('btnDeleteSubWeb').style.display = 'inline-flex';
      backdrop.classList.add('open');
    },

    closeSubModal() {
      document.getElementById('pctsSubEditorModal')?.classList.remove('open');
    },

    async saveSubFromModal() {
      if (!isEditorOrAdmin()) return;
      const btn = document.getElementById('btnSaveSubWeb');
      const origHtml = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังบันทึก...';

      try {
        const payload = {
          project: document.getElementById('smProject').value.trim(),
          wbs: document.getElementById('smWbs').value.trim() || '-',
          name: document.getElementById('smName').value.trim(),
          contractor: document.getElementById('smContractor').value.trim(),
          contract: document.getElementById('smContract').value.trim() || '-',
          duration: document.getElementById('smDuration').value.trim(),
          progress: Math.max(0, Math.min(100, parseFloat(document.getElementById('smProgress').value) || 0)),
          supervisor: document.getElementById('smSupervisor').value.trim(),
          committee: document.getElementById('smCommittee').value.trim(),
          statusText: document.getElementById('smStatusText').value.trim(),
          _webEditedAt: new Date().toISOString(),
          _webEditedBy: getActorInfo().name,
          _dashboardManualOverride: true
        };
        if (editingSubMeta && editingSubMeta._liveProjectId !== undefined) {
          payload._liveProjectId = editingSubMeta._liveProjectId;
          if (editingSubMeta._autoFromProject) payload._autoFromProject = true;
          if (editingSubMeta._liveActiveYears) payload._liveActiveYears = editingSubMeta._liveActiveYears;
          if (editingSubMeta._liveStatus) payload._liveStatus = editingSubMeta._liveStatus;
        }

        if (editingSubMeta && editingSubMeta._liveProjectId !== undefined && !editingSubLiveSynced) {
          const derivedStatus = payload.progress >= 100 ? 'แล้วเสร็จ' : 'อยู่ระหว่างก่อสร้าง';
          payload._liveStatus = derivedStatus;
          await syncStatusBackToLiveProject(editingSubMeta._liveProjectId, derivedStatus);
        }

        let beforePct = '';
        const subOut = await saveWithRowMerge((fresh) => {
          if (!Array.isArray(fresh.substationsDetail)) fresh.substationsDetail = [];
          let targetIdx = editingSubIndex;
          if (editingSubMeta && editingSubMeta._liveProjectId !== undefined) {
            const byPid = fresh.substationsDetail.findIndex(x => x && String(x._liveProjectId) === String(editingSubMeta._liveProjectId));
            if (byPid >= 0) targetIdx = byPid;
          }
          if (editingSubOriginalKey && (!fresh.substationsDetail[targetIdx] || normKey(fresh.substationsDetail[targetIdx].name) !== editingSubOriginalKey)) {
            const found = fresh.substationsDetail.findIndex(x => x && normKey(x.name) === editingSubOriginalKey);
            if (found >= 0) targetIdx = found;
          }

          let finalIdx = targetIdx;
          if (editingSubIndex >= 0 && fresh.substationsDetail[targetIdx]) {
            const prev = fresh.substationsDetail[targetIdx];
            beforePct = `${Number(prev.progress || 0)}%`;
            const mergedItem = { ...prev, ...payload, no: prev.no || (targetIdx + 1) };
            if (editingSubLiveSynced) mergedItem.progress = prev.progress;
            fresh.substationsDetail[targetIdx] = mergedItem;
          } else {
            const newItem = { no: fresh.substationsDetail.length + 1, admin: 'กรย.(ก3)', ...payload };
            fresh.substationsDetail.push(newItem);
            finalIdx = fresh.substationsDetail.length - 1;
          }
          fresh.substationsDetail.forEach((s, i) => { s.no = i + 1; });
          syncDetailItemToMacro(fresh, finalIdx, fresh.substationsDetail[finalIdx]);
        }, {
          module: 'project',
          action: editingSubIndex >= 0 ? 'update' : 'create',
          targetName: `[สถานีไฟฟ้า] ${payload.name}`,
          summary: `${editingSubIndex >= 0 ? 'อัปเดต' : 'เพิ่ม'}สถานะงานก่อสร้างสถานีไฟฟ้า (${payload.project} • WBS: ${payload.wbs})`,
          beforeVal: beforePct,
          afterVal: `${payload.progress}%`
        });

        this.closeSubModal();
        if (subOut?.saveRes?.supabaseSaved === false && window.DashboardStorage?.isSupabaseConfigured?.()) {
          const reason = subOut?.saveRes?.supabaseError || 'กรุณาตรวจสอบการเข้าสู่ระบบหรืออินเทอร์เน็ตแล้วลองใหม่';
          toast(`บันทึกในเครื่องแล้ว แต่ซิงค์แดชบอร์ดขึ้น Cloud ไม่สำเร็จ: ${reason}`, 'warning');
        } else {
          toast(editingSubIndex >= 0 ? 'บันทึกการแก้ไขสถานีไฟฟ้าและอัปเดตภาพรวม 30 สถานีแล้ว' : 'เพิ่มรายการสถานีไฟฟ้าใหม่เรียบร้อยแล้ว');
        }
      } catch (err) {
        console.error('[ConstructionManager] Save sub error:', err);
        toast('บันทึกไม่สำเร็จ: ' + (err?.message || err), 'error');
      } finally {
        btn.disabled = false;
        btn.innerHTML = origHtml;
      }
    },

    async deleteCurrentSub() {
      if (!isEditorOrAdmin() || editingSubIndex < 0) return;
      const item = window.appState?.data?.substationsDetail?.[editingSubIndex];
      if (!item) return;
      if (!confirm(`ยืนยันลบรายการสถานีไฟฟ้า "${item.name}" ออกจากตารางรายละเอียดหรือไม่?`)) return;

      try {
        const targetKey = normKey(item.name);
        const targetLiveId = (item._liveProjectId !== undefined && item._liveProjectId !== null) ? String(item._liveProjectId) : '';
        await saveWithRowMerge((fresh) => {
          if (!Array.isArray(fresh.substationsDetail)) fresh.substationsDetail = [];
          const idx = fresh.substationsDetail.findIndex(x => x && (
            (targetLiveId && String(x._liveProjectId) === targetLiveId) ||
            normKey(x.name) === targetKey
          ));
          if (idx >= 0) fresh.substationsDetail.splice(idx, 1);
          fresh.substationsDetail.forEach((s, i) => { s.no = i + 1; });
          // Remove auto-added macro station & re-index detailIndex in macro summary
          (fresh.substationsSummary?.programs || []).forEach(prog => {
            if (!Array.isArray(prog.stations)) return;
            if (targetLiveId) {
              prog.stations = prog.stations.filter(st => !(st && st._autoFromProject && String(st._liveProjectId) === targetLiveId));
            }
            prog.stations.forEach(st => {
              const found = fresh.substationsDetail.findIndex(sd => normKey(sd.name) === normKey(st.name));
              if (found >= 0) st.detailIndex = found;
              else delete st.detailIndex;
            });
          });
          recomputeMacroSummaryTotals(fresh);
          if (targetLiveId) {
            if (!Array.isArray(fresh._excludedLiveProjectIds)) fresh._excludedLiveProjectIds = [];
            if (!fresh._excludedLiveProjectIds.includes(targetLiveId)) fresh._excludedLiveProjectIds.push(targetLiveId);
          }
        }, {
          module: 'project',
          action: 'delete',
          targetName: `[สถานีไฟฟ้า] ${item.name}`,
          summary: `ลบรายการสถานีไฟฟ้าออกจากตารางรายละเอียด (${item.project || '-'})`,
          beforeVal: `${Number(item.progress || 0)}%`,
          afterVal: 'ลบรายการแล้ว'
        });
        this.closeSubModal();
        toast('ลบรายการสถานีไฟฟ้าเรียบร้อยแล้ว');
      } catch (err) {
        toast('ลบไม่สำเร็จ: ' + (err?.message || err), 'error');
      }
    },

    // --- 30-Station Macro Modal Handlers ---
    openMacroStationAddModal(defaultProgramName = '') {
      if (!isEditorOrAdmin()) {
        toast('เฉพาะสิทธิ์ Editor หรือ Admin เท่านั้นที่สามารถเพิ่มสถานีไฟฟ้าได้', 'warning');
        return;
      }
      const progs = window.appState?.data?.substationsSummary?.programs || [];
      if (!progs.length) {
        toast('ไม่พบข้อมูลแผนงานสถานีไฟฟ้า', 'warning');
        return;
      }
      editingMacroProgIdx = -1;
      editingMacroStationIdx = -1;
      editingMacroOrigName = '';

      const backdrop = MacroStationUI.ensureModal();
      const sel = document.getElementById('msProgramSelect');
      sel.innerHTML = progs.map((p, i) => `<option value="${i}">${escHtml(p.name)}</option>`).join('');
      if (defaultProgramName && defaultProgramName !== 'all') {
        const pi = progs.findIndex(p => p.name === defaultProgramName);
        if (pi >= 0) sel.value = String(pi);
      }

      document.getElementById('macroStationHeading').textContent = 'เพิ่มสถานีไฟฟ้าในแผนงาน (ภาพรวม 30 สถานี)';
      document.getElementById('msStatusSelect').value = 'procuring';
      document.getElementById('msName').value = '';
      document.getElementById('msCategory').value = 'ก่อสร้างใหม่';
      document.getElementById('msNotes').value = '';
      document.getElementById('msPromoteWbs').value = '';
      document.getElementById('msPromoteContractor').value = 'กฟภ. ดำเนินการเอง';
      document.getElementById('msPromoteToDetail').checked = true;
      document.getElementById('btnDeleteMacroStation').style.display = 'none';
      backdrop._togglePromoteVisibility();
      backdrop.classList.add('open');
    },

    openMacroStationEditModal(progIndex, stationIndex) {
      if (!isEditorOrAdmin()) {
        toast('เฉพาะสิทธิ์ Editor หรือ Admin เท่านั้นที่สามารถแก้ไขสถานะสถานีไฟฟ้าได้', 'warning');
        return;
      }
      const progs = window.appState?.data?.substationsSummary?.programs || [];
      const prog = progs[progIndex];
      const st = prog?.stations?.[stationIndex];
      if (!st) return;

      editingMacroProgIdx = progIndex;
      editingMacroStationIdx = stationIndex;
      editingMacroOrigName = normKey(st.name);

      const backdrop = MacroStationUI.ensureModal();
      const sel = document.getElementById('msProgramSelect');
      sel.innerHTML = progs.map((p, i) => `<option value="${i}">${escHtml(p.name)}</option>`).join('');
      sel.value = String(progIndex);

      document.getElementById('macroStationHeading').textContent = `แก้ไขสถานะสถานี: ${st.name}`;
      document.getElementById('msStatusSelect').value = st.status || 'procuring';
      document.getElementById('msName').value = st.name || '';
      document.getElementById('msCategory').value = st.category || '';
      document.getElementById('msNotes').value = st.notes || '';
      document.getElementById('msPromoteWbs').value = '';
      document.getElementById('msPromoteContractor').value = 'กฟภ. ดำเนินการเอง';
      document.getElementById('msPromoteToDetail').checked = true;
      document.getElementById('btnDeleteMacroStation').style.display = 'inline-flex';
      backdrop._togglePromoteVisibility();
      backdrop.classList.add('open');
    },

    closeMacroModal() {
      document.getElementById('pctsMacroStationModal')?.classList.remove('open');
    },

    async saveMacroFromModal() {
      if (!isEditorOrAdmin()) return;
      const btn = document.getElementById('btnSaveMacroStation');
      const origHtml = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังบันทึก...';

      try {
        const targetProgIdx = parseInt(document.getElementById('msProgramSelect').value, 10) || 0;
        const nextStatus = document.getElementById('msStatusSelect').value;
        const nextName = document.getElementById('msName').value.trim();
        const nextCategory = document.getElementById('msCategory').value.trim() || 'สถานีไฟฟ้า';
        const nextNotes = document.getElementById('msNotes').value.trim();
        const shouldPromote = document.getElementById('msPromoteBox')?.style.display !== 'none'
          && document.getElementById('msPromoteToDetail')?.checked;
        const promoteWbs = document.getElementById('msPromoteWbs')?.value.trim() || '-';
        const promoteContractor = document.getElementById('msPromoteContractor')?.value.trim() || 'กฟภ. ดำเนินการเอง';

        let prevStatusLabel = '';
        let linkedLiveProjectId = null;
        const macroOut = await saveWithRowMerge((fresh) => {
          const progs = fresh.substationsSummary?.programs || [];
          const destProg = progs[targetProgIdx];
          if (!destProg) throw new Error('ไม่พบแผนงานเป้าหมาย');
          if (!Array.isArray(destProg.stations)) destProg.stations = [];

          let stObj = null;
          if (editingMacroProgIdx >= 0 && editingMacroStationIdx >= 0) {
            const srcProg = progs[editingMacroProgIdx];
            if (srcProg && Array.isArray(srcProg.stations)) {
              let actualIdx = editingMacroStationIdx;
              if (editingMacroOrigName && srcProg.stations[actualIdx] && normKey(srcProg.stations[actualIdx].name) !== editingMacroOrigName) {
                const found = srcProg.stations.findIndex(s => s && normKey(s.name) === editingMacroOrigName);
                if (found >= 0) actualIdx = found;
              }
              if (srcProg.stations[actualIdx]) {
                stObj = srcProg.stations[actualIdx];
                prevStatusLabel = STATUS_LABELS[stObj.status] || stObj.statusLabel || '';
                if (editingMacroProgIdx !== targetProgIdx) {
                  srcProg.stations.splice(actualIdx, 1);
                  destProg.stations.push(stObj);
                }
              }
            }
          }

          if (!stObj) {
            stObj = {};
            destProg.stations.push(stObj);
          }

          stObj.name = nextName;
          stObj.category = nextCategory;
          stObj.status = nextStatus;
          stObj.statusLabel = STATUS_LABELS[nextStatus] || nextStatus;
          stObj.notes = nextNotes;
          stObj._webEditedAt = new Date().toISOString();
          stObj._webEditedBy = getActorInfo().name;
          if (stObj._liveProjectId !== undefined && stObj._liveProjectId !== null) {
            linkedLiveProjectId = stObj._liveProjectId;
          }

          // Sync with substationsDetail
          if (!Array.isArray(fresh.substationsDetail)) fresh.substationsDetail = [];
          const detailMatchIdx = (typeof stObj.detailIndex === 'number' && fresh.substationsDetail[stObj.detailIndex])
            ? stObj.detailIndex
            : fresh.substationsDetail.findIndex(sd => sd && normKey(sd.name) === normKey(nextName));

          if (detailMatchIdx >= 0) {
            stObj.detailIndex = detailMatchIdx;
            const det = fresh.substationsDetail[detailMatchIdx];
            if (det && det._liveProjectId !== undefined && det._liveProjectId !== null && linkedLiveProjectId === null) {
              linkedLiveProjectId = det._liveProjectId;
            }
            if (nextStatus === 'completed' && !det._liveProjectId) {
              det.progress = 100;
              det._webEditedAt = stObj._webEditedAt;
            }
          } else if (shouldPromote && nextStatus === 'inProgress') {
            fresh.substationsDetail.push({
              no: fresh.substationsDetail.length + 1,
              admin: 'กรย.(ก3)',
              project: destProg.name,
              name: nextName,
              wbs: promoteWbs,
              contractor: promoteContractor,
              contract: '-',
              duration: '',
              progress: 0,
              supervisor: '-',
              committee: '',
              statusText: nextNotes || 'เริ่มดำเนินงานก่อสร้าง',
              _webEditedAt: stObj._webEditedAt,
              _webEditedBy: stObj._webEditedBy
            });
            stObj.detailIndex = fresh.substationsDetail.length - 1;
          }

          recomputeMacroSummaryTotals(fresh);
        }, {
          module: 'project',
          action: editingMacroStationIdx >= 0 ? 'update' : 'create',
          targetName: `[ภาพรวม 30 สถานี] ${nextName}`,
          summary: `${editingMacroStationIdx >= 0 ? 'ปรับสถานะ' : 'เพิ่ม'}สถานีไฟฟ้าในแผนงานภาพรวม${shouldPromote ? ' และเพิ่มเข้าตารางกำลังก่อสร้างอัตโนมัติ' : ''}`,
          beforeVal: prevStatusLabel,
          afterVal: STATUS_LABELS[nextStatus] || nextStatus
        });

        // Push Macro status update back to linked PCTS project so applyLiveProjects doesn't revert it
        if (linkedLiveProjectId !== null) {
          const macroToPcts = {
            completed: 'แล้วเสร็จ',
            inProgress: 'อยู่ระหว่างก่อสร้าง',
            procuring: 'อยู่ระหว่างจัดจ้าง'
          };
          const targetPctsStatus = macroToPcts[nextStatus];
          if (targetPctsStatus) {
            await syncStatusBackToLiveProject(linkedLiveProjectId, targetPctsStatus);
          }
        }

        this.closeMacroModal();
        if (macroOut?.saveRes?.supabaseSaved === false && window.DashboardStorage?.isSupabaseConfigured?.()) {
          const reason = macroOut?.saveRes?.supabaseError || 'กรุณาตรวจสอบการเข้าสู่ระบบหรืออินเทอร์เน็ตแล้วลองใหม่';
          toast(`บันทึกในเครื่องแล้ว แต่ซิงค์สถานะขึ้น Cloud ไม่สำเร็จ: ${reason}`, 'warning');
        } else {
          toast('อัปเดตสถานะสถานีไฟฟ้าและยอดรวมแผนงานเรียบร้อยแล้ว');
        }
      } catch (err) {
        console.error('[ConstructionManager] Save macro station error:', err);
        toast('บันทึกไม่สำเร็จ: ' + (err?.message || err), 'error');
      } finally {
        btn.disabled = false;
        btn.innerHTML = origHtml;
      }
    },

    async deleteCurrentMacroStation() {
      if (!isEditorOrAdmin() || editingMacroProgIdx < 0 || editingMacroStationIdx < 0) return;
      const st = window.appState?.data?.substationsSummary?.programs?.[editingMacroProgIdx]?.stations?.[editingMacroStationIdx];
      if (!st) return;
      if (!confirm(`ยืนยันลบสถานี "${st.name}" ออกจากรายการภาพรวมแผนงานหรือไม่?`)) return;

      try {
        const targetKey = normKey(st.name);
        await saveWithRowMerge((fresh) => {
          const prog = fresh.substationsSummary?.programs?.[editingMacroProgIdx];
          if (!prog || !Array.isArray(prog.stations)) return;
          const idx = prog.stations.findIndex(s => s && normKey(s.name) === targetKey);
          if (idx >= 0) prog.stations.splice(idx, 1);
          recomputeMacroSummaryTotals(fresh);
        }, {
          module: 'project',
          action: 'delete',
          targetName: `[ภาพรวม 30 สถานี] ${st.name}`,
          summary: 'ลบสถานีไฟฟ้าออกจากรายการภาพรวมแผนงาน',
          beforeVal: STATUS_LABELS[st.status] || st.statusLabel || '',
          afterVal: 'ลบรายการแล้ว'
        });
        this.closeMacroModal();
        toast('ลบสถานีไฟฟ้าออกจากแผนงานเรียบร้อยแล้ว');
      } catch (err) {
        toast('ลบไม่สำเร็จ: ' + (err?.message || err), 'error');
      }
    },

    // --- Excel Upload Smart Merge Guard Modal ---
    confirmExcelImport(existingData, incomingParsed, fileName) {
      return new Promise((resolve) => {
        const counts = countProtectedWebEdits(existingData);
        const totalProtected = counts.permitsEnhanced + counts.webPermits + counts.webTrans + counts.webSubs + counts.webMacro;

        let backdrop = document.getElementById('pctsExcelMergeModal');
        if (!backdrop) {
          backdrop = document.createElement('div');
          backdrop.id = 'pctsExcelMergeModal';
          backdrop.className = 'pcts-pro-backdrop';
          backdrop.style.zIndex = '10110';
          document.body.appendChild(backdrop);
        }

        const summaryLines = [];
        if (counts.webTrans > 0) summaryLines.push(`• งานสายส่ง 115 kV ที่แก้ผ่านเว็บ: <strong>${counts.webTrans} รายการ</strong>`);
        if (counts.webSubs > 0) summaryLines.push(`• งานสถานีไฟฟ้าที่แก้ผ่านเว็บ: <strong>${counts.webSubs} รายการ</strong>`);
        if (counts.webMacro > 0) summaryLines.push(`• สถานะภาพรวม 30 สถานีที่แก้ผ่านเว็บ: <strong>${counts.webMacro} สถานี</strong>`);
        if (counts.webPermits > 0 || counts.permitsEnhanced > 0) {
          summaryLines.push(`• งานขออนุญาตที่มีไฟล์แนบ PDF / SLA / แก้ผ่านเว็บ: <strong>${Math.max(counts.webPermits, counts.permitsEnhanced)} รายการ</strong>`);
        }

        backdrop.innerHTML = `
          <div class="pcts-pro-dialog" onclick="event.stopPropagation()">
            <div class="pcts-pro-hdr">
              <div class="pcts-pro-hdr-title">
                <i class="fa-solid fa-file-excel" style="font-size:22px;"></i>
                <div>
                  <h3>ยืนยันรูปแบบการนำเข้าไฟล์ Excel</h3>
                  <p>${escHtml(fileName || 'Excel Workbook')}</p>
                </div>
              </div>
              <button type="button" class="pcts-pro-close" id="btnExcelMergeCancelX">&times;</button>
            </div>
            <div class="pcts-pro-body">
              <div class="digest-kpi-strip" style="grid-template-columns:repeat(3,minmax(0,1fr));">
                <div class="digest-kpi-mini"><span>สายส่งในไฟล์ใหม่</span><strong>${(incomingParsed.transmissionLines || []).length} งาน</strong></div>
                <div class="digest-kpi-mini"><span>สถานีในไฟล์ใหม่</span><strong>${(incomingParsed.substationsDetail || []).length} แห่ง</strong></div>
                <div class="digest-kpi-mini"><span>ขออนุญาตในไฟล์ใหม่</span><strong>${(incomingParsed.permits || []).length} งาน</strong></div>
              </div>

              ${totalProtected > 0 ? `
                <div class="permit-sla-alert-bar" style="flex-direction:column;align-items:flex-start;gap:4px;">
                  <div><i class="fa-solid fa-shield-halved"></i> ตรวจพบข้อมูลที่แก้ไขผ่านเว็บ / เอกสารแนบ PDF / SLA เดิมในระบบ:</div>
                  <div style="font-size:12px;font-weight:500;line-height:1.6;">${summaryLines.join('<br>')}</div>
                </div>
              ` : `
                <div style="padding:10px 12px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;font-size:12.5px;color:#475569;margin-bottom:10px;">
                  ตรวจสอบรูปแบบไฟล์ Excel ผ่านเรียบร้อยแล้ว กรุณาเลือกรูปแบบการนำเข้าข้อมูลขึ้น Supabase Cloud
                </div>
              `}

              <div class="cm-merge-options">
                <button type="button" class="cm-merge-card recommended" id="btnExcelImportSmartMerge">
                  <div class="cm-merge-card-icon"><i class="fa-solid fa-code-merge"></i></div>
                  <div>
                    <strong>ผสานข้อมูลอัจฉริยะ (Smart Merge) <span class="cm-rec-tag">แนะนำ</span></strong>
                    <p>อัปเดตข้อมูลจาก Excel ใหม่ โดยยังคงเก็บรักษาไฟล์แนบ PDF, วันที่ยื่น SLA และรายการที่แก้ไขผ่านเว็บล่าสุดไว้ไม่ให้สูญหาย</p>
                  </div>
                </button>
                <button type="button" class="cm-merge-card danger-opt" id="btnExcelImportReplaceAll">
                  <div class="cm-merge-card-icon"><i class="fa-solid fa-arrows-rotate"></i></div>
                  <div>
                    <strong>แทนที่ข้อมูลทั้งหมดด้วยไฟล์ Excel (Replace All)</strong>
                    <p>ใช้ข้อมูลทั้งหมดจากไฟล์ Excel ใหม่ 100% (ระบบยังคงเก็บสำเนาชุดเดิมไว้ในประวัติการอัปโหลดเผื่อกดย้อนกลับ)</p>
                  </div>
                </button>
              </div>
            </div>
            <div class="pcts-pro-ftr">
              <span style="font-size:11.5px;color:#64748b;">บันทึกประวัติย้อนหลังอัตโนมัติทุกครั้ง</span>
              <button type="button" class="pcts-pro-btn pcts-pro-btn-secondary" id="btnExcelMergeCancel">ยกเลิกการอัปโหลด</button>
            </div>
          </div>
        `;

        const finish = (choice) => {
          backdrop.classList.remove('open');
          resolve(choice);
        };
        backdrop.onclick = () => finish('cancel');
        backdrop.querySelector('#btnExcelMergeCancelX').onclick = () => finish('cancel');
        backdrop.querySelector('#btnExcelMergeCancel').onclick = () => finish('cancel');
        backdrop.querySelector('#btnExcelImportSmartMerge').onclick = () => finish('merge');
        backdrop.querySelector('#btnExcelImportReplaceAll').onclick = () => finish('replace');
        backdrop.classList.add('open');
      });
    },

    // --- Automatic Sync from PCTS Project Create / Edit / Delete -> PSCTM Dashboard Cloud ---
    async syncProjectToDashboard(project, options = {}) {
      if (!project || project.id === undefined || project.id === null || !project.name) {
        return { synced: false, reason: 'invalid_project' };
      }
      if (!isEditorOrAdmin()) {
        return { synced: false, reason: 'unauthorized' };
      }
      const helpers = window.psctmProjectSyncHelpers;
      if (!helpers) {
        return { synced: false, reason: 'helpers_unavailable' };
      }

      const pid = String(project.id);
      const syncEnabled = helpers.getProjectSyncEnabled(project);
      const cat = helpers.getProjectDashboardCategory(project);
      const nowIso = new Date().toISOString();
      const actorName = getActorInfo().name;

      try {
        let actionTaken = 'updated';
        await saveWithRowMerge((fresh) => {
          if (!Array.isArray(fresh.transmissionLines)) fresh.transmissionLines = [];
          if (!Array.isArray(fresh.substationsDetail)) fresh.substationsDetail = [];
          if (!Array.isArray(fresh._excludedLiveProjectIds)) fresh._excludedLiveProjectIds = [];
          if (typeof helpers.ensureSubstationsEnriched === 'function') {
            helpers.ensureSubstationsEnriched(fresh);
          }

          if (!syncEnabled) {
            // User explicitly opted out of dashboard sync for this project
            fresh.transmissionLines = fresh.transmissionLines.filter(t => !(t && t._autoFromProject && String(t._liveProjectId) === pid));
            fresh.substationsDetail = fresh.substationsDetail.filter(s => !(s && s._autoFromProject && String(s._liveProjectId) === pid));
            (fresh.substationsSummary?.programs || []).forEach(prog => {
              if (Array.isArray(prog.stations)) {
                prog.stations = prog.stations.filter(st => !(st && st._autoFromProject && String(st._liveProjectId) === pid));
              }
            });
            if (!fresh._excludedLiveProjectIds.includes(pid)) {
              fresh._excludedLiveProjectIds.push(pid);
            }
            fresh.transmissionLines.forEach((t, i) => { if (t) t.no = i + 1; });
            fresh.substationsDetail.forEach((s, i) => { if (s) s.no = i + 1; });
            recomputeMacroSummaryTotals(fresh);
            actionTaken = 'excluded';
            return;
          }

          // Re-enable if previously excluded
          fresh._excludedLiveProjectIds = fresh._excludedLiveProjectIds.filter(x => String(x) !== pid);

          if (cat === 'transmission' || cat === 'protection') {
            // If project previously lived in substations as auto-created, remove old substation entries
            fresh.substationsDetail = fresh.substationsDetail.filter(s => !(s && s._autoFromProject && String(s._liveProjectId) === pid));
            (fresh.substationsSummary?.programs || []).forEach(prog => {
              if (Array.isArray(prog.stations)) {
                prog.stations = prog.stations.filter(st => !(st && st._autoFromProject && String(st._liveProjectId) === pid));
              }
            });

            let matchIdx = fresh.transmissionLines.findIndex(t => t && String(t._liveProjectId) === pid);
            if (matchIdx < 0 && cat === 'transmission') {
              const nk = helpers.normalizeFacilityKey(project.name);
              if (nk) {
                matchIdx = fresh.transmissionLines.findIndex(t => t && helpers.normalizeFacilityKey(t.name) === nk);
              }
            }

            if (matchIdx >= 0) {
              const existing = fresh.transmissionLines[matchIdx];
              const updated = helpers.buildTransmissionItemFromProject(project, fresh, {
                ...existing,
                _dashboardManualOverride: false
              });
              updated._webEditedAt = nowIso;
              updated._webEditedBy = actorName;
              fresh.transmissionLines[matchIdx] = updated;
              actionTaken = 'updated';
            } else {
              const created = helpers.buildTransmissionItemFromProject(project, fresh, null);
              created._webEditedAt = nowIso;
              created._webEditedBy = actorName;
              fresh.transmissionLines.push(created);
              actionTaken = 'added';
            }
          } else {
            // Substation (permanent or temporary)
            // If project previously lived in transmissionLines as auto-created, remove old transmission entry
            fresh.transmissionLines = fresh.transmissionLines.filter(t => !(t && t._autoFromProject && String(t._liveProjectId) === pid));

            let matchIdx = fresh.substationsDetail.findIndex(s => s && String(s._liveProjectId) === pid);
            if (matchIdx < 0) {
              const nk = helpers.normalizeFacilityKey(project.name);
              if (nk) {
                matchIdx = fresh.substationsDetail.findIndex(s => s && helpers.normalizeFacilityKey(s.name) === nk);
              }
            }

            let finalIdx = matchIdx;
            if (matchIdx >= 0) {
              const existing = fresh.substationsDetail[matchIdx];
              const updated = helpers.buildSubstationItemFromProject(project, fresh, {
                ...existing,
                _dashboardManualOverride: false
              });
              updated._webEditedAt = nowIso;
              updated._webEditedBy = actorName;
              fresh.substationsDetail[matchIdx] = updated;
              actionTaken = 'updated';
            } else {
              const created = helpers.buildSubstationItemFromProject(project, fresh, null);
              created._webEditedAt = nowIso;
              created._webEditedBy = actorName;
              fresh.substationsDetail.push(created);
              finalIdx = fresh.substationsDetail.length - 1;
              actionTaken = 'added';
            }

            // Also sync into Macro Summary programs
            if (fresh.substationsSummary && Array.isArray(fresh.substationsSummary.programs)) {
              // If user changed explicit program name for an auto-created station, move it cleanly
              const detailItem = fresh.substationsDetail[finalIdx];
              const targetProgName = detailItem?.project || '';
              if (targetProgName) {
                fresh.substationsSummary.programs.forEach(pr => {
                  if (!Array.isArray(pr.stations) || pr.name === targetProgName) return;
                  pr.stations = pr.stations.filter(st => !(st && st._autoFromProject && String(st._liveProjectId) === pid));
                });
              }
              helpers.upsertSubstationInMacroSummary(fresh, project, finalIdx, detailItem);
              (fresh.substationsSummary.programs || []).forEach(pr => {
                (pr.stations || []).forEach(st => {
                  if (st && String(st._liveProjectId) === pid) {
                    st._webEditedAt = nowIso;
                    st._webEditedBy = actorName;
                  }
                });
              });
            }
          }

          // Renumber & re-link all detailIndex cleanly
          fresh.transmissionLines.forEach((t, i) => { if (t) t.no = i + 1; });
          fresh.substationsDetail.forEach((s, i) => { if (s) s.no = i + 1; });
          if (fresh.substationsSummary && Array.isArray(fresh.substationsSummary.programs)) {
            fresh.substationsSummary.programs.forEach(prog => {
              (prog.stations || []).forEach(st => {
                if (!st) return;
                const dIdx = fresh.substationsDetail.findIndex(sd =>
                  sd && (
                    (st._liveProjectId !== undefined && sd._liveProjectId !== undefined && String(sd._liveProjectId) === String(st._liveProjectId)) ||
                    (helpers.normalizeFacilityKey(sd.name) && helpers.normalizeFacilityKey(sd.name) === helpers.normalizeFacilityKey(st.name))
                  )
                );
                if (dIdx >= 0) st.detailIndex = dIdx;
                else delete st.detailIndex;
              });
            });
            recomputeMacroSummaryTotals(fresh);
          }
        }, {
          module: 'project',
          action: options.isNew ? 'create' : 'update',
          targetName: `[แดชบอร์ดอัตโนมัติ] ${project.name}`,
          summary: syncEnabled
            ? `${options.isNew ? 'เพิ่มโครงการใหม่' : 'อัปเดตข้อมูลโครงการ'}เข้าหน้าแดชบอร์ดโดยอัตโนมัติ (${project.workType || '-'})`
            : `ปิดการแสดงผลโครงการบนหน้าแดชบอร์ด`,
          afterVal: project.status || '-'
        });

        return { synced: true, action: actionTaken };
      } catch (err) {
        console.warn('[ConstructionManager] Auto dashboard sync warning:', err?.message || err);
        return { synced: false, error: err?.message || String(err) };
      }
    },

    async removeProjectFromDashboard(projectId, projectName = '') {
      if (projectId === undefined || projectId === null) return { removed: false };
      if (!isEditorOrAdmin()) return { removed: false };
      const pid = String(projectId);
      const helpers = window.psctmProjectSyncHelpers;

      try {
        let removedAny = false;
        await saveWithRowMerge((fresh) => {
          if (Array.isArray(fresh.transmissionLines)) {
            const beforeLen = fresh.transmissionLines.length;
            fresh.transmissionLines = fresh.transmissionLines.filter(t => {
              if (!t) return false;
              if (String(t._liveProjectId) === pid) {
                if (t._autoFromProject) return false;
                delete t._liveProjectId;
                delete t._liveProgressSynced;
              }
              return true;
            });
            if (fresh.transmissionLines.length !== beforeLen) removedAny = true;
            fresh.transmissionLines.forEach((t, i) => { t.no = i + 1; });
          }

          if (Array.isArray(fresh.substationsDetail)) {
            const beforeLen = fresh.substationsDetail.length;
            fresh.substationsDetail = fresh.substationsDetail.filter(s => {
              if (!s) return false;
              if (String(s._liveProjectId) === pid) {
                if (s._autoFromProject) return false;
                delete s._liveProjectId;
                delete s._liveProgressSynced;
              }
              return true;
            });
            if (fresh.substationsDetail.length !== beforeLen) removedAny = true;
            fresh.substationsDetail.forEach((s, i) => { s.no = i + 1; });
          }

          if (fresh.substationsSummary && Array.isArray(fresh.substationsSummary.programs)) {
            fresh.substationsSummary.programs.forEach(prog => {
              if (!Array.isArray(prog.stations)) return;
              const beforeLen = prog.stations.length;
              prog.stations = prog.stations.filter(st => {
                if (!st) return false;
                if (String(st._liveProjectId) === pid) {
                  if (st._autoFromProject) return false;
                  delete st._liveProjectId;
                }
                return true;
              });
              if (prog.stations.length !== beforeLen) removedAny = true;
              prog.stations.forEach(st => {
                const nk = helpers ? helpers.normalizeFacilityKey(st.name) : normKey(st.name);
                const dIdx = (fresh.substationsDetail || []).findIndex(sd =>
                  sd && ((helpers ? helpers.normalizeFacilityKey(sd.name) : normKey(sd.name)) === nk)
                );
                if (dIdx >= 0) st.detailIndex = dIdx;
                else delete st.detailIndex;
              });
            });
            recomputeMacroSummaryTotals(fresh);
          }

          if (Array.isArray(fresh._excludedLiveProjectIds)) {
            fresh._excludedLiveProjectIds = fresh._excludedLiveProjectIds.filter(x => String(x) !== pid);
          }
        }, {
          module: 'project',
          action: 'delete',
          targetName: `[แดชบอร์ดอัตโนมัติ] ${projectName || 'โครงการ #' + pid}`,
          summary: 'ลบโครงการที่เชื่อมโยงออกจากหน้าแดชบอร์ดโดยอัตโนมัติ',
          afterVal: 'ลบรายการแล้ว'
        });

        return { removed: removedAny };
      } catch (err) {
        console.warn('[ConstructionManager] Auto dashboard remove warning:', err?.message || err);
        return { removed: false, error: err?.message || String(err) };
      }
    }
  };

  window.PCTSConstructionManager = PCTSConstructionManager;
})();
