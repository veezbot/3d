// VeezBot - veezbot.com
// A side of the viewer (the model list, the display settings): in place on a large screen, a drawer sliding over the
// page below the top bar on a small one, closed by its backdrop. Its opening button is the caller's (`drawer-toggle`).

import type { ReactNode } from 'react'

type Props = { side: 'left' | 'right'; open: boolean; onClose: () => void; className?: string; children: ReactNode }

export function Drawer({ side, open, onClose, className, children }: Props) {
  return (
    <>
      {open && <div className="drawer-backdrop" onClick={onClose} />}
      <div className={`drawer drawer-${side}${open ? ' open' : ''}${className ? ` ${className}` : ''}`}>{children}</div>
    </>
  )
}
