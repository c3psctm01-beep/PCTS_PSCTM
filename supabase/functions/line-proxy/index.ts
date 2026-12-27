import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

async function verifyEditorOrAdmin(authHeader: string | null): Promise<{ ok: boolean; status: number; reason?: string; email?: string; role?: string }> {
  if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
    return { ok: false, status: 401, reason: 'Missing Authorization bearer token' }
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return { ok: false, status: 500, reason: 'Server missing Supabase environment variables' }
  }

  const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      'Authorization': authHeader,
      'apikey': anonKey,
    },
  })

  if (!userRes.ok) {
    return { ok: false, status: 401, reason: 'Invalid or expired session token' }
  }

  const user = await userRes.json()
  const userId = user?.id
  const email = String(user?.email || '').trim().toLowerCase()
  if (!userId) {
    return { ok: false, status: 401, reason: 'Unable to resolve authenticated user' }
  }

  // Verify role in public.user_roles (only admin / editor may send department LINE notifications)
  const roleRes = await fetch(
    `${supabaseUrl}/rest/v1/user_roles?select=role&or=(id.eq.${encodeURIComponent(userId)}${email ? `,email.ilike.${encodeURIComponent(email)}` : ''})&limit=5`,
    {
      headers: {
        'apikey': serviceKey,
        'Authorization': `Bearer ${serviceKey}`,
      },
    }
  )

  if (!roleRes.ok) {
    return { ok: false, status: 403, reason: 'Unable to verify user role' }
  }

  const rows = await roleRes.json()
  const roles = Array.isArray(rows) ? rows.map((r: { role?: string }) => String(r?.role || '').toLowerCase()) : []
  const allowedRole = roles.find((r: string) => r === 'admin' || r === 'editor')
  if (!allowedRole) {
    return { ok: false, status: 403, reason: 'Only admin and editor roles can send LINE notifications' }
  }

  return { ok: true, status: 200, email, role: allowedRole }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authCheck = await verifyEditorOrAdmin(req.headers.get('authorization'))
    if (!authCheck.ok) {
      return new Response(JSON.stringify({ success: false, error: authCheck.reason }), {
        status: authCheck.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const bodyJson = await req.json().catch(() => ({}))
    const payload = (bodyJson && typeof bodyJson.payload === 'object' && bodyJson.payload) ? bodyJson.payload : bodyJson

    // Server-side hard guard: never send LINE notifications for Pole Matrix actions
    const tagStr = String(payload?.tag || '')
    const titleStr = String(payload?.title || '')
    if (
      tagStr === 'construction_pole_matrix' ||
      /pole[_\s-]*matrix|tower[_\s-]*matrix/i.test(tagStr) ||
      /pole\s*matrix/i.test(titleStr)
    ) {
      return new Response(JSON.stringify({ success: false, skipped: true, reason: 'pole_matrix_disabled' }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const defaultWebhook = (Deno.env.get('LINE_WEBHOOK_URL') || '').trim()
    const customWebhook = (typeof bodyJson?.customWebhookUrl === 'string') ? bodyJson.customWebhookUrl.trim() : ''
    let targetUrl = defaultWebhook

    // Allow custom webhook only if explicitly HTTPS and valid URL (never localhost/private IP)
    if (customWebhook && /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\//i.test(customWebhook)) {
      const lowerHost = new URL(customWebhook).hostname.toLowerCase()
      if (!['localhost', '127.0.0.1', '0.0.0.0'].includes(lowerHost) && !lowerHost.endsWith('.local')) {
        targetUrl = customWebhook
      }
    }

    if (!targetUrl) {
      return new Response(JSON.stringify({ success: false, error: 'LINE_WEBHOOK_URL secret is not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const isGas = targetUrl.includes('script.google.com')
    const relayRes = await fetch(targetUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': isGas ? 'text/plain;charset=utf-8' : 'application/json' },
      body: JSON.stringify(payload),
    })

    const ok = relayRes.ok || relayRes.status === 200 || relayRes.status === 204 || relayRes.status === 302
    return new Response(JSON.stringify({ success: ok, status: relayRes.status, relayedBy: authCheck.role }), {
      status: ok ? 200 : 502,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(JSON.stringify({ success: false, error: String((err as Error)?.message || err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
