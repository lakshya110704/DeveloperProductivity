import { formatDays } from './metrics.js'

function DeveloperTable({ developers }) {
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label="Developer table">
      <table>
        <thead>
          <tr>
            <th scope="col">Developer</th>
            <th scope="col">Merged PRs</th>
            <th scope="col">Avg cycle time</th>
            <th scope="col">Avg first review</th>
            <th scope="col">Commits</th>
          </tr>
        </thead>
        <tbody>
          {developers.map((dev) => (
            <tr key={dev.name}>
              <th scope="row">{dev.name}</th>
              <td>{dev.mergedPrs}</td>
              <td>{formatDays(dev.cycleDays)}</td>
              <td>{formatDays(dev.reviewDays)}</td>
              <td>{dev.commits}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default DeveloperTable
