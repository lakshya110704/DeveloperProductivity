// Plain functions that turn API rows into what the page shows. No React here.

export const METRICS = [
  'pr_cycle_time_seconds',
  'pr_first_review_seconds',
  'pr_open_count',
  'pr_cycle_time_seconds_by_author',
  'pr_first_review_seconds_by_author',
  'commit_count_per_developer',
]

// The API returns every saved snapshot. Keep only the newest run.
export function keepNewestRun(rows) {
  const newest = rows.map((row) => row.window_end).sort().at(-1)
  return rows.filter((row) => row.window_end === newest)
}

// Replace each developer's hashed ID with a label such as "Developer 1".
export function labelDevelopers(rows) {
  const ids = rows
    .filter((row) => row.target_type === 'developer')
    .map((row) => row.target_id)
  const uniqueIds = [...new Set(ids)].sort()
  return rows.map((row) =>
    row.target_type === 'developer'
      ? { ...row, target_id: `Developer ${uniqueIds.indexOf(row.target_id) + 1}` }
      : row,
  )
}

const SECONDS_PER_DAY = 24 * 60 * 60
const toDays = (seconds) => (seconds == null ? null : seconds / SECONDS_PER_DAY)

// Average across repos. Repos with more PRs count for more.
function averageDays(rows) {
  const usable = rows.filter((row) => row.value != null && row.count > 0)
  const count = usable.reduce((sum, row) => sum + row.count, 0)
  if (count === 0) return null
  const seconds = usable.reduce((sum, row) => sum + row.value * row.count, 0)
  return toDays(seconds / count)
}

export function buildDashboard(rows) {
  const find = (metric) => rows.filter((row) => row.metric === metric)
  const total = (metric) => find(metric).reduce((sum, row) => sum + row.count, 0)

  const summary = {
    mergedPrs: total('pr_cycle_time_seconds'),
    openPrs: total('pr_open_count'),
    cycleDays: averageDays(find('pr_cycle_time_seconds')),
    reviewDays: averageDays(find('pr_first_review_seconds')),
  }

  const developers = {}
  const developer = (name) => {
    developers[name] ??= {
      name,
      mergedPrs: 0,
      cycleDays: null,
      reviewedPrs: 0,
      reviewDays: null,
      commits: 0,
    }
    return developers[name]
  }

  for (const row of find('pr_cycle_time_seconds_by_author')) {
    developer(row.target_id).mergedPrs = row.count
    developer(row.target_id).cycleDays = toDays(row.value)
  }
  for (const row of find('pr_first_review_seconds_by_author')) {
    developer(row.target_id).reviewedPrs = row.count
    developer(row.target_id).reviewDays = toDays(row.value)
  }
  for (const row of find('commit_count_per_developer')) {
    developer(row.target_id).commits = row.count
  }

  // Order by label, not by a metric, so the table is not a ranking.
  const byLabel = (a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })
  return { summary, developers: Object.values(developers).sort(byLabel) }
}

export function formatDays(days) {
  if (days == null) return 'n/a'
  if (days < 2) return `${(days * 24).toFixed(1)} hours`
  return `${days.toFixed(1)} days`
}
