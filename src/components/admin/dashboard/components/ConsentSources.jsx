
import { Activity } from 'lucide-react'

const sources = [
  { name: 'Store POS', value: 39 },
  { name: 'Website', value: 20 },
  { name: 'Navision ERP', value: 37 },
  { name: 'WonderSoft POS', value: 22 },
  { name: 'MoEngage', value: 38 },
  { name: 'Manual Form', value: 18 },
]

export default function ConsentSources() {
  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-soft">

      <div className="flex items-center justify-between gap-3">

        <h2 className="text-lg font-semibold">Consent events by source</h2>

        <Activity size={22} className="text-primary" />

      </div>

      <div className="mt-5 space-y-4">

        {sources.map((source) => (

          <div className="grid grid-cols-[minmax(7rem,1fr)_2fr_auto] items-center gap-3" key={source.name}>

            <span className="truncate text-sm text-muted-foreground">
              {source.name}
            </span>

            <div className="h-2 overflow-hidden rounded-full bg-muted">

              <div
                className="h-full rounded-full bg-primary"
                style={{
                  width: `${(source.value / 40) * 100}%`,
                }}
              />

            </div>

            <strong className="min-w-7 text-right text-sm tabular-nums">
              {source.value}
            </strong>

          </div>

        ))}

      </div>

    </section>
  )
}
