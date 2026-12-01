
export default function StatsCards({ cards = [] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

      {cards.map((item) => {
        const Icon = item.icon

        return (
          <article className="rounded-xl border border-border bg-card p-5 shadow-soft" key={item.title}>

            <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
              <span>{item.title}</span>

              {Icon && <Icon size={22} className="text-primary" />}
            </div>

            <h2 className="mt-3 text-3xl font-bold">{item.value}</h2>

          </article>
        )
      })}

    </div>
  )
}
