// VeezBot - veezbot.com
// The model list, refreshed in dev when a source changes (a model added or removed).

import { useEffect, useState } from 'react'
import { type ModelEntry, fetchModelIndex, onModelsChange } from './client/model-source'

export const useModels = () => {
  const [models, setModels] = useState<ModelEntry[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    const load = () => fetchModelIndex().then(setModels, (e: Error) => setError(e.message))
    load()
    return onModelsChange(load)
  }, [])
  return { models, error }
}
