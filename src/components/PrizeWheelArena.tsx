import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Award, CheckCircle2, Dices, Gift, Sparkles, Trophy } from 'lucide-react';
import type {
  FinalistTicket,
  LeaderboardEntry,
  PrizeDrawBroadcast,
  PrizeItem,
  RoundState,
  ScoringRules,
  WinnerRecord,
} from '../types/game';
import { soundEngine } from '../utils/sound';
import { ViewerAvatar } from './ViewerAvatar';

interface PrizeWheelArenaProps {
  round: RoundState;
  rules: ScoringRules;
  prizes: PrizeItem[];
  leaderboard: LeaderboardEntry[];
  winners: WinnerRecord[];
  activeDrawAnimation: PrizeDrawBroadcast | null;
  onClearDrawAnimation: () => void;
  onDrawPrize: (prizeId?: string, excludePreviousWinners?: boolean) => Promise<unknown>;
  onStartNewRound: () => void;
}

const WHEEL_COLORS = [
  '#D97706',
  '#1E293B',
  '#B45309',
  '#27272A',
  '#047857',
  '#334155',
  '#9A3412',
  '#1F2937',
  '#0F766E',
  '#3F3F46',
];

function PrizeImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-16 w-16 rounded-lg object-cover border border-white/10 shrink-0 bg-zinc-900"
      />
    );
  }
  return (
    <div className="h-16 w-16 rounded-lg border border-white/10 bg-gradient-to-br from-amber-500/20 to-zinc-900 flex items-center justify-center shrink-0">
      <Trophy className="h-7 w-7 text-amber-400" aria-hidden="true" />
    </div>
  );
}

export function PrizeWheelArena({
  round,
  rules,
  prizes,
  leaderboard,
  winners,
  activeDrawAnimation,
  onClearDrawAnimation,
  onDrawPrize,
  onStartNewRound,
}: PrizeWheelArenaProps) {
  const [selectedPrizeId, setSelectedPrizeId] = useState<string>(() => {
    return prizes.find((p) => p.remaining > 0)?.id ?? prizes[0]?.id ?? '';
  });
  const [excludePreviousWinners, setExcludePreviousWinners] = useState(true);
  const [isSpinning, setIsSpinning] = useState(false);
  const [revealedWinner, setRevealedWinner] = useState<WinnerRecord | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const currentAngleRef = useRef<number>(0);
  const animFrameRef = useRef<number | null>(null);

  useEffect(() => {
    if (!prizes.some((p) => p.id === selectedPrizeId && p.remaining > 0)) {
      const nextAvailable = prizes.find((p) => p.remaining > 0)?.id ?? prizes[0]?.id ?? '';
      setSelectedPrizeId(nextAvailable);
    }
  }, [prizes, selectedPrizeId]);

  const currentRoundWinnerKeys = useMemo(() => {
    return new Set(winners.filter((w) => w.roundNumber === round.roundNumber).map((w) => w.userKey));
  }, [winners, round.roundNumber]);

  const previewFinalists: FinalistTicket[] = useMemo(() => {
    const pool = leaderboard
      .filter((entry) => entry.totalScore >= rules.minScoreForRaffle)
      .slice(0, rules.topNForRaffle)
      .filter((entry) => (excludePreviousWinners ? !currentRoundWinnerKeys.has(entry.userKey) : true));

    if (pool.length === 0) return [];
    const ticketsList = pool.map((entry) =>
      rules.drawWeightMode === 'weighted' ? Math.max(1, Math.round(entry.totalScore)) : 1
    );
    const total = ticketsList.reduce((acc, v) => acc + v, 0);

    return pool.map((entry, idx) => ({
      rank: leaderboard.findIndex((r) => r.userKey === entry.userKey) + 1,
      userKey: entry.userKey,
      uniqueId: entry.uniqueId,
      nickname: entry.nickname,
      profilePictureUrl: entry.profilePictureUrl,
      totalScore: entry.totalScore,
      tickets: ticketsList[idx],
      probabilityPercent: Number(((ticketsList[idx] / total) * 100).toFixed(1)),
    }));
  }, [leaderboard, rules, excludePreviousWinners, currentRoundWinnerKeys]);

  const wheelFinalists = activeDrawAnimation?.finalists ?? previewFinalists;

  // Compute cumulative arc angles for segments
  const segmentArcs = useMemo(() => {
    if (wheelFinalists.length === 0) return [];
    const totalTickets = wheelFinalists.reduce((acc, f) => acc + f.tickets, 0);
    let cursor = 0;
    return wheelFinalists.map((f, idx) => {
      const span = (f.tickets / totalTickets) * Math.PI * 2;
      const start = cursor;
      const end = cursor + span;
      cursor = end;
      return {
        finalist: f,
        start,
        end,
        mid: start + span / 2,
        color: WHEEL_COLORS[idx % WHEEL_COLORS.length],
      };
    });
  }, [wheelFinalists]);

  const drawWheelCanvas = (rotationRad: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const displaySize = 420;
    if (canvas.width !== displaySize * dpr) {
      canvas.width = displaySize * dpr;
      canvas.height = displaySize * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, displaySize, displaySize);

    const cx = displaySize / 2;
    const cy = displaySize / 2;
    const radius = displaySize / 2 - 14;

    // Outer metallic ring
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 6, 0, Math.PI * 2);
    ctx.fillStyle = '#181C26';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
    ctx.stroke();

    if (segmentArcs.length === 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = '#13161E';
      ctx.fill();
      ctx.fillStyle = '#71717A';
      ctx.font = '500 14px "Plus Jakarta Sans", "Noto Sans Thai", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ยังไม่มีผู้ผ่านเกณฑ์คะแนนขั้นต่ำ', cx, cy);
      ctx.restore();
      return;
    }

    // Draw each finalist slice rotated by rotationRad (offset so 0 rad starts at top -PI/2)
    segmentArcs.forEach((seg, idx) => {
      const startA = seg.start + rotationRad - Math.PI / 2;
      const endA = seg.end + rotationRad - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, startA, endA);
      ctx.closePath();
      ctx.fillStyle = seg.color;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.stroke();

      // Label inside slice if wide enough
      const sliceAngle = endA - startA;
      if (sliceAngle > 0.16) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(startA + sliceAngle / 2);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = idx % 2 === 0 ? '#FEF3C7' : '#F4F4F5';
        ctx.font = '600 12px "Plus Jakarta Sans", "Noto Sans Thai", sans-serif';
        const label =
          seg.finalist.nickname.length > 12
            ? `${seg.finalist.nickname.slice(0, 11)}…`
            : seg.finalist.nickname;
        ctx.fillText(`#${seg.finalist.rank} ${label}`, radius - 16, 0);
        ctx.restore();
      }
    });

    // Center hub
    ctx.beginPath();
    ctx.arc(cx, cy, 32, 0, Math.PI * 2);
    ctx.fillStyle = '#0B0D12';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#F59E0B';
    ctx.stroke();

    ctx.fillStyle = '#FBBF24';
    ctx.font = '700 11px "Outfit", "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`TOP ${wheelFinalists.length}`, cx, cy);

    ctx.restore();
  };

  useEffect(() => {
    if (!isSpinning) {
      drawWheelCanvas(currentAngleRef.current);
    }
  });

  // Trigger synchronized wheel spin when server broadcasts `prize:drawn`
  useEffect(() => {
    if (!activeDrawAnimation) return;

    const { finalists, winnerIndex, winnerRecord } = activeDrawAnimation;
    if (finalists.length === 0) return;

    const totalTickets = finalists.reduce((acc, f) => acc + f.tickets, 0);
    let cursor = 0;
    let targetMid = 0;
    const boundaries: number[] = [];

    for (let i = 0; i < finalists.length; i += 1) {
      const span = (finalists[i].tickets / totalTickets) * Math.PI * 2;
      boundaries.push(cursor);
      if (i === winnerIndex) {
        targetMid = cursor + span / 2;
      }
      cursor += span;
    }

    // Pointer is at top (-PI/2), which corresponds to wheel angle 0 relative to our drawing offset.
    // We want (targetMid + finalRotation) % (2*PI) === 0 => finalRotation ≡ -targetMid (mod 2*PI).
    const twoPi = Math.PI * 2;
    const startAngle = currentAngleRef.current;
    const desiredMod = (twoPi - (targetMid % twoPi)) % twoPi;
    const currentMod = ((startAngle % twoPi) + twoPi) % twoPi;
    let deltaMod = desiredMod - currentMod;
    if (deltaMod < 0) deltaMod += twoPi;

    const extraSpins = 6 * twoPi;
    const targetAngle = startAngle + extraSpins + deltaMod;

    setIsSpinning(true);
    setRevealedWinner(null);

    const durationMs = 4600;
    const startTime = performance.now();
    let lastSegmentAtPointer = -1;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 4);
      const angle = startAngle + (targetAngle - startAngle) * eased;
      currentAngleRef.current = angle;

      // Determine which slice is currently under the top pointer for tick sound
      const pointerPos = ((twoPi - (angle % twoPi)) + twoPi) % twoPi;
      let segIdx = 0;
      for (let i = boundaries.length - 1; i >= 0; i -= 1) {
        if (pointerPos >= boundaries[i]) {
          segIdx = i;
          break;
        }
      }
      if (segIdx !== lastSegmentAtPointer && t < 0.98) {
        lastSegmentAtPointer = segIdx;
        soundEngine.playWheelTick(segIdx % 5);
      }

      drawWheelCanvas(angle);

      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      } else {
        setIsSpinning(false);
        setRevealedWinner(winnerRecord);
        soundEngine.playWinnerFanfare();
        void confetti({
          particleCount: 90,
          spread: 70,
          origin: { y: 0.6 },
        });
        onClearDrawAnimation();
      }
    };

    animFrameRef.current = requestAnimationFrame(step);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDrawAnimation]);

  const handleSpinClick = async () => {
    if (isSpinning || previewFinalists.length === 0) return;
    setRevealedWinner(null);
    await onDrawPrize(selectedPrizeId, excludePreviousWinners);
  };

  const selectedPrize = prizes.find((p) => p.id === selectedPrizeId) ?? prizes[0];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Spin Wheel Stage */}
        <section className="lg:col-span-7 rounded-xl border border-white/10 bg-[#13161E] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <h2 className="font-display text-xl font-bold text-zinc-50">
                วงล้อสุ่มของรางวัลผู้ทำคะแนนสูงสุด
              </h2>
              <p className="mt-0.5 text-sm text-zinc-400">
                คัดเลือกจากผู้ชม Top {rules.topNForRaffle} ที่ทำคะแนนตั้งแต่ {rules.minScoreForRaffle.toLocaleString('en-US')} ขึ้นไป (
                {rules.drawWeightMode === 'weighted'
                  ? 'โอกาสถ่วงน้ำหนักตามคะแนน'
                  : 'โอกาสเท่ากันทุกคนใน Top N'}
                )
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={excludePreviousWinners}
                onChange={(e) => setExcludePreviousWinners(e.target.checked)}
                className="h-4 w-4 rounded border-white/20 bg-zinc-900 text-amber-400 focus:ring-amber-400"
              />
              ไม่สุ่มซ้ำผู้ที่ได้รับรางวัลแล้วในรอบนี้
            </label>
          </div>

          {/* Prize selector */}
          {selectedPrize && (
            <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-white/10 bg-[#0B0D12]/60 p-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <PrizeImage src={selectedPrize.imageUrl} alt={selectedPrize.name} />
                <div className="min-w-0">
                  <div className="text-xs text-amber-400 font-medium">
                    ของรางวัลที่กำลังจะสุ่ม · คงเหลือ {selectedPrize.remaining}/{selectedPrize.quantity} ชิ้น
                  </div>
                  <div className="truncate font-display text-base font-semibold text-zinc-100">
                    {selectedPrize.name}
                  </div>
                  {selectedPrize.description && (
                    <p className="truncate text-xs text-zinc-400 mt-0.5">
                      {selectedPrize.description}
                    </p>
                  )}
                </div>
              </div>

              <select
                aria-label="เลือกของรางวัลที่จะสุ่ม"
                value={selectedPrizeId}
                onChange={(e) => setSelectedPrizeId(e.target.value)}
                disabled={isSpinning}
                className="rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-100 focus:border-amber-400 focus:outline-none shrink-0"
              >
                {prizes.map((prize) => (
                  <option key={prize.id} value={prize.id}>
                    {prize.name} (เหลือ {prize.remaining})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Wheel Canvas + Pointer */}
          <div className="mt-6 flex flex-col items-center">
            <div className="relative flex items-center justify-center">
              {/* Top Pointer Triangle */}
              <div
                aria-hidden="true"
                className="absolute -top-2 z-10 h-0 w-0 border-x-[12px] border-t-[20px] border-x-transparent border-t-amber-400 drop-shadow"
              />
              <canvas
                ref={canvasRef}
                className="h-[320px] w-[320px] sm:h-[420px] sm:w-[420px]"
              />
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleSpinClick}
                disabled={isSpinning || previewFinalists.length === 0 || !selectedPrize || selectedPrize.remaining === 0}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-6 py-3 text-sm font-bold text-zinc-950 hover:bg-amber-300 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
              >
                <Dices className="h-4 w-4" aria-hidden="true" />
                {isSpinning
                  ? 'กำลังหมุนวงล้อสุ่มผู้โชคดี...'
                  : 'หมุนวงล้อสุ่มรางวัล'}
              </button>

              {round.status === 'ENDED' && (
                <button
                  type="button"
                  onClick={onStartNewRound}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-3 text-sm font-medium text-zinc-200 hover:bg-white/10 transition-colors"
                >
                  เริ่มกิจกรรมรอบใหม่
                </button>
              )}
            </div>

            {previewFinalists.length === 0 && (
              <p className="mt-3 text-xs text-zinc-400 text-center">
                ยังไม่มีผู้ชมที่มีสิทธิ์สุ่มรางวัล (ตรวจสอบคะแนนขั้นต่ำ หรือปิดตัวเลือกไม่สุ่มซ้ำ)
              </p>
            )}
          </div>

          {/* Winner Spotlight Banner */}
          {revealedWinner && (
            <div className="mt-6 rounded-xl border border-amber-400/50 bg-[#171A24] p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <ViewerAvatar
                    src={revealedWinner.profilePictureUrl}
                    name={revealedWinner.nickname}
                    size="lg"
                    rank={1}
                  />
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      ผู้โชคดีได้รับรางวัลประจำกิจกรรม
                    </div>
                    <h3 className="mt-0.5 font-display text-xl font-bold text-zinc-50">
                      {revealedWinner.nickname}{' '}
                      <span className="text-sm font-normal text-zinc-400">
                        (@{revealedWinner.uniqueId})
                      </span>
                    </h3>
                    <p className="mt-1 text-sm text-zinc-300">
                      ได้รับ <span className="font-semibold text-amber-300">{revealedWinner.prizeName}</span> · อันดับ #{revealedWinner.rankAtDraw} ({revealedWinner.scoreAtDraw.toLocaleString('en-US')} คะแนน)
                    </p>
                  </div>
                </div>
                <CheckCircle2 className="h-8 w-8 text-emerald-400 shrink-0 hidden sm:block" aria-hidden="true" />
              </div>
            </div>
          )}
        </section>

        {/* Right: Eligible Finalists & Winner History */}
        <aside className="lg:col-span-5 space-y-6">
          <section className="rounded-xl border border-white/10 bg-[#13161E] overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <h3 className="font-display text-base font-semibold text-zinc-100">
                รายชื่อผู้มีสิทธิ์ลุ้นรางวัล (Top {rules.topNForRaffle})
              </h3>
              <span className="font-mono text-xs text-zinc-400 tabular-nums">
                {previewFinalists.length} คน
              </span>
            </div>

            {previewFinalists.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-zinc-500">
                ยังไม่มีผู้ชมที่มีสิทธิ์สุ่มรางวัลในรอบนี้
              </div>
            ) : (
              <div className="max-h-[340px] divide-y divide-white/5 overflow-y-auto">
                {previewFinalists.map((f) => (
                  <div
                    key={f.userKey}
                    className="flex items-center justify-between gap-3 px-5 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs font-semibold text-zinc-400 w-7 tabular-nums">
                        #{f.rank}
                      </span>
                      <ViewerAvatar src={f.profilePictureUrl} name={f.nickname} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-zinc-100">{f.nickname}</p>
                        <p className="truncate text-xs text-zinc-400">
                          {f.totalScore.toLocaleString('en-US')} คะแนน
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-sm font-semibold text-amber-300 tabular-nums">
                        {f.probabilityPercent}%
                      </div>
                      <div className="font-mono text-[11px] text-zinc-500 tabular-nums">
                        {f.tickets.toLocaleString('en-US')} สิทธิ์
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-white/10 bg-[#13161E] overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <h3 className="font-display text-base font-semibold text-zinc-100">
                  ประวัติผู้โชคดีที่ได้รับรางวัล
                </h3>
              </div>
              <span className="font-mono text-xs text-zinc-400 tabular-nums">
                {winners.length} รายการ
              </span>
            </div>

            {winners.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-zinc-500">
                ยังไม่มีการสุ่มรางวัล — กดปุ่ม &ldquo;หมุนวงล้อสุ่มรางวัล&rdquo; เพื่อเริ่มแจกรางวัล
              </div>
            ) : (
              <div className="max-h-[300px] divide-y divide-white/5 overflow-y-auto">
                {winners.map((w) => (
                  <div key={w.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ViewerAvatar src={w.profilePictureUrl} name={w.nickname} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-zinc-100">
                          {w.nickname}
                        </p>
                        <p className="truncate text-xs text-amber-300 flex items-center gap-1">
                          <Gift className="h-3 w-3 shrink-0" aria-hidden="true" />
                          {w.prizeName}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 text-xs text-zinc-400 font-mono tabular-nums">
                      <div>รอบ #{w.roundNumber}</div>
                      <div>{w.scoreAtDraw.toLocaleString('en-US')} pts</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
