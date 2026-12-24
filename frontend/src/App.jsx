import { useEffect, useState } from 'react'
import { loadMetrics } from './api.js'
import { buildDashboard } from './metrics.js'
import DeveloperTable from './DeveloperTable.jsx'
import MetricChart from './MetricChart.jsx'
import SummaryCards from './SummaryCards.jsx'
import './App.css'

// An average of one PR says little, so the "all" charts skip those developers.
const MIN_PRS_FOR_CHART = 2

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })

function App() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [selected, setSelected] = useState('all')

  useEffect(() => {
    const controller = new AbortController()
    loadMetrics(controller.signal)
      .then((loaded) => setData(loaded))
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message)
      })
    // Cleanup: cancel the requests if the component goes away
    return () => controller.abort()
  }, [])

  if (error) return <p className="message" role="alert">Could not load metrics: {error}</p>
  if (!data) return <p className="message">Loading metrics...</p>
  if (data.rows.length === 0) {
    return <p className="message">No metrics yet. Run compute_metrics first.</p>
  }

  const { summary, developers } = buildDashboard(data.rows)
  const repos = data.rows.filter((row) => row.target_type === 'repo')
  const repoNames = [...new Set(repos.map((row) => row.target_id))].join(', ')
  const { window_start: from, window_end: to } = data.rows[0]

  const isAll = selected === 'all'
  const visible = isAll ? developers : developers.filter((dev) => dev.name === selected)
  const charted = isAll
    ? developers.filter((dev) => dev.mergedPrs >= MIN_PRS_FOR_CHART)
    : visible

  return (
    <main>
      <header>
        <h1>Developer Productivity</h1>
        <p>
          {repoNames}, metrics window {formatDate(from)} to {formatDate(to)}
        </p>
      </header>

      {data.source === 'demo' && (
        <p className="banner">
          Demo data: a snapshot saved on {formatDate(data.exportedAt)}. The live API is
          not reachable.
        </p>
      )}

      <SummaryCards summary={summary} />

      <label className="filter">
        Developer
        <select value={selected} onChange={(event) => setSelected(event.target.value)}>
          <option value="all">All developers</option>
          {developers.map((dev) => (
            <option key={dev.name} value={dev.name}>
              {dev.name}
            </option>
          ))}
        </select>
      </label>

      <div className="charts">
        <MetricChart
          title="Average PR cycle time by author"
          average={summary.cycleDays}
          bars={charted.map((dev) => ({
            name: dev.name,
            value: dev.cycleDays,
            count: dev.mergedPrs,
          }))}
        />
        <MetricChart
          title="Average wait for first review by author"
          average={summary.reviewDays}
          bars={charted.map((dev) => ({
            name: dev.name,
            value: dev.reviewDays,
            count: dev.reviewedPrs,
          }))}
        />
      </div>
      {isAll && (
        <p className="chart-note">
          Charts show developers with at least {MIN_PRS_FOR_CHART} merged PRs. The table
          shows everyone.
        </p>
      )}

      <DeveloperTable developers={visible} />
      <p className="chart-note">
        Counts cover only the PRs and commits that were fetched, not the full history.
      </p>
    </main>
  )
}

export default App
