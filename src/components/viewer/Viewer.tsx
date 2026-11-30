// VeezBot - veezbot.com
// The viewer page: the site's top bar over the model list and the 3D stage. No model asked: the first one.
// On a small screen the list is a drawer over the stage, opened by the shown model's name, closed by a pick.

import { useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useModels } from '#/features/viewer/useModels'
import { ModelList } from './ModelList'
import { Stage } from './Stage'
import { Drawer } from './Drawer'
import { SiteHeader } from '../SiteHeader'
import type { ViewerSearch } from '#/features/viewer/search'

export function Viewer({ modelId, search }: { modelId: string | null; search: ViewerSearch }) {
  const { models, error } = useModels()
  const navigate = useNavigate()
  const first = models?.[0]?.id
  const [listOpen, setListOpen] = useState(false)
  useEffect(() => setListOpen(false), [modelId])
  useEffect(() => {
    if (!modelId && first) navigate({ to: '/$', params: { _splat: first }, replace: true })
  }, [modelId, first, navigate])

  return (
    <div className="page">
      <SiteHeader />
      <div className="viewer">
        <button type="button" className="drawer-toggle list-toggle" aria-expanded={listOpen} onClick={() => setListOpen(!listOpen)}>
          ☰ {modelId?.split('/').pop() ?? 'Models'}
        </button>
        <Drawer side="left" open={listOpen} onClose={() => setListOpen(false)} className="model-list">
          {models && <ModelList models={models} current={modelId} search={search} />}
          {error && <p className="error-inline">{error}</p>}
        </Drawer>
        <Stage modelId={modelId} search={search} />
      </div>
    </div>
  )
}
