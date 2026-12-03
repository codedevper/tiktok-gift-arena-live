import { useState } from 'react';
import { Check, Copy, Link2, PlugZap, Send, Unplug } from 'lucide-react';
import type {
  LiveEventFeedItem,
  TikTokConnectionState,
  TikTokEventName,
} from '../types/game';

interface ConnectorBridgePanelProps {
  tiktok: TikTokConnectionState;
  recentEvents: LiveEventFeedItem[];
  onConnectTikTok: (uniqueId: string, signApiKey?: string) => Promise<unknown>;
  onDisconnectTikTok: () => Promise<unknown>;
  onSendEvent: (event: TikTokEventName, data: Record<string, unknown>) => Promise<unknown>;
}

const SAMPLE_PAYLOADS: Record<TikTokEventName, Record<string, unknown>> = {
  member: {
    user: {
      userId: '7001007',
      uniqueId: 'fern_dance',
      nickname: 'เฟิร์นสายแดนซ์',
    },
    memberCount: 430,
  },
  gift: {
    user: {
      userId: '7001001',
      uniqueId: 'namfon_vip',
      nickname: 'น้ำฝน VIP',
    },
    giftId: 5655,
    giftType: 1,
    repeatCount: 5,
    repeatEnd: true,
    giftDetails: {
      giftName: 'Rose',
      diamondCount: 1,
      giftType: 1,
    },
  },
  chat: {
    user: {
      userId: '7001002',
      uniqueId: 'tonkla_live',
      nickname: 'ต้นกล้า',
    },
    comment: 'เชียร์สุดใจครับ! !เชียร์',
  },
  like: {
    user: {
      userId: '7001003',
      uniqueId: 'pleng_music',
      nickname: 'เพลงมิวสิค',
    },
    likeCount: 10,
    totalLikeCount: 1850,
  },
  share: {
    user: {
      userId: '7001004',
      uniqueId: 'khao_oat',
      nickname: 'ข้าวโอ๊ต',
    },
    shareType: 1,
  },
  follow: {
    user: {
      userId: '7001005',
      uniqueId: 'fahsai_studio',
      nickname: 'ฟ้าใส',
    },
  },
  subscribe: {
    user: {
      userId: '7001006',
      uniqueId: 'mangkorn_88',
      nickname: 'มังกร',
    },
  },
  roomUser: {
    viewerCount: 428,
    ranksList: [
      {
        user: { uniqueId: 'namfon_vip', nickname: 'น้ำฝน VIP' },
        coinCount: 350,
      },
    ],
  },
};

export function ConnectorBridgePanel({
  tiktok,
  recentEvents,
  onConnectTikTok,
  onDisconnectTikTok,
  onSendEvent,
}: ConnectorBridgePanelProps) {
  const [uniqueIdInput, setUniqueIdInput] = useState(tiktok.uniqueId || '');
  const [signApiKeyInput, setSignApiKeyInput] = useState('');
  const [connectingBusy, setConnectingBusy] = useState(false);

  const [selectedEvent, setSelectedEvent] = useState<TikTokEventName>('gift');
  const [payloadText, setPayloadText] = useState<string>(
    JSON.stringify(SAMPLE_PAYLOADS.gift, null, 2)
  );
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [dispatchBusy, setDispatchBusy] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  const endpointUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/tiktok/event`
      : 'http://localhost:3000/api/tiktok/event';

  const connectorSnippet = `import { TikTokLiveConnection, WebcastEvent } from 'tiktok-live-connector';

const connection = new TikTokLiveConnection('your_tiktok_username');

const forwardEvent = (event, data) =>
  fetch('${endpointUrl}', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event, data }),
  });

connection.on(WebcastEvent.MEMBER, (data) => forwardEvent('member', data));
connection.on(WebcastEvent.CHAT, (data) => forwardEvent('chat', data));
connection.on(WebcastEvent.GIFT, (data) => forwardEvent('gift', data));
connection.on(WebcastEvent.SHARE, (data) => forwardEvent('share', data));
connection.on(WebcastEvent.FOLLOW, (data) => forwardEvent('follow', data));
connection.on(WebcastEvent.LIKE, (data) => forwardEvent('like', data));
connection.on(WebcastEvent.ROOM_USER, (data) => forwardEvent('roomUser', data));
connection.on(WebcastEvent.SUB_NOTIFY, (data) => forwardEvent('subscribe', data));

await connection.connect();`;

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uniqueIdInput.trim() || connectingBusy) return;
    setConnectingBusy(true);
    await onConnectTikTok(uniqueIdInput.trim(), signApiKeyInput.trim() || undefined);
    setConnectingBusy(false);
  };

  const handleSelectEventType = (ev: TikTokEventName) => {
    setSelectedEvent(ev);
    setPayloadText(JSON.stringify(SAMPLE_PAYLOADS[ev], null, 2));
    setJsonError(null);
  };

  const handleLoadGiftPreset = (giftId: number, giftName: string, diamondCount: number, repeatCount = 1) => {
    setSelectedEvent('gift');
    setPayloadText(
      JSON.stringify(
        {
          user: {
            userId: '7001001',
            uniqueId: 'namfon_vip',
            nickname: 'น้ำฝน VIP',
          },
          giftId,
          giftType: 1,
          repeatCount,
          repeatEnd: true,
          giftDetails: {
            giftName,
            diamondCount,
            giftType: 1,
          },
        },
        null,
        2
      )
    );
    setJsonError(null);
  };

  const handleDispatchTestEvent = async () => {
    setJsonError(null);
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(payloadText) as Record<string, unknown>;
    } catch {
      setJsonError('รูปแบบ JSON ไม่ถูกต้อง กรุณาตรวจสอบเครื่องหมายจุลภาคหรือปีกกา');
      return;
    }
    setDispatchBusy(true);
    await onSendEvent(selectedEvent, parsed);
    setDispatchBusy(false);
  };

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(connectorSnippet);
      setCopiedSnippet(true);
      window.setTimeout(() => setCopiedSnippet(false), 1800);
    } catch {
      // Ignore clipboard failure in restricted iframes
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Direct TikTokLiveConnection + Webhook Bridge */}
        <div className="lg:col-span-6 space-y-6">
          <section className="rounded-xl border border-white/10 bg-[#13161E] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-zinc-50">
                  เชื่อมต่อห้องไลฟ์ TikTok โดยตรง
                </h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  ใช้ไลบรารี tiktok-live-connector ดึง Event สดจากห้องไลฟ์ทันที
                </p>
              </div>
              <span
                className={`text-xs font-semibold ${
                  tiktok.status === 'connected'
                    ? 'text-emerald-400'
                    : tiktok.status === 'connecting'
                      ? 'text-amber-400'
                      : tiktok.status === 'error'
                        ? 'text-rose-400'
                        : 'text-zinc-400'
                }`}
              >
                {tiktok.status === 'connected'
                  ? `เชื่อมต่อแล้ว (Room ${tiktok.roomId ?? '-'})`
                  : tiktok.status === 'connecting'
                    ? 'กำลังเชื่อมต่อ...'
                    : tiktok.status === 'error'
                      ? 'เชื่อมต่อไม่สำเร็จ'
                      : 'ยังไม่เชื่อมต่อ'}
              </span>
            </div>

            <form onSubmit={handleConnectSubmit} className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-zinc-300">
                  ชื่อบัญชี TikTok ผู้จัดไลฟ์ (@uniqueId หรือ URL)
                </span>
                <input
                  type="text"
                  value={uniqueIdInput}
                  onChange={(e) => setUniqueIdInput(e.target.value)}
                  placeholder="เช่น @creator_name หรือ https://www.tiktok.com/@creator/live"
                  className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-zinc-300">
                  Euler Stream Sign API Key (ไม่บังคับ — ใช้เมื่อต้องการเสถียรภาพสูง)
                </span>
                <input
                  type="password"
                  value={signApiKeyInput}
                  onChange={(e) => setSignApiKeyInput(e.target.value)}
                  placeholder="ปล่อยว่างได้สำหรับการใช้งานทั่วไป"
                  className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                />
              </label>

              {tiktok.errorMessage && (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                  {tiktok.errorMessage}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={connectingBusy || !uniqueIdInput.trim()}
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-amber-300 disabled:opacity-45 transition-colors"
                >
                  <PlugZap className="h-4 w-4" aria-hidden="true" />
                  {connectingBusy ? 'กำลังเชื่อมต่อห้องไลฟ์...' : 'เชื่อมต่อห้องไลฟ์ TikTok'}
                </button>

                {tiktok.status === 'connected' && (
                  <button
                    type="button"
                    onClick={onDisconnectTikTok}
                    className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-zinc-200 hover:bg-white/10 transition-colors"
                  >
                    <Unplug className="h-4 w-4" aria-hidden="true" />
                    ตัดการเชื่อมต่อ
                  </button>
                )}
              </div>
            </form>
          </section>

          {/* External Webhook / Bridge Integration Guide */}
          <section className="rounded-xl border border-white/10 bg-[#13161E] p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Link2 className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <h2 className="font-display text-base font-bold text-zinc-50">
                  ส่ง Event จากสคริปต์ TikTok-Live-Connector ภายนอก
                </h2>
              </div>
              <button
                type="button"
                onClick={handleCopySnippet}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/10 transition-colors"
              >
                {copiedSnippet ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    คัดลอกแล้ว
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    คัดลอกโค้ด Node.js
                  </>
                )}
              </button>
            </div>

            <div className="rounded-lg border border-white/10 bg-[#0B0D12] px-3.5 py-2.5 font-mono text-xs text-amber-300 break-all">
              POST {endpointUrl} · {'{ event, data }'}
            </div>

            <pre className="max-h-[260px] overflow-auto rounded-lg border border-white/10 bg-[#0B0D12] p-4 font-mono text-xs leading-relaxed text-zinc-300">
              {connectorSnippet}
            </pre>
          </section>
        </div>

        {/* Right: Single-Event Payload Tester & Inspector */}
        <div className="lg:col-span-6 space-y-6">
          <section className="rounded-xl border border-white/10 bg-[#13161E] p-6 space-y-4">
            <div className="border-b border-white/10 pb-4">
              <h2 className="font-display text-lg font-bold text-zinc-50">
                ทดสอบส่ง Event (TikTok-Live-Connector Schema)
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                ส่ง Payload จริง 1 ครั้งเข้าสู่ POST /api/tiktok/event เพื่อตรวจสอบการคำนวณคะแนนและคอมโบของขวัญ
              </p>
            </div>

            {/* Segmented event type selector */}
            <div className="flex flex-wrap gap-1.5 rounded-lg bg-[#0B0D12] p-1.5 border border-white/10">
              {(['member', 'like', 'gift', 'chat', 'share', 'follow', 'subscribe', 'roomUser'] as TikTokEventName[]).map(
                (ev) => (
                  <button
                    key={ev}
                    type="button"
                    onClick={() => handleSelectEventType(ev)}
                    className={`rounded-md px-3 py-1.5 font-mono text-xs font-medium transition-colors ${
                      selectedEvent === ev
                        ? 'bg-amber-400 text-zinc-950 font-semibold'
                        : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/5'
                    }`}
                  >
                    {ev}
                  </button>
                )
              )}
            </div>

            {selectedEvent === 'gift' && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-zinc-400 mr-1">ตัวอย่างของขวัญ:</span>
                <button
                  type="button"
                  onClick={() => handleLoadGiftPreset(5655, 'Rose', 1, 1)}
                  className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-zinc-200 hover:bg-white/10 transition-colors"
                >
                  กุหลาบ (+1)
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadGiftPreset(0, 'พวงมาลัย', 10, 1)}
                  className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-zinc-200 hover:bg-white/10 transition-colors"
                >
                  พวงมาลัย (+15)
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadGiftPreset(5879, 'Doughnut', 30, 1)}
                  className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-zinc-200 hover:bg-white/10 transition-colors"
                >
                  โดนัท (+30)
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadGiftPreset(7168, 'Money Gun', 500, 1)}
                  className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-amber-300 hover:bg-white/10 transition-colors"
                >
                  ปืนพ่นเงิน (+500)
                </button>
              </div>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-zinc-300">
                data payload สำหรับ event &ldquo;{selectedEvent}&rdquo;
              </span>
              <textarea
                rows={11}
                value={payloadText}
                onChange={(e) => setPayloadText(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#0B0D12] p-3.5 font-mono text-xs leading-relaxed text-zinc-200 focus:border-amber-400 focus:outline-none"
              />
            </label>

            {jsonError && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {jsonError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-zinc-400">
                รองรับทั้งโครงสร้าง v2 (user, giftDetails) และ v1 (uniqueId, giftName)
              </span>
              <button
                type="button"
                onClick={handleDispatchTestEvent}
                disabled={dispatchBusy}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 transition-colors"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {dispatchBusy ? 'กำลังส่ง...' : `ส่ง Event "${selectedEvent}"`}
              </button>
            </div>
          </section>

          {/* Raw Event Payload Inspector */}
          <section className="rounded-xl border border-white/10 bg-[#13161E] overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <h3 className="font-display text-base font-semibold text-zinc-100">
                บันทึก Payload ที่ได้รับล่าสุด
              </h3>
              <span className="font-mono text-xs text-zinc-400 tabular-nums">
                {recentEvents.length} รายการ
              </span>
            </div>
            {recentEvents.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-zinc-500">
                ยังไม่มี Payload เข้าสู่ระบบ
              </div>
            ) : (
              <div className="max-h-[260px] divide-y divide-white/5 overflow-y-auto">
                {recentEvents.slice(0, 10).map((ev) => (
                  <div key={ev.id} className="px-5 py-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-amber-300">
                        event: &ldquo;{ev.event}&rdquo; · @{ev.uniqueId}
                      </span>
                      <span className="font-mono text-zinc-500 tabular-nums">
                        +{ev.pointsAwarded} pts
                      </span>
                    </div>
                    <pre className="overflow-x-auto rounded bg-[#0B0D12] p-2 font-mono text-[11px] text-zinc-400">
                      {JSON.stringify(ev.rawPayload)}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
