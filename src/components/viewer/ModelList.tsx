// VeezBot - veezbot.com
// The models by category, then by their folder (assemblies/compact/steps/…), each a link to its page shown as the
// current one is (features/viewer/search.ts sharedSearch(): a model ignores the words it has no use for).

import { Link } from '@tanstack/react-router'
import type { ModelEntry } from '#/features/viewer/client/model-source'
import { sharedSearch, type ViewerSearch } from '#/features/viewer/search'

type Folder = { name: string; models: ModelEntry[]; folders: Folder[] }

// The entry names carry their folder under the category (`compact/steps/motor`).
function tree(models: ModelEntry[]): Folder {
  const root: Folder = { name: '', models: [], folders: [] }
  for (const m of models) {
    let folder = root
    for (const name of m.name.split('/').slice(0, -1)) {
      folder = folder.folders.find((f) => f.name === name) ?? folder.folders[folder.folders.push({ name, models: [], folders: [] }) - 1]
    }
    folder.models.push(m)
  }
  return root
}

function FolderItems({ folder, current, search }: { folder: Folder; current: string | null; search: ViewerSearch }) {
  return (
    <>
      {folder.models.map((m) => (
        <Link key={m.id} to="/$" params={{ _splat: m.id }} search={sharedSearch(search)} className={m.id === current ? 'active' : undefined}>
          {m.name.split('/').at(-1)}
        </Link>
      ))}
      {folder.folders.map((f) => (
        <details key={f.name} open>
          <summary>{f.name}</summary>
          <FolderItems folder={f} current={current} search={search} />
        </details>
      ))}
    </>
  )
}

export function ModelList({ models, current, search }: { models: ModelEntry[]; current: string | null; search: ViewerSearch }) {
  const categories = [...new Set(models.map((m) => m.category))]
  return (
    <nav>
      {categories.map((category) => (
        <section key={category}>
          <h2>{category}</h2>
          <FolderItems folder={tree(models.filter((m) => m.category === category))} current={current} search={search} />
        </section>
      ))}
    </nav>
  )
}
