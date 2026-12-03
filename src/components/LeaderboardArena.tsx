import { AnimatePresence, motion } from 'motion/react';
import {
  Crown,
  Flame,
  Gift,
  Heart,
  MessageSquare,
  Radio,
  Share2,
  Star,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  ActiveStreakItem,
  LeaderboardEntry,
  LiveEventFeedItem,
  ScoringRules,
  TikTokEventName,
} from '../types/game';
import { ViewerAvatar } from './ViewerAvatar';

interface LeaderboardArenaProps {
  leaderboard: LeaderboardEntry[];
  activeStreaks: ActiveStreakItem[];
  recentEvents: LiveEventFeedItem[];
  rules: ScoringRules;
  onOpenConnector: () => void;
}

const EVENT_LABELS: Record<TikTokEventName, string> = {
  member: 'เข้าห้อง',
  gift: 'ของขวัญ',
  chat: 'แชท',
  like: 'หัวใจ',
  share: 'แชร์ไลฟ์',
  follow: 'ติดตาม',
  subscribe: 'สมัครสมาชิก',
  roomUser: 'ผู้ชมห้อง',
};

function EventIcon({ event }: { event: TikTokEventName }) {
  switch (event) {
    case 'gift':
      return <Gift className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />;
    case 'chat':
      return <MessageSquare className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />;
    case 'like':
      return <Heart className="h-4 w-4 text-rose-400 shrink-0" aria-hidden="true" />;
    case 'share':
      return <Share2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />;
    case 'follow':
      return <UserPlus className="h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />;
    case 'subscribe':
      return <Star className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />;
    default:
      return <Users className="h-4 w-4 text-zinc-400 shrink-0" aria-hidden="true" />;
  }
}

function formatTime(ts: number): string {
  const date = new Date(ts);
  return date.toLocaleTimeString('th-TH', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function LeaderboardArena({
  leaderboard,
  activeStreaks,
  recentEvents,
  rules,
  onOpenConnector,
}: LeaderboardArenaProps) {
  const topThree = leaderboard.slice(0, 3);
  const eligibleCount = leaderboard.filter(
    (entry, idx) => idx < rules.topNForRaffle && entry.totalScore >= rules.minScoreForRaffle
  ).length;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left Column: Podium + Real-Time Ranked Leaderboard */}
      <div className="lg:col-span-8 space-y-6">
        {/* Top 3 Podium */}
        <section aria-label="อันดับยอดนิยม 3 อันดับแรก">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-zinc-100">
              ผู้นำคะแนนสูงสุด 3 อันดับแรก
            </h2>
            <span className="text-xs text-zinc-400">
              ผู้มีสิทธิ์สุ่มรางวัลรอบนี้{' '}
              <span className="font-mono font-semibold text-amber-300 tabular-nums">
                {eligibleCount}
              </span>{' '}
              / {rules.topNForRaffle} คน
            </span>
          </div>

          {topThree.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-[#13161E] p-8 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white/5 text-amber-400">
                <Radio className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="font-display text-base font-semibold text-zinc-100">
                รอรับ Event จากไลฟ์ TikTok แบบเรียลไทม์
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-zinc-400">
                เชื่อมต่อชื่อบัญชี TikTok ของคุณ หรือส่ง Payload รูปแบบ TikTok-Live-Connector มายัง API เพื่อเริ่มสะสมคะแนนบนกระดานจัดอันดับ
              </p>
              <button
                type="button"
                onClick={onOpenConnector}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-amber-300 transition-colors"
              >
                เชื่อมต่อไลฟ์สด หรือ ทดสอบส่ง Event
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {[0, 1, 2].map((slotIndex) => {
                const entry = topThree[slotIndex];
                const rank = slotIndex + 1;
                if (!entry) {
                  return (
                    <div
                      key={`empty-podium-${rank}`}
                      className="rounded-xl border border-dashed border-white/10 bg-[#13161E]/50 p-5 flex flex-col items-center justify-center text-center min-h-[168px]"
                    >
                      <span className="font-mono text-xs text-zinc-500">อันดับ #{rank}</span>
                      <span className="mt-1 text-xs text-zinc-500">ยังว่างอยู่</span>
                    </div>
                  );
                }

                const isFirst = rank === 1;
                return (
                  <motion.div
                    key={entry.userKey}
                    layout
                    transition={{ duration: 0.2 }}
                    className={`rounded-xl border p-5 ${
                      isFirst
                        ? 'border-amber-400/40 bg-[#171A24]'
                        : 'border-white/10 bg-[#13161E]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <ViewerAvatar
                          src={entry.profilePictureUrl}
                          name={entry.nickname}
                          size="md"
                          rank={rank}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {isFirst && (
                              <Crown className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
                            )}
                            <p className="truncate font-semibold text-sm text-zinc-100">
                              {entry.nickname}
                            </p>
                          </div>
                          <p className="truncate text-xs text-zinc-400">@{entry.uniqueId}</p>
                        </div>
                      </div>
                      <span
                        className={`font-mono text-sm font-bold tabular-nums shrink-0 ${
                          isFirst
                            ? 'text-amber-400'
                            : rank === 2
                              ? 'text-zinc-200'
                              : 'text-orange-300'
                        }`}
                      >
                        #{rank}
                      </span>
                    </div>

                    <div className="mt-4 pt-3 border-t border-white/10 flex items-baseline justify-between gap-2">
                      <div>
                        <div className="text-[11px] text-zinc-400">คะแนนสะสม</div>
                        <div className="font-mono text-2xl font-bold tabular-nums text-zinc-50">
                          {entry.totalScore.toLocaleString('en-US')}
                        </div>
                      </div>
                      <div className="text-right text-xs text-zinc-400 tabular-nums">
                        <div>{entry.diamondTotal.toLocaleString('en-US')} เพชร</div>
                        <div>{entry.giftCount.toLocaleString('en-US')} ของขวัญ</div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </section>

        {/* Full Leaderboard Table */}
        <section className="rounded-xl border border-white/10 bg-[#13161E] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-3.5">
            <h2 className="font-display text-base font-semibold text-zinc-100">
              กระดานจัดอันดับผู้ชมทั้งหมด
            </h2>
            <div className="text-xs text-zinc-400">
              ของขวัญ {rules.pointsPerDiamond} คะแนน/เพชร · คอมโบ x10 +{rules.giftComboBonusPerTen}
            </div>
          </div>

          {leaderboard.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-zinc-500">
              ยังไม่มีคะแนนในรอบนี้ — เมื่อผู้ชมส่งของขวัญ กดใจ หรือคอมเมนต์ คะแนนจะอัปเดตทันที
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-xs font-medium text-zinc-400">
                    <th className="py-3 pl-5 pr-3 w-16">อันดับ</th>
                    <th className="py-3 px-3">ผู้ชม</th>
                    <th className="py-3 px-3 text-right">ของขวัญ</th>
                    <th className="py-3 px-3 text-right">มีส่วนร่วม</th>
                    <th className="py-3 px-3 text-right">เพชร</th>
                    <th className="py-3 px-3 text-right">คะแนนรวม</th>
                    <th className="py-3 pl-3 pr-5 text-right">สิทธิ์สุ่ม</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-sm">
                  {leaderboard.map((entry, index) => {
                    const rank = index + 1;
                    const meetsScore = entry.totalScore >= rules.minScoreForRaffle;
                    const inTopN = rank <= rules.topNForRaffle;
                    const isEligible = inTopN && meetsScore;
                    const isCutoffBoundary = rank === rules.topNForRaffle && leaderboard.length > rules.topNForRaffle;

                    return (
                      <tr
                        key={entry.userKey}
                        className={`transition-colors hover:bg-white/[0.03] ${
                          isCutoffBoundary ? 'border-b-2 border-amber-400/50' : ''
                        }`}
                      >
                        <td className="py-3 pl-5 pr-3 font-mono font-semibold tabular-nums text-zinc-300">
                          #{rank}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <ViewerAvatar
                              src={entry.profilePictureUrl}
                              name={entry.nickname}
                              size="sm"
                              rank={rank}
                            />
                            <div className="min-w-0">
                              <div className="truncate font-medium text-zinc-100 max-w-[180px]">
                                {entry.nickname}
                              </div>
                              <div className="truncate text-xs text-zinc-400 max-w-[180px]">
                                @{entry.uniqueId}
                                {entry.lastGiftName ? ` · ล่าสุด: ${entry.lastGiftName}` : ''}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-300">
                          {entry.giftScore.toLocaleString('en-US')}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-400">
                          {entry.interactionScore.toLocaleString('en-US')}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-300">
                          {entry.diamondTotal.toLocaleString('en-US')}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-zinc-50">
                          {entry.totalScore.toLocaleString('en-US')}
                        </td>
                        <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                          {isEligible ? (
                            <span className="text-xs font-medium text-emerald-400">
                              มีสิทธิ์ลุ้น
                            </span>
                          ) : !inTopN ? (
                            <span className="text-xs text-zinc-500">นอก Top {rules.topNForRaffle}</span>
                          ) : (
                            <span className="text-xs text-zinc-500">
                              ต้องครบ {rules.minScoreForRaffle} คะแนน
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Right Column: Active Gift Streaks + Live TikTok Event Feed */}
      <aside className="lg:col-span-4 space-y-5">
        {/* Active Streaks (repeatEnd === false) */}
        <AnimatePresence>
          {activeStreaks.length > 0 && (
            <motion.section
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="rounded-xl border border-amber-400/40 bg-[#171A24] p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
                  <Flame className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  <span>คอมโบของขวัญกำลังต่อเนื่อง</span>
                </div>
                <span className="font-mono text-xs text-amber-300/80 tabular-nums">
                  {activeStreaks.length} รายการ
                </span>
              </div>

              <div className="space-y-2.5">
                {activeStreaks.map((streak) => (
                  <div
                    key={streak.streakKey}
                    className="flex items-center justify-between gap-3 rounded-lg bg-[#0B0D12]/60 px-3 py-2.5 border border-white/5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ViewerAvatar
                        src={streak.profilePictureUrl}
                        name={streak.nickname}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-zinc-100">
                          {streak.nickname}
                        </p>
                        <p className="truncate text-xs text-amber-300">
                          {streak.giftName}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-base font-bold text-amber-400 tabular-nums">
                        x{streak.repeatCount}
                      </div>
                      <div className="font-mono text-[11px] text-zinc-400 tabular-nums">
                        +{streak.pointsAccumulated.toLocaleString('en-US')}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Live Event Feed */}
        <section className="rounded-xl border border-white/10 bg-[#13161E] overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
            <h2 className="font-display text-base font-semibold text-zinc-100">
              ความเคลื่อนไหวล่าสุดในไลฟ์
            </h2>
            <span className="font-mono text-xs text-zinc-400 tabular-nums">
              {recentEvents.length} รายการ
            </span>
          </div>

          {recentEvents.length === 0 ? (
            <div className="px-4 py-12 text-center text-xs text-zinc-500">
              ยังไม่มี Event เข้ามาในระบบ
            </div>
          ) : (
            <div className="max-h-[560px] divide-y divide-white/5 overflow-y-auto">
              {recentEvents.slice(0, 35).map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="mt-0.5">
                      <EventIcon event={item.event} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="font-semibold text-zinc-100 truncate max-w-[140px]">
                          {item.nickname}
                        </span>
                        <span aria-hidden="true" className="text-zinc-600">
                          ·
                        </span>
                        <span className="text-zinc-400">{EVENT_LABELS[item.event]}</span>
                        <span aria-hidden="true" className="text-zinc-600">
                          ·
                        </span>
                        <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                          {formatTime(item.timestamp)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-300 break-words">
                        {item.summary}
                      </p>
                    </div>
                  </div>

                  {item.pointsAwarded > 0 && (
                    <span className="font-mono text-xs font-semibold text-emerald-400 tabular-nums shrink-0">
                      +{item.pointsAwarded.toLocaleString('en-US')}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </aside>
    </div>
  );
}
