/**
 * supabaseConfig.js
 * PEA Construction & Disbursement Dashboard (PSCTM) & PCTS Unified Supabase Client
 * Single Shared Supabase Cloud Realtime Database Configuration (prevents multi-client GoTrue lock contention)
 */

window.SUPABASE_CONFIG = {
  url: 'https://maefwoecoortrvgbpmyp.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1hZWZ3b2Vjb29ydHJ2Z2JwbXlwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY2MjAwMTUsImV4cCI6MjEwMjE5NjAxNX0.oPDRRSfAo93CE4vHBErcxbBItJuN2OzWQrT3Yj6zmJo',
  tableName: 'dashboard_data',
  historyTable: 'dashboard_history'
};

// Capture initial password-recovery URL signals BEFORE Supabase SDK parses/strips URL hash & query params
if (!window._pctsInitialRecoveryState) {
  window._pctsInitialRecoveryState = (function () {
    try {
      const hashParams = new URLSearchParams(String(window.location.hash || '').replace(/^#/, ''));
      const searchParams = new URLSearchParams(window.location.search || '');
      const hashType = (hashParams.get('type') || '').toLowerCase();
      const queryRecovery = searchParams.get('pcts_recovery') === '1' || (searchParams.get('type') || '').toLowerCase() === 'recovery';
      const pkceCode = searchParams.get('code') || '';
      const errCode = hashParams.get('error_code') || searchParams.get('error_code') || hashParams.get('error') || searchParams.get('error') || '';
      const errDesc = hashParams.get('error_description') || searchParams.get('error_description') || '';
      return {
        isRecovery: hashType === 'recovery' || queryRecovery,
        pkceCode,
        errCode,
        errDesc
      };
    } catch (_) {
      return { isRecovery: false, pkceCode: '', errCode: '', errDesc: '' };
    }
  })();
}

// Deadlock-free serialized auth lock: prevents Chrome navigator.locks re-entrant freeze on logged-in startup
(function initSharedPctsSupabaseSingleton() {
  if (window.db && typeof window.db.from === 'function') return;
  if (!window.supabase || typeof window.supabase.createClient !== 'function') return;

  const lockQueues = new Map();
  function pctsNonDeadlockingAuthLock(name, acquireTimeout, fn) {
    const prev = lockQueues.get(name) || Promise.resolve();
    const timeoutMs = (typeof acquireTimeout === 'number' && acquireTimeout > 0) ? Math.min(acquireTimeout, 3000) : 2500;
    const waitPrev = Promise.race([
      prev.catch(() => {}),
      new Promise(resolve => setTimeout(resolve, timeoutMs))
    ]);
    const current = waitPrev.then(() => fn());
    lockQueues.set(name, current.catch(() => {}));
    return current;
  }

  try {
    window.db = window.supabase.createClient(
      window.SUPABASE_CONFIG.url,
      window.SUPABASE_CONFIG.anonKey,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          lock: pctsNonDeadlockingAuthLock
        }
      }
    );
  } catch (err) {
    console.warn('[PCTS Supabase] Singleton init fallback:', err);
    try {
      window.db = window.supabase.createClient(window.SUPABASE_CONFIG.url, window.SUPABASE_CONFIG.anonKey);
    } catch (_) {}
  }
})();
