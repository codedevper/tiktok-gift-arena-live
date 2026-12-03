import { useEffect, useState } from 'react';
import {
  Disc3,
  Eraser,
  Heart,
  Lightbulb,
  Maximize2,
  Minimize2,
  Music,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  DanceStageState,
  ScoringRules,
  StageDancer,
  StageHeartBurst,
} from '../types/game';
import { soundEngine } from '../utils/sound';
import { ViewerAvatar } from './ViewerAvatar';

interface AuditionOverlayStageProps {
  danceStage: DanceStageState;
  rules: ScoringRules;
  cleanMode: boolean;
  muted: boolean;
  onEnsureUnmuted: () => void;
  onToggleCleanMode: () => void;
  onClearStage: () => Promise<unknown>;
  onOpenConnector: () => void;
}

const EQ_BAR_COLORS = ['#F59E0B', '#F43F5E', '#06B6D4', '#A855F7', '#10B981'];
const ROAM_CLASSES = [
  'animate-roam-0',
  'animate-roam-1',
  'animate-roam-2',
  'animate-roam-3',
  'animate-roam-4',
  'animate-roam-5',
] as const;

function DiscoMirrorBall() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 z-0 flex flex-col items-center"
    >
      {/* Hanging cable */}
      <div className="h-5 w-0.5 bg-gradient-to-b from-zinc-500 to-amber-300/70" />
      {/* Faceted mirror sphere */}
      <div className="animate-disco-ball relative h-14 w-14 rounded-full border border-white/25 bg-zinc-900 shadow-[0_0_32px_rgba(245,158,11,0.35)] overflow-hidden">
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <defs>
            <radialGradient id="discoBallGrad" cx="38%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#FEF3C7" />
              <stop offset="45%" stopColor="#94A3B8" />
              <stop offset="100%" stopColor="#1E293B" />
            </radialGradient>
          </defs>
          <circle cx="32" cy="32" r="32" fill="url(#discoBallGrad)" />
          {/* Mirror grid lines */}
          <path
            d="M0 16 H64 M0 32 H64 M0 48 H64 M16 0 V64 M32 0 V64 M48 0 V64"
            stroke="rgba(15,23,42,0.55)"
            strokeWidth="1.5"
          />
          {/* Specular facet sparkles */}
          <rect x="18" y="18" width="12" height="12" fill="rgba(251,191,36,0.65)" />
          <rect x="34" y="34" width="12" height="12" fill="rgba(56,189,248,0.55)" />
          <rect x="34" y="18" width="12" height="12" fill="rgba(244,63,94,0.45)" />
        </svg>
      </div>
    </div>
  );
}

function formatDanceUnitLabel(seconds: number): string {
  if (seconds % 60 === 0) {
    return `${seconds / 60} นาที`;
  }
  return `${seconds} วิ`;
}

const SKIN_TONES = ['#D98B5F', '#C6784E', '#E3A17C', '#B86A43'] as const;

const ROOT_DANCE_CLASSES = [
  'animate-dance-root-0',
  'animate-dance-root-1',
  'animate-dance-root-2',
  'animate-dance-root-3',
] as const;

const UPPER_SWAY_CLASSES = [
  'animate-upper-0',
  'animate-upper-1',
  'animate-upper-2',
  'animate-upper-3',
] as const;

const ARM_L_CLASSES = [
  'animate-arm-l-0',
  'animate-arm-l-1',
  'animate-arm-l-2',
  'animate-arm-l-3',
] as const;

const ARM_R_CLASSES = [
  'animate-arm-r-0',
  'animate-arm-r-1',
  'animate-arm-r-2',
  'animate-arm-r-3',
] as const;

const LEG_L_CLASSES = [
  'animate-leg-l-0',
  'animate-leg-l-1',
  'animate-leg-l-2',
  'animate-leg-l-3',
] as const;

const LEG_R_CLASSES = [
  'animate-leg-r-0',
  'animate-leg-r-1',
  'animate-leg-r-2',
  'animate-leg-r-3',
] as const;

function ArcadeDancerFigure({
  dancer,
  bursts,
  beatTick,
  lightsOn,
}: {
  dancer: StageDancer;
  bursts: StageHeartBurst[];
  beatTick: number;
  lightsOn: boolean;
}) {
  const styleIdx = dancer.danceStyle;
  const skin = SKIN_TONES[styleIdx];
  const isOnBeat = (beatTick + dancer.slotIndex) % 2 === 0;

  return (
    <div className="relative flex flex-col items-center select-none">
      {/* Floating Point / Time / Heart Counters above dancer */}
      <div className="pointer-events-none relative h-10 w-full flex items-end justify-center">
        {bursts.slice(0, 2).map((burst) => (
          <div
            key={burst.id}
            className="animate-heart-burst absolute bottom-0 flex items-center gap-1 whitespace-nowrap font-mono text-xs font-bold drop-shadow"
          >
            {burst.kind === 'gift' ? (
              <span className="text-amber-300">{burst.label}</span>
            ) : burst.kind === 'follow' ? (
              <span className="text-emerald-300">{burst.label}</span>
            ) : (
              <span className="inline-flex items-center gap-1 text-rose-400">
                <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" aria-hidden="true" />
                {burst.label}
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Unified Hierarchical Flat-Vector Character Rig (110x138) */}
      <div className={`relative h-[138px] w-[110px] ${ROOT_DANCE_CLASSES[styleIdx]}`}>
        {/* Layer 1: Lower Body (Hip Socket Pivots + Pelvis) */}
        <svg
          width="110"
          height="138"
          viewBox="0 0 110 138"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-visible"
        >
          {styleIdx === 0 && (
            <>
              <g className={LEG_L_CLASSES[0]}>
                <path d="M41 79 C37 94 34 110 35 129 L41 129 C44 111 47 97 54 83 Z" fill="#E7E5E4" />
                <path d="M35 128 L28 135 L42 133 Z" fill="#18181B" />
              </g>
              <g className={LEG_R_CLASSES[0]}>
                <path d="M69 79 C73 94 76 110 75 129 L69 129 C66 111 63 97 56 83 Z" fill="#D6D3D1" />
                <path d="M75 128 L82 135 L68 133 Z" fill="#18181B" />
              </g>
              <path d="M40 76 H70 L67 86 H43 Z" fill="#E7E5E4" />
            </>
          )}

          {styleIdx === 1 && (
            <>
              <g className={LEG_L_CLASSES[1]}>
                <path d="M42 79 C30 83 24 89 27 104 L34 104 C33 93 38 91 53 86 Z" fill="#38BDF8" />
                <path d="M26 103 L19 107 L34 107 Z" fill="#18181B" />
              </g>
              <g className={LEG_R_CLASSES[1]}>
                <path d="M68 79 C71 96 70 112 69 129 L62 129 C61 112 60 97 56 84 Z" fill="#0EA5E9" />
                <path d="M69 128 L77 135 L62 134 Z" fill="#18181B" />
              </g>
              <path d="M41 76 H69 L66 87 H44 Z" fill="#38BDF8" />
            </>
          )}

          {styleIdx === 2 && (
            <>
              <g className={LEG_L_CLASSES[2]}>
                <path d="M45 83 L47 109 L49 129 L53 129 L53 108 L54 84 Z" fill={skin} />
                <path d="M48 128 L44 135 L54 133 Z" fill="#18181B" />
              </g>
              <g className={LEG_R_CLASSES[2]}>
                <path d="M57 84 L58 109 L61 129 L65 129 L66 108 L65 83 Z" fill={skin} />
                <path d="M61 128 L66 135 L58 133 Z" fill="#18181B" />
              </g>
            </>
          )}

          {styleIdx === 3 && (
            <>
              <g className={LEG_L_CLASSES[3]}>
                <path d="M42 79 C39 95 40 112 43 129 L49 129 C48 112 50 97 54 83 Z" fill="#1E293B" />
                <path d="M43 128 L34 135 L50 133 Z" fill="#09090B" />
              </g>
              <g className={LEG_R_CLASSES[3]}>
                <path d="M68 79 C71 95 70 112 67 129 L61 129 C62 112 60 97 56 83 Z" fill="#0F172A" />
                <path d="M67 128 L76 135 L60 133 Z" fill="#09090B" />
              </g>
              <path d="M41 76 H69 L66 86 H44 Z" fill="#1E293B" />
            </>
          )}
        </svg>

        {/* Layer 2: Upper Body Group (Waist Pivot locking Head + Neck + Collar + Torso + Arms together) */}
        <div className={`pointer-events-none absolute inset-0 ${UPPER_SWAY_CLASSES[styleIdx]}`}>
          <svg
            width="110"
            height="138"
            viewBox="0 0 110 138"
            fill="none"
            aria-hidden="true"
            className="absolute inset-0 overflow-visible"
          >
            {/* Tapered Neck Bridge & Chest Transition tucked behind Avatar Head */}
            <path d="M48 35 L62 35 L63 55 C59 57 51 57 47 55 Z" fill={skin} />
            <ellipse cx="55" cy="49" rx="7.5" ry="3.2" fill="rgba(0,0,0,0.22)" />

            {/* Style 0: Wide Groove Sweater */}
            {styleIdx === 0 && (
              <>
                <g className={ARM_L_CLASSES[0]}>
                  <circle cx="40" cy="56" r="6" fill={dancer.outfitColor} />
                  <path
                    d="M41 52 C30 56 21 53 13 44 L9 48 C18 61 29 63 41 60 Z"
                    fill={dancer.outfitColor}
                  />
                  <circle cx="10.5" cy="45" r="3.4" fill={skin} />
                </g>
                <g className={ARM_R_CLASSES[0]}>
                  <circle cx="70" cy="56" r="6" fill={dancer.outfitColor} />
                  <path
                    d="M69 52 C80 56 89 55 98 47 L101 51 C91 62 80 63 69 60 Z"
                    fill={dancer.outfitColor}
                  />
                  <circle cx="99.5" cy="48.5" r="3.4" fill={skin} />
                </g>
                <path
                  d="M38 51 C44 48 66 48 72 51 L70 81 C63 84 47 84 40 81 Z"
                  fill={dancer.outfitColor}
                />
              </>
            )}

            {/* Style 1: Striped Disco Party Shirt */}
            {styleIdx === 1 && (
              <>
                <g className={ARM_L_CLASSES[1]}>
                  <circle cx="41" cy="54" r="5" fill="#F4F1EA" />
                  <path d="M42 52 L28 65 L23 76 L28 78 L34 67 L45 58 Z" fill={skin} />
                  <path d="M42 51 L33 58 L37 64 L46 57 Z" fill="#F4F1EA" />
                  <circle cx="25" cy="77.5" r="3.2" fill={skin} />
                </g>
                <g className={ARM_R_CLASSES[1]}>
                  <circle cx="69" cy="54" r="5" fill="#F4F1EA" />
                  <path d="M68 52 L84 58 L89 42 L83 40 L79 51 L67 58 Z" fill={skin} />
                  <path d="M68 51 L78 55 L76 62 L66 57 Z" fill="#F4F1EA" />
                  <circle cx="86.5" cy="40" r="3.2" fill={skin} />
                </g>
                <path
                  d="M40 51 C46 48 64 48 70 51 L68 81 C61 84 49 84 42 81 Z"
                  fill="#F4F1EA"
                />
                <path d="M48 50 V82 M55 51 V83 M62 50 V82" stroke={dancer.outfitColor} strokeWidth="2" opacity="0.85" />
              </>
            )}

            {/* Style 2: Flowing Party Dress */}
            {styleIdx === 2 && (
              <>
                <g className={ARM_L_CLASSES[2]}>
                  <circle cx="42" cy="54" r="4.5" fill={skin} />
                  <path d="M42 52 L27 42 L18 32 L22 29 L31 39 L45 51 Z" fill={skin} />
                  <circle cx="19.5" cy="30" r="3" fill={skin} />
                </g>
                <g className={ARM_R_CLASSES[2]}>
                  <circle cx="68" cy="54" r="4.5" fill={skin} />
                  <path d="M68 52 L83 61 L76 74 L71 71 L76 62 L66 57 Z" fill={skin} />
                  <circle cx="73" cy="73" r="3" fill={skin} />
                </g>
                <path d="M45 49 L65 49 L64 56 L46 56 Z" fill={skin} />
                <path
                  d="M43 50 L49 55 L55 51 L61 55 L67 50 L68 65 C74 78 75 91 69 102 L44 97 C41 85 42 74 43 65 Z"
                  fill={dancer.outfitColor}
                />
                <path d="M46 66 Q55 69 64 66" stroke="rgba(255,255,255,0.28)" strokeWidth="2" strokeLinecap="round" />
              </>
            )}

            {/* Style 3: Party Top & Hands-Up Jump */}
            {styleIdx === 3 && (
              <>
                <g className={ARM_L_CLASSES[3]}>
                  <circle cx="41" cy="54" r="5.5" fill={dancer.outfitColor} />
                  <path d="M42 52 L28 38 L21 20 L26 18 L34 35 L46 50 Z" fill={skin} />
                  <path d="M42 51 L34 43 L38 39 L46 48 Z" fill={dancer.outfitColor} />
                  <circle cx="23" cy="18.5" r="3.2" fill={skin} />
                </g>
                <g className={ARM_R_CLASSES[3]}>
                  <circle cx="69" cy="54" r="5.5" fill={dancer.outfitColor} />
                  <path d="M68 52 L82 38 L89 21 L84 19 L76 35 L64 50 Z" fill={skin} />
                  <path d="M68 51 L76 43 L72 39 L64 48 Z" fill={dancer.outfitColor} />
                  <circle cx="87" cy="19.5" r="3.2" fill={skin} />
                </g>
                <path
                  d="M41 50 C48 48 62 48 69 50 L68 81 C61 84 49 84 42 81 Z"
                  fill={dancer.outfitColor}
                />
                <circle cx="49" cy="60" r="1.5" fill="rgba(255,255,255,0.55)" />
                <circle cx="61" cy="60" r="1.5" fill="rgba(255,255,255,0.55)" />
                <circle cx="55" cy="67" r="1.5" fill="rgba(255,255,255,0.55)" />
                <circle cx="49" cy="74" r="1.5" fill="rgba(255,255,255,0.55)" />
                <circle cx="61" cy="74" r="1.5" fill="rgba(255,255,255,0.55)" />
              </>
            )}
          </svg>

          {/* Connected TikTok User Avatar Head seated directly into the Collar inside Upper Body */}
          <div className="animate-head-bob absolute left-1/2 -ml-6 top-[5px] z-10 drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]">
            <ViewerAvatar
              src={dancer.profilePictureUrl}
              name={dancer.nickname}
              size="stage"
              rank={dancer.hasGiftBoost ? 1 : undefined}
            />
            {dancer.hasGiftBoost && (
              <span
                title="ได้รับโบนัสต่อเวลาจากของขวัญ"
                className="absolute -right-1.5 -top-1.5 z-30 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-zinc-950 shadow"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
              </span>
            )}
          </div>

          {/* Foreground Collar Rim overlapping Avatar Base for Seamless Neck-to-Outfit Lock */}
          <svg
            width="110"
            height="138"
            viewBox="0 0 110 138"
            fill="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 overflow-visible"
          >
            {styleIdx === 0 && (
              <>
                <path d="M44 50 Q55 56 66 50 L64 56 Q55 59 46 56 Z" fill={dancer.outfitColor} />
                <path
                  d="M45 50.5 Q55 56 65 50.5"
                  stroke="rgba(255,255,255,0.38)"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </>
            )}
            {styleIdx === 1 && (
              <>
                <path
                  d="M45 49 L52 54 L55 52 L58 54 L65 49 L64 56 L55 57 L46 56 Z"
                  fill="#F4F1EA"
                />
                <path
                  d="M46 49.5 L52.5 54.5 L55 52.5 L57.5 54.5 L64 49.5"
                  stroke={dancer.outfitColor}
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            )}
            {styleIdx === 2 && (
              <>
                <path d="M46 50 Q55 54.5 64 50 L62.5 53.5 Q55 57 47.5 53.5 Z" fill={dancer.outfitColor} />
                <path
                  d="M46.5 50.5 Q55 54.8 63.5 50.5"
                  stroke="rgba(255,255,255,0.35)"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </>
            )}
            {styleIdx === 3 && (
              <>
                <path d="M45 50 Q55 55.5 65 50 L63.5 55.5 Q55 58.5 46.5 55.5 Z" fill={dancer.outfitColor} />
                <path
                  d="M46 50.3 Q55 55.5 64 50.3"
                  stroke="rgba(255,255,255,0.42)"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </>
            )}
          </svg>
        </div>
      </div>

      {/* Beat-Reactive Disco Spotlight Floor Pad */}
      <div
        aria-hidden="true"
        className="relative -mt-1.5 flex items-center justify-center"
      >
        {lightsOn && (
          <div
            className="absolute h-5 w-24 rounded-full blur-sm transition-opacity duration-150"
            style={{
              backgroundColor: dancer.outfitColor,
              opacity: isOnBeat ? 0.52 : 0.22,
            }}
          />
        )}
        <div className="animate-stage-shadow relative h-2.5 w-16 rounded-full bg-black/75 blur-[1px]" />
      </div>
    </div>
  );
}

export function AuditionOverlayStage({
  danceStage,
  rules,
  cleanMode,
  muted,
  onEnsureUnmuted,
  onToggleCleanMode,
  onClearStage,
  onOpenConnector,
}: AuditionOverlayStageProps) {
  const [chromaMode, setChromaMode] = useState<'studio' | 'chroma'>('studio');
  const [lightsOn, setLightsOn] = useState(true);
  const [discoMusicOn, setDiscoMusicOn] = useState(false);
  const [beatTick, setBeatTick] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 300);
    return () => window.clearInterval(timer);
  }, []);

  // Visual 124 BPM beat clock when lights are on (synced with audio beats if music is playing)
  useEffect(() => {
    if (!lightsOn) return;
    if (discoMusicOn) return;
    const beatTimer = window.setInterval(() => {
      setBeatTick((b) => b + 1);
    }, 484); // 124 BPM
    return () => window.clearInterval(beatTimer);
  }, [lightsOn, discoMusicOn]);

  // Stop music if global mute is activated
  useEffect(() => {
    if (muted && discoMusicOn) {
      soundEngine.stopDiscoHouseMusic();
      setDiscoMusicOn(false);
    }
  }, [muted, discoMusicOn]);

  // Clean up Disco House Tech sequencer when leaving Overlay tab
  useEffect(() => {
    return () => {
      soundEngine.stopDiscoHouseMusic();
    };
  }, []);

  const handleToggleDiscoMusic = () => {
    if (discoMusicOn) {
      soundEngine.stopDiscoHouseMusic();
      setDiscoMusicOn(false);
      return;
    }
    if (muted) {
      onEnsureUnmuted();
      soundEngine.setMuted(false);
    }
    soundEngine.startDiscoHouseMusic((beatIdx) => {
      setBeatTick(beatIdx);
    });
    setDiscoMusicOn(true);
  };

  const danceUnitTimeText = formatDanceUnitLabel(rules.danceSecondsPerUnit);
  const activeNotices = danceStage.joinNotices.filter((n) => nowMs - n.timestamp < 25000);
  const showStudioLights = lightsOn && chromaMode === 'studio';
  const beatAccent = beatTick % 4;

  return (
    <div className={cleanMode ? 'fixed inset-0 z-50 flex flex-col' : 'space-y-4'}>
      {/* Overlay Host Controls Toolbar (hidden in Clean Broadcast Mode) */}
      {!cleanMode && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#13161E] px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-base font-semibold text-zinc-100">
              เวทีเต้น Overlay สไตล์ Audition
            </h2>
            <span className="text-xs text-zinc-400">
              ทุก {rules.pointsPerDanceUnit} คะแนน = เต้น {danceUnitTimeText} · Disco House Tech 124 BPM
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Disco House Music Toggle */}
            <button
              type="button"
              onClick={handleToggleDiscoMusic}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                discoMusicOn
                  ? 'bg-rose-500 text-white hover:bg-rose-400'
                  : 'border border-white/15 bg-white/5 text-zinc-200 hover:bg-white/10'
              }`}
            >
              {discoMusicOn ? (
                <>
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ปิดเพลง Disco House
                </>
              ) : (
                <>
                  <Disc3 className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  เปิดเพลง Disco House
                </>
              )}
            </button>

            {/* Lighting Rig Toggle */}
            <button
              type="button"
              onClick={() => setLightsOn((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                lightsOn
                  ? 'border border-amber-400/40 bg-amber-400/15 text-amber-300'
                  : 'border border-white/15 bg-white/5 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
              {lightsOn ? 'แสงสีเวที: เปิด' : 'แสงสีเวที: ปิด'}
            </button>

            {/* Segmented Backdrop Toggle */}
            <div className="flex items-center gap-1 rounded-lg bg-[#0B0D12] p-1 border border-white/10">
              <button
                type="button"
                onClick={() => setChromaMode('studio')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  chromaMode === 'studio'
                    ? 'bg-zinc-800 text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                ฉากสตูดิโอเข้ม
              </button>
              <button
                type="button"
                onClick={() => setChromaMode('chroma')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  chromaMode === 'chroma'
                    ? 'bg-emerald-600 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                ฉากเขียว OBS
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleCleanMode}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-300 transition-colors whitespace-nowrap"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              โหมดจับภาพ OBS
            </button>

            <button
              type="button"
              onClick={() => void onClearStage()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
              ล้างเวที
            </button>
          </div>
        </div>
      )}

      {/* Main Dance Stage Canvas */}
      <section
        aria-label="ฉากเวทีเต้นออดิชั่น"
        style={{
          backgroundColor: chromaMode === 'chroma' ? '#00B140' : '#0B0D12',
        }}
        className={`relative overflow-hidden flex flex-col justify-between ${
          cleanMode
            ? 'flex-1 h-full w-full p-6'
            : 'min-h-[560px] rounded-xl border border-white/10 p-5 sm:p-6'
        }`}
      >
        {/* Disco House Tech Stage Lighting Rig (Studio Mode) */}
        {showStudioLights && (
          <>
            {/* Overhead Mirror Disco Ball */}
            <DiscoMirrorBall />

            {/* Sweeping Volumetric Spotlights */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden z-0"
            >
              {/* Left-side Cyan & Rose Tech Beams */}
              <div
                className="animate-disco-beam-l absolute -top-8 left-[18%] h-[125%] w-44"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(6,182,212,0.34) 0%, rgba(6,182,212,0.08) 55%, transparent 100%)',
                  clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)',
                }}
              />
              <div
                className="animate-disco-beam-r absolute -top-8 left-[34%] h-[125%] w-40"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(244,63,94,0.32) 0%, rgba(244,63,94,0.06) 55%, transparent 100%)',
                  clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)',
                }}
              />
              {/* Right-side Amber & Violet Disco Beams */}
              <div
                className="animate-disco-beam-l absolute -top-8 right-[32%] h-[125%] w-40"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(245,158,11,0.34) 0%, rgba(245,158,11,0.07) 55%, transparent 100%)',
                  clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)',
                }}
              />
              <div
                className="animate-disco-beam-r absolute -top-8 right-[16%] h-[125%] w-44"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(168,85,247,0.3) 0%, rgba(168,85,247,0.06) 55%, transparent 100%)',
                  clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)',
                }}
              />

              {/* Beat-Reactive Ceiling Wash */}
              <div
                className="absolute inset-x-0 top-0 h-56 transition-opacity duration-200"
                style={{
                  opacity: beatAccent % 2 === 0 ? 0.85 : 0.45,
                  background:
                    beatAccent === 0
                      ? 'radial-gradient(ellipse at 50% 0%, rgba(245,158,11,0.22), transparent 70%)'
                      : beatAccent === 1
                        ? 'radial-gradient(ellipse at 50% 0%, rgba(6,182,212,0.22), transparent 70%)'
                        : beatAccent === 2
                          ? 'radial-gradient(ellipse at 50% 0%, rgba(244,63,94,0.22), transparent 70%)'
                          : 'radial-gradient(ellipse at 50% 0%, rgba(168,85,247,0.22), transparent 70%)',
                }}
              />
            </div>

            {/* Tech-House Equalizer Horizon Bars */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-6 bottom-44 z-0 flex items-end justify-between gap-1.5 h-20 opacity-45"
            >
              {Array.from({ length: 24 }).map((_, idx) => (
                <div
                  key={`eq-${idx}`}
                  className="animate-eq-bar flex-1 rounded-t-sm"
                  style={{
                    height: `${34 + ((idx * 17) % 52)}%`,
                    backgroundColor: EQ_BAR_COLORS[idx % EQ_BAR_COLORS.length],
                    animationDelay: `${(idx % 6) * 0.08}s`,
                  }}
                />
              ))}
            </div>
          </>
        )}

        {/* Dance Floor Grid with Beat-Reactive Rim */}
        {chromaMode === 'studio' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-44 border-t transition-colors duration-200"
            style={{
              borderColor: showStudioLights
                ? beatAccent === 0
                  ? 'rgba(245,158,11,0.55)'
                  : beatAccent === 1
                    ? 'rgba(6,182,212,0.55)'
                    : beatAccent === 2
                      ? 'rgba(244,63,94,0.55)'
                      : 'rgba(168,85,247,0.55)'
                : 'rgba(245,158,11,0.2)',
              backgroundImage: showStudioLights
                ? 'linear-gradient(to right, rgba(56,189,248,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(244,63,94,0.12) 1px, transparent 1px)'
                : 'linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)',
              backgroundSize: '48px 36px',
              backgroundColor: 'rgba(13, 16, 24, 0.88)',
            }}
          />
        )}

        {/* Top Compact Gift & Dance-Time Legend + Stage Summary */}
        <div className="relative z-10 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          {/* Compact 5-Gift & Points-to-Dance Guide */}
          <div className="rounded-xl border border-white/15 bg-[#13161E]/90 px-4 py-3 backdrop-blur-md max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-400">
              <Music className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>กติกาขึ้นเวที Disco House</span>
              <span aria-hidden="true" className="text-zinc-600">
                ·
              </span>
              <span className="font-mono text-zinc-100 tabular-nums">
                {rules.pointsPerDanceUnit} คะแนน = เต้น {danceUnitTimeText}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-200">
              {rules.customGifts.map((slot) => (
                <span key={slot.id} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className="text-zinc-300">{slot.name}</span>
                  <span className="font-mono font-semibold text-amber-300 tabular-nums">
                    +{slot.points}
                  </span>
                </span>
              ))}
              <span aria-hidden="true" className="text-zinc-600">
                |
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="text-zinc-300">กดติดตาม</span>
                <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                  +{rules.followPoints}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="text-zinc-300">กดหัวใจ</span>
                <span className="font-mono font-semibold text-rose-400 tabular-nums">
                  +{rules.likePointsPerBatch}
                </span>
              </span>
            </div>
          </div>

          {/* Stage Population & Queue Summary */}
          <div className="flex items-center gap-4 rounded-xl border border-white/15 bg-[#13161E]/90 px-4 py-3 text-xs backdrop-blur-md shrink-0">
            <div className="flex items-center gap-2 text-zinc-200">
              <Users className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span>กำลังเต้น:</span>
              <span className="font-mono font-bold tabular-nums text-zinc-50">
                {danceStage.dancers.length}/{rules.maxDancersOnStage}
              </span>
            </div>
            {danceStage.queueCount > 0 && (
              <>
                <span aria-hidden="true" className="text-zinc-600">
                  ·
                </span>
                <span className="text-amber-300 font-mono tabular-nums">
                  รอคิวขึ้นเวที {danceStage.queueCount} คน
                </span>
              </>
            )}
          </div>
        </div>

        {/* Newly Joined / Chatting Welcome Notices + Point Progress Trackers */}
        {(activeNotices.length > 0 || danceStage.progressList.length > 0) && (
          <div className="relative z-10 mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            {/* Latest Room/Chat Welcome Notice */}
            {activeNotices[0] ? (
              <div className="flex items-center gap-3 rounded-xl border border-amber-400/35 bg-[#13161E]/90 px-3.5 py-2 backdrop-blur-md max-w-md">
                <ViewerAvatar
                  src={activeNotices[0].profilePictureUrl}
                  name={activeNotices[0].nickname}
                  size="sm"
                />
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-amber-300">
                    ยินดีต้อนรับ {activeNotices[0].nickname}
                  </div>
                  <div className="truncate text-xs text-zinc-200">
                    {activeNotices[0].message}
                  </div>
                </div>
              </div>
            ) : (
              <div />
            )}

            {/* Viewers currently collecting points toward next dance minute */}
            {danceStage.progressList.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {danceStage.progressList.slice(0, 4).map((prog) => (
                  <div
                    key={prog.userKey}
                    className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#13161E]/90 px-2.5 py-1.5 text-xs backdrop-blur-md"
                  >
                    <ViewerAvatar
                      src={prog.profilePictureUrl}
                      name={prog.nickname}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="truncate max-w-[95px] font-medium text-zinc-100">
                        {prog.nickname}
                      </div>
                      <div className="font-mono text-[11px] text-amber-300 tabular-nums">
                        {prog.currentPoints}/{prog.requiredPoints} คะแนน
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Center / Lower Stage: 2D Arcade Dancers Floor */}
        <div className="relative z-10 mt-auto pt-8 pb-2">
          {danceStage.dancers.length === 0 ? (
            <div className="mx-auto max-w-md rounded-xl border border-white/10 bg-[#13161E]/85 p-6 text-center backdrop-blur-md">
              <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-rose-500/15 text-rose-400">
                <Heart className="h-5 w-5 fill-rose-500/40" aria-hidden="true" />
              </div>
              <h3 className="font-display text-base font-semibold text-zinc-100">
                เวที Disco House พร้อมแล้ว — รอนักเต้นคนแรก!
              </h3>
              <p className="mt-1 text-xs text-zinc-300">
                ส่งของขวัญ กดหัวใจ หรือกดติดตาม สะสมครบ {rules.pointsPerDanceUnit} คะแนน ออกไปเต้นหน้าเวที {danceUnitTimeText} ทันที
              </p>
              {!cleanMode && (
                <button
                  type="button"
                  onClick={onOpenConnector}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-300 transition-colors"
                >
                  ไปหน้าทดสอบส่ง Event (gift / like / follow)
                </button>
              )}
            </div>
          ) : (
            <div className="relative h-52 w-full">
              {danceStage.dancers.map((dancer, idx) => {
                const dancerBursts = danceStage.heartBursts.filter(
                  (b) => b.userKey === dancer.userKey && nowMs - b.timestamp < 3200
                );
                const roamClass = ROAM_CLASSES[(dancer.slotIndex + idx) % ROAM_CLASSES.length];
                const delaySeconds = ((dancer.slotIndex * 2.1 + idx * 1.4) % 13).toFixed(1);
                const fallbackX = 8 + (((dancer.slotIndex + idx) * 14) % 82);
                return (
                  <div
                    key={dancer.userKey}
                    className="pointer-events-none absolute inset-x-12 bottom-0 top-0"
                    style={{ zIndex: 10 + ((dancer.slotIndex * 3 + idx) % 12) }}
                  >
                    <div
                      className={`flex h-full w-full items-end ${roamClass}`}
                      style={{
                        transform: `translateX(${fallbackX}%)`,
                        animationDelay: `-${delaySeconds}s`,
                      }}
                    >
                      <div className="-ml-[55px]">
                        <ArcadeDancerFigure
                          dancer={dancer}
                          bursts={dancerBursts}
                          beatTick={beatTick}
                          lightsOn={lightsOn}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Clean Broadcast Mode floating quick controls */}
        {cleanMode && (
          <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleDiscoMusic}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-[#0B0D12]/80 px-3 py-2 text-xs font-medium text-zinc-200 opacity-75 hover:opacity-100 backdrop-blur-md transition-opacity"
            >
              {discoMusicOn ? (
                <>
                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                  ปิดเพลง
                </>
              ) : (
                <>
                  <Disc3 className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  เปิดเพลง
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onToggleCleanMode}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-[#0B0D12]/80 px-3 py-2 text-xs font-medium text-zinc-200 opacity-75 hover:opacity-100 backdrop-blur-md transition-opacity"
            >
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              ออกจากโหมดจับภาพ OBS
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
