type MetricsProps = {
  stats: {
    tracked: string
    averageActivity: number
    completedCount: number
  }
}

export function Metrics({ stats }: MetricsProps) {
  return (
    <section className="metrics" aria-label="Tracking summary">
      <article>
        <span>Tracked this list</span>
        <strong>{stats.tracked}</strong>
      </article>
      <article>
        <span>Average activity</span>
        <strong>{stats.averageActivity}%</strong>
      </article>
      <article>
        <span>Completed sessions</span>
        <strong>{stats.completedCount}</strong>
      </article>
    </section>
  )
}
