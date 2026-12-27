import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const DEFAULT_MODEL = 'gemini-3-flash-preview'

const DEPRECATED_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-flash-8b',
  'gemini-1.5-pro',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.5-pro',
  'gemini-pro',
])

const FALLBACK_MODELS = [
  'gemini-3-flash-preview',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite-preview',
  'gemini-flash-lite-latest',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-3.8-flash',
]

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const bodyJson = await req.json()
    let { model = DEFAULT_MODEL, customApiKey, ...payload } = bodyJson || {}

    const apiKey = (typeof customApiKey === 'string' && customApiKey.trim().length > 15)
      ? customApiKey.trim()
      : Deno.env.get('GEMINI_API_KEY')

    if (!apiKey) {
      throw new Error('Server is missing GEMINI_API_KEY')
    }

    if (!model || DEPRECATED_MODELS.has(String(model).trim())) {
      model = DEFAULT_MODEL
    } else {
      model = String(model).trim()
    }

    // Build deduplicated fallback sequence starting with requested model
    const candidateModels: string[] = [model]
    for (const fb of FALLBACK_MODELS) {
      if (!candidateModels.includes(fb)) {
        candidateModels.push(fb)
      }
    }

    const callGemini = async (targetModel: string, reqPayload: Record<string, unknown>) => {
      return await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(reqPayload),
        }
      )
    }

    let lastStatus = 500
    let lastErrorMsg = 'Failed to generate content'

    for (const targetModel of candidateModels) {
      let response = await callGemini(targetModel, payload)

      // If a model does not accept thinkingConfig (400), strip thinkingConfig and retry once
      if (response.status === 400 && (payload as any)?.generationConfig?.thinkingConfig) {
        const clonedCfg = { ...((payload as any).generationConfig || {}) }
        delete clonedCfg.thinkingConfig
        response = await callGemini(targetModel, { ...payload, generationConfig: clonedCfg })
      }

      const data = await response.json().catch(() => ({}))

      if (response.ok && data && !data.error) {
        return new Response(JSON.stringify({ ...data, _usedModel: targetModel }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        })
      }

      lastStatus = response.status || 500
      lastErrorMsg = data?.error?.message || `Gemini API Error (${response.status}) on ${targetModel}`
      console.warn(`[gemini-proxy] Model ${targetModel} failed (${response.status}): ${lastErrorMsg}`)

      // Fall back to next model on Quota/RateLimit (429), Deprecated/NotFound (404), or Overloaded (500/502/503/504)
      const isRetryableOnAnotherModel =
        response.status === 429 ||
        response.status === 404 ||
        response.status === 500 ||
        response.status === 502 ||
        response.status === 503 ||
        response.status === 504

      if (!isRetryableOnAnotherModel) {
        break
      }
    }

    return new Response(JSON.stringify({ error: lastErrorMsg }), {
      status: lastStatus,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    return new Response(JSON.stringify({ error: (error as Error).message || String(error) }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    })
  }
})
