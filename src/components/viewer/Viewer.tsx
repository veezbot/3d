// VeezBot - veezbot.com
// The viewer page: the model list beside the 3D stage. No model asked (home): the first one.

import { useEffect } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useModels } from '#/features/viewer/useModels'
import { ModelList } from './ModelList'
import { Stage } from './Stage'

export function Viewer({ modelId }: { modelId: string | null }) {
  const { models, error } = useModels()
  const navigate = useNavigate()
  const first = models?.[0]?.id
  useEffect(() => {
    if (!modelId && first) navigate({ to: '/$', params: { _splat: first }, replace: true })
  }, [modelId, first, navigate])

  return (
    <div className="viewer">
      <aside>
        <h1>VeezBot 3D</h1>
        {models && <ModelList models={models} current={modelId} />}
        {error && <p className="error-inline">{error}</p>}
      </aside>
      <Stage modelId={modelId} />
    </div>
  )
}
