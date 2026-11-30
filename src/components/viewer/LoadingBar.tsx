// VeezBot - veezbot.com
// A model on its way: the step it is at, a bar filled by the download (sliding while the size is unknown). A first
// load or another model: a card over the stage; a dev reload: only the bar along its top edge, the model kept in view.

export type Loading = {
  name: string
  step: 'evaluating' | 'downloading' | 'building'
  ratio: number | null
  inPlace: boolean
}

const STEP_LABEL: Record<Loading['step'], string> = {
  evaluating: import.meta.env.DEV ? 'Evaluating the model' : 'Loading',
  downloading: 'Downloading',
  building: 'Building the scene',
}

export function LoadingBar({ loading }: { loading: Loading }) {
  const bar = (
    <div className={loading.ratio === null ? 'bar indeterminate' : 'bar'} role="progressbar"
      aria-valuenow={loading.ratio === null ? undefined : Math.round(loading.ratio * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div style={loading.ratio === null ? undefined : { width: `${loading.ratio * 100}%` }} />
    </div>
  )
  if (loading.inPlace) return <div className="loading-edge">{bar}</div>
  return (
    <div className="loading">
      <div className="loading-card">
        <div className="loading-title">
          <span>{loading.name}</span>
          <span>{loading.ratio === null ? `${STEP_LABEL[loading.step]}…` : `${Math.round(loading.ratio * 100)} %`}</span>
        </div>
        {bar}
      </div>
    </div>
  )
}
