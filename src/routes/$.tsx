// VeezBot - veezbot.com
// One model: its id is the path (/parts/camera-mount, /hardware/servo-sg90), how it is shown the address's search
// (features/viewer/search.ts: /assemblies/compact/robot?with=meca,gripper&colors=all:ffffff).

import { createFileRoute } from '@tanstack/react-router'
import { Viewer } from '#/components/viewer/Viewer'
import { validateSearch } from '#/features/viewer/search'

export const Route = createFileRoute('/$')({
  validateSearch,
  head: ({ params }) => ({ meta: [{ title: `${params._splat?.split('/').pop()} — VeezBot 3D` }] }),
  component: function ModelPage() {
    return <Viewer modelId={Route.useParams()._splat ?? null} search={Route.useSearch()} />
  },
})
