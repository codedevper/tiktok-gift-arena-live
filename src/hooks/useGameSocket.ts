import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  PrizeDrawBroadcast,
  PrizeItem,
  ScoringRules,
  ServerGameSnapshot,
  ServerWsMessage,
  TikTokEventName,
} from '../types/game';
import { soundEngine } from '../utils/sound';

export function useGameSocket() {
  const [snapshot, setSnapshot] = useState<ServerGameSnapshot | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [activeDrawAnimation, setActiveDrawAnimation] = useState<PrizeDrawBroadcast | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);

  const fetchInitialState = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (res.ok) {
        const data = (await res.json()) as ServerGameSnapshot;
        setSnapshot(data);
      }
    } catch {
      // Handled by WS reconnect
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchInitialState();
  }, [fetchInitialState]);

  useEffect(() => {
    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (unmounted) return;
        setWsConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data as string) as ServerWsMessage;
          if (message.type === 'snapshot') {
            setSnapshot(message.payload);
            setLoading(false);
          } else if (message.type === 'round:update') {
            setSnapshot((prev) => (prev ? { ...prev, round: message.payload } : prev));
          } else if (message.type === 'rules:update') {
            setSnapshot((prev) => (prev ? { ...prev, rules: message.payload } : prev));
          } else if (message.type === 'prizes:update') {
            setSnapshot((prev) => (prev ? { ...prev, prizes: message.payload } : prev));
          } else if (message.type === 'tiktok:status') {
            setSnapshot((prev) => (prev ? { ...prev, tiktok: message.payload } : prev));
          } else if (message.type === 'stage:update') {
            setSnapshot((prev) => (prev ? { ...prev, danceStage: message.payload } : prev));
          } else if (message.type === 'event:processed') {
            const { feedItem, leaderboard, activeStreaks, roomStats, danceStage } = message.payload;
            if (feedItem.event === 'gift' && feedItem.pointsAwarded > 0) {
              soundEngine.playGiftChime(feedItem.diamondValue);
            } else if (feedItem.pointsAwarded > 0) {
              soundEngine.playInteractionTick();
            }
            setSnapshot((prev) => {
              if (!prev) return prev;
              const nextEvents = [feedItem, ...prev.recentEvents].slice(0, 60);
              return {
                ...prev,
                leaderboard,
                activeStreaks,
                roomStats,
                danceStage,
                recentEvents: nextEvents,
              };
            });
          } else if (message.type === 'prize:drawn') {
            const { prizes, winners, ...draw } = message.payload;
            setActiveDrawAnimation(draw);
            setSnapshot((prev) =>
              prev
                ? {
                    ...prev,
                    prizes,
                    winners,
                    latestDraw: draw,
                  }
                : prev
            );
          }
        } catch {
          // Ignore invalid JSON frames
        }
      };

      ws.onclose = () => {
        if (unmounted) return;
        setWsConnected(false);
        reconnectTimerRef.current = window.setTimeout(connect, 1800);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  const postJson = useCallback(async <T,>(url: string, body?: unknown, method = 'POST'): Promise<T | null> => {
    setActionError(null);
    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const json = (await res.json()) as T & { error?: string };
      if (!res.ok) {
        setActionError(json.error || 'เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
        return null;
      }
      return json;
    } catch {
      setActionError('ไม่สามารถติดต่อเซิร์ฟเวอร์ได้');
      return null;
    }
  }, []);

  const connectTikTok = useCallback(
    async (uniqueId: string, signApiKey?: string) => {
      return postJson('/api/tiktok/connect', { uniqueId, signApiKey });
    },
    [postJson]
  );

  const disconnectTikTok = useCallback(async () => {
    return postJson('/api/tiktok/disconnect');
  }, [postJson]);

  const sendTikTokEvent = useCallback(
    async (event: TikTokEventName, data: Record<string, unknown>) => {
      return postJson('/api/tiktok/event', { event, data });
    },
    [postJson]
  );

  const startRound = useCallback(
    async (durationSeconds?: number) => {
      return postJson('/api/game/start', durationSeconds !== undefined ? { durationSeconds } : {});
    },
    [postJson]
  );

  const pauseRound = useCallback(async () => {
    return postJson('/api/game/pause');
  }, [postJson]);

  const endRound = useCallback(async () => {
    return postJson('/api/game/end');
  }, [postJson]);

  const resetRound = useCallback(
    async (keepRoundNumber = false) => {
      return postJson('/api/game/reset', { keepRoundNumber });
    },
    [postJson]
  );

  const updateRules = useCallback(
    async (nextRules: Partial<ScoringRules>) => {
      return postJson('/api/game/rules', nextRules, 'PUT');
    },
    [postJson]
  );

  const updatePrizes = useCallback(
    async (nextPrizes: PrizeItem[]) => {
      return postJson('/api/game/prizes', { prizes: nextPrizes }, 'PUT');
    },
    [postJson]
  );

  const drawPrize = useCallback(
    async (prizeId?: string, excludePreviousWinners = true) => {
      return postJson<{ ok: boolean; draw: PrizeDrawBroadcast }>('/api/game/draw', {
        prizeId,
        excludePreviousWinners,
      });
    },
    [postJson]
  );

  const clearDanceStage = useCallback(async () => {
    return postJson('/api/stage/clear');
  }, [postJson]);

  return {
    snapshot,
    wsConnected,
    loading,
    actionError,
    clearError: () => setActionError(null),
    activeDrawAnimation,
    clearDrawAnimation: () => setActiveDrawAnimation(null),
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
  };
}
