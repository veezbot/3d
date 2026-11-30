// VeezBot - veezbot.com
// The models by category, each a link to its page.

import { Link } from '@tanstack/react-router'
import type { ModelEntry } from '#/features/viewer/client/model-source'

export function ModelList({ models, current }: { models: ModelEntry[]; current: string | null }) {
  const categories = [...new Set(models.map((m) => m.category))]
  return (
    <nav>
      {categories.map((category) => (
        <section key={category}>
          <h2>{category}</h2>
          {models.filter((m) => m.category === category).map((m) => (
            <Link key={m.id} to="/$" params={{ _splat: m.id }} className={m.id === current ? 'active' : undefined}>
              {m.name}
            </Link>
          ))}
        </section>
      ))}
    </nav>
  )
}
