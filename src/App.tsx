import { useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { useGameSocket } from './hooks/useGameSocket';
import { TopBar, type ActiveTab } from './components/TopBar';
import { StageBanner } from './components/StageBanner';
import { LeaderboardArena } from './components/LeaderboardArena';
import { PrizeWheelArena } from './components/PrizeWheelArena';
import { RulesAndPrizesPanel } from './components/RulesAndPrizesPanel';
import { ConnectorBridgePanel } from './components/ConnectorBridgePanel';
import { AuditionOverlayStage } from './components/AuditionOverlayStage';
import { QuickConnectModal } from './components/QuickConnectModal';
import { soundEngine } from './utils/sound';

export default function App() {
  const {
    snapshot,
    wsConnected,
    loading,
    actionError,
    clearError,
    activeDrawAnimation,
    clearDrawAnimation,
    connectTikTok,
    disconnectTikTok,
    sendTikTokEvent,
    startRound,
    pauseRound,
    endRound,
    resetRound,
    updateRules,
    updatePrizes,
    drawPrize,
    clearDanceStage,
  } = useGameSocket();

  const [activeTab, setActiveTab] = useState<ActiveTab>('arena');
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [overlayCleanMode, setOverlayCleanMode] = useState(false);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handleEndAndDraw = async () => {
    await endRound();
    setActiveTab('draw');
  };

  const handleStartNewRound = async () => {
    await startRound();
    setActiveTab('arena');
  };

  if (loading || !snapshot) {
    return (
      <div className="min-h-screen bg-[#0B0D12] text-zinc-100 flex flex-col">
        <div className="border-b border-white/10 px-6 py-4">
          <div className="mx-auto max-w-[1360px] flex items-center justify-between">
            <div className="h-6 w-36 rounded bg-white/10 animate-pulse" />
            <div className="h-8 w-28 rounded-lg bg-white/10 animate-pulse" />
          </div>
        </div>
        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 space-y-6">
          <div className="h-44 rounded-xl border border-white/10 bg-[#13161E] animate-pulse" />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8 h-96 rounded-xl border border-white/10 bg-[#13161E] animate-pulse" />
            <div className="lg:col-span-4 h-96 rounded-xl border border-white/10 bg-[#13161E] animate-pulse" />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0D12] text-zinc-100 flex flex-col">
      {!(activeTab === 'overlay' && overlayCleanMode) && (
        <TopBar
          activeTab={activeTab}
          onSelectTab={(tab) => {
            if (tab !== 'overlay') setOverlayCleanMode(false);
            setActiveTab(tab);
          }}
          onOpenConnectModal={() => setConnectModalOpen(true)}
          tiktok={snapshot.tiktok}
        />
      )}

      <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 space-y-6">
        {actionError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" aria-hidden="true" />
              <span>{actionError}</span>
            </div>
            <button
              type="button"
              onClick={clearError}
              aria-label="ปิดข้อความแจ้งเตือน"
              className="rounded p-1 text-rose-300 hover:bg-rose-500/20"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {!(activeTab === 'overlay' && overlayCleanMode) && (
          <StageBanner
            round={snapshot.round}
            rules={snapshot.rules}
            roomStats={snapshot.roomStats}
            participantCount={snapshot.leaderboard.length}
            tiktok={snapshot.tiktok}
            wsConnected={wsConnected}
            muted={muted}
            onToggleMute={handleToggleMute}
            onStartRound={startRound}
            onPauseRound={pauseRound}
            onEndAndDraw={handleEndAndDraw}
            onResetRound={() => void resetRound(false)}
          />
        )}

        {activeTab === 'arena' && (
          <LeaderboardArena
            leaderboard={snapshot.leaderboard}
            activeStreaks={snapshot.activeStreaks}
            recentEvents={snapshot.recentEvents}
            rules={snapshot.rules}
            onOpenConnector={() => setActiveTab('connector')}
          />
        )}

        {activeTab === 'overlay' && (
          <AuditionOverlayStage
            danceStage={snapshot.danceStage}
            rules={snapshot.rules}
            cleanMode={overlayCleanMode}
            muted={muted}
            onEnsureUnmuted={() => setMuted(false)}
            onToggleCleanMode={() => setOverlayCleanMode((v) => !v)}
            onClearStage={clearDanceStage}
            onOpenConnector={() => setActiveTab('connector')}
          />
        )}

        {activeTab === 'draw' && (
          <PrizeWheelArena
            round={snapshot.round}
            rules={snapshot.rules}
            prizes={snapshot.prizes}
            leaderboard={snapshot.leaderboard}
            winners={snapshot.winners}
            activeDrawAnimation={activeDrawAnimation}
            onClearDrawAnimation={clearDrawAnimation}
            onDrawPrize={drawPrize}
            onStartNewRound={handleStartNewRound}
          />
        )}

        {activeTab === 'rules' && (
          <RulesAndPrizesPanel
            rules={snapshot.rules}
            prizes={snapshot.prizes}
            onSaveRules={updateRules}
            onSavePrizes={updatePrizes}
          />
        )}

        {activeTab === 'connector' && (
          <ConnectorBridgePanel
            tiktok={snapshot.tiktok}
            recentEvents={snapshot.recentEvents}
            onConnectTikTok={connectTikTok}
            onDisconnectTikTok={disconnectTikTok}
            onSendEvent={sendTikTokEvent}
          />
        )}
      </main>

      <QuickConnectModal
        open={connectModalOpen}
        onClose={() => setConnectModalOpen(false)}
        tiktok={snapshot.tiktok}
        onConnectTikTok={connectTikTok}
        onDisconnectTikTok={disconnectTikTok}
        onGoToBridgePage={() => setActiveTab('connector')}
      />
    </div>
  );
}
