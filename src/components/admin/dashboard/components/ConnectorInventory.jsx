import { useMemo, useState } from 'react'
import {
  CheckCircle2,
  CircleCheck,
  Database,
  Info,
  Plug,
  Search,
  TriangleAlert,
  X,
} from 'lucide-react'
import Select from '../../../common/Select'

const connectors = [
  {
    name: 'Navision ERP',
    account: 'DMC · Head Office',
    status: 'Connected',
    lastSync: '20 Oct 2026, 4:25 pm',
    records: '12,580',
    frequency: 'Every 15 minutes',
  },
  {
    name: 'WonderSoft POS',
    account: 'DMC · Retail stores',
    status: 'Connected',
    lastSync: '20 Oct 2026, 4:30 pm',
    records: '8,462',
    frequency: 'Every 5 minutes',
  },
  {
    name: 'MoEngage',
    account: 'DMC · Customer engagement',
    status: 'Needs attention',
    lastSync: '20 Oct 2026, 2:00 pm',
    records: '6,280',
    frequency: 'Event driven',
  },
  {
    name: 'Store POS',
    account: 'DMC · Retail stores',
    status: 'Connected',
    lastSync: '20 Oct 2026, 4:20 pm',
    records: '3,870',
    frequency: 'Every 5 minutes',
  },
  {
    name: 'Website',
    account: 'DMC · Web consent',
    status: 'Connected',
    lastSync: '20 Oct 2026, 4:30 pm',
    records: '400',
    frequency: 'Real time',
  },
]

const summaryCards = [
  { title: 'Configured connectors', value: '5', icon: Plug },
  { title: 'Connected', value: '4', icon: CircleCheck },
  { title: 'Needs attention', value: '1', icon: TriangleAlert },
  { title: 'Records synchronized', value: '31,592', icon: Database },
]

export default function ConnectorInventory() {
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const [selectedConnector, setSelectedConnector] = useState(null)

  const filteredConnectors = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()

    return connectors.filter((connector) => {
      const matchesQuery =
        !normalizedQuery ||
        `${connector.name} ${connector.account}`.toLowerCase().includes(normalizedQuery)
      const matchesStatus =
        statusFilter === 'All statuses' || connector.status === statusFilter

      return matchesQuery && matchesStatus
    })
  }, [query, statusFilter])

  return (
    <div className="space-y-5">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Connector summary">
        {summaryCards.map(({ title, value, icon: Icon }) => (
          <article className="rounded-xl border border-border bg-card p-5 shadow-soft" key={title}>
            <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
              <span>{title}</span>
              <Icon size={20} className="text-primary" aria-hidden="true" />
            </div>
            <strong className="mt-3 block text-2xl font-bold text-foreground">{value}</strong>
          </article>
        ))}
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
        <div className="flex flex-col gap-4 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold">Connector inventory</h2>
          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="flex items-center gap-2 rounded-lg border border-input px-3 py-2 text-muted-foreground focus-within:ring-2 focus-within:ring-ring">
              <Search size={17} aria-hidden="true" />
              <span className="sr-only">Search connectors</span>
              <input
                type="search"
                placeholder="Search connectors"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="min-w-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
              />
            </label>
            <div className="min-w-40">
              <label htmlFor="connector-status-filter" className="sr-only">
                Filter by status
              </label>
              <Select
                id="connector-status-filter"
                name="status"
                value={statusFilter}
                onChange={setStatusFilter}
                options={['All statuses', 'Connected', 'Needs attention']}
                className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th scope="col">Connector / Account</th>
                <th scope="col">Status</th>
                <th scope="col">Last successful sync</th>
                <th scope="col">Records</th>
                <th scope="col">Frequency</th>
                <th className="px-4 py-3"><span className="sr-only">Details</span></th>
              </tr>
            </thead>
            <tbody>
              {filteredConnectors.map((connector) => (
                <tr className="border-t border-border" key={connector.name}>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      <span className="flex size-9 items-center justify-center rounded-lg bg-secondary text-secondary-foreground"><Plug size={18} /></span>
                      <span className="min-w-0">
                        <strong className="block">{connector.name}</strong>
                        <small className="mt-1 block text-muted-foreground">{connector.account}</small>
                      </span>
                    </div>
                  </td>
                  <td>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                        connector.status === 'Connected' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {connector.status === 'Connected'
                        ? <CheckCircle2 size={14} />
                        : <TriangleAlert size={14} />}
                      {connector.status}
                    </span>
                  </td>
                  <td>{connector.lastSync}</td>
                  <td className="px-4 py-4 tabular-nums">{connector.records}</td>
                  <td className="px-4 py-4 text-muted-foreground">{connector.frequency}</td>
                  <td className="px-4 py-4">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium transition hover:bg-muted"
                      onClick={() => setSelectedConnector(connector)}
                    >
                      <Info size={16} />
                      <span>Details</span>
                    </button>
                  </td>
                </tr>
              ))}
              {filteredConnectors.length === 0 && (
                <tr>
                  <td className="px-4 py-12 text-center text-muted-foreground" colSpan={6}>
                    No connectors match your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedConnector && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedConnector(null)
          }}
        >
          <section
            className="w-full max-w-lg rounded-xl bg-card p-5 shadow-xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="connector-dialog-title"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
              <h2 className="text-lg font-semibold" id="connector-dialog-title">{selectedConnector.name}</h2>
              <button
                type="button"
                onClick={() => setSelectedConnector(null)}
                aria-label="Close connector details"
              >
                <X size={18} />
              </button>
            </div>
            <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Account</dt><dd>{selectedConnector.account}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Status</dt><dd>{selectedConnector.status}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Last successful sync</dt><dd>{selectedConnector.lastSync}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Records</dt><dd>{selectedConnector.records}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Frequency</dt><dd>{selectedConnector.frequency}</dd></div>
            </dl>
          </section>
        </div>
      )}
    </div>
  )
}
