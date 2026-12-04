import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Bug, Lightbulb, MessageSquarePlus } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { Hint } from '@renderer/components/ui/hint'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'
import { CreditsModal } from '../CreditsModal'
import { buildIssueUrl, buildFeatureUrl } from '@renderer/utils/issueUrl'
import a87Logo from '../../assets/a87logo.png'

/** Feedback and credits, at the end of the tab row. */
const HeaderActions = () => {
  const { t } = useTranslation()
  const [showCredits, setShowCredits] = useState(false)

  return (
    <div className="flex shrink-0 items-center gap-1">
      <DropdownMenu>
        <Hint label={t('header.feedback')}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label={t('header.feedback')}>
              <MessageSquarePlus />
            </Button>
          </DropdownMenuTrigger>
        </Hint>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => window.open(buildIssueUrl(), '_blank')}>
            <Bug className="mr-2 h-4 w-4" /> {t('header.reportBug')}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => window.open(buildFeatureUrl(), '_blank')}>
            <Lightbulb className="mr-2 h-4 w-4" /> {t('header.suggestFeature')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Hint label={t('header.credits')}>
        <Button
          variant="ghost"
          size="icon-sm"
          className="group w-auto px-1.5"
          aria-label={t('header.credits')}
          onClick={() => setShowCredits(true)}
        >
          <img
            src={a87Logo}
            alt="alucard87pl"
            className="h-4 w-auto opacity-80 transition-opacity group-hover:opacity-100"
          />
        </Button>
      </Hint>
      <CreditsModal show={showCredits} onHide={() => setShowCredits(false)} />
    </div>
  )
}

export default HeaderActions
