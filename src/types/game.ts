export type TikTokEventName =
  | 'member'
  | 'chat'
  | 'gift'
  | 'share'
  | 'follow'
  | 'like'
  | 'roomUser'
  | 'subscribe';

export type RoundStatus = 'LOBBY' | 'ACTIVE' | 'PAUSED' | 'ENDED';

export type DrawWeightMode = 'weighted' | 'equal';

export interface CustomGiftRule {
  id: string;
  name: string;
  giftId: string;
  matchKeyword: string;
  points: number;
}

export interface ScoringRules {
  pointsPerDiamond: number;
  giftComboBonusPerTen: number;
  customGifts: CustomGiftRule[];
  chatPoints: number;
  chatCooldownSeconds: number;
  chatKeywordBonus: string;
  chatKeywordBonusPoints: number;
  likePointsPerBatch: number;
  likeBatchSize: number;
  sharePoints: number;
  followPoints: number;
  subscribePoints: number;
  roundDurationSeconds: number; // 0 = manual end by host
  topNForRaffle: number;
  minScoreForRaffle: number;
  drawWeightMode: DrawWeightMode;
  pointsPerDanceUnit: number;
  danceSecondsPerUnit: number;
  likesRequiredToDance: number;
  danceDurationSeconds: number;
  giftBonusSeconds: number;
  maxDancersOnStage: number;
}

export interface StageDancer {
  userKey: string;
  uniqueId: string;
  nickname: string;
  profilePictureUrl: string;
  slotIndex: number;
  danceStyle: 0 | 1 | 2 | 3;
  outfitColor: string;
  totalStageHearts: number;
  totalStagePoints: number;
  grantedSeconds: number;
  enteredAt: number;
  expiresAt: number;
  hasGiftBoost: boolean;
  lastActionLabel: string | null;
}

export interface StageHeartProgress {
  userKey: string;
  uniqueId: string;
  nickname: string;
  profilePictureUrl: string;
  currentHearts: number;
  requiredHearts: number;
  currentPoints: number;
  requiredPoints: number;
  lastSeenAt: number;
  source: 'member' | 'chat' | 'like' | 'follow' | 'gift' | 'share' | 'subscribe';
}

export interface StageJoinNotice {
  id: string;
  userKey: string;
  uniqueId: string;
  nickname: string;
  profilePictureUrl: string;
  source: 'member' | 'chat';
  message: string;
  timestamp: number;
}

export interface StageHeartBurst {
  id: string;
  userKey: string;
  nickname: string;
  delta: number;
  kind: 'like' | 'gift' | 'enter' | 'follow';
  label: string;
  timestamp: number;
}

export interface DanceStageState {
  dancers: StageDancer[];
  queueCount: number;
  queuedUsers: Array<{
    userKey: string;
    uniqueId: string;
    nickname: string;
    profilePictureUrl: string;
  }>;
  progressList: StageHeartProgress[];
  joinNotices: StageJoinNotice[];
  heartBursts: StageHeartBurst[];
}

export interface PrizeItem {
  id: string;
  name: string;
  description: string;
  quantity: number;
  remaining: number;
  imageUrl: string;
  tier: 'grand' | 'featured' | 'standard';
}

export interface LeaderboardEntry {
  userKey: string;
  userId: string;
  uniqueId: string;
  nickname: string;
  profilePictureUrl: string;
  totalScore: number;
  giftScore: number;
  interactionScore: number;
  diamondTotal: number;
  giftCount: number;
  likeCount: number;
  chatCount: number;
  shareCount: number;
  isFollower: boolean;
  isSubscriber: boolean;
  lastGiftName: string | null;
  lastActivityAt: number;
}

export interface ActiveStreakItem {
  streakKey: string;
  userKey: string;
  uniqueId: string;
  nickname: string;
  profilePictureUrl: string;
  giftId: number;
  giftName: string;
  giftPictureUrl: string;
  diamondCount: number;
  repeatCount: number;
  pointsAccumulated: number;
  updatedAt: number;
}

export interface LiveEventFeedItem {
  id: string;
  event: TikTokEventName;
  userKey: string;
  uniqueId: string;
  nickname: string;
  profilePictureUrl: string;
  summary: string;
  pointsAwarded: number;
  diamondValue: number;
  giftName?: string;
  repeatCount?: number;
  isStreakInProgress?: boolean;
  timestamp: number;
  rawPayload: Record<string, unknown>;
}

export interface FinalistTicket {
  rank: number;
  userKey: string;
  uniqueId: string;
  nickname: string;
  profilePictureUrl: string;
  totalScore: number;
  tickets: number;
  probabilityPercent: number;
}

export interface WinnerRecord {
  id: string;
  roundNumber: number;
  prizeId: string;
  prizeName: string;
  prizeImageUrl: string;
  userKey: string;
  uniqueId: string;
  nickname: string;
  profilePictureUrl: string;
  rankAtDraw: number;
  scoreAtDraw: number;
  probabilityPercent: number;
  drawnAt: number;
}

export interface PrizeDrawBroadcast {
  drawId: string;
  prize: PrizeItem;
  winnerRecord: WinnerRecord;
  finalists: FinalistTicket[];
  winnerIndex: number;
  spinNonce: number;
}

export interface RoundState {
  roundNumber: number;
  status: RoundStatus;
  durationSeconds: number;
  remainingSeconds: number;
  startedAt: number | null;
  endedAt: number | null;
}

export interface RoomStats {
  viewerCount: number;
  totalLikes: number;
  totalDiamonds: number;
  totalEvents: number;
  totalGifts: number;
  topRoomGifters: Array<{
    uniqueId: string;
    nickname: string;
    coinCount: number;
  }>;
}

export interface TikTokConnectionState {
  status: 'disconnected' | 'connecting' | 'connected' | 'error';
  uniqueId: string;
  roomId: string | null;
  errorMessage: string | null;
  connectedAt: number | null;
}

export interface ServerGameSnapshot {
  round: RoundState;
  rules: ScoringRules;
  prizes: PrizeItem[];
  leaderboard: LeaderboardEntry[];
  activeStreaks: ActiveStreakItem[];
  recentEvents: LiveEventFeedItem[];
  winners: WinnerRecord[];
  roomStats: RoomStats;
  tiktok: TikTokConnectionState;
  latestDraw: PrizeDrawBroadcast | null;
  danceStage: DanceStageState;
}

export type ServerWsMessage =
  | { type: 'snapshot'; payload: ServerGameSnapshot }
  | { type: 'round:update'; payload: RoundState }
  | { type: 'rules:update'; payload: ScoringRules }
  | { type: 'prizes:update'; payload: PrizeItem[] }
  | { type: 'tiktok:status'; payload: TikTokConnectionState }
  | { type: 'stage:update'; payload: DanceStageState }
  | {
      type: 'event:processed';
      payload: {
        feedItem: LiveEventFeedItem;
        leaderboard: LeaderboardEntry[];
        activeStreaks: ActiveStreakItem[];
        roomStats: RoomStats;
        danceStage: DanceStageState;
      };
    }
  | { type: 'prize:drawn'; payload: PrizeDrawBroadcast & { prizes: PrizeItem[]; winners: WinnerRecord[] } };
