import express from 'express';
import http from 'http';
import path from 'path';
import crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import {
  TikTokLiveConnection,
  WebcastEvent,
  ControlEvent,
  SignConfig,
  UserOfflineError,
  SignatureMissingTokensError,
  SignatureRateLimitError,
  SignAPIError,
  InvalidUniqueIdError,
  createEulerClient,
} from 'tiktok-live-connector';
import type {
  ActiveStreakItem,
  CustomGiftRule,
  DanceStageState,
  FinalistTicket,
  LeaderboardEntry,
  LiveEventFeedItem,
  PrizeDrawBroadcast,
  PrizeItem,
  RoomStats,
  RoundState,
  ScoringRules,
  ServerGameSnapshot,
  ServerWsMessage,
  StageDancer,
  StageHeartBurst,
  StageHeartProgress,
  StageJoinNotice,
  TikTokConnectionState,
  TikTokEventName,
  WinnerRecord,
} from './src/types/game.ts';

const PORT = Number(process.env.PORT || 3000);

const DEFAULT_CUSTOM_GIFTS: CustomGiftRule[] = [
  {
    id: 'gift-slot-1',
    name: 'กุหลาบ (Rose)',
    giftId: '5655',
    matchKeyword: 'rose,กุหลาบ',
    points: 1,
  },
  {
    id: 'gift-slot-2',
    name: 'พวงมาลัย (Garland)',
    giftId: '',
    matchKeyword: 'garland,พวงมาลัย,lei',
    points: 15,
  },
  {
    id: 'gift-slot-3',
    name: 'โดนัท (Doughnut)',
    giftId: '5879',
    matchKeyword: 'doughnut,donut,โดนัท',
    points: 30,
  },
  {
    id: 'gift-slot-4',
    name: 'หัวใจคู่ (Finger Heart)',
    giftId: '5487',
    matchKeyword: 'finger heart,heart me,หัวใจคู่',
    points: 100,
  },
  {
    id: 'gift-slot-5',
    name: 'ปืนพ่นเงิน (Money Gun)',
    giftId: '7168',
    matchKeyword: 'money gun,ปืนพ่นเงิน,cash',
    points: 500,
  },
];

const DEFAULT_RULES: ScoringRules = {
  pointsPerDiamond: 10,
  giftComboBonusPerTen: 50,
  customGifts: DEFAULT_CUSTOM_GIFTS.map((g) => ({ ...g })),
  chatPoints: 5,
  chatCooldownSeconds: 8,
  chatKeywordBonus: '!เชียร์',
  chatKeywordBonusPoints: 15,
  likePointsPerBatch: 1,
  likeBatchSize: 1,
  sharePoints: 30,
  followPoints: 10,
  subscribePoints: 500,
  roundDurationSeconds: 0, // 0 = manual end by host
  topNForRaffle: 10,
  minScoreForRaffle: 10,
  drawWeightMode: 'weighted',
  pointsPerDanceUnit: 10,
  danceSecondsPerUnit: 60,
  likesRequiredToDance: 10,
  danceDurationSeconds: 60,
  giftBonusSeconds: 20,
  maxDancersOnStage: 120,
};

const DEFAULT_PRIZES: PrizeItem[] = [
  {
    id: 'prize-grand-trophy',
    name: 'รางวัลใหญ่แชมป์ไลฟ์สด (Grand Prize)',
    description: 'ของรางวัลพิเศษสำหรับผู้ทำคะแนนสูงสุดติดอันดับ Top Scorers เมื่อจบกิจกรรม',
    quantity: 1,
    remaining: 1,
    imageUrl: '/src/assets/images/prize_grand_trophy_1794588352781.jpg',
    tier: 'grand',
  },
  {
    id: 'prize-mystery-box',
    name: 'กล่องสุ่มพรีเมียมลิมิเต็ด',
    description: 'กล่องของขวัญสุดพิเศษสำหรับผู้โชคดีในรอบจัดอันดับ',
    quantity: 2,
    remaining: 2,
    imageUrl: '/src/assets/images/prize_mystery_box_1794588352781.jpg',
    tier: 'featured',
  },
  {
    id: 'prize-vip-badge',
    name: 'สิทธิ์ VIP ปักหมุดคำขอพิเศษ',
    description: 'สิทธิ์ขอเพลง/ร่วมเล่นรอบพิเศษหรือโค้ดส่วนลดประจำไลฟ์',
    quantity: 3,
    remaining: 3,
    imageUrl: '/src/assets/images/prize_mystery_box_1794588352781.jpg',
    tier: 'standard',
  },
];

// Authoritative Server State
let rules: ScoringRules = {
  ...DEFAULT_RULES,
  customGifts: DEFAULT_RULES.customGifts.map((g) => ({ ...g })),
};
let prizes: PrizeItem[] = DEFAULT_PRIZES.map((p) => ({ ...p }));
let round: RoundState = {
  roundNumber: 1,
  status: 'ACTIVE',
  durationSeconds: DEFAULT_RULES.roundDurationSeconds,
  remainingSeconds: DEFAULT_RULES.roundDurationSeconds,
  startedAt: Date.now(),
  endedAt: null,
};

const leaderboardMap = new Map<string, LeaderboardEntry>();
const activeStreaksMap = new Map<string, ActiveStreakItem>();
const streakCommittedCounts = new Map<string, number>();
const chatCooldowns = new Map<string, number>();
const recentEvents: LiveEventFeedItem[] = [];
const winners: WinnerRecord[] = [];
let latestDraw: PrizeDrawBroadcast | null = null;

// Audition Dance Stage State
const OUTFIT_COLORS = ['#F59E0B', '#F43F5E', '#10B981', '#38BDF8', '#FB923C', '#E879F9'];
const MAX_DANCE_SECONDS_CAP = 3600; // Up to 60 minutes per slot (supports e.g. Money Gun +500 pts = 50 mins)
const stageDancersMap = new Map<string, StageDancer>();
const stageProgressMap = new Map<string, StageHeartProgress>();
const stagePointCredits = new Map<string, number>();
const stageQueue: Array<{
  userKey: string;
  uniqueId: string;
  nickname: string;
  profilePictureUrl: string;
  initialHearts: number;
  initialPoints: number;
  initialSeconds: number;
  sourceKind: 'like' | 'gift' | 'enter' | 'follow';
  actionLabel: string;
  queuedAt: number;
}> = [];
const stageJoinNotices: StageJoinNotice[] = [];
const stageHeartBursts: StageHeartBurst[] = [];

let roomStats: RoomStats = {
  viewerCount: 0,
  totalLikes: 0,
  totalDiamonds: 0,
  totalEvents: 0,
  totalGifts: 0,
  topRoomGifters: [],
};

let tiktokState: TikTokConnectionState = {
  status: 'disconnected',
  uniqueId: '',
  roomId: null,
  errorMessage: null,
  connectedAt: null,
};

let activeTikTokConnection: TikTokLiveConnection | null = null;

// WebSocket clients
const app = express();
app.use(express.json({ limit: '1mb' }));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcast(message: ServerWsMessage) {
  const serialized = JSON.stringify(message);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(serialized);
    }
  });
}

function getSortedLeaderboard(): LeaderboardEntry[] {
  return Array.from(leaderboardMap.values()).sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.diamondTotal !== a.diamondTotal) return b.diamondTotal - a.diamondTotal;
    return a.lastActivityAt - b.lastActivityAt;
  });
}

function getActiveStreaks(): ActiveStreakItem[] {
  const now = Date.now();
  for (const [key, item] of activeStreaksMap.entries()) {
    if (now - item.updatedAt > 15000) {
      activeStreaksMap.delete(key);
      streakCommittedCounts.delete(key);
    }
  }
  return Array.from(activeStreaksMap.values()).sort((a, b) => b.updatedAt - a.updatedAt);
}

function hashUserStyle(userKey: string): { danceStyle: 0 | 1 | 2 | 3; outfitColor: string } {
  let hash = 0;
  for (let i = 0; i < userKey.length; i += 1) {
    hash = (hash * 31 + userKey.charCodeAt(i)) % 997;
  }
  const danceStyle = (Math.abs(hash) % 4) as 0 | 1 | 2 | 3;
  const outfitColor = OUTFIT_COLORS[Math.abs(hash) % OUTFIT_COLORS.length];
  return { danceStyle, outfitColor };
}

function pickAvailableSlotIndex(): number | null {
  const used = new Set<number>();
  for (const dancer of stageDancersMap.values()) {
    used.add(dancer.slotIndex);
  }
  for (let i = 0; i < rules.maxDancersOnStage; i += 1) {
    if (!used.has(i)) return i;
  }
  return null;
}

function pushHeartBurst(
  userKey: string,
  nickname: string,
  delta: number,
  kind: 'like' | 'gift' | 'enter' | 'follow',
  label: string,
  now: number
) {
  stageHeartBursts.unshift({
    id: crypto.randomUUID(),
    userKey,
    nickname,
    delta,
    kind,
    label,
    timestamp: now,
  });
  if (stageHeartBursts.length > 36) {
    stageHeartBursts.length = 36;
  }
}

function formatEarnedTimeLabel(seconds: number): string {
  if (seconds % 60 === 0) {
    return `+${seconds / 60} นาที`;
  }
  return `+${seconds} วิ`;
}

function findMatchingCustomGift(giftId: number, giftName: string): CustomGiftRule | undefined {
  if (giftId > 0) {
    const idStr = String(giftId);
    const byId = rules.customGifts.find((slot) =>
      slot.giftId
        .split(/[\s,]+/)
        .map((t) => t.trim())
        .filter(Boolean)
        .includes(idStr)
    );
    if (byId) return byId;
  }

  const normalizedName = giftName.toLowerCase().trim();
  if (!normalizedName) return undefined;

  return rules.customGifts.find((slot) => {
    const keywordTokens = slot.matchKeyword
      .split(',')
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);
    const cleanSlotName = slot.name.replace(/\([^)]*\)/g, '').trim().toLowerCase();
    const candidates = [...keywordTokens, ...(cleanSlotName ? [cleanSlotName] : [])];
    return candidates.some(
      (token) => normalizedName === token || normalizedName.includes(token) || token.includes(normalizedName)
    );
  });
}

function promoteToDanceStage(
  user: { userKey: string; uniqueId: string; nickname: string; profilePictureUrl: string },
  options: {
    earnedSeconds: number;
    pointsAdded: number;
    heartsAdded: number;
    sourceKind: 'like' | 'gift' | 'enter' | 'follow';
    actionLabel: string;
  },
  now: number
) {
  const existing = stageDancersMap.get(user.userKey);
  const cappedSeconds = Math.min(MAX_DANCE_SECONDS_CAP, Math.max(10, options.earnedSeconds));
  const addMs = cappedSeconds * 1000;

  if (existing) {
    existing.totalStageHearts += options.heartsAdded;
    existing.totalStagePoints += options.pointsAdded;
    existing.expiresAt = Math.min(
      now + MAX_DANCE_SECONDS_CAP * 1000,
      Math.max(existing.expiresAt, now) + addMs
    );
    const currentTotalRemSec = Math.max(1, Math.ceil((existing.expiresAt - now) / 1000));
    existing.grantedSeconds = Math.max(existing.grantedSeconds, currentTotalRemSec);
    if (options.sourceKind === 'gift') existing.hasGiftBoost = true;
    existing.lastActionLabel = options.actionLabel;
    if (user.nickname) existing.nickname = user.nickname;
    if (user.profilePictureUrl) existing.profilePictureUrl = user.profilePictureUrl;
    pushHeartBurst(
      user.userKey,
      existing.nickname,
      options.pointsAdded,
      options.sourceKind,
      `${formatEarnedTimeLabel(cappedSeconds)} (${options.actionLabel})`,
      now
    );
    return;
  }

  const slotIndex = pickAvailableSlotIndex();
  if (slotIndex === null) {
    const queued = stageQueue.find((q) => q.userKey === user.userKey);
    if (queued) {
      queued.initialSeconds = Math.min(MAX_DANCE_SECONDS_CAP, queued.initialSeconds + cappedSeconds);
      queued.initialPoints += options.pointsAdded;
      queued.initialHearts += options.heartsAdded;
      queued.actionLabel = options.actionLabel;
    } else {
      stageQueue.push({
        userKey: user.userKey,
        uniqueId: user.uniqueId,
        nickname: user.nickname,
        profilePictureUrl: user.profilePictureUrl,
        initialHearts: options.heartsAdded,
        initialPoints: options.pointsAdded,
        initialSeconds: cappedSeconds,
        sourceKind: options.sourceKind,
        actionLabel: options.actionLabel,
        queuedAt: now,
      });
    }
    return;
  }

  const { danceStyle, outfitColor } = hashUserStyle(user.userKey);
  stageDancersMap.set(user.userKey, {
    userKey: user.userKey,
    uniqueId: user.uniqueId,
    nickname: user.nickname,
    profilePictureUrl: user.profilePictureUrl,
    slotIndex,
    danceStyle,
    outfitColor,
    totalStageHearts: options.heartsAdded,
    totalStagePoints: options.pointsAdded,
    grantedSeconds: cappedSeconds,
    enteredAt: now,
    expiresAt: now + addMs,
    hasGiftBoost: options.sourceKind === 'gift',
    lastActionLabel: options.actionLabel,
  });
  pushHeartBurst(
    user.userKey,
    user.nickname,
    options.pointsAdded,
    options.sourceKind,
    `${formatEarnedTimeLabel(cappedSeconds)} · ${options.actionLabel}`,
    now
  );
}

function recordStageJoinNotice(
  user: { userKey: string; uniqueId: string; nickname: string; profilePictureUrl: string },
  source: 'member' | 'chat',
  now: number
) {
  if (stageDancersMap.has(user.userKey)) return;

  const required = Math.max(1, rules.pointsPerDanceUnit);
  const currentCredit = stagePointCredits.get(user.userKey) ?? 0;
  let progress = stageProgressMap.get(user.userKey);
  if (!progress) {
    progress = {
      userKey: user.userKey,
      uniqueId: user.uniqueId,
      nickname: user.nickname,
      profilePictureUrl: user.profilePictureUrl,
      currentHearts: currentCredit,
      requiredHearts: required,
      currentPoints: currentCredit,
      requiredPoints: required,
      lastSeenAt: now,
      source,
    };
    stageProgressMap.set(user.userKey, progress);
  } else {
    progress.lastSeenAt = now;
    progress.currentPoints = currentCredit;
    progress.requiredPoints = required;
    progress.currentHearts = currentCredit;
    progress.requiredHearts = required;
    if (user.nickname) progress.nickname = user.nickname;
    if (user.profilePictureUrl) progress.profilePictureUrl = user.profilePictureUrl;
  }

  // Avoid duplicate join notice for the same viewer within 8 seconds
  const recentSameUser = stageJoinNotices.find(
    (n) => n.userKey === user.userKey && now - n.timestamp < 8000
  );
  if (recentSameUser) return;

  const remaining = Math.max(1, required - progress.currentPoints);
  const minutesLabel =
    rules.danceSecondsPerUnit % 60 === 0
      ? `${rules.danceSecondsPerUnit / 60} นาที`
      : `${rules.danceSecondsPerUnit} วินาที`;
  const message =
    source === 'member'
      ? `เพิ่งเข้าห้อง! เก็บอีก ${remaining} คะแนน เพื่อเต้นหน้าเวที ${minutesLabel}`
      : `ทักทายในแชทแล้ว! เก็บอีก ${remaining} คะแนน เพื่อขึ้นเต้น ${minutesLabel}`;

  stageJoinNotices.unshift({
    id: crypto.randomUUID(),
    userKey: user.userKey,
    uniqueId: user.uniqueId,
    nickname: user.nickname,
    profilePictureUrl: user.profilePictureUrl,
    source,
    message,
    timestamp: now,
  });
  if (stageJoinNotices.length > 8) {
    stageJoinNotices.length = 8;
  }
}

function handleStagePointsEarned(
  user: { userKey: string; uniqueId: string; nickname: string; profilePictureUrl: string },
  pointsAdded: number,
  sourceKind: 'like' | 'gift' | 'follow' | 'enter',
  actionLabel: string,
  heartsAdded: number,
  now: number
) {
  const existingDancer = stageDancersMap.get(user.userKey);
  const unitThreshold = Math.max(1, rules.pointsPerDanceUnit);
  const unitSeconds = Math.max(10, rules.danceSecondsPerUnit);

  if (pointsAdded <= 0) {
    // Still show heart burst if user is already dancing and pressed heart without scoring
    if (existingDancer && heartsAdded > 0) {
      existingDancer.totalStageHearts += heartsAdded;
      pushHeartBurst(user.userKey, existingDancer.nickname, heartsAdded, 'like', `+${heartsAdded} ❤`, now);
    }
    return;
  }

  const prevCredit = stagePointCredits.get(user.userKey) ?? 0;
  const totalCredit = prevCredit + pointsAdded;
  const unitsEarned = Math.floor(totalCredit / unitThreshold);
  const remainder = totalCredit % unitThreshold;
  stagePointCredits.set(user.userKey, remainder);

  if (existingDancer) {
    if (unitsEarned > 0) {
      promoteToDanceStage(
        user,
        {
          earnedSeconds: unitsEarned * unitSeconds,
          pointsAdded,
          heartsAdded,
          sourceKind,
          actionLabel,
        },
        now
      );
    } else {
      existingDancer.totalStagePoints += pointsAdded;
      existingDancer.totalStageHearts += heartsAdded;
      existingDancer.lastActionLabel = actionLabel;
      if (sourceKind === 'gift') existingDancer.hasGiftBoost = true;
      if (user.nickname) existingDancer.nickname = user.nickname;
      if (user.profilePictureUrl) existingDancer.profilePictureUrl = user.profilePictureUrl;
      pushHeartBurst(
        user.userKey,
        existingDancer.nickname,
        pointsAdded,
        sourceKind,
        `+${pointsAdded} คะแนน (${remainder}/${unitThreshold})`,
        now
      );
    }
    return;
  }

  if (unitsEarned > 0) {
    stageProgressMap.delete(user.userKey);
    promoteToDanceStage(
      user,
      {
        earnedSeconds: unitsEarned * unitSeconds,
        pointsAdded,
        heartsAdded,
        sourceKind,
        actionLabel,
      },
      now
    );
    return;
  }

  // Track partial points toward next dance minute (e.g. 5/10 คะแนน)
  let progress = stageProgressMap.get(user.userKey);
  if (!progress) {
    progress = {
      userKey: user.userKey,
      uniqueId: user.uniqueId,
      nickname: user.nickname,
      profilePictureUrl: user.profilePictureUrl,
      currentHearts: remainder,
      requiredHearts: unitThreshold,
      currentPoints: remainder,
      requiredPoints: unitThreshold,
      lastSeenAt: now,
      source: sourceKind === 'enter' ? 'chat' : sourceKind,
    };
    stageProgressMap.set(user.userKey, progress);
  } else {
    progress.currentPoints = remainder;
    progress.requiredPoints = unitThreshold;
    progress.currentHearts = remainder;
    progress.requiredHearts = unitThreshold;
    progress.lastSeenAt = now;
    if (user.nickname) progress.nickname = user.nickname;
    if (user.profilePictureUrl) progress.profilePictureUrl = user.profilePictureUrl;
  }
}

function pruneAndAdvanceStage(now: number): boolean {
  let changed = false;

  for (const [key, dancer] of stageDancersMap.entries()) {
    if (dancer.expiresAt <= now) {
      stageDancersMap.delete(key);
      changed = true;
    }
  }

  while (stageQueue.length > 0 && stageDancersMap.size < rules.maxDancersOnStage) {
    const next = stageQueue.shift();
    if (!next) break;
    promoteToDanceStage(
      next,
      {
        earnedSeconds: next.initialSeconds,
        pointsAdded: next.initialPoints,
        heartsAdded: next.initialHearts,
        sourceKind: next.sourceKind,
        actionLabel: next.actionLabel,
      },
      now
    );
    changed = true;
  }

  for (let i = stageHeartBursts.length - 1; i >= 0; i -= 1) {
    if (now - stageHeartBursts[i].timestamp > 3500) {
      stageHeartBursts.splice(i, 1);
      changed = true;
    }
  }

  for (let i = stageJoinNotices.length - 1; i >= 0; i -= 1) {
    if (now - stageJoinNotices[i].timestamp > 25000) {
      stageJoinNotices.splice(i, 1);
      changed = true;
    }
  }

  for (const [key, prog] of stageProgressMap.entries()) {
    if (now - prog.lastSeenAt > 180000) {
      stageProgressMap.delete(key);
      changed = true;
    }
  }

  return changed;
}

function getDanceStageState(): DanceStageState {
  pruneAndAdvanceStage(Date.now());
  return {
    dancers: Array.from(stageDancersMap.values()).sort((a, b) => a.slotIndex - b.slotIndex),
    queueCount: stageQueue.length,
    queuedUsers: stageQueue.slice(0, 6).map((q) => ({
      userKey: q.userKey,
      uniqueId: q.uniqueId,
      nickname: q.nickname,
      profilePictureUrl: q.profilePictureUrl,
    })),
    progressList: Array.from(stageProgressMap.values())
      .sort((a, b) => b.currentPoints - a.currentPoints || b.lastSeenAt - a.lastSeenAt)
      .slice(0, 12),
    joinNotices: stageJoinNotices.slice(0, 5),
    heartBursts: [...stageHeartBursts],
  };
}

function clearDanceStage() {
  stageDancersMap.clear();
  stageProgressMap.clear();
  stagePointCredits.clear();
  stageQueue.length = 0;
  stageJoinNotices.length = 0;
  stageHeartBursts.length = 0;
}

function getSnapshot(): ServerGameSnapshot {
  return {
    round: { ...round },
    rules: {
      ...rules,
      customGifts: rules.customGifts.map((g) => ({ ...g })),
    },
    prizes: prizes.map((p) => ({ ...p })),
    leaderboard: getSortedLeaderboard(),
    activeStreaks: getActiveStreaks(),
    recentEvents: recentEvents.slice(0, 60),
    winners: [...winners],
    roomStats: { ...roomStats },
    tiktok: { ...tiktokState },
    latestDraw,
    danceStage: getDanceStageState(),
  };
}

function collectImageUrls(candidate: unknown): string[] {
  if (!candidate) return [];
  if (typeof candidate === 'string') {
    const trimmed = candidate.trim();
    return trimmed ? [trimmed] : [];
  }
  if (Array.isArray(candidate)) {
    return candidate.filter((u): u is string => typeof u === 'string' && u.trim().length > 0).map((u) => u.trim());
  }
  if (typeof candidate === 'object') {
    const obj = candidate as Record<string, unknown>;
    const urls: string[] = [];
    if (Array.isArray(obj.url)) {
      for (const u of obj.url) {
        if (typeof u === 'string' && u.trim()) urls.push(u.trim());
      }
    }
    if (Array.isArray(obj.urlList)) {
      for (const u of obj.urlList) {
        if (typeof u === 'string' && u.trim()) urls.push(u.trim());
      }
    }
    if (typeof obj.imageUrl === 'string' && obj.imageUrl.trim()) {
      urls.push(obj.imageUrl.trim());
    }
    return urls;
  }
  return [];
}

function pickPreferredAvatarUrl(candidates: unknown[]): string {
  const allUrls: string[] = [];
  for (const cand of candidates) {
    for (const url of collectImageUrls(cand)) {
      if (!allUrls.includes(url)) allUrls.push(url);
    }
  }
  if (allUrls.length === 0) return '';

  // Prefer browser-compatible WebP / JPEG / PNG formats (TikTok proto often puts .heic first)
  return (
    allUrls.find((u) => /\.webp(\?|$)/i.test(u) || (u.includes('100x100') && u.includes('.webp'))) ||
    allUrls.find((u) => /\.(jpe?g|png)(\?|$)/i.test(u) || (u.includes('100x100') && u.includes('.jpeg'))) ||
    allUrls.find((u) => !/\.heic(\?|$)/i.test(u) && !u.includes('heic')) ||
    allUrls[0]
  );
}

function extractUser(data: Record<string, unknown>) {
  const nestedUser = (
    (data.user && typeof data.user === 'object' ? data.user : null) ||
    (data.fromUser && typeof data.fromUser === 'object' ? data.fromUser : null) ||
    (data.sender && typeof data.sender === 'object' ? data.sender : null)
  ) as Record<string, unknown> | null;

  const userDetails = (
    data.userDetails && typeof data.userDetails === 'object' ? data.userDetails : null
  ) as Record<string, unknown> | null;

  const uniqueIdRaw =
    (nestedUser?.uniqueId as string | undefined) ||
    (data.uniqueId as string | undefined) ||
    (nestedUser?.displayId as string | undefined) ||
    (data.displayId as string | undefined) ||
    '';
  const userIdRaw = String(
    nestedUser?.userId ??
      nestedUser?.idStr ??
      data.userId ??
      nestedUser?.secUid ??
      data.secUid ??
      uniqueIdRaw ??
      'anonymous'
  );
  const nicknameRaw =
    (nestedUser?.nickname as string | undefined) ||
    (data.nickname as string | undefined) ||
    uniqueIdRaw ||
    'ผู้ชมในไลฟ์';

  let profilePictureUrl = pickPreferredAvatarUrl([
    nestedUser?.profilePicture,
    nestedUser?.profilePictureMedium,
    nestedUser?.profilePictureLarge,
    nestedUser?.avatarThumb,
    nestedUser?.avatarMedium,
    nestedUser?.avatarLarge,
    nestedUser?.profilePictureUrl,
    nestedUser?.avatarUrl,
    data.profilePicture,
    data.avatarThumb,
    data.avatarLarge,
    data.profilePictureUrl,
    data.avatarUrl,
    userDetails?.profilePictureUrls,
  ]);

  const cleanUniqueId = (uniqueIdRaw || nicknameRaw).replace(/^@/, '').trim();
  const userKey = (cleanUniqueId || userIdRaw).toLowerCase();

  if (!profilePictureUrl) {
    profilePictureUrl = leaderboardMap.get(userKey)?.profilePictureUrl || '';
  }

  return {
    userKey,
    userId: userIdRaw,
    uniqueId: cleanUniqueId || userIdRaw,
    nickname: nicknameRaw.trim(),
    profilePictureUrl,
  };
}

function getOrCreateEntry(user: ReturnType<typeof extractUser>): LeaderboardEntry {
  const existing = leaderboardMap.get(user.userKey);
  if (existing) {
    if (user.nickname) existing.nickname = user.nickname;
    if (user.profilePictureUrl) existing.profilePictureUrl = user.profilePictureUrl;
    if (user.userId) existing.userId = user.userId;
    return existing;
  }
  const created: LeaderboardEntry = {
    userKey: user.userKey,
    userId: user.userId,
    uniqueId: user.uniqueId,
    nickname: user.nickname,
    profilePictureUrl: user.profilePictureUrl,
    totalScore: 0,
    giftScore: 0,
    interactionScore: 0,
    diamondTotal: 0,
    giftCount: 0,
    likeCount: 0,
    chatCount: 0,
    shareCount: 0,
    isFollower: false,
    isSubscriber: false,
    lastGiftName: null,
    lastActivityAt: Date.now(),
  };
  leaderboardMap.set(user.userKey, created);
  return created;
}

function processTikTokEvent(event: TikTokEventName, rawData: unknown): LiveEventFeedItem {
  const data = (rawData && typeof rawData === 'object' ? rawData : {}) as Record<string, unknown>;
  const now = Date.now();
  const canScore = round.status === 'ACTIVE';

  roomStats.totalEvents += 1;

  if (event === 'roomUser') {
    const viewerCount = Number(data.viewerCount ?? 0);
    if (!Number.isNaN(viewerCount) && viewerCount >= 0) {
      roomStats.viewerCount = viewerCount;
    }

    const ranksRaw = Array.isArray(data.ranksList)
      ? data.ranksList
      : Array.isArray(data.topViewers)
        ? data.topViewers
        : [];
    if (ranksRaw.length > 0) {
      roomStats.topRoomGifters = ranksRaw.slice(0, 5).map((item) => {
        const r = item as Record<string, unknown>;
        const u = (r.user as Record<string, unknown> | undefined) || r;
        return {
          uniqueId: String(u.uniqueId ?? 'viewer'),
          nickname: String(u.nickname ?? u.uniqueId ?? 'Viewer'),
          coinCount: Number(r.coinCount ?? 0),
        };
      });
    }

    const feedItem: LiveEventFeedItem = {
      id: crypto.randomUUID(),
      event: 'roomUser',
      userKey: 'system',
      uniqueId: 'room',
      nickname: 'ห้องไลฟ์สด',
      profilePictureUrl: '',
      summary: `อัปเดตผู้ชมออนไลน์ ${roomStats.viewerCount.toLocaleString('en-US')} คน`,
      pointsAwarded: 0,
      diamondValue: 0,
      timestamp: now,
      rawPayload: data,
    };

    recentEvents.unshift(feedItem);
    if (recentEvents.length > 80) recentEvents.pop();

    broadcast({
      type: 'event:processed',
      payload: {
        feedItem,
        leaderboard: getSortedLeaderboard(),
        activeStreaks: getActiveStreaks(),
        roomStats: { ...roomStats },
        danceStage: getDanceStageState(),
      },
    });
    return feedItem;
  }

  const user = extractUser(data);
  const entry = getOrCreateEntry(user);
  entry.lastActivityAt = now;

  let pointsAwarded = 0;
  let diamondValue = 0;
  let summary = '';
  let giftName: string | undefined;
  let repeatCount: number | undefined;
  let isStreakInProgress = false;

  if (event === 'gift') {
    const giftDetails = (data.giftDetails && typeof data.giftDetails === 'object' ? data.giftDetails : null) as Record<string, unknown> | null;
    const extGift = (data.extendedGiftInfo && typeof data.extendedGiftInfo === 'object' ? data.extendedGiftInfo : null) as Record<string, unknown> | null;
    const giftId = Number(data.giftId ?? giftDetails?.id ?? 0);
    const giftType = Number(data.giftType ?? giftDetails?.giftType ?? 0);
    const unitDiamonds = Math.max(
      1,
      Number(giftDetails?.diamondCount ?? extGift?.diamond_count ?? data.diamondCount ?? 1)
    );
    const currentRepeat = Math.max(1, Number(data.repeatCount ?? 1));
    const repeatEnd = Boolean(data.repeatEnd);
    const resolvedGiftName = String(
      giftDetails?.giftName ?? extGift?.name ?? data.giftName ?? (giftId ? `ของขวัญ #${giftId}` : 'ของขวัญ')
    );

    const giftPicObj = giftDetails?.giftImage as { url?: string[] } | undefined;
    const giftPictureUrl = String(
      giftPicObj?.url?.[0] ?? data.giftPictureUrl ?? ''
    );

    const common = (data.common && typeof data.common === 'object' ? data.common : null) as Record<string, unknown> | null;
    const groupId = String(data.groupId ?? common?.groupId ?? 'stream');
    const streakKey = `${user.userKey}:${giftId}:${groupId}`;

    let deltaCount = currentRepeat;
    const prevCommitted = streakCommittedCounts.get(streakKey) ?? 0;

    if (giftType === 1 && !repeatEnd) {
      isStreakInProgress = true;
      deltaCount = Math.max(0, currentRepeat - prevCommitted);
      streakCommittedCounts.set(streakKey, Math.max(prevCommitted, currentRepeat));
    } else if (streakCommittedCounts.has(streakKey)) {
      deltaCount = Math.max(0, currentRepeat - prevCommitted);
      streakCommittedCounts.delete(streakKey);
      activeStreaksMap.delete(streakKey);
    } else {
      deltaCount = currentRepeat;
    }

    let matchedGiftLabel = resolvedGiftName;
    if (canScore && deltaCount > 0) {
      const prevTenBuckets = Math.floor(prevCommitted / 10);
      const nextTenBuckets = Math.floor(currentRepeat / 10);
      const comboBucketsEarned = Math.max(0, nextTenBuckets - prevTenBuckets);
      const matchedSlot = findMatchingCustomGift(giftId, resolvedGiftName);

      diamondValue = unitDiamonds * deltaCount;
      if (matchedSlot) {
        pointsAwarded =
          matchedSlot.points * deltaCount +
          comboBucketsEarned * rules.giftComboBonusPerTen;
        matchedGiftLabel = matchedSlot.name;
      } else {
        pointsAwarded =
          diamondValue * rules.pointsPerDiamond +
          comboBucketsEarned * rules.giftComboBonusPerTen;
      }

      entry.giftScore += pointsAwarded;
      entry.totalScore += pointsAwarded;
      entry.diamondTotal += diamondValue;
      entry.giftCount += deltaCount;
      entry.lastGiftName = matchedGiftLabel;

      roomStats.totalDiamonds += diamondValue;
      roomStats.totalGifts += deltaCount;

      if (pointsAwarded > 0) {
        handleStagePointsEarned(
          user,
          pointsAwarded,
          'gift',
          `${matchedGiftLabel} +${pointsAwarded}`,
          0,
          now
        );
      }
    }

    if (isStreakInProgress) {
      const existingStreak = activeStreaksMap.get(streakKey);
      activeStreaksMap.set(streakKey, {
        streakKey,
        userKey: user.userKey,
        uniqueId: user.uniqueId,
        nickname: user.nickname,
        profilePictureUrl: user.profilePictureUrl,
        giftId,
        giftName: matchedGiftLabel,
        giftPictureUrl,
        diamondCount: unitDiamonds,
        repeatCount: currentRepeat,
        pointsAccumulated: (existingStreak?.pointsAccumulated ?? 0) + pointsAwarded,
        updatedAt: now,
      });
    }

    giftName = matchedGiftLabel;
    repeatCount = currentRepeat;
    summary = isStreakInProgress
      ? `ส่ง ${matchedGiftLabel} x${currentRepeat} (กำลังคอมโบ)`
      : `ส่ง ${matchedGiftLabel} x${currentRepeat} (+${pointsAwarded.toLocaleString('en-US')} คะแนน)`;
  } else if (event === 'member') {
    recordStageJoinNotice(user, 'member', now);
    summary = `เข้าสู่ห้องไลฟ์สด (ทุก ${rules.pointsPerDanceUnit} คะแนน เต้น 1 นาที)`;
  } else if (event === 'chat') {
    const comment = String(data.comment ?? '').trim();
    const lastChatAt = chatCooldowns.get(user.userKey) ?? 0;
    const cooldownMs = rules.chatCooldownSeconds * 1000;

    if (canScore) {
      entry.chatCount += 1;
      if (now - lastChatAt >= cooldownMs) {
        chatCooldowns.set(user.userKey, now);
        pointsAwarded += rules.chatPoints;
        if (
          rules.chatKeywordBonus.trim() &&
          comment.toLowerCase().includes(rules.chatKeywordBonus.trim().toLowerCase())
        ) {
          pointsAwarded += rules.chatKeywordBonusPoints;
        }
        entry.interactionScore += pointsAwarded;
        entry.totalScore += pointsAwarded;
        if (pointsAwarded > 0) {
          handleStagePointsEarned(user, pointsAwarded, 'enter', `แชท +${pointsAwarded}`, 0, now);
        }
      }
    }
    recordStageJoinNotice(user, 'chat', now);
    summary = comment ? `พิมพ์แชท: "${comment}"` : 'ส่งข้อความแชท';
  } else if (event === 'like') {
    const deltaLikes = Math.max(1, Number(data.likeCount ?? 1));
    const totalRoomLikes = Number(data.totalLikeCount ?? 0);
    if (totalRoomLikes > roomStats.totalLikes) {
      roomStats.totalLikes = totalRoomLikes;
    } else {
      roomStats.totalLikes += deltaLikes;
    }

    if (canScore) {
      const oldLikes = entry.likeCount;
      const newLikes = oldLikes + deltaLikes;
      entry.likeCount = newLikes;

      const batchSize = Math.max(1, rules.likeBatchSize);
      const earnedBatches = Math.floor(newLikes / batchSize) - Math.floor(oldLikes / batchSize);
      if (earnedBatches > 0) {
        pointsAwarded = earnedBatches * rules.likePointsPerBatch;
        entry.interactionScore += pointsAwarded;
        entry.totalScore += pointsAwarded;
      }
      handleStagePointsEarned(
        user,
        pointsAwarded,
        'like',
        `หัวใจ +${pointsAwarded}`,
        deltaLikes,
        now
      );
    }
    summary = `กดหัวใจ +${deltaLikes.toLocaleString('en-US')} ครั้ง (+${pointsAwarded.toLocaleString('en-US')} คะแนน)`;
  } else if (event === 'share') {
    if (canScore) {
      entry.shareCount += 1;
      pointsAwarded = rules.sharePoints;
      entry.interactionScore += pointsAwarded;
      entry.totalScore += pointsAwarded;
      if (pointsAwarded > 0) {
        handleStagePointsEarned(user, pointsAwarded, 'enter', `แชร์ +${pointsAwarded}`, 0, now);
      }
    }
    summary = 'แชร์ไลฟ์สดให้เพื่อน';
  } else if (event === 'follow') {
    if (canScore) {
      if (!entry.isFollower) {
        entry.isFollower = true;
        pointsAwarded = rules.followPoints;
        entry.interactionScore += pointsAwarded;
        entry.totalScore += pointsAwarded;
        if (pointsAwarded > 0) {
          handleStagePointsEarned(
            user,
            pointsAwarded,
            'follow',
            `ติดตาม +${pointsAwarded}`,
            0,
            now
          );
        }
      }
    }
    summary = `กดติดตามช่องไลฟ์สด (+${pointsAwarded.toLocaleString('en-US')} คะแนน)`;
  } else if (event === 'subscribe') {
    if (canScore) {
      entry.isSubscriber = true;
      pointsAwarded = rules.subscribePoints;
      entry.interactionScore += pointsAwarded;
      entry.totalScore += pointsAwarded;
      if (pointsAwarded > 0) {
        handleStagePointsEarned(user, pointsAwarded, 'gift', `ซับ +${pointsAwarded}`, 0, now);
      }
    }
    summary = 'สมัครสมาชิก / Super Fan';
  }

  const feedItem: LiveEventFeedItem = {
    id: crypto.randomUUID(),
    event,
    userKey: user.userKey,
    uniqueId: user.uniqueId,
    nickname: user.nickname,
    profilePictureUrl: user.profilePictureUrl,
    summary,
    pointsAwarded,
    diamondValue,
    giftName,
    repeatCount,
    isStreakInProgress,
    timestamp: now,
    rawPayload: data,
  };

  recentEvents.unshift(feedItem);
  if (recentEvents.length > 80) recentEvents.pop();

  broadcast({
    type: 'event:processed',
    payload: {
      feedItem,
      leaderboard: getSortedLeaderboard(),
      activeStreaks: getActiveStreaks(),
      roomStats: { ...roomStats },
      danceStage: getDanceStageState(),
    },
  });

  return feedItem;
}

async function disconnectCurrentTikTok() {
  if (activeTikTokConnection) {
    try {
      await activeTikTokConnection.disconnect();
    } catch {
      // Ignore disconnect errors on stale sockets
    }
    activeTikTokConnection = null;
  }
  tiktokState = {
    status: 'disconnected',
    uniqueId: tiktokState.uniqueId,
    roomId: null,
    errorMessage: null,
    connectedAt: null,
  };
  broadcast({ type: 'tiktok:status', payload: { ...tiktokState } });
}

function normalizeTikTokUsername(input: string): string {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/tiktok\.com\/@([^/?#]+)/i);
  if (urlMatch?.[1]) return urlMatch[1];
  return trimmed.replace(/^@+/, '');
}

// Authoritative countdown timer for timed rounds & dance stage slots (only ticks clock; never fakes user events)
setInterval(() => {
  const now = Date.now();
  if (round.status === 'ACTIVE' && round.durationSeconds > 0) {
    if (round.remainingSeconds > 0) {
      round.remainingSeconds -= 1;
      if (round.remainingSeconds === 0) {
        round.status = 'ENDED';
        round.endedAt = now;
      }
      broadcast({ type: 'round:update', payload: { ...round } });
    }
  }
  if (pruneAndAdvanceStage(now)) {
    broadcast({ type: 'stage:update', payload: getDanceStageState() });
  }
}, 1000);

// API Routes
app.get('/api/state', (_req, res) => {
  res.json(getSnapshot());
});

app.post('/api/tiktok/connect', async (req, res) => {
  const rawUniqueId = String(req.body?.uniqueId || '').trim();
  const signApiKey = typeof req.body?.signApiKey === 'string' ? req.body.signApiKey.trim() : undefined;

  if (!rawUniqueId) {
    res.status(400).json({ error: 'กรุณาระบุชื่อบัญชี TikTok (@uniqueId)' });
    return;
  }

  const cleanUniqueId = normalizeTikTokUsername(rawUniqueId);
  await disconnectCurrentTikTok();

  tiktokState = {
    status: 'connecting',
    uniqueId: cleanUniqueId,
    roomId: null,
    errorMessage: null,
    connectedAt: null,
  };
  broadcast({ type: 'tiktok:status', payload: { ...tiktokState } });

  try {
    if (signApiKey) {
      SignConfig.apiKey = signApiKey;
    }

    const connection = new TikTokLiveConnection(cleanUniqueId, {
      enableExtendedGiftInfo: false,
      processInitialData: false,
      fetchRoomInfoOnConnect: true,
      ...(signApiKey ? { signApiKey, eulerApiInstance: createEulerClient() } : {}),
    });

    activeTikTokConnection = connection;

    connection.on(WebcastEvent.MEMBER, (data) => {
      processTikTokEvent('member', data);
    });
    connection.on(WebcastEvent.CHAT, (data) => {
      processTikTokEvent('chat', data);
    });
    connection.on(WebcastEvent.GIFT, (data) => {
      processTikTokEvent('gift', data);
    });
    connection.on(WebcastEvent.SHARE, (data) => {
      processTikTokEvent('share', data);
    });
    connection.on(WebcastEvent.FOLLOW, (data) => {
      processTikTokEvent('follow', data);
    });
    connection.on(WebcastEvent.LIKE, (data) => {
      processTikTokEvent('like', data);
    });
    connection.on(WebcastEvent.ROOM_USER, (data) => {
      processTikTokEvent('roomUser', data);
    });
    connection.on(WebcastEvent.SUB_NOTIFY, (data) => {
      processTikTokEvent('subscribe', data);
    });
    connection.on(WebcastEvent.SUPER_FAN, (data) => {
      processTikTokEvent('subscribe', data);
    });

    connection.on(ControlEvent.DISCONNECTED, () => {
      if (activeTikTokConnection === connection) {
        tiktokState = {
          ...tiktokState,
          status: 'disconnected',
          roomId: null,
        };
        broadcast({ type: 'tiktok:status', payload: { ...tiktokState } });
      }
    });

    connection.on(WebcastEvent.STREAM_END, () => {
      if (activeTikTokConnection === connection) {
        tiktokState = {
          ...tiktokState,
          status: 'disconnected',
          errorMessage: 'ไลฟ์สดจบลงแล้ว (Stream Ended)',
        };
        broadcast({ type: 'tiktok:status', payload: { ...tiktokState } });
      }
    });

    connection.on(ControlEvent.ERROR, (err) => {
      if (tiktokState.status === 'connected') {
        console.warn('[TikTokLive]', err?.info || 'Runtime stream error');
      }
    });

    const state = await connection.connect();
    tiktokState = {
      status: 'connected',
      uniqueId: cleanUniqueId,
      roomId: state.roomId || null,
      errorMessage: null,
      connectedAt: Date.now(),
    };
    broadcast({ type: 'tiktok:status', payload: { ...tiktokState } });
    res.json({ ok: true, tiktok: tiktokState });
  } catch (err) {
    let message = err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อห้องไลฟ์ TikTok ได้';
    if (err instanceof UserOfflineError) {
      message = `ช่อง @${cleanUniqueId} ยังไม่ได้ไลฟ์สดในขณะนี้`;
    } else if (err instanceof InvalidUniqueIdError) {
      message = `ไม่พบชื่อบัญชี TikTok "@${cleanUniqueId}" กรุณาตรวจสอบอีกครั้ง`;
    } else if (err instanceof SignatureRateLimitError) {
      message = 'เซิร์ฟเวอร์ Sign ถูกจำกัดคำขอชั่วคราว กรุณารอสักครู่หรือระบุ Sign API Key';
    } else if (err instanceof SignatureMissingTokensError || err instanceof SignAPIError) {
      message = `ไม่สามารถยืนยันการเชื่อมต่อ TikTok Webcast ได้ (${err.message}) — สามารถส่ง Event ผ่าน POST /api/tiktok/event ได้ทันที`;
    }
    activeTikTokConnection = null;
    tiktokState = {
      status: 'error',
      uniqueId: cleanUniqueId,
      roomId: null,
      errorMessage: message,
      connectedAt: null,
    };
    broadcast({ type: 'tiktok:status', payload: { ...tiktokState } });
    res.status(422).json({ error: message, tiktok: tiktokState });
  }
});

app.post('/api/tiktok/disconnect', async (_req, res) => {
  await disconnectCurrentTikTok();
  res.json({ ok: true, tiktok: tiktokState });
});

app.post('/api/tiktok/event', (req, res) => {
  const event = req.body?.event as TikTokEventName | undefined;
  const data = req.body?.data;
  const allowed: TikTokEventName[] = [
    'member',
    'chat',
    'gift',
    'share',
    'follow',
    'like',
    'roomUser',
    'subscribe',
  ];

  if (!event || !allowed.includes(event)) {
    res.status(400).json({
      error: `Invalid event name. Expected one of: ${allowed.join(', ')}`,
    });
    return;
  }

  const feedItem = processTikTokEvent(event, data ?? {});
  res.json({ ok: true, feedItem, snapshot: getSnapshot() });
});

app.post('/api/stage/clear', (_req, res) => {
  clearDanceStage();
  const danceStage = getDanceStageState();
  broadcast({ type: 'stage:update', payload: danceStage });
  res.json({ ok: true, danceStage });
});

app.post('/api/game/start', (req, res) => {
  const durationOverride =
    typeof req.body?.durationSeconds === 'number'
      ? Math.max(0, Math.floor(req.body.durationSeconds))
      : undefined;

  if (round.status === 'ENDED') {
    leaderboardMap.clear();
    activeStreaksMap.clear();
    streakCommittedCounts.clear();
    chatCooldowns.clear();
    recentEvents.length = 0;
    latestDraw = null;
    roomStats = {
      ...roomStats,
      totalLikes: 0,
      totalDiamonds: 0,
      totalEvents: 0,
      totalGifts: 0,
    };
    round.roundNumber += 1;
  }

  if (durationOverride !== undefined) {
    rules.roundDurationSeconds = durationOverride;
    round.durationSeconds = durationOverride;
    round.remainingSeconds = durationOverride;
  } else if (round.status === 'LOBBY' || round.status === 'ENDED') {
    round.durationSeconds = rules.roundDurationSeconds;
    round.remainingSeconds = rules.roundDurationSeconds;
  }

  round.status = 'ACTIVE';
  round.startedAt = round.startedAt ?? Date.now();
  round.endedAt = null;

  broadcast({ type: 'snapshot', payload: getSnapshot() });
  res.json({ ok: true, round });
});

app.post('/api/game/pause', (_req, res) => {
  if (round.status === 'ACTIVE') {
    round.status = 'PAUSED';
    broadcast({ type: 'round:update', payload: { ...round } });
  }
  res.json({ ok: true, round });
});

app.post('/api/game/end', (_req, res) => {
  round.status = 'ENDED';
  round.endedAt = Date.now();
  broadcast({ type: 'round:update', payload: { ...round } });
  res.json({ ok: true, round });
});

app.post('/api/game/reset', (req, res) => {
  const keepRoundNumber = Boolean(req.body?.keepRoundNumber);
  leaderboardMap.clear();
  activeStreaksMap.clear();
  streakCommittedCounts.clear();
  chatCooldowns.clear();
  recentEvents.length = 0;
  latestDraw = null;
  clearDanceStage();
  roomStats = {
    ...roomStats,
    totalLikes: 0,
    totalDiamonds: 0,
    totalEvents: 0,
    totalGifts: 0,
  };
  round = {
    roundNumber: keepRoundNumber ? round.roundNumber : round.roundNumber + 1,
    status: 'ACTIVE',
    durationSeconds: rules.roundDurationSeconds,
    remainingSeconds: rules.roundDurationSeconds,
    startedAt: Date.now(),
    endedAt: null,
  };
  broadcast({ type: 'snapshot', payload: getSnapshot() });
  res.json({ ok: true, snapshot: getSnapshot() });
});

app.put('/api/game/rules', (req, res) => {
  const next = req.body as Partial<ScoringRules>;
  const incomingGifts = Array.isArray(next.customGifts) ? next.customGifts : rules.customGifts;
  const sanitizedCustomGifts: CustomGiftRule[] = Array.from({ length: 5 }).map((_, idx) => {
    const fallback = rules.customGifts[idx] ?? DEFAULT_CUSTOM_GIFTS[idx];
    const item = incomingGifts[idx];
    return {
      id: String(item?.id || fallback.id),
      name: String(item?.name ?? fallback.name).trim() || fallback.name,
      giftId: String(item?.giftId ?? fallback.giftId).trim(),
      matchKeyword: String(item?.matchKeyword ?? fallback.matchKeyword).trim(),
      points: Math.max(0, Number(item?.points ?? fallback.points)),
    };
  });

  const nextPointsPerDanceUnit = Math.max(
    1,
    Math.min(1000, Number(next.pointsPerDanceUnit ?? rules.pointsPerDanceUnit))
  );
  const nextDanceSecondsPerUnit = Math.max(
    10,
    Math.min(600, Number(next.danceSecondsPerUnit ?? rules.danceSecondsPerUnit))
  );

  rules = {
    pointsPerDiamond: Math.max(1, Number(next.pointsPerDiamond ?? rules.pointsPerDiamond)),
    giftComboBonusPerTen: Math.max(0, Number(next.giftComboBonusPerTen ?? rules.giftComboBonusPerTen)),
    customGifts: sanitizedCustomGifts,
    chatPoints: Math.max(0, Number(next.chatPoints ?? rules.chatPoints)),
    chatCooldownSeconds: Math.max(0, Number(next.chatCooldownSeconds ?? rules.chatCooldownSeconds)),
    chatKeywordBonus: String(next.chatKeywordBonus ?? rules.chatKeywordBonus),
    chatKeywordBonusPoints: Math.max(0, Number(next.chatKeywordBonusPoints ?? rules.chatKeywordBonusPoints)),
    likePointsPerBatch: Math.max(0, Number(next.likePointsPerBatch ?? rules.likePointsPerBatch)),
    likeBatchSize: Math.max(1, Number(next.likeBatchSize ?? rules.likeBatchSize)),
    sharePoints: Math.max(0, Number(next.sharePoints ?? rules.sharePoints)),
    followPoints: Math.max(0, Number(next.followPoints ?? rules.followPoints)),
    subscribePoints: Math.max(0, Number(next.subscribePoints ?? rules.subscribePoints)),
    roundDurationSeconds: Math.max(0, Number(next.roundDurationSeconds ?? rules.roundDurationSeconds)),
    topNForRaffle: Math.max(1, Math.min(50, Number(next.topNForRaffle ?? rules.topNForRaffle))),
    minScoreForRaffle: Math.max(0, Number(next.minScoreForRaffle ?? rules.minScoreForRaffle)),
    drawWeightMode: next.drawWeightMode === 'equal' ? 'equal' : 'weighted',
    pointsPerDanceUnit: nextPointsPerDanceUnit,
    danceSecondsPerUnit: nextDanceSecondsPerUnit,
    likesRequiredToDance: nextPointsPerDanceUnit,
    danceDurationSeconds: nextDanceSecondsPerUnit,
    giftBonusSeconds: Math.max(0, Math.min(180, Number(next.giftBonusSeconds ?? rules.giftBonusSeconds))),
    maxDancersOnStage: Math.max(2, Math.min(120, Number(next.maxDancersOnStage ?? rules.maxDancersOnStage))),
  };

  // Sync requiredPoints on any active progress trackers
  for (const prog of stageProgressMap.values()) {
    prog.requiredPoints = rules.pointsPerDanceUnit;
    prog.requiredHearts = rules.pointsPerDanceUnit;
  }

  if (round.status === 'LOBBY') {
    round.durationSeconds = rules.roundDurationSeconds;
    round.remainingSeconds = rules.roundDurationSeconds;
  }

  broadcast({
    type: 'rules:update',
    payload: {
      ...rules,
      customGifts: rules.customGifts.map((g) => ({ ...g })),
    },
  });
  broadcast({ type: 'round:update', payload: { ...round } });
  broadcast({ type: 'stage:update', payload: getDanceStageState() });
  res.json({ ok: true, rules });
});

app.put('/api/game/prizes', (req, res) => {
  const incoming = req.body?.prizes;
  if (!Array.isArray(incoming)) {
    res.status(400).json({ error: 'prizes array is required' });
    return;
  }
  prizes = incoming.map((p) => {
    const qty = Math.max(1, Number(p.quantity ?? 1));
    const rem = Math.max(0, Math.min(qty, Number(p.remaining ?? qty)));
    return {
      id: String(p.id || crypto.randomUUID()),
      name: String(p.name || 'รางวัลพิเศษ'),
      description: String(p.description || ''),
      quantity: qty,
      remaining: rem,
      imageUrl: String(p.imageUrl || '/src/assets/images/prize_mystery_box_1794588352781.jpg'),
      tier: p.tier === 'grand' || p.tier === 'featured' ? p.tier : 'standard',
    };
  });

  broadcast({ type: 'prizes:update', payload: prizes });
  res.json({ ok: true, prizes });
});

app.post('/api/game/draw', (req, res) => {
  const prizeId = typeof req.body?.prizeId === 'string' ? req.body.prizeId : undefined;
  const excludePreviousWinners = Boolean(req.body?.excludePreviousWinners ?? true);

  const selectedPrize =
    prizes.find((p) => p.id === prizeId && p.remaining > 0) ||
    prizes.find((p) => p.remaining > 0) ||
    prizes[0];

  if (!selectedPrize) {
    res.status(400).json({ error: 'ไม่พบรายการของรางวัล กรุณาเพิ่มของรางวัลก่อนสุ่ม' });
    return;
  }

  const currentRoundWinnerKeys = new Set(
    winners.filter((w) => w.roundNumber === round.roundNumber).map((w) => w.userKey)
  );

  const ranked = getSortedLeaderboard();
  const topPool = ranked
    .filter((entry) => entry.totalScore >= rules.minScoreForRaffle)
    .slice(0, rules.topNForRaffle)
    .filter((entry) => (excludePreviousWinners ? !currentRoundWinnerKeys.has(entry.userKey) : true));

  if (topPool.length === 0) {
    res.status(400).json({
      error: 'ยังไม่มีผู้ชมที่ผ่านเกณฑ์คะแนนขั้นต่ำสำหรับสุ่มรางวัลในรอบนี้',
    });
    return;
  }

  const rawTickets = topPool.map((entry) =>
    rules.drawWeightMode === 'weighted' ? Math.max(1, Math.round(entry.totalScore)) : 1
  );
  const totalTickets = rawTickets.reduce((acc, t) => acc + t, 0);

  const finalists: FinalistTicket[] = topPool.map((entry, idx) => ({
    rank: ranked.findIndex((r) => r.userKey === entry.userKey) + 1,
    userKey: entry.userKey,
    uniqueId: entry.uniqueId,
    nickname: entry.nickname,
    profilePictureUrl: entry.profilePictureUrl,
    totalScore: entry.totalScore,
    tickets: rawTickets[idx],
    probabilityPercent: Number(((rawTickets[idx] / totalTickets) * 100).toFixed(1)),
  }));

  const roll = crypto.randomInt(0, totalTickets);
  let cursor = 0;
  let winnerIndex = 0;
  for (let i = 0; i < finalists.length; i += 1) {
    cursor += finalists[i].tickets;
    if (roll < cursor) {
      winnerIndex = i;
      break;
    }
  }

  const winningFinalist = finalists[winnerIndex];
  if (selectedPrize.remaining > 0) {
    selectedPrize.remaining -= 1;
  }

  const winnerRecord: WinnerRecord = {
    id: crypto.randomUUID(),
    roundNumber: round.roundNumber,
    prizeId: selectedPrize.id,
    prizeName: selectedPrize.name,
    prizeImageUrl: selectedPrize.imageUrl,
    userKey: winningFinalist.userKey,
    uniqueId: winningFinalist.uniqueId,
    nickname: winningFinalist.nickname,
    profilePictureUrl: winningFinalist.profilePictureUrl,
    rankAtDraw: winningFinalist.rank,
    scoreAtDraw: winningFinalist.totalScore,
    probabilityPercent: winningFinalist.probabilityPercent,
    drawnAt: Date.now(),
  };

  winners.unshift(winnerRecord);

  const drawBroadcast: PrizeDrawBroadcast = {
    drawId: crypto.randomUUID(),
    prize: { ...selectedPrize },
    winnerRecord,
    finalists,
    winnerIndex,
    spinNonce: Date.now(),
  };
  latestDraw = drawBroadcast;

  broadcast({
    type: 'prize:drawn',
    payload: {
      ...drawBroadcast,
      prizes: prizes.map((p) => ({ ...p })),
      winners: [...winners],
    },
  });

  res.json({ ok: true, draw: drawBroadcast });
});

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ type: 'snapshot', payload: getSnapshot() }));

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString()) as { type?: string; event?: TikTokEventName; data?: unknown };
      if (msg.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong' }));
      } else if (msg.type === 'tiktok:event' && msg.event) {
        processTikTokEvent(msg.event, msg.data ?? {});
      }
    } catch {
      // Ignore malformed client frames
    }
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Gift Arena Live server listening on http://localhost:${PORT}`);
  });
}

void startServer();
