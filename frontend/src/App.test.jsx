import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.jsx'

const DAY = 24 * 60 * 60

function row(metric, target_type, target_id, value, count) {
  return {
    metric,
    target_type,
    target_id,
    value,
    count,
    window_start: '2026-01-01T00:00:00+00:00',
    window_end: '2026-02-01T00:00:00+00:00',
  }
}

const rows = [
  row('pr_cycle_time_seconds', 'repo', 'owner/repo', 3 * DAY, 5),
  row('pr_first_review_seconds', 'repo', 'owner/repo', 1 * DAY, 2),
  row('pr_open_count', 'repo', 'owner/repo', 7, 7),
  row('pr_cycle_time_seconds_by_author', 'developer', 'hash-a', 2 * DAY, 3),
  row('pr_cycle_time_seconds_by_author', 'developer', 'hash-b', 4.5 * DAY, 2),
  row('pr_first_review_seconds_by_author', 'developer', 'hash-a', 1 * DAY, 2),
]

const jsonResponse = (body) => ({ ok: true, json: async () => body })
const failedResponse = { ok: false, status: 500 }

// Answers API calls with `api` and the demo file with `demo`. A missing one fails.
function mockFetch({ api, demo }) {
  globalThis.fetch = vi.fn(async (url) => {
    if (url.includes('/api/')) {
      if (!api) return failedResponse
      const metric = new URL(url, 'http://localhost').searchParams.get('metric')
      return jsonResponse({ results: api.filter((r) => r.metric === metric) })
    }
    return demo ? jsonResponse(demo) : failedResponse
  })
}

const bodyRows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1)

beforeEach(() => {
  // jsdom has no layout engine, and Recharts needs this to exist
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
})

afterEach(cleanup)

test('shows a loading message, then the summary and table from the API', async () => {
  mockFetch({ api: rows })
  render(<App />)
  expect(screen.getByText('Loading metrics...')).toBeTruthy()

  await screen.findByRole('table')
  expect(bodyRows().map((r) => r.textContent)).toEqual([
    'Developer 132.0 days24.0 hours0',
    'Developer 224.5 daysn/a0',
  ])
  const summary = within(screen.getByRole('region', { name: 'Repository summary' }))
  expect(summary.getByText('3.0 days')).toBeTruthy()
  expect(summary.getByText('7')).toBeTruthy()
})

test('never shows the hashed IDs', async () => {
  mockFetch({ api: rows })
  const { container } = render(<App />)
  await screen.findByRole('table')
  expect(container.innerHTML).not.toContain('hash-a')
})

test('the filter keeps only the chosen developer', async () => {
  mockFetch({ api: rows })
  render(<App />)
  await screen.findByRole('table')

  const filter = screen.getByLabelText('Developer')
  fireEvent.change(filter, { target: { value: 'Developer 2' } })
  expect(bodyRows()).toHaveLength(1)
  expect(bodyRows()[0].textContent).toContain('Developer 2')
  // Developer 2 has no reviewed PRs, so the review chart is empty
  expect(screen.getByText('No data for this selection.')).toBeTruthy()

  fireEvent.change(filter, { target: { value: 'all' } })
  expect(bodyRows()).toHaveLength(2)
})

test('uses only the newest run', async () => {
  const oldRow = {
    ...row('pr_cycle_time_seconds_by_author', 'developer', 'hash-old', DAY, 9),
    window_end: '2025-01-01T00:00:00+00:00',
  }
  mockFetch({ api: [oldRow, ...rows] })
  render(<App />)
  await screen.findByRole('table')
  expect(bodyRows()).toHaveLength(2)
})

test('falls back to the demo file when the API fails', async () => {
  const labelled = [row('pr_cycle_time_seconds_by_author', 'developer', 'Developer 1', DAY, 1)]
  mockFetch({ demo: { exported_at: '2026-02-01T00:00:00Z', results: labelled } })
  render(<App />)
  expect(await screen.findByText(/Demo data/)).toBeTruthy()
  expect(bodyRows()).toHaveLength(1)
})

test('shows an error when the API and the demo file both fail', async () => {
  mockFetch({})
  render(<App />)
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toContain('Could not load metrics')
})
