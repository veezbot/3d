// VeezBot - veezbot.com
// One model: its id is the path (/parts/camera-mount, /hardware/servo-sg90).

import { createFileRoute } from '@tanstack/react-router'
import { Viewer } from '#/components/viewer/Viewer'

export const Route = createFileRoute('/$')({
  head: ({ params }) => ({ meta: [{ title: `${params._splat?.split('/').pop()} · VeezBot 3D` }] }),
  component: function ModelPage() {
    return <Viewer modelId={Route.useParams()._splat ?? null} />
  },
})
