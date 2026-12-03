import type { TikTokConnectionState } from '../types/game';

export type ActiveTab = 'arena' | 'overlay' | 'draw' | 'rules' | 'connector';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenConnectModal: () => void;
  tiktok: TikTokConnectionState;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'arena', label: 'กระดานคะแนน' },
  { id: 'overlay', label: 'เวทีเต้น Overlay' },
  { id: 'draw', label: 'สุ่มรางวัลผู้ชนะ' },
  { id: 'rules', label: 'กติกาและรางวัล' },
  { id: 'connector', label: 'เชื่อมต่อ Event' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  onOpenConnectModal,
  tiktok,
}: TopBarProps) {
  const isConnected = tiktok.status === 'connected';
  const isConnecting = tiktok.status === 'connecting';

  const ctaLabel = isConnected
    ? `@${tiktok.uniqueId}`
    : isConnecting
      ? 'กำลังเชื่อมต่อ...'
      : 'เชื่อมต่อ TikTok';

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B0D12]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('arena')}
          className="font-display text-lg font-bold tracking-tight text-zinc-50 whitespace-nowrap shrink-0 hover:text-amber-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
        >
          Gift Arena Live
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="เมนูหลัก">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded ${
                  active ? 'text-amber-400' : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-amber-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action button */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenConnectModal}
            className={`px-4 py-2 text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              isConnected
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25'
                : 'bg-amber-400 text-zinc-950 hover:bg-amber-300'
            }`}
          >
            {ctaLabel}
          </button>
        </div>
      </div>

      {/* Mobile secondary nav row */}
      <nav
        className="flex md:hidden items-center gap-4 overflow-x-auto border-t border-white/5 px-4 py-2"
        aria-label="เมนูหลักมือถือ"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`text-xs font-medium whitespace-nowrap shrink-0 py-1 px-1 transition-colors ${
                active ? 'text-amber-400 border-b-2 border-amber-400' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
