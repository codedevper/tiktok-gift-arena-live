import { useState } from 'react';
import { PlugZap, Unplug, X } from 'lucide-react';
import type { TikTokConnectionState } from '../types/game';

interface QuickConnectModalProps {
  open: boolean;
  onClose: () => void;
  tiktok: TikTokConnectionState;
  onConnectTikTok: (uniqueId: string) => Promise<unknown>;
  onDisconnectTikTok: () => Promise<unknown>;
  onGoToBridgePage: () => void;
}

export function QuickConnectModal({
  open,
  onClose,
  tiktok,
  onConnectTikTok,
  onDisconnectTikTok,
  onGoToBridgePage,
}: QuickConnectModalProps) {
  const [username, setUsername] = useState(tiktok.uniqueId || '');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || busy) return;
    setBusy(true);
    const res = await onConnectTikTok(username.trim());
    setBusy(false);
    if (res) onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-connect-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#13161E] p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="quick-connect-title" className="font-display text-lg font-bold text-zinc-50">
              เชื่อมต่อห้องไลฟ์ TikTok
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              กรอก @uniqueId ของช่องที่กำลังถ่ายทอดสดเพื่อรับ Event จริงแบบเรียลไทม์
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-zinc-100 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">ชื่อบัญชี TikTok (@uniqueId)</span>
            <input
              type="text"
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="@creator_live"
              className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
            />
          </label>

          {tiktok.errorMessage && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {tiktok.errorMessage}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                onGoToBridgePage();
              }}
              className="text-xs font-medium text-amber-400 hover:text-amber-300 underline-offset-4 hover:underline"
            >
              ตั้งค่า Webhook / ทดสอบ Event JSON
            </button>

            <div className="flex items-center gap-2">
              {tiktok.status === 'connected' && (
                <button
                  type="button"
                  onClick={async () => {
                    await onDisconnectTikTok();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10"
                >
                  <Unplug className="h-3.5 w-3.5" aria-hidden="true" />
                  ตัดการเชื่อมต่อ
                </button>
              )}

              <button
                type="submit"
                disabled={busy || !username.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-300 disabled:opacity-45"
              >
                <PlugZap className="h-3.5 w-3.5" aria-hidden="true" />
                {busy ? 'กำลังเชื่อมต่อ...' : 'เชื่อมต่อไลฟ์'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
