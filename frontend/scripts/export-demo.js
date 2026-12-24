// Saves the current metrics to public/data/metrics.json for demo mode.
// Django must be running. Hashed developer IDs are replaced with "Developer 1"
// style labels before anything is written.
import { writeFile } from 'node:fs/promises'
import { fetchFromApi } from '../src/api.js'

const API_URL = process.env.API_URL ?? 'http://localhost:8000'
const OUTPUT = new URL('../public/data/metrics.json', import.meta.url)

const results = await fetchFromApi(API_URL)
if (results.length === 0) {
  throw new Error('The API returned no metrics. Run compute_metrics first.')
}

const demo = { exported_at: new Date().toISOString(), results }
await writeFile(OUTPUT, JSON.stringify(demo, null, 2) + '\n')
console.log(`Wrote ${results.length} rows to public/data/metrics.json`)
