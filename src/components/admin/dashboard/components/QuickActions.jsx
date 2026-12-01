
import { ArrowRight } from 'lucide-react'

const actions = [
  'Connected connectors',
  'Search / create customer',
  'Cookie consent register',
  'Consent register & export',
]

export default function QuickActions({ onAction }) {

  const handleAction = (action) => {
    onAction?.(action)
  }

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-soft">

      <h2 className="text-lg font-semibold">Quick actions</h2>

      <div className="mt-4 flex flex-col divide-y divide-border">

        {actions.map((action) => (

          <button
            type="button"
            key={action}
            onClick={() => handleAction(action)}
            className="flex items-center justify-between gap-3 py-4 text-left text-sm font-medium transition-colors hover:text-primary"
          >

            <span>{action}</span>

            <ArrowRight size={18} />

          </button>

        ))}

      </div>

    </section>
  )
}
