import * as React from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip'

/**
 * A themed tooltip in place of the native `title`, which ignores the theme and
 * never shows on keyboard focus. It describes the control; an icon-only control
 * still needs its own `aria-label` to have a name.
 */
export function Hint({
  label,
  side,
  children
}: {
  label: React.ReactNode
  side?: React.ComponentProps<typeof TooltipContent>['side']
  children: React.ReactElement
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side}>{label}</TooltipContent>
    </Tooltip>
  )
}
