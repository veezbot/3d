// VeezBot - veezbot.com
// Home: the whole robot, on mecanum wheels with its gripper.

import { createFileRoute, redirect } from '@tanstack/react-router'

const HOME_MODEL = 'assemblies/compact/robot'

export const Route = createFileRoute('/')({
  beforeLoad: () => {
    throw redirect({ to: '/$', params: { _splat: HOME_MODEL }, search: { with: 'meca,gripper' }, replace: true })
  },
})
