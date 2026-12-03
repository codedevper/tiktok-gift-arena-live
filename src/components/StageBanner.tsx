import { useState } from 'react';
import {
  Award,
  Clock,
  Pause,
  Play,
  RotateCcw,
  Users,
  Volume2,
  VolumeX,
  Gem,
  Heart,
  Radio,
} from 'lucide-react';
import type { RoomStats, RoundState, ScoringRules, TikTokConnectionState } from '../types/game';

interface StageBannerProps {
  round: RoundState;
  rules: ScoringRules;
  roomStats: RoomStats;
  participantCount: number;
  tiktok: TikTokConnectionState;
  wsConnected: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onStartRound: (durationSeconds?: number) => void;
  onPauseRound: () => void;
  onEndAndDraw: () => void;
  onResetRound: () => void;
}

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function StageBanner({
  round,
  rules,
  roomStats,
  participantCount,
  tiktok,
  wsConnected,
  muted,
  onToggleMute,
  onStartRound,
  onPauseRound,
  onEndAndDraw,
  onResetRound,
}: StageBannerProps) {
  const [backdropFailed, setBackdropFailed] = useState(false);

  const statusText =
    round.status === 'ACTIVE'
      ? 'กำลังเปิดรับคะแนน'
      : round.status === 'PAUSED'
        ? 'พักการเก็บคะแนนชั่วคราว'
        : round.status === 'ENDED'
          ? 'จบกิจกรรมแล้ว — พร้อมสุ่มรางวัล'
          : 'รอเริ่มกิจกรรม';

  const statusTone =
    round.status === 'ACTIVE'
      ? 'text-emerald-400'
      : round.status === 'PAUSED'
        ? 'text-amber-400'
        : 'text-rose-400';

  return (
    <section className="relative overflow-hidden rounded-xl border border-white/10 bg-[#13161E]">
      {!backdropFailed && (
        <img
          src="/src/assets/images/stage_arena_backdrop_1794588352794.jpg"
          alt="ฉากเวทีถ่ายทอดสด"
          referrerPolicy="no-referrer"
          onError={() => setBackdropFailed(true)}
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#0B0D12]/95 via-[#0B0D12]/80 to-[#0B0D12]/92"
      />

      <div className="relative z-10 p-5 sm:p-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          {/* Left: Event title, status text, and live telemetry */}
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-zinc-400">
              <span className="font-mono font-semibold text-zinc-200">
                รอบที่ #{round.roundNumber}
              </span>
              <span aria-hidden="true">·</span>
              <span className={`inline-flex items-center gap-1.5 font-medium ${statusTone}`}>
                <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                {statusText}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                เกณฑ์สุ่มรางวัล: Top {rules.topNForRaffle} คะแนนสูงสุด
              </span>
              {tiktok.status === 'connected' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                    ไลฟ์สด @{tiktok.uniqueId}
                  </span>
                </>
              )}
              {!wsConnected && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-400">กำลังเชื่อมต่อเซิร์ฟเวอร์ใหม่...</span>
                </>
              )}
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-50 text-balance">
              เวทีสะสมคะแนนของขวัญไลฟ์สด &amp; สุ่มรางวัล Top Scorers
            </h1>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-sm text-zinc-300">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-zinc-400" aria-hidden="true" />
                <span className="text-zinc-400">ผู้ชมในห้อง:</span>
                <span className="font-mono font-semibold tabular-nums text-zinc-100">
                  {roomStats.viewerCount.toLocaleString('en-US')}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Gem className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <span className="text-zinc-400">เพชรสะสม:</span>
                <span className="font-mono font-semibold tabular-nums text-amber-300">
                  {roomStats.totalDiamonds.toLocaleString('en-US')}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Heart className="h-4 w-4 text-rose-400" aria-hidden="true" />
                <span className="text-zinc-400">หัวใจรวม:</span>
                <span className="font-mono font-semibold tabular-nums text-zinc-100">
                  {roomStats.totalLikes.toLocaleString('en-US')}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span className="text-zinc-400">ผู้ร่วมแข่งขัน:</span>
                <span className="font-mono font-semibold tabular-nums text-zinc-100">
                  {participantCount.toLocaleString('en-US')} คน
                </span>
              </div>
            </div>
          </div>

          {/* Right: Countdown Timer & Host Controls */}
          <div className="flex flex-col items-start lg:items-end gap-3 shrink-0">
            <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-[#0B0D12]/80 px-4 py-2.5">
              <Clock className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
              <div>
                <div className="text-[11px] text-zinc-400">เวลาการแข่งขัน</div>
                <div className="font-mono text-2xl font-bold tabular-nums tracking-tight text-zinc-50">
                  {round.durationSeconds > 0
                    ? formatClock(round.remainingSeconds)
                    : 'ไม่จำกัดเวลา'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {round.status === 'ACTIVE' ? (
                <button
                  type="button"
                  onClick={onPauseRound}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                >
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  พักชั่วคราว
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onStartRound()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  {round.status === 'ENDED' ? 'เริ่มรอบใหม่' : 'เปิดรับคะแนนต่อ'}
                </button>
              )}

              {round.durationSeconds === 0 && round.status === 'ACTIVE' && (
                <button
                  type="button"
                  onClick={() => onStartRound(300)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                >
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  จับเวลา 5 นาที
                </button>
              )}

              <button
                type="button"
                onClick={onEndAndDraw}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0"
              >
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                จบกิจกรรมและสุ่มรางวัล
              </button>

              <button
                type="button"
                onClick={onResetRound}
                title="ล้างคะแนนรอบปัจจุบัน"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-transparent px-3 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-100 hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                รีเซ็ตคะแนน
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'เปิดเสียงเอฟเฟกต์' : 'ปิดเสียงเอฟเฟกต์'}
                className="inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/5 p-2 text-zinc-300 hover:bg-white/10 transition-colors shrink-0"
              >
                {muted ? (
                  <VolumeX className="h-4 w-4 text-zinc-400" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4 text-amber-400" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
