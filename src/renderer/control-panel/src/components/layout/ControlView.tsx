import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pencil, Play, Settings } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@renderer/components/ui/tabs'
import ActionBar from './ActionBar'
import { QuizFileActionsProvider } from './QuizFileActions'
import HeaderActions from './Header'
import Logo from './Logo'
import { BuilderView } from '../builder/BuilderView'
import { RunnerView } from '../runner/RunnerView'
import { RunnerTimer } from '../runner/RunnerTimer'
import { SettingsView } from '../settings/SettingsView'

const ControlView = () => {
  const { t } = useTranslation()
  const [activeTab, setActiveTab] = useState('builder')

  return (
    <QuizFileActionsProvider>
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="flex-1 min-h-0 flex flex-col gap-0 overflow-hidden"
        >
          {/* Toolbar zone: tab switcher + action bar on the left, timer flush right */}
          <div className="flex items-stretch shrink-0 border-b border-border">
            <div className="flex-1 min-w-0 flex flex-col py-2">
              {/* Logo, tabs and the feedback/credits buttons share one row, so
                the work area starts a whole row higher. */}
              <div className="flex items-center gap-4 pl-2 pr-1">
                <Logo />
                <TabsList className="border-b-0">
                  <TabsTrigger value="builder">
                    <Pencil className="mr-1 h-4 w-4" /> {t('tabs.builder')}
                  </TabsTrigger>
                  <TabsTrigger value="game-runner">
                    <Play className="mr-1 h-4 w-4" /> {t('tabs.runner')}
                  </TabsTrigger>
                  <TabsTrigger value="settings">
                    <Settings className="mr-1 h-4 w-4" /> {t('tabs.settings')}
                  </TabsTrigger>
                </TabsList>
                <div className="flex-1" />
                <HeaderActions />
              </div>
              <ActionBar activeTab={activeTab} />
            </div>
            {activeTab === 'game-runner' && <RunnerTimer />}
          </div>

          <TabsContent value="builder" className="flex-1 min-h-0 overflow-hidden">
            <BuilderView />
          </TabsContent>
          <TabsContent value="game-runner" className="flex-1 min-h-0 overflow-hidden">
            <RunnerView onGoToBuilder={() => setActiveTab('builder')} />
          </TabsContent>
          <TabsContent value="settings" className="flex-1 min-h-0 overflow-hidden">
            <div className="h-full overflow-y-auto p-4">
              <SettingsView />
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </QuizFileActionsProvider>
  )
}

export default ControlView
