import { useState } from 'react'
import { CircleHelp, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'

const features = [
  ['Finance on', 'autopilot.', 'Automate reconciliation, track cash flow, and stay audit-ready.'],
  ['Match with', 'confidence.', 'Compare invoices with payments and flag exceptions for review.'],
  ['See cash flow', 'clearly.', 'Track incoming payments and upcoming expenses in one place.'],
]

export function AuthHeader() {
  const [index, setIndex] = useState(0)
  const [title, accent, description] = features[index]
  return (
    <>
      <header className="access-bar">
        <div className="wordmark"><img src="/mark.svg" alt="" />SynaptiFi</div>
        <Link to="/docs"><CircleHelp size={17} />Help center<ArrowUpRight size={15} /></Link>
      </header>
      <aside className="showcase" aria-label="Workspace features">
        <img src="/synaptifi.webp" className="sculpture" alt="" />
        <div aria-live="polite" key={index} className="feature-copy">
          <h2>{title} <span>{accent}</span></h2>
          <p>{description}</p>
        </div>
        <div className="feature-picker">
          {features.map(([start, end], i) => (
            <button key={start} aria-label={start + ' ' + end} aria-pressed={i === index}
              onClick={() => setIndex(i)} />
          ))}
        </div>
      </aside>
    </>
  )
}
