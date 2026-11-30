// VeezBot - veezbot.com
// Home: the viewer, opening the first model.

import { createFileRoute } from '@tanstack/react-router'
import { Viewer } from '#/components/viewer/Viewer'

export const Route = createFileRoute('/')({
  component: () => <Viewer modelId={null} />,
})
