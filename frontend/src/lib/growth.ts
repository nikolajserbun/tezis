import { apiRequest, getToken } from './api'

const VISITOR_KEY = 'tezis_visitor_id'

function newVisitorId(): string {
  const random = globalThis.crypto?.randomUUID?.()
  return (random ?? `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`)
    .replace(/[^A-Za-z0-9_-]/g, '')
    .slice(0, 64)
}

export function visitorId(): string {
  try {
    const existing = localStorage.getItem(VISITOR_KEY)
    if (existing && /^[A-Za-z0-9_-]{8,64}$/.test(existing)) return existing
    const created = newVisitorId()
    localStorage.setItem(VISITOR_KEY, created)
    return created
  } catch {
    return newVisitorId()
  }
}

function queryValue(name: string): string {
  try {
    return new URLSearchParams(window.location.search).get(name) ?? ''
  } catch {
    return ''
  }
}

let visitRecorded = false

/** First-touch tracking: safe to call on every page, sends once per tab. */
export async function trackVisit(refOverride = ''): Promise<void> {
  if (visitRecorded) return
  visitRecorded = true
  try {
    await apiRequest('/api/v1/attribution', {
      method: 'POST',
      auth: false,
      body: {
        visitor_id: visitorId(),
        source: queryValue('utm_source'),
        medium: queryValue('utm_medium'),
        campaign: queryValue('utm_campaign'),
        ref: (refOverride || queryValue('ref')).toUpperCase(),
        path: window.location.pathname || '/',
      },
    })
  } catch {
    /* attribution must never block the page */
  }
}

/** Called after login: ties the browser's first touch to the real account. */
export async function claimAttribution(refOverride = ''): Promise<void> {
  if (!getToken()) return
  if (refOverride) await trackVisit(refOverride)
  try {
    await apiRequest('/api/v1/attribution/claim', {
      method: 'POST',
      body: { visitor_id: visitorId() },
    })
  } catch {
    /* optional analytics */
  }
}
