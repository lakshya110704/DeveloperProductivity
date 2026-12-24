import { METRICS, keepNewestRun, labelDevelopers } from './metrics.js'

async function fetchJson(url, signal) {
  const response = await fetch(url, { signal })
  if (!response.ok) {
    throw new Error(`${url} returned status ${response.status}`)
  }
  return response.json()
}

// Ask the API for every metric at the same time.
export async function fetchFromApi(baseUrl = '', signal) {
  const responses = await Promise.all(
    METRICS.map((metric) =>
      fetchJson(`${baseUrl}/api/metrics/?metric=${metric}`, signal),
    ),
  )
  const rows = responses.flatMap((response) => response.results)
  return labelDevelopers(keepNewestRun(rows))
}

// Use the API when it answers, and the saved demo file when it does not.
export async function loadMetrics(signal) {
  try {
    return { source: 'api', rows: await fetchFromApi('', signal) }
  } catch {
    const demo = await fetchJson(`${import.meta.env.BASE_URL}data/metrics.json`, signal)
    return { source: 'demo', exportedAt: demo.exported_at, rows: demo.results }
  }
}
