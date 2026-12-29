/**
 * ============================================================================
 * PCTS v8.1 — PEA LINE Notification Engine (window.PEALineNotifier)
 * แผนกจัดการงานก่อสร้างระบบส่งและสถานีไฟฟ้า (ผจส.กรย.(ก3)) กฟก.3
 * ============================================================================
 * แจ้งเตือนเข้า LINE OA & กลุ่มไลน์แผนกอัตโนมัติ (ผ่าน Google Apps Script Broadcast Webhook
 * ตัวเดียวกับระบบรายงานผลงานเดิม พร้อมซิงค์การตั้งค่าผ่าน Supabase หลักของ PCTS) เมื่อ:
 *   1. พนักงานรายงานผลงาน / อัปเดต / อนุมัติผลงาน (บันทึกผลงานพนักงาน)
 *   2. พนักงานบันทึกผลการก่อสร้าง / รายงานความก้าวหน้าโครงการ / Punch List (ยกเว้น Pole Matrix ไม่แจ้งเตือน)
 */
(function () {
    'use strict';

    // Security: department LINE webhook URL is stored exclusively in Supabase Edge Function Secret (LINE_WEBHOOK_URL)
    // and relayed through authenticated Edge Function `line-proxy` (Admin/Editor JWT required).
    const PROXY_SENTINEL = 'supabase://line-proxy';
    const LOCAL_STORAGE_KEY = 'pcts_line_config_v1';
    const CLOUD_ROW_ID = 'pcts_line_config_v1';

    let cachedConfig = null;

    function showLineToast(msg, type = 'success') {
        if (typeof window.Toastify === 'function') {
            const bg = type === 'error'
                ? 'linear-gradient(135deg, #ef4444, #dc2626)'
                : (type === 'warning'
                    ? 'linear-gradient(135deg, #f59e0b, #d97706)'
                    : 'linear-gradient(135deg, #06C755, #059669)');
            window.Toastify({
                text: msg,
                duration: 3400,
                gravity: 'top',
                position: 'right',
                style: {
                    background: bg,
                    borderRadius: '10px',
                    fontFamily: "'Prompt', 'Sarabun', sans-serif",
                    fontSize: '13px',
                    fontWeight: '600',
                    boxShadow: '0 8px 20px rgba(6, 199, 85, 0.25)'
                }
            }).showToast();
        }
    }

    function fmtDateBE(val) {
        if (typeof window.formatDateBE === 'function') {
            return window.formatDateBE(val || new Date());
        }
        const d = val ? new Date(val) : new Date();
        if (isNaN(d.getTime())) return String(val || '-');
        return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear() + 543}`;
    }

    function fmtNowDateAndTime() {
        const now = new Date();
        const datePart = fmtDateBE(now);
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        return `${datePart} เวลา ${hh}:${mm} น.`;
    }

    function truncateText(str, maxLen = 260) {
        const s = String(str || '').replace(/\s+/g, ' ').trim();
        if (!s) return '-';
        return s.length > maxLen ? (s.slice(0, maxLen - 1) + '…') : s;
    }

    function getCurrentReporterFallback() {
        const info = (typeof window.getCurrentUserInfo === 'function') ? (window.getCurrentUserInfo() || {}) : {};
        const name = document.getElementById('uploaderFullName')?.value?.trim()
            || info.name
            || window.currentUserName
            || 'ผู้ปฏิบัติงาน ผจส.กรย.(ก3)';
        const empId = document.getElementById('uploaderEmpId')?.value?.trim()
            || info.employee_id
            || window.currentUserEmpId
            || '';
        const position = document.getElementById('uploaderPosition')?.value?.trim()
            || info.position
            || window.currentUserPosition
            || '';
        return { name, empId, position };
    }

    let fallbackLineSb = null;
    function getSupabaseClient() {
        if (window.db && typeof window.db.from === 'function') return window.db;
        if (fallbackLineSb) return fallbackLineSb;
        const cfg = window.SUPABASE_CONFIG;
        if (cfg && cfg.url && cfg.anonKey && window.supabase && typeof window.supabase.createClient === 'function') {
            fallbackLineSb = window.supabase.createClient(cfg.url, cfg.anonKey, { auth: { persistSession: false } });
            return fallbackLineSb;
        }
        return null;
    }

    function getTableName() {
        return (window.SUPABASE_CONFIG && window.SUPABASE_CONFIG.tableName) || 'dashboard_data';
    }

    const PEALineNotifier = {
        DEFAULT_WEBHOOK_URL: PROXY_SENTINEL,

        getConfig() {
            const def = {
                webhookUrl: '',
                notifyToken: '',
                enableEmployeeWork: true,
                enableConstructionProgress: true,
                useSecureProxy: true,
                isCloudSynced: false
            };

            try {
                const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed && typeof parsed === 'object') {
                        const rawUrl = String(parsed.webhookUrl || '').trim();
                        // Treat empty, proxy sentinel, or legacy GAS default URL as secure proxy mode
                        if (rawUrl && rawUrl !== PROXY_SENTINEL && !rawUrl.includes('script.google.com/macros/s/AKfycbyEw9Y_')) {
                            def.webhookUrl = rawUrl;
                            def.useSecureProxy = false;
                        }
                        if (parsed.notifyToken) def.notifyToken = String(parsed.notifyToken).trim();
                        if (typeof parsed.enableEmployeeWork === 'boolean') def.enableEmployeeWork = parsed.enableEmployeeWork;
                        if (typeof parsed.enableConstructionProgress === 'boolean') def.enableConstructionProgress = parsed.enableConstructionProgress;
                        if (parsed.isCloudSynced) def.isCloudSynced = true;
                    }
                }
            } catch (_) { }

            cachedConfig = def;
            return def;
        },

        saveLocalConfig(cfg) {
            const rawUrl = String(cfg.webhookUrl || '').trim();
            const isDefaultProxy = !rawUrl || rawUrl === PROXY_SENTINEL || rawUrl.includes('script.google.com/macros/s/AKfycbyEw9Y_');
            const cleanUrl = isDefaultProxy ? '' : rawUrl;
            const next = {
                webhookUrl: cleanUrl,
                notifyToken: String(cfg.notifyToken || '').trim(),
                enableEmployeeWork: cfg.enableEmployeeWork !== false,
                enableConstructionProgress: cfg.enableConstructionProgress !== false,
                useSecureProxy: isDefaultProxy,
                isCloudSynced: Boolean(cfg.isCloudSynced)
            };
            cachedConfig = next;
            try {
                localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
            } catch (_) { }
            return next;
        },

        async syncFromCloud() {
            const sb = getSupabaseClient();
            if (!sb) return { success: false };
            try {
                const { data, error } = await sb
                    .from(getTableName())
                    .select('data')
                    .eq('id', CLOUD_ROW_ID)
                    .maybeSingle();
                if (!error && data && data.data && typeof data.data === 'object') {
                    const cloudCfg = data.data;
                    this.saveLocalConfig({
                        webhookUrl: cloudCfg.webhookUrl || '',
                        notifyToken: cloudCfg.notifyToken || '',
                        enableEmployeeWork: cloudCfg.enableEmployeeWork !== false,
                        enableConstructionProgress: cloudCfg.enableConstructionProgress !== false,
                        isCloudSynced: true
                    });
                    return { success: true, config: this.getConfig() };
                }
            } catch (err) {
                console.warn('[PEALineNotifier] syncFromCloud warning:', err);
            }
            return { success: false };
        },

        async saveConfig(cfg) {
            const saved = this.saveLocalConfig(cfg);
            let cloudSynced = false;
            const sb = getSupabaseClient();
            if (sb) {
                try {
                    const nowMs = Date.now();
                    const nowTxt = fmtNowDateAndTime();
                    const rep = getCurrentReporterFallback();
                    const { error } = await sb.from(getTableName()).upsert({
                        id: CLOUD_ROW_ID,
                        file_name: `${CLOUD_ROW_ID}.json`,
                        last_updated: nowTxt,
                        saved_at: nowMs,
                        saved_at_text: nowTxt,
                        uploaded_by: rep.name,
                        data: {
                            webhookUrl: saved.webhookUrl,
                            notifyToken: saved.notifyToken,
                            enableEmployeeWork: saved.enableEmployeeWork,
                            enableConstructionProgress: saved.enableConstructionProgress,
                            updatedAt: new Date().toISOString()
                        }
                    });
                    if (!error) {
                        cloudSynced = true;
                        this.saveLocalConfig({ ...saved, isCloudSynced: true });
                    }
                } catch (err) {
                    console.warn('[PEALineNotifier] saveConfig cloud warning:', err);
                }
            }
            return { success: true, cloudSynced, config: this.getConfig() };
        },

        async sendNotification({ title, message, fields = [], tag = 'pcts_alert', authorName = '', photoUrl = '', silentToast = false }) {
            // Hard guard: ไม่ส่งแจ้งเตือน LINE ทุกกรณีที่เกี่ยวข้องกับการเพิ่มเสาหรืออัปเดต Pole Matrix เท่านั้น
            if (
                window._pctsSuppressLineForPoleMatrix ||
                tag === 'construction_pole_matrix' ||
                /pole[_\s-]*matrix|tower[_\s-]*matrix/i.test(String(tag || '')) ||
                /pole\s*matrix/i.test(String(title || ''))
            ) {
                return { skipped: true, reason: 'pole_matrix_disabled' };
            }

            const cfg = cachedConfig || this.getConfig();
            const customWebhookUrl = (cfg.webhookUrl || '').trim();
            const notifyToken = (cfg.notifyToken || '').trim();

            const ver = window.PCTS_APP_VERSION || 'v8.29';
            let text = `⚡ [ระบบ PCTS ${ver} • ผจส.กรย.(ก3)]\n${title}\n────────────────\n`;
            if (message) {
                text += `${message}\n`;
            }
            if (Array.isArray(fields)) {
                fields.forEach(f => {
                    if (f && f.label && f.value !== undefined && f.value !== null && String(f.value).trim() !== '') {
                        text += `• ${f.label}: ${f.value}\n`;
                    }
                });
            }
            if (photoUrl && /^https?:\/\//i.test(photoUrl)) {
                text += `• ดูภาพหน้างาน: ${photoUrl}\n`;
            }
            const appOrigin = (typeof window !== 'undefined' && /^https?:\/\//i.test(window.location.origin) && !/localhost|127\.0\.0\.1/.test(window.location.hostname))
                ? window.location.origin
                : 'https://pcts-psctm.vercel.app';
            text += `• เปิดระบบบนเบราว์เซอร์หลัก: ${appOrigin}/?openExternalBrowser=1\n`;
            text += `────────────────\n📅 แจ้งเมื่อ: ${fmtNowDateAndTime()}`;

            let webhookSuccess = false;
            let tokenSuccess = false;

            const payload = {
                source: `PCTS ${ver} (ผจส.กรย.(ก3))`,
                tag,
                title,
                message: message || '',
                author: authorName,
                authorName,
                reporter: authorName,
                employeeName: authorName,
                imageUrl: photoUrl || '',
                fullText: text,
                text,
                content: text,
                fields,
                timestamp: new Date().toISOString()
            };

            // Preferred secure path: relay via authenticated Supabase Edge Function (`line-proxy`)
            const sb = getSupabaseClient();
            if (sb && sb.functions && typeof sb.functions.invoke === 'function') {
                try {
                    let hasAuthSession = false;
                    if (typeof window.ensureCloudAuthSession === 'function') {
                        const authRes = await window.ensureCloudAuthSession();
                        hasAuthSession = Boolean(authRes.hasSession);
                    } else if (sb.auth && typeof sb.auth.getSession === 'function') {
                        const { data: sessData } = await sb.auth.getSession();
                        hasAuthSession = Boolean(sessData?.session);
                    }
                    if (hasAuthSession) {
                        const invokeBody = customWebhookUrl ? { payload, customWebhookUrl } : { payload };
                        const { data: proxyData, error: proxyErr } = await sb.functions.invoke('line-proxy', {
                            body: invokeBody
                        });
                        if (!proxyErr && proxyData && proxyData.success) {
                            webhookSuccess = true;
                        } else if (proxyErr) {
                            console.warn('[PEALineNotifier] line-proxy invoke warning:', proxyErr.message || proxyErr);
                        }
                    }
                } catch (err) {
                    console.warn('[PEALineNotifier] line-proxy error:', err);
                }
            }

            // Fallback only if user explicitly configured a custom webhook URL and proxy call failed
            if (!webhookSuccess && customWebhookUrl) {
                const isGas = customWebhookUrl.includes('script.google.com');
                if (isGas) {
                    try {
                        const controller = new AbortController();
                        const timer = setTimeout(() => controller.abort(), 12000);
                        await fetch(customWebhookUrl, {
                            method: 'POST',
                            mode: 'no-cors',
                            signal: controller.signal,
                            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                            body: JSON.stringify(payload)
                        });
                        clearTimeout(timer);
                        webhookSuccess = true;
                    } catch (err) {
                        console.warn('[PEALineNotifier] Custom GAS webhook error:', err);
                    }
                } else {
                    try {
                        const res = await fetch(customWebhookUrl, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(payload)
                        });
                        webhookSuccess = res.ok || res.status === 200 || res.status === 204;
                    } catch (_) {
                        try {
                            await fetch(customWebhookUrl, {
                                method: 'POST',
                                mode: 'no-cors',
                                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                                body: JSON.stringify(payload)
                            });
                            webhookSuccess = true;
                        } catch (err2) {
                            console.warn('[PEALineNotifier] Custom webhook error:', err2);
                        }
                    }
                }
            }

            if (notifyToken) {
                try {
                    const params = new URLSearchParams();
                    params.append('message', text);
                    const proxyUrls = [
                        'https://corsproxy.io/?' + encodeURIComponent('https://notify-api.line.me/api/notify'),
                        'https://notify-api.line.me/api/notify'
                    ];
                    for (const u of proxyUrls) {
                        try {
                            const controller = new AbortController();
                            const timer = setTimeout(() => controller.abort(), 6000);
                            const res = await fetch(u, {
                                method: 'POST',
                                signal: controller.signal,
                                headers: {
                                    'Authorization': `Bearer ${notifyToken}`,
                                    'Content-Type': 'application/x-www-form-urlencoded'
                                },
                                body: params.toString()
                            });
                            clearTimeout(timer);
                            if (res.ok) {
                                tokenSuccess = true;
                                break;
                            }
                        } catch (_) { }
                    }
                } catch (_) { }
            }

            const ok = webhookSuccess || tokenSuccess;
            if (!silentToast && ok) {
                showLineToast('📲 ส่งแจ้งเตือนเข้า LINE เรียบร้อยแล้ว');
            }
            return { success: ok, webhookSuccess, tokenSuccess };
        },

        /**
         * 1) แจ้งเตือนเมื่อพนักงานรายงานผลงาน / แก้ไข / อนุมัติผลงาน (บันทึกผลงานพนักงาน)
         */
        async notifyEmployeeWorkReport(report, opts = {}) {
            const cfg = this.getConfig();
            if (!cfg.enableEmployeeWork || !report) return { skipped: true };

            const action = opts.action || 'create'; // 'create' | 'update' | 'approve'
            const empName = opts.employeeName || 'พนักงาน ผจส.กรย.(ก3)';
            const empCode = opts.employeeCode || '';
            const catLabel = opts.categoryLabel || report.category || '-';
            const isApproved = (report.status || 'approved') === 'approved';
            const isRejected = report.status === 'rejected';

            let title = '📝 มีการบันทึกรายงานผลงานพนักงานใหม่';
            if (action === 'approve') {
                title = '✅ อนุมัติรายงานผลงานพนักงานเรียบร้อยแล้ว';
            } else if (action === 'reject' || isRejected) {
                title = '↩️ ส่งกลับรายงานผลงานพนักงานเพื่อแก้ไขเพิ่มเติม';
            } else if (action === 'update') {
                title = isApproved ? '✏️ มีการอัปเดตรายงานผลงานพนักงาน' : '⏳ อัปเดตรายงานผลงานพนักงาน (รอ Admin อนุมัติ)';
            } else if (!isApproved) {
                title = '⏳ มีรายงานผลงานพนักงานใหม่ (รอ Admin อนุมัติ)';
            }

            const atts = Array.isArray(report.attachments) ? report.attachments : [];
            const firstImg = atts.find(a => a && a.url && (/image/i.test(a.type || '') || /\.(jpe?g|png|webp|gif)(\?|$)/i.test(a.url)));
            const reporterDisplay = empCode ? `${empName} (${empCode})` : empName;
            const statusText = isApproved ? 'อนุมัติแล้ว (นับเป็นผลงาน)' : (isRejected ? 'ส่งกลับแก้ไข' : 'รอ Admin อนุมัติ');

            return this.sendNotification({
                title,
                message: `หัวข้อ: ${report.title || '-'}`,
                fields: [
                    { label: 'ผู้ปฏิบัติงาน', value: reporterDisplay },
                    { label: 'ประเภทงาน', value: catLabel },
                    { label: 'วันที่ปฏิบัติงาน', value: fmtDateBE(report.work_date) },
                    { label: 'สถานที่', value: report.location || '-' },
                    { label: 'รายละเอียด', value: truncateText(report.description || report.title, 220) },
                    ...(opts.reason ? [{ label: 'หมายเหตุจาก Admin', value: opts.reason }] : []),
                    ...(atts.length > 0 ? [{ label: 'รูปภาพ/ไฟล์แนบ', value: `${atts.length} ไฟล์` }] : []),
                    { label: 'สถานะ', value: statusText }
                ],
                tag: `emp_work_${action}`,
                authorName: reporterDisplay,
                photoUrl: firstImg ? firstImg.url : ''
            });
        },

        /**
         * 2) แจ้งเตือนเมื่อบันทึกผลการก่อสร้าง (รายงานความก้าวหน้า WBS / Punch List / Pole Matrix)
         */
        async notifyConstructionProgress(info = {}) {
            const cfg = this.getConfig();
            if (!cfg.enableConstructionProgress) return { skipped: true };

            const kind = info.kind || 'wbs_progress'; // 'wbs_progress' | 'punch_list' (pole_matrix disabled)
            // ปิดการแจ้งเตือน LINE เฉพาะการเพิ่มเสาหรืออัปเดตข้อมูลใดๆ ที่เกี่ยวกับ Pole Matrix เท่านั้น
            if (
                window._pctsSuppressLineForPoleMatrix ||
                kind === 'pole_matrix' ||
                info.isPoleMatrix ||
                /pole[_\s-]*matrix|tower[_\s-]*matrix/i.test(String(kind || ''))
            ) {
                return { skipped: true, reason: 'pole_matrix_disabled' };
            }

            const fallbackRep = getCurrentReporterFallback();
            const repName = info.reporterName || fallbackRep.name;
            const repEmpId = info.empId || fallbackRep.empId;
            const reporterDisplay = repEmpId ? `${repName} (${repEmpId})` : repName;

            if (kind === 'punch_list') {
                const actionMap = {
                    create: '📋 บันทึกผลการตรวจรับงานก่อสร้าง (Punch List ใหม่)',
                    resolve: '🔧 บันทึกผลการแก้ไขงานก่อสร้าง (Punch List)',
                    close: '✅ ตรวจรับปิดรายการแก้ไขงานก่อสร้าง (Punch List)',
                    reopen: '🔁 เปิดรายการตรวจรับซ้ำ (Punch List)'
                };
                return this.sendNotification({
                    title: actionMap[info.action] || actionMap.create,
                    message: `โครงการ: ${info.projectName || '-'}`,
                    fields: [
                        { label: 'รายการตรวจรับ', value: info.itemTitle || '-' },
                        ...(info.location ? [{ label: 'ตำแหน่ง/จุดงาน', value: info.location }] : []),
                        ...(info.details ? [{ label: 'รายละเอียด', value: truncateText(info.details, 200) }] : []),
                        { label: 'สถานะรายการ', value: info.statusLabel || '-' },
                        { label: 'ผู้บันทึก', value: reporterDisplay },
                        { label: 'วันที่บันทึก', value: fmtDateBE(info.workDate || new Date()) }
                    ],
                    tag: `construction_punch_${info.action || 'create'}`,
                    authorName: reporterDisplay,
                    photoUrl: info.photoUrl || ''
                });
            }

            if (kind === 'pole_matrix') {
                return { skipped: true, reason: 'pole_matrix_disabled' };
            }

            // Default: Primary WBS Construction Progress Report (#editorForm)
            const prevPct = (info.prevTaskActual !== undefined && info.prevTaskActual !== null && !isNaN(Number(info.prevTaskActual)))
                ? `${Number(info.prevTaskActual).toFixed(2)}%`
                : null;
            const newPct = (info.newTaskActual !== undefined && info.newTaskActual !== null && !isNaN(Number(info.newTaskActual)))
                ? `${Number(info.newTaskActual).toFixed(2)}%`
                : '-';
            const taskProgressDisplay = (prevPct && prevPct !== newPct)
                ? `${prevPct} ➡️ ${newPct}`
                : newPct;

            const overallNum = Number(info.overallProgress || 0);
            const overallDisplay = overallNum >= 100
                ? `100.00% (แล้วเสร็จสมบูรณ์ 🎉)`
                : `${overallNum.toFixed(2)}% (${info.projectStatus || 'อยู่ระหว่างก่อสร้าง'})`;

            const photoCount = Number(info.photoCount || 0);

            return this.sendNotification({
                title: '🏗️ บันทึกผลการก่อสร้าง / รายงานความก้าวหน้าโครงการ',
                message: `โครงการ: ${info.projectName || '-'}`,
                fields: [
                    ...(info.workType ? [{ label: 'ประเภทโครงการ', value: info.workType }] : []),
                    { label: 'หมวดงานย่อย (WBS)', value: info.taskName || '-' },
                    { label: 'ผลงานหมวดนี้', value: taskProgressDisplay },
                    { label: 'ความก้าวหน้ารวมโครงการ', value: overallDisplay },
                    ...(info.description ? [{ label: 'รายละเอียดผลการก่อสร้าง', value: truncateText(info.description, 220) }] : []),
                    ...(photoCount > 0 ? [{ label: 'ภาพถ่ายหน้างาน', value: `${photoCount} ภาพ` }] : []),
                    { label: 'ผู้รายงาน', value: reporterDisplay },
                    { label: 'วันที่ปฏิบัติงาน', value: fmtDateBE(info.workDate || new Date()) }
                ],
                tag: 'construction_progress',
                authorName: reporterDisplay,
                photoUrl: info.photoUrl || ''
            });
        },

        /**
         * Modal ตั้งค่าและทดสอบระบบแจ้งเตือน LINE สำหรับ Admin & Editor
         */
        openSettingsModal() {
            const role = String(window.currentRole || 'viewer').toLowerCase();
            if (role !== 'admin' && role !== 'editor') return;

            let modal = document.getElementById('pctsLineSettingsModal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'pctsLineSettingsModal';
                modal.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.58);backdrop-filter:blur(4px);z-index:10050;display:none;align-items:center;justify-content:center;padding:16px;';
                modal.innerHTML = `
                    <div style="background:var(--card-bg,#ffffff);color:var(--text-main,#0f172a);width:100%;max-width:520px;border-radius:16px;box-shadow:0 24px 50px rgba(15,23,42,0.3);border:1px solid rgba(6,199,85,0.3);overflow:hidden;font-family:'Prompt','Sarabun',sans-serif;">
                        <div style="background:linear-gradient(135deg,#059669,#06C755);color:#fff;padding:15px 20px;display:flex;align-items:center;justify-content:space-between;">
                            <div style="display:flex;align-items:center;gap:10px;">
                                <i class="fa-brands fa-line" style="font-size:24px;"></i>
                                <div>
                                    <div style="font-size:15px;font-weight:700;line-height:1.25;">ระบบแจ้งเตือน LINE อัตโนมัติ (PCTS ${window.PCTS_APP_VERSION || 'v8.1'})</div>
                                    <div style="font-size:11.5px;opacity:0.92;">ผจส.กรย.(ก3) • แจ้งเตือนเข้า LINE OA และกลุ่มไลน์แผนก</div>
                                </div>
                            </div>
                            <button type="button" id="pctsLineModalCloseBtn" style="background:rgba(255,255,255,0.2);border:none;color:#fff;width:30px;height:30px;border-radius:50%;cursor:pointer;font-size:15px;display:flex;align-items:center;justify-content:center;">&times;</button>
                        </div>
                        <div style="padding:18px 20px;max-height:78vh;overflow-y:auto;">
                            <div style="background:rgba(6,199,85,0.09);border:1px solid rgba(6,199,85,0.3);border-radius:12px;padding:12px 14px;margin-bottom:14px;">
                                <div style="font-size:13px;font-weight:700;color:#059669;display:flex;align-items:center;gap:7px;margin-bottom:4px;">
                                    <span style="width:8px;height:8px;border-radius:50%;background:#06C755;display:inline-block;"></span>
                                    เชื่อมต่อ LINE ผ่าน Supabase Secure Proxy เรียบร้อยแล้ว
                                </div>
                                <div style="font-size:12px;color:var(--text-secondary,#475569);line-height:1.55;">
                                    URL ของ Webhook กลางถูกเก็บเป็นความลับบน Supabase Server (รองรับเฉพาะบัญชี Admin/Editor ที่เข้าสู่ระบบ) ป้องกันการสแปมจากภายนอก
                                </div>
                            </div>

                            <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:14px;">
                                <label style="display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border:1px solid var(--border-color,#e2e8f0);border-radius:10px;cursor:pointer;">
                                    <input type="checkbox" id="pctsLineChkEmpWork" style="margin-top:3px;width:16px;height:16px;accent-color:#06C755;">
                                    <div>
                                        <div style="font-size:13px;font-weight:700;">📝 แจ้งเตือนเมื่อพนักงานรายงานผลงาน</div>
                                        <div style="font-size:11.5px;color:var(--text-secondary,#64748b);">ส่งเข้า LINE เมื่อบันทึก แก้ไข หรืออนุมัติผลงานในเมนูบันทึกผลงานพนักงาน</div>
                                    </div>
                                </label>
                                <label style="display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border:1px solid var(--border-color,#e2e8f0);border-radius:10px;cursor:pointer;">
                                    <input type="checkbox" id="pctsLineChkConstruction" style="margin-top:3px;width:16px;height:16px;accent-color:#06C755;">
                                    <div>
                                        <div style="font-size:13px;font-weight:700;">🏗️ แจ้งเตือนเมื่อบันทึกผลการก่อสร้าง</div>
                                        <div style="font-size:11.5px;color:var(--text-secondary,#64748b);">ส่งเข้า LINE เมื่อรายงานความก้าวหน้าโครงการ (% WBS + รูปถ่าย) และ Punch List (ไม่รวม Pole Matrix)</div>
                                    </div>
                                </label>
                            </div>

                            <details style="margin-bottom:14px;border:1px dashed var(--border-color,#cbd5e1);border-radius:10px;padding:10px 12px;">
                                <summary style="font-size:12px;font-weight:600;color:var(--text-secondary,#475569);cursor:pointer;">ตั้งค่าขั้นสูง (LINE Webhook URL / คืนค่าเริ่มต้นแผนก)</summary>
                                <div style="margin-top:10px;display:flex;flex-direction:column;gap:8px;">
                                    <div>
                                        <label style="font-size:11.5px;font-weight:600;display:block;margin-bottom:4px;">Custom LINE Webhook URL (เว้นว่างเพื่อใช้ Secure Proxy ของแผนก)</label>
                                        <input type="url" id="pctsLineWebhookInput" placeholder="ปล่อยว่างไว้เพื่อใช้ Supabase Secure Proxy (แนะนำ)" style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid var(--border-color,#cbd5e1);border-radius:8px;font-size:12px;font-family:inherit;">
                                    </div>
                                    <div style="display:flex;justify-content:flex-end;">
                                        <button type="button" id="pctsLineResetDefaultBtn" style="background:transparent;border:1px solid #cbd5e1;border-radius:7px;padding:4px 10px;font-size:11.5px;cursor:pointer;font-family:inherit;">ใช้ Secure Proxy มาตรฐานของแผนก</button>
                                    </div>
                                </div>
                            </details>

                            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding-top:6px;border-top:1px solid var(--border-color,#e2e8f0);">
                                <button type="button" id="pctsLineTestBtn" style="background:rgba(6,199,85,0.12);color:#059669;border:1px solid rgba(6,199,85,0.35);border-radius:9px;padding:8px 13px;font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;display:inline-flex;align-items:center;gap:6px;">
                                    <i class="fa-solid fa-paper-plane"></i> ส่งข้อความทดสอบเข้า LINE
                                </button>
                                <div style="display:flex;gap:8px;">
                                    <button type="button" id="pctsLineCancelBtn" style="background:#f1f5f9;color:#334155;border:none;border-radius:9px;padding:8px 14px;font-size:12.5px;font-weight:600;cursor:pointer;font-family:inherit;">ปิด</button>
                                    <button type="button" id="pctsLineSaveBtn" style="background:linear-gradient(135deg,#059669,#06C755);color:#fff;border:none;border-radius:9px;padding:8px 16px;font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;">บันทึกตั้งค่า</button>
                                </div>
                            </div>
                        </div>
                    </div>
                `;
                document.body.appendChild(modal);

                const closeFn = () => { modal.style.display = 'none'; };
                modal.addEventListener('click', (ev) => { if (ev.target === modal) closeFn(); });
                modal.querySelector('#pctsLineModalCloseBtn').addEventListener('click', closeFn);
                modal.querySelector('#pctsLineCancelBtn').addEventListener('click', closeFn);

                modal.querySelector('#pctsLineResetDefaultBtn').addEventListener('click', () => {
                    const inp = modal.querySelector('#pctsLineWebhookInput');
                    if (inp) inp.value = '';
                    showLineToast('สลับกลับไปใช้ Supabase Secure Proxy มาตรฐานของแผนกแล้ว');
                });

                modal.querySelector('#pctsLineSaveBtn').addEventListener('click', async () => {
                    const saveBtn = modal.querySelector('#pctsLineSaveBtn');
                    saveBtn.disabled = true;
                    const res = await this.saveConfig({
                        webhookUrl: modal.querySelector('#pctsLineWebhookInput').value.trim(),
                        enableEmployeeWork: modal.querySelector('#pctsLineChkEmpWork').checked,
                        enableConstructionProgress: modal.querySelector('#pctsLineChkConstruction').checked
                    });
                    saveBtn.disabled = false;
                    showLineToast(res.cloudSynced ? '☁️ บันทึกและซิงค์การตั้งค่า LINE ทุกอุปกรณ์เรียบร้อย' : '💾 บันทึกการตั้งค่า LINE เรียบร้อย');
                    closeFn();
                });

                modal.querySelector('#pctsLineTestBtn').addEventListener('click', async () => {
                    const testBtn = modal.querySelector('#pctsLineTestBtn');
                    const orig = testBtn.innerHTML;
                    testBtn.disabled = true;
                    testBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังส่งทดสอบ...';

                    await this.saveConfig({
                        webhookUrl: modal.querySelector('#pctsLineWebhookInput').value.trim(),
                        enableEmployeeWork: modal.querySelector('#pctsLineChkEmpWork').checked,
                        enableConstructionProgress: modal.querySelector('#pctsLineChkConstruction').checked
                    });

                    const rep = getCurrentReporterFallback();
                    const res = await this.sendNotification({
                        title: `🔔 ทดสอบระบบแจ้งเตือน LINE จาก PCTS ${window.PCTS_APP_VERSION || 'v8.1'}`,
                        message: 'เชื่อมต่อระบบแจ้งเตือนผลการก่อสร้างและรายงานผลงานพนักงาน ผจส.กรย.(ก3) สำเร็จ!',
                        fields: [
                            { label: 'ผู้ทดสอบ', value: rep.empId ? `${rep.name} (${rep.empId})` : rep.name },
                            { label: 'ขอบเขตแจ้งเตือน', value: 'รายงานผลงานพนักงาน + บันทึกผลการก่อสร้าง' },
                            { label: 'สถานะ', value: '🟢 พร้อมใช้งานทุกอุปกรณ์' }
                        ],
                        tag: 'pcts_line_test',
                        authorName: rep.name,
                        silentToast: true
                    });

                    testBtn.disabled = false;
                    testBtn.innerHTML = orig;
                    if (res.success) {
                        showLineToast('🎉 ส่งข้อความทดสอบเข้า LINE สำเร็จ! กรุณาตรวจสอบในแอป LINE');
                    } else {
                        showLineToast('❌ ส่งไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตหรือ Webhook URL', 'error');
                    }
                });
            }

            const cfg = this.getConfig();
            modal.querySelector('#pctsLineChkEmpWork').checked = cfg.enableEmployeeWork !== false;
            modal.querySelector('#pctsLineChkConstruction').checked = cfg.enableConstructionProgress !== false;
            modal.querySelector('#pctsLineWebhookInput').value = cfg.webhookUrl || '';
            modal.style.display = 'flex';
        }
    };

    window.PEALineNotifier = PEALineNotifier;

    // Background sync custom overrides from primary Supabase on load
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            setTimeout(() => PEALineNotifier.syncFromCloud(), 1200);
        });
    } else {
        setTimeout(() => PEALineNotifier.syncFromCloud(), 1200);
    }
})();
