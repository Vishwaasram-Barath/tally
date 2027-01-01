import { NUTRIENTS, totalOf } from '../../lib/nutrients'

export const format = (n: number) => (n >= 100 ? Math.round(n) : Math.round(n * 10) / 10)
type Items = Parameters<typeof totalOf>[0]

/** Every nutrient with its total, saying so when not all foods have a value. */
export function NutrientList({ items }: { items: Items }) {
  return (
    <>
      {[...new Set(NUTRIENTS.map((n) => n.group))].map((group) => (
        <section key={group}>
          <h3>{group}</h3>
          {NUTRIENTS.filter((n) => n.group === group).map((n) => {
            const t = totalOf(items, n.key)
            return (
              <div className="row between small" key={n.key} data-nutrient={n.key}>
                <span>{n.label}</span>
                <span className={t.have ? '' : 'muted'}>
                  {!t.have ? 'unknown' : `${t.have < t.of ? 'at least ' : ''}${format(t.total)} ${n.unit}`}
                  {t.have > 0 && t.have < t.of && <span className="muted"> ({t.have} of {t.of} foods)</span>}
                </span>
              </div>
            )
          })}
        </section>
      ))}
    </>
  )
}
