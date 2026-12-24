import { formatDays } from './metrics.js'

function SummaryCards({ summary }) {
  const cards = [
    { label: 'Merged PRs', value: summary.mergedPrs },
    { label: 'Open PRs', value: summary.openPrs },
    { label: 'Average PR cycle time', value: formatDays(summary.cycleDays) },
    { label: 'Average time to first review', value: formatDays(summary.reviewDays) },
  ]

  return (
    <section className="cards" aria-label="Repository summary">
      {cards.map((card) => (
        <div className="card" key={card.label}>
          <p className="card-label">{card.label}</p>
          <p className="card-value">{card.value}</p>
        </div>
      ))}
    </section>
  )
}

export default SummaryCards
