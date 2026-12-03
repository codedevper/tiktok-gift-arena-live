import { useEffect, useState } from 'react';
import { Check, Plus, Save, Trash2, Trophy } from 'lucide-react';
import type { CustomGiftRule, PrizeItem, ScoringRules } from '../types/game';

interface RulesAndPrizesPanelProps {
  rules: ScoringRules;
  prizes: PrizeItem[];
  onSaveRules: (next: Partial<ScoringRules>) => Promise<unknown>;
  onSavePrizes: (next: PrizeItem[]) => Promise<unknown>;
}

export function RulesAndPrizesPanel({
  rules,
  prizes,
  onSaveRules,
  onSavePrizes,
}: RulesAndPrizesPanelProps) {
  const [form, setForm] = useState<ScoringRules>(rules);
  const [prizeList, setPrizeList] = useState<PrizeItem[]>(prizes);
  const [savedFlag, setSavedFlag] = useState<'rules' | 'prizes' | null>(null);

  useEffect(() => {
    setForm(rules);
  }, [rules]);

  const updateCustomGift = (index: number, patch: Partial<CustomGiftRule>) => {
    setForm((prev) => ({
      ...prev,
      customGifts: prev.customGifts.map((slot, i) =>
        i === index ? { ...slot, ...patch } : slot
      ),
    }));
  };

  useEffect(() => {
    setPrizeList(prizes);
  }, [prizes]);

  const handleRulesSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await onSaveRules(form);
    if (res) {
      setSavedFlag('rules');
      window.setTimeout(() => setSavedFlag(null), 2000);
    }
  };

  const handlePrizesSave = async () => {
    const res = await onSavePrizes(prizeList);
    if (res) {
      setSavedFlag('prizes');
      window.setTimeout(() => setSavedFlag(null), 2000);
    }
  };

  const addPrize = () => {
    const newItem: PrizeItem = {
      id: `prize-${Date.now()}`,
      name: 'ของรางวัลใหม่ประจำไลฟ์',
      description: 'รายละเอียดของรางวัลสำหรับผู้โชคดี',
      quantity: 1,
      remaining: 1,
      imageUrl: '/src/assets/images/prize_mystery_box_1794588352781.jpg',
      tier: 'featured',
    };
    setPrizeList((prev) => [...prev, newItem]);
  };

  const updatePrize = (id: string, patch: Partial<PrizeItem>) => {
    setPrizeList((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item, ...patch };
        if (patch.quantity !== undefined && updated.remaining > updated.quantity) {
          updated.remaining = updated.quantity;
        }
        return updated;
      })
    );
  };

  const removePrize = (id: string) => {
    setPrizeList((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left: Scoring & Qualification Rules */}
      <form
        onSubmit={handleRulesSubmit}
        className="lg:col-span-6 rounded-xl border border-white/10 bg-[#13161E] p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-50">
              กติกาการคิดคะแนนตาม TikTok Events
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              ปรับแต่งคะแนนของขวัญ การมีส่วนร่วม และเกณฑ์คัดเลือก Top Scorers
            </p>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-300 transition-colors shrink-0"
          >
            {savedFlag === 'rules' ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                บันทึกแล้ว
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                บันทึกกติกา
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">
              คะแนนต่อ 1 เพชร (gift)
            </span>
            <input
              type="number"
              min={1}
              value={form.pointsPerDiamond}
              onChange={(e) => setForm({ ...form, pointsPerDiamond: Number(e.target.value) })}
              className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-amber-400 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">
              โบนัสคอมโบทุกๆ 10 ชิ้น (gift streak)
            </span>
            <input
              type="number"
              min={0}
              value={form.giftComboBonusPerTen}
              onChange={(e) => setForm({ ...form, giftComboBonusPerTen: Number(e.target.value) })}
              className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-amber-400 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">
              คะแนนต่อข้อความแชท (chat)
            </span>
            <input
              type="number"
              min={0}
              value={form.chatPoints}
              onChange={(e) => setForm({ ...form, chatPoints: Number(e.target.value) })}
              className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-amber-400 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">
              ระยะหน่วงกันสแปมแชท (วินาที)
            </span>
            <input
              type="number"
              min={0}
              value={form.chatCooldownSeconds}
              onChange={(e) => setForm({ ...form, chatCooldownSeconds: Number(e.target.value) })}
              className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-amber-400 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">
              คีย์เวิร์ดโบนัสในแชท (chat)
            </span>
            <input
              type="text"
              value={form.chatKeywordBonus}
              onChange={(e) => setForm({ ...form, chatKeywordBonus: e.target.value })}
              placeholder="เช่น !เชียร์"
              className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-amber-400 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">
              โบนัสเมื่อพิมพ์คีย์เวิร์ด
            </span>
            <input
              type="number"
              min={0}
              value={form.chatKeywordBonusPoints}
              onChange={(e) => setForm({ ...form, chatKeywordBonusPoints: Number(e.target.value) })}
              className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-amber-400 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">
              คะแนนกดหัวใจ (like) ต่อชุด
            </span>
            <input
              type="number"
              min={0}
              value={form.likePointsPerBatch}
              onChange={(e) => setForm({ ...form, likePointsPerBatch: Number(e.target.value) })}
              className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-amber-400 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">
              จำนวนหัวใจต่อ 1 ชุดคะแนน
            </span>
            <input
              type="number"
              min={1}
              value={form.likeBatchSize}
              onChange={(e) => setForm({ ...form, likeBatchSize: Number(e.target.value) })}
              className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-amber-400 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">
              คะแนนแชร์ไลฟ์ (share)
            </span>
            <input
              type="number"
              min={0}
              value={form.sharePoints}
              onChange={(e) => setForm({ ...form, sharePoints: Number(e.target.value) })}
              className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-amber-400 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">
              คะแนนกดติดตาม (follow)
            </span>
            <input
              type="number"
              min={0}
              value={form.followPoints}
              onChange={(e) => setForm({ ...form, followPoints: Number(e.target.value) })}
              className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-amber-400 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">
              คะแนนสมัครสมาชิก (subscribe)
            </span>
            <input
              type="number"
              min={0}
              value={form.subscribePoints}
              onChange={(e) => setForm({ ...form, subscribePoints: Number(e.target.value) })}
              className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-amber-400 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">
              จำนวนอันดับที่มีสิทธิ์ลุ้นรางวัล (Top N)
            </span>
            <input
              type="number"
              min={1}
              max={50}
              value={form.topNForRaffle}
              onChange={(e) => setForm({ ...form, topNForRaffle: Number(e.target.value) })}
              className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-amber-400 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">
              คะแนนขั้นต่ำเพื่อมีสิทธิ์สุ่มรางวัล
            </span>
            <input
              type="number"
              min={0}
              value={form.minScoreForRaffle}
              onChange={(e) => setForm({ ...form, minScoreForRaffle: Number(e.target.value) })}
              className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-amber-400 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">
              รูปแบบการสุ่มรางวัลผู้ติด Top N
            </span>
            <select
              value={form.drawWeightMode}
              onChange={(e) =>
                setForm({
                  ...form,
                  drawWeightMode: e.target.value === 'equal' ? 'equal' : 'weighted',
                })
              }
              className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-amber-400 focus:outline-none"
            >
              <option value="weighted">ถ่วงน้ำหนักตามคะแนน (ยิ่งสูง ยิ่งมีลุ้น)</option>
              <option value="equal">โอกาสเท่ากันทุกคนใน Top N</option>
            </select>
          </label>
        </div>

        {/* 5 Custom Gift Slots Editor */}
        <div className="border-t border-white/10 pt-5 space-y-3">
          <div>
            <h3 className="font-display text-sm font-bold text-zinc-100">
              ตั้งค่าของขวัญพิเศษ 5 รายการ
            </h3>
            <p className="mt-0.5 text-xs text-zinc-400">
              กำหนดชื่อ รหัส Gift ID / คำค้นหา และคะแนนต่อชิ้น (ของขวัญอื่นที่ไม่อยู่ในรายการจะคำนวณตามเพชรอัตโนมัติ)
            </p>
          </div>

          <div className="divide-y divide-white/10 rounded-lg border border-white/10 bg-[#0B0D12]/60">
            {form.customGifts.map((slot, idx) => (
              <div key={slot.id} className="p-3 space-y-2">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 sm:items-end">
                  <label className="sm:col-span-5 block space-y-1">
                    <span className="text-[11px] font-medium text-zinc-400">
                      {idx + 1}. ชื่อของขวัญ
                    </span>
                    <input
                      type="text"
                      value={slot.name}
                      onChange={(e) => updateCustomGift(idx, { name: e.target.value })}
                      className="w-full rounded-md border border-white/10 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-100 focus:border-amber-400 focus:outline-none"
                      placeholder="เช่น กุหลาบ (Rose)"
                    />
                  </label>

                  <label className="sm:col-span-2 block space-y-1">
                    <span className="text-[11px] font-medium text-zinc-400">
                      Gift ID
                    </span>
                    <input
                      type="text"
                      value={slot.giftId}
                      onChange={(e) => updateCustomGift(idx, { giftId: e.target.value })}
                      className="w-full rounded-md border border-white/10 bg-zinc-900 px-2.5 py-1.5 font-mono text-xs text-zinc-100 focus:border-amber-400 focus:outline-none"
                      placeholder="เช่น 5655"
                    />
                  </label>

                  <label className="sm:col-span-3 block space-y-1">
                    <span className="text-[11px] font-medium text-zinc-400">
                      คำค้นหา (คั่นด้วย ,)
                    </span>
                    <input
                      type="text"
                      value={slot.matchKeyword}
                      onChange={(e) => updateCustomGift(idx, { matchKeyword: e.target.value })}
                      className="w-full rounded-md border border-white/10 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-amber-400 focus:outline-none"
                      placeholder="rose,กุหลาบ"
                    />
                  </label>

                  <label className="sm:col-span-2 block space-y-1">
                    <span className="text-[11px] font-medium text-amber-300">
                      คะแนน (+pts)
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={slot.points}
                      onChange={(e) =>
                        updateCustomGift(idx, { points: Math.max(0, Number(e.target.value)) })
                      }
                      className="w-full rounded-md border border-amber-400/30 bg-zinc-900 px-2.5 py-1.5 font-mono text-xs font-semibold text-amber-300 focus:border-amber-400 focus:outline-none"
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Audition Stage Points-to-Dance Rules */}
        <div className="border-t border-white/10 pt-5 space-y-4">
          <div>
            <h3 className="font-display text-sm font-bold text-zinc-100">
              กติกาเวทีเต้น Overlay (แปลงคะแนนเป็นเวลาเต้น)
            </h3>
            <p className="mt-0.5 text-xs text-zinc-400">
              ทุกคะแนนจากของขวัญ กดหัวใจ และกดติดตาม จะสะสมรวมกันเพื่อแลกเวลาขึ้นเวที
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-zinc-300">
                คะแนนต่อ 1 รอบเต้น
              </span>
              <input
                type="number"
                min={1}
                max={1000}
                value={form.pointsPerDanceUnit}
                onChange={(e) =>
                  setForm({ ...form, pointsPerDanceUnit: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-amber-400 focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-zinc-300">
                เวลาเต้นต่อรอบ (วินาที)
              </span>
              <input
                type="number"
                min={10}
                max={600}
                value={form.danceSecondsPerUnit}
                onChange={(e) =>
                  setForm({ ...form, danceSecondsPerUnit: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-amber-400 focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-zinc-300">
                นักเต้นสูงสุดพร้อมกัน
              </span>
              <input
                type="number"
                min={2}
                max={120}
                value={form.maxDancersOnStage}
                onChange={(e) =>
                  setForm({ ...form, maxDancersOnStage: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-amber-400 focus:outline-none"
              />
            </label>
          </div>
        </div>
      </form>

      {/* Right: Prize Pool Manager */}
      <section className="lg:col-span-6 rounded-xl border border-white/10 bg-[#13161E] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-50">
              รายการของรางวัลประจำกิจกรรม
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              เพิ่ม แก้ไข หรือกำหนดจำนวนรางวัลที่จะสุ่มแจกเมื่อจบกิจกรรม
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={addPrize}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              เพิ่มรางวัล
            </button>
            <button
              type="button"
              onClick={handlePrizesSave}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-300 transition-colors"
            >
              {savedFlag === 'prizes' ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  บันทึกแล้ว
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  บันทึกรางวัล
                </>
              )}
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {prizeList.map((prize) => (
            <div
              key={prize.id}
              className="rounded-lg border border-white/10 bg-[#0B0D12]/60 p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="h-12 w-12 rounded-lg overflow-hidden border border-white/10 bg-zinc-900 flex items-center justify-center shrink-0">
                    <img
                      src={prize.imageUrl}
                      alt={prize.name}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="h-full w-full object-cover"
                    />
                    <Trophy className="h-5 w-5 text-amber-400 hidden" aria-hidden="true" />
                  </div>
                  <input
                    type="text"
                    value={prize.name}
                    onChange={(e) => updatePrize(prize.id, { name: e.target.value })}
                    className="w-full rounded-md border border-white/10 bg-zinc-900 px-3 py-1.5 text-sm font-semibold text-zinc-100 focus:border-amber-400 focus:outline-none"
                    placeholder="ชื่อของรางวัล"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => removePrize(prize.id)}
                  aria-label="ลบของรางวัล"
                  className="rounded-md p-1.5 text-zinc-400 hover:bg-rose-500/15 hover:text-rose-400 transition-colors"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <input
                type="text"
                value={prize.description}
                onChange={(e) => updatePrize(prize.id, { description: e.target.value })}
                className="w-full rounded-md border border-white/10 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-300 focus:border-amber-400 focus:outline-none"
                placeholder="คำอธิบายของรางวัล"
              />

              <div className="grid grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] text-zinc-400">จำนวนทั้งหมด</span>
                  <input
                    type="number"
                    min={1}
                    value={prize.quantity}
                    onChange={(e) => {
                      const q = Math.max(1, Number(e.target.value));
                      updatePrize(prize.id, { quantity: q, remaining: q });
                    }}
                    className="w-full rounded-md border border-white/10 bg-zinc-900 px-2.5 py-1.5 font-mono text-xs text-zinc-100 focus:border-amber-400 focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-zinc-400">คงเหลือ</span>
                  <input
                    type="number"
                    min={0}
                    max={prize.quantity}
                    value={prize.remaining}
                    onChange={(e) =>
                      updatePrize(prize.id, {
                        remaining: Math.max(0, Math.min(prize.quantity, Number(e.target.value))),
                      })
                    }
                    className="w-full rounded-md border border-white/10 bg-zinc-900 px-2.5 py-1.5 font-mono text-xs text-zinc-100 focus:border-amber-400 focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-zinc-400">ภาพประกอบ</span>
                  <select
                    value={prize.imageUrl}
                    onChange={(e) => updatePrize(prize.id, { imageUrl: e.target.value })}
                    className="w-full rounded-md border border-white/10 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-100 focus:border-amber-400 focus:outline-none"
                  >
                    <option value="/src/assets/images/prize_grand_trophy_1794588352781.jpg">
                      ถ้วยรางวัลแชมป์
                    </option>
                    <option value="/src/assets/images/prize_mystery_box_1794588352781.jpg">
                      กล่องสุ่มพรีเมียม
                    </option>
                  </select>
                </label>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
