import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Loader2,
  Pause,
  Play,
  Sparkles,
  Square,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import {
  speakWithElevenLabs,
  stopVoice,
  useVoiceStore,
  type VoiceStatus,
} from '../audio/elevenLabsVoice';
import { soundEngine } from '../audio/soundEngine';
import { GAME_LEVELS } from '../game/levels';
import { useBridgeStore } from '../store/bridgeStore';
import { getActiveTerrainSpec, useGraphicsStore } from '../store/graphicsStore';
import { useNavigationStore } from '../store/navigationStore';
import { useProgressStore, type TrigConceptKey } from '../store/progressStore';
import { useSimulationStore } from '../store/simulationStore';
import { degToRad, suspensionCableTension } from '../utils/trigHelpers';
import { KaTeXMath } from './KaTeXMath';

type GuideTab = 'triangle' | 'circle' | 'forces' | 'cables' | 'quiz';

const TABS: {
  id: GuideTab;
  label: string;
  levelId: string;
  activeGrad: string;
  badgeColor: string;
}[] = [
  {
    id: 'triangle',
    label: 'P · B · H',
    levelId: 'level-1',
    activeGrad: 'from-[#0EA5E9] to-[#06B6D4] border-sky-700',
    badgeColor: '#38BDF8',
  },
  {
    id: 'circle',
    label: 'Circle & Wave',
    levelId: 'level-1',
    activeGrad: 'from-[#6366F1] to-[#A855F7] border-indigo-700',
    badgeColor: '#A78BFA',
  },
  {
    id: 'forces',
    label: 'Force Split',
    levelId: 'level-5',
    activeGrad: 'from-[#F97316] to-[#F59E0B] border-orange-700',
    badgeColor: '#FDBA74',
  },
  {
    id: 'cables',
    label: 'Cables',
    levelId: 'level-8',
    activeGrad: 'from-[#10B981] to-[#14B8A6] border-emerald-700',
    badgeColor: '#6EE7B7',
  },
  {
    id: 'quiz',
    label: 'Quick Quiz',
    levelId: 'level-9',
    activeGrad: 'from-[#EC4899] to-[#F43F5E] border-pink-700',
    badgeColor: '#F472B6',
  },
];

const EXACT_RATIOS: Record<number, { sin: string; cos: string; tan: string }> = {
  30: { sin: '\\tfrac{1}{2}', cos: '\\tfrac{\\sqrt{3}}{2}', tan: '\\tfrac{1}{\\sqrt{3}}' },
  45: { sin: '\\tfrac{1}{\\sqrt{2}}', cos: '\\tfrac{1}{\\sqrt{2}}', tan: '1' },
  60: { sin: '\\tfrac{\\sqrt{3}}{2}', cos: '\\tfrac{1}{2}', tan: '\\sqrt{3}' },
};

interface QuizItem {
  id: string;
  concept: TrigConceptKey;
  question: string;
  latex: string;
  choices: string[];
  correctIdx: number;
  explanationSpoken: string;
  explanationLatex: string;
}

const QUIZ_ITEMS: QuizItem[] = [
  {
    id: 'q1',
    concept: 'sin',
    question: 'A bridge rafter has length H = 10 m and leans at 30°. What is its height P?',
    latex: 'P = 10 \\times \\sin(30^\\circ)',
    choices: ['5 m', '8.66 m', '10 m'],
    correctIdx: 0,
    explanationSpoken:
      'Since sine of 30 degrees is exactly one half, multiplying 10 meters by 0.5 gives a height P of 5 meters!',
    explanationLatex: 'P = 10 \\times \\tfrac{1}{2} = 5\\text{ m}',
  },
  {
    id: 'q2',
    concept: 'tan',
    question: 'If a bridge peak has Base B = 6 m and angle 45°, what is its height P?',
    latex: 'P = 6 \\times \\tan(45^\\circ)',
    choices: ['3 m', '6 m', '12 m'],
    correctIdx: 1,
    explanationSpoken:
      'Tangent of 45 degrees equals 1! Because tan theta is P divided by B, P equals B, which is 6 meters.',
    explanationLatex: '\\tan 45^\\circ = 1 \\Rightarrow P = B = 6\\text{ m}',
  },
  {
    id: 'q3',
    concept: 'cos',
    question: 'A 12 m steel beam stands at 60° from the road. How much horizontal Base B does it span?',
    latex: 'B = 12 \\times \\cos(60^\\circ)',
    choices: ['6 m', '10.4 m', '12 m'],
    correctIdx: 0,
    explanationSpoken:
      'Cosine of 60 degrees is one half! So the horizontal base reach B is 12 times 0.5, which is 6 meters.',
    explanationLatex: 'B = 12 \\times \\tfrac{1}{2} = 6\\text{ m}',
  },
  {
    id: 'q4',
    concept: 'forces',
    question: 'Which bridge angle makes vertical lifting force F·sin θ strongest?',
    latex: 'F_y = F\\sin\\theta',
    choices: ['15° (Flat)', '30° (Low)', '60° (Steep)'],
    correctIdx: 2,
    explanationSpoken:
      'Sine grows larger as the angle climbs toward 90 degrees! So 60 degrees lifts much more vertical weight without overloading the beam.',
    explanationLatex: '\\sin 60^\\circ \\approx 0.87 > \\sin 30^\\circ = 0.50',
  },
  {
    id: 'q5',
    concept: 'radians',
    question: 'In Class 11–12 radian mode, what angle in degrees equals π / 2 radians?',
    latex: '\\theta = \\frac{\\pi}{2}\\text{ rad}',
    choices: ['45°', '90°', '180°'],
    correctIdx: 1,
    explanationSpoken:
      'Remember pi radians equals 180 degrees. Half of pi, or pi over 2, is 90 degrees—right at the center peak of a sine arch!',
    explanationLatex: '\\frac{\\pi}{2} \\times \\frac{180^\\circ}{\\pi} = 90^\\circ',
  },
];

export function TrigGuideModal() {
  const activeView = useNavigationStore((s) => s.activeView);
  const setActiveView = useNavigationStore((s) => s.setActiveView);

  const startLevel = useBridgeStore((s) => s.startLevel);
  const setWorldId = useGraphicsStore((s) => s.setWorldId);
  const setPreviewGapWidth = useGraphicsStore((s) => s.setPreviewGapWidth);
  const setPreviewRightOffsetY = useGraphicsStore((s) => s.setPreviewRightOffsetY);
  const setCameraMode = useGraphicsStore((s) => s.setCameraMode);
  const setVehicleType = useSimulationStore((s) => s.setVehicleType);

  const conceptMastery = useProgressStore((s) => s.conceptMastery);
  const recordConceptPractice = useProgressStore((s) => s.recordConceptPractice);

  const [tab, setTab] = useState<GuideTab>('triangle');
  const [angleDeg, setAngleDeg] = useState(30);
  const [anglePlaying, setAnglePlaying] = useState(false);
  const angleDirRef = useRef<1 | -1>(1);
  const [beamLen, setBeamLen] = useState(10);

  // Unit circle & wave explorer state
  const [waveDeg, setWaveDeg] = useState(90);
  const [wavePlaying, setWavePlaying] = useState(false);

  // Quiz state
  const [quizIdx, setQuizIdx] = useState(0);
  const [chosenQuizOpt, setChosenQuizOpt] = useState<number | null>(null);

  // ElevenLabs Natasha voice state synced with global store
  const voiceId = useVoiceStore((s) => s.voiceId);
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>('idle');
  const [voiceDetail, setVoiceDetail] = useState<string>('');
  const [autoSpeak, setAutoSpeak] = useState(false);

  // Stop voice and sweep timers if user closes Trig Lab
  useEffect(() => {
    if (activeView !== 'guide') {
      stopVoice();
      setVoiceStatus('idle');
      setWavePlaying(false);
      setAnglePlaying(false);
    }
  }, [activeView]);

  // Smooth live "Animate θ" sweep on Triangle / Forces / Cables tabs
  useEffect(() => {
    if (
      !anglePlaying ||
      activeView !== 'guide' ||
      (tab !== 'triangle' && tab !== 'forces' && tab !== 'cables')
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setAngleDeg((prev) => {
        const next = prev + angleDirRef.current * 2;
        if (next >= 75) {
          angleDirRef.current = -1;
          return 75;
        }
        if (next <= 15) {
          angleDirRef.current = 1;
          return 15;
        }
        return next;
      });
    }, 55);
    return () => window.clearInterval(timer);
  }, [anglePlaying, tab, activeView]);

  // Animate Unit Circle -> Sine Wave trace
  useEffect(() => {
    if (!wavePlaying || tab !== 'circle' || activeView !== 'guide') return;
    const timer = window.setInterval(() => {
      setWaveDeg((prev) => (prev >= 180 ? 0 : prev + 3));
    }, 45);
    return () => window.clearInterval(timer);
  }, [wavePlaying, tab, activeView]);

  const currentScript = useMemo(() => {
    const rad = degToRad(angleDeg);
    const perpP = (beamLen * Math.sin(rad)).toFixed(1);
    const baseB = (beamLen * Math.cos(rad)).toFixed(1);

    if (tab === 'triangle') {
      return `Look at this ${angleDeg} degree right triangle with beam length ${beamLen} meters. Perpendicular height P equals H times sine ${angleDeg} degrees, which is ${perpP} meters. Base B equals H times cosine ${angleDeg} degrees, which is ${baseB} meters. Remember Pandit Badri Prasad, Har Har Bole: sine is P over H, cosine is B over H, and tangent is P over B!`;
    }
    if (tab === 'circle') {
      const h = (Math.sin(degToRad(waveDeg)) * 4).toFixed(1);
      return `Watch how the Unit Circle draws a sine arch bridge! At ${waveDeg} degrees around the circle, the vertical height on the bridge curve is ${h} meters. At 0 and 180 degrees the arch touches both cliffs, and at 90 degrees it reaches the top peak!`;
    }
    if (tab === 'forces') {
      const fy = (100 * Math.sin(rad)).toFixed(0);
      const fx = (100 * Math.cos(rad)).toFixed(0);
      return `When a 100 kilonewton force pushes along a ${angleDeg} degree beam, trigonometry splits it into two parts: ${fy} kilonewtons lifting vertically with sine, and ${fx} kilonewtons pushing sideways with cosine. Avoid flat angles below 20 degrees or your beams can snap!`;
    }
    if (tab === 'cables') {
      const tVal = suspensionCableTension(100, angleDeg).toFixed(1);
      return `For cable-stayed bridges, cable tension equals weight divided by 2 times sine theta. At ${angleDeg} degrees, each cable holds ${tVal} kilonewtons. Taller pylons make the angle steeper and keep cable tension safe!`;
    }
    const q = QUIZ_ITEMS[quizIdx];
    return chosenQuizOpt !== null ? q.explanationSpoken : q.question;
  }, [tab, angleDeg, beamLen, waveDeg, quizIdx, chosenQuizOpt]);

  useEffect(() => {
    if (autoSpeak && activeView === 'guide') {
      void speakWithElevenLabs(currentScript, voiceId, {
        onStatusChange: (status, detail) => {
          setVoiceStatus(status);
          setVoiceDetail(detail ?? '');
        },
      });
    }
  }, [tab, autoSpeak, activeView]);

  const isOpen = activeView === 'guide';
  const rad = degToRad(angleDeg);
  const baseB = beamLen * Math.cos(rad);
  const perpP = beamLen * Math.sin(rad);
  const cableT = suspensionCableTension(100, angleDeg);
  const exact = EXACT_RATIOS[angleDeg];

  const originX = 56;
  const originY = 178;
  const scalePx = 18;
  const tipX = originX + baseB * scalePx;
  const tipY = originY - perpP * scalePx;

  const activeTabMeta = TABS.find((t) => t.id === tab)!;
  const targetLevel =
    GAME_LEVELS.find((l) => l.id === activeTabMeta.levelId) ?? GAME_LEVELS[1];

  const handleSpeak = (textOverride?: string) => {
    if (voiceStatus === 'speaking' || voiceStatus === 'loading' || voiceStatus === 'fallback') {
      stopVoice();
      setVoiceStatus('idle');
      return;
    }
    void speakWithElevenLabs(textOverride ?? currentScript, voiceId, {
      onStatusChange: (status, detail) => {
        setVoiceStatus(status);
        setVoiceDetail(detail ?? '');
      },
    });
  };

  const tryInLab = () => {
    stopVoice();
    setWorldId(targetLevel.worldId);
    setPreviewGapWidth(targetLevel.gapWidth);
    setPreviewRightOffsetY(targetLevel.rightOffsetY);
    setVehicleType(targetLevel.vehicleType);
    const spec = getActiveTerrainSpec(
      targetLevel.gapWidth,
      targetLevel.rightOffsetY,
      targetLevel.worldId
    );
    startLevel(targetLevel, spec);
    setCameraMode('build');
    setActiveView('build');
  };

  const currentQuiz = QUIZ_ITEMS[quizIdx];

  const answerQuiz = (optIdx: number) => {
    if (chosenQuizOpt !== null) return;
    setChosenQuizOpt(optIdx);
    const isCorrect = optIdx === currentQuiz.correctIdx;
    recordConceptPractice(currentQuiz.concept, isCorrect);
    if (autoSpeak) {
      handleSpeak(currentQuiz.explanationSpoken);
    }
  };

  // Circle + Sine Wave coordinates
  const circleCx = 72;
  const circleCy = 108;
  const circleR = 46;
  const waveRad = degToRad(waveDeg);
  const circlePx = circleCx + circleR * Math.cos(waveRad);
  const circlePy = circleCy - circleR * Math.sin(waveRad);

  const waveStartX = 148;
  const waveWidth = 170;
  const wavePointX = waveStartX + (waveDeg / 180) * waveWidth;
  const wavePointY = circleCy - circleR * Math.sin(waveRad);

  const sineWavePath = Array.from({ length: 37 })
    .map((_, i) => {
      const deg = i * 5;
      const x = waveStartX + (deg / 180) * waveWidth;
      const y = circleCy - circleR * Math.sin(degToRad(deg));
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const activeVoiceName = 'Natasha';
  const isBusyVoice =
    voiceStatus === 'loading' || voiceStatus === 'speaking' || voiceStatus === 'fallback';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 14 }}
            transition={{ type: 'spring', stiffness: 390, damping: 26, mass: 0.85 }}
            className="playful-card max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl border-2 border-[#38BDF8]/35 p-5 text-[#F4F1EA] sm:p-6"
          >
            {/* Header */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-[#38BDF8] via-[#8B5CF6] to-[#EC4899] text-white shadow-md">
                  <Sparkles className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="bg-gradient-to-r from-[#FDE047] via-[#F472B6] to-[#38BDF8] bg-clip-text text-xl font-black tracking-tight text-transparent">
                    Colorful Trig Lab
                  </h2>
                  <p className="text-xs font-medium text-stone-300">
                    Play with Angles, Triangles, Forces & Waves
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopVoice();
                  setActiveView('build');
                }}
                className="rounded-full bg-white/10 p-2 text-stone-300 transition hover:bg-white/20 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Single Locked Natasha Voice Teacher Bar */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-pink-400/40 bg-gradient-to-r from-pink-500/20 via-purple-500/15 to-amber-500/20 px-3.5 py-2.5">
              <div className="flex items-center gap-2.5">
                <motion.button
                  whileHover={{ scale: 1.06, y: -1 }}
                  whileTap={{ scale: 0.94 }}
                  type="button"
                  onClick={() => {
                    soundEngine.playPop(640);
                    handleSpeak();
                  }}
                  className={`candy-btn flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-extrabold transition ${
                    isBusyVoice
                      ? 'border-rose-800 bg-[#F43F5E] text-white'
                      : 'border-pink-700 bg-gradient-to-r from-[#EC4899] via-[#F59E0B] to-[#EC4899] text-white shadow-md'
                  }`}
                >
                  {voiceStatus === 'loading' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : isBusyVoice ? (
                    <Square className="h-3 w-3 fill-current" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {voiceStatus === 'loading'
                      ? 'Speaking...'
                      : isBusyVoice
                        ? `Stop ${activeVoiceName}`
                        : `Ask ${activeVoiceName} to Explain`}
                  </span>
                </motion.button>

                {isBusyVoice && (
                  <div className="flex h-4 items-end gap-0.5">
                    {[0.5, 1, 0.7, 0.9, 0.6].map((h, idx) => (
                      <motion.span
                        key={idx}
                        animate={{ scaleY: [0.35, h, 0.35] }}
                        transition={{
                          repeat: Infinity,
                          duration: 0.55,
                          delay: idx * 0.09,
                        }}
                        className="h-3.5 w-1 origin-bottom rounded-full bg-[#F472B6]"
                      />
                    ))}
                  </div>
                )}

                <span className="text-[11px] font-semibold text-pink-100">
                  {voiceDetail || 'Natasha · Calm Indian Teacher'}
                </span>
              </div>

              <div className="flex items-center gap-2.5 text-xs">
                <span className="rounded-full border border-pink-400/35 bg-black/30 px-2.5 py-1 text-[10px] font-bold text-[#FDE047]">
                  Voice: Natasha
                </span>

                <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-stone-200">
                  <input
                    type="checkbox"
                    checked={autoSpeak}
                    onChange={(e) => setAutoSpeak(e.target.checked)}
                    className="accent-[#EC4899]"
                  />
                  Auto-Voice
                </label>
              </div>
            </div>

            {/* 5 Vibrant Candy Interactive Tabs */}
            <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl bg-black/35 p-1.5 sm:grid-cols-5">
              {TABS.map((t) => {
                const active = tab === t.id;
                return (
                  <motion.button
                    key={t.id}
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.95 }}
                    type="button"
                    onClick={() => {
                      soundEngine.playPop(590);
                      setTab(t.id);
                    }}
                    className={`rounded-xl border py-2 text-[11px] font-extrabold transition ${
                      active
                        ? `candy-btn bg-gradient-to-r ${t.activeGrad} text-white shadow-lg`
                        : 'border-transparent text-stone-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </motion.button>
                );
              })}
            </div>

        {/* Body Content */}
        {tab === 'circle' ? (
          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-[#0D1014] p-3">
              <svg viewBox="0 0 340 210" className="h-52 w-full">
                <defs>
                  <pattern id="circle-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path
                      d="M 20 0 L 0 0 0 20"
                      fill="none"
                      stroke="rgba(255,255,255,0.05)"
                      strokeWidth="1"
                    />
                  </pattern>
                </defs>
                <rect width="340" height="210" fill="url(#circle-grid)" rx="12" />

                {/* Unit Circle & Filled Wedge */}
                <path
                  d={`M ${circleCx} ${circleCy} L ${circleCx + 24} ${circleCy} A 24 24 0 0 0 ${
                    circleCx + 24 * Math.cos(waveRad)
                  } ${circleCy - 24 * Math.sin(waveRad)} Z`}
                  fill="rgba(251, 191, 36, 0.25)"
                />
                <circle
                  cx={circleCx}
                  cy={circleCy}
                  r={circleR}
                  fill="rgba(99, 102, 241, 0.08)"
                  stroke="#64748B"
                  strokeWidth="1.75"
                />
                <line
                  x1={circleCx - circleR - 8}
                  y1={circleCy}
                  x2={waveStartX + waveWidth + 10}
                  y2={circleCy}
                  stroke="#475569"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                <line
                  x1={circleCx}
                  y1={circleCy}
                  x2={circlePx}
                  y2={circlePy}
                  stroke="#D99B26"
                  strokeWidth="2.5"
                />
                {/* Height projection on circle */}
                <line
                  x1={circlePx}
                  y1={circleCy}
                  x2={circlePx}
                  y2={circlePy}
                  stroke="#E07B39"
                  strokeWidth="2.5"
                />
                {/* Horizontal sync connector from circle to sine bridge wave */}
                <line
                  x1={circlePx}
                  y1={circlePy}
                  x2={wavePointX}
                  y2={wavePointY}
                  stroke="#2E9E78"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
                {/* Sine arch curve */}
                <path d={sineWavePath} fill="none" stroke="#3B7DD8" strokeWidth="3" />
                <circle cx={circlePx} cy={circlePy} r="4.5" fill="#D99B26" />
                <circle cx={wavePointX} cy={wavePointY} r="5" fill="#6EE7B7" />

                <text x={circleCx} y="190" fill="#94A3B8" fontSize="10" textAnchor="middle">
                  Unit Circle (θ = {waveDeg}°)
                </text>
                <text
                  x={waveStartX + waveWidth * 0.5}
                  y="190"
                  fill="#60A5FA"
                  fontSize="10"
                  textAnchor="middle"
                >
                  Bridge Arch y = A·sin(θ)
                </text>
              </svg>

              <div className="mt-2 flex items-center gap-3 border-t border-white/10 pt-2.5">
                <button
                  type="button"
                  onClick={() => setWavePlaying(!wavePlaying)}
                  className="candy-btn flex items-center gap-1 rounded-xl border border-indigo-700 bg-gradient-to-r from-[#6366F1] to-[#A855F7] px-3 py-1.5 text-xs font-extrabold text-white shadow"
                >
                  {wavePlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{wavePlaying ? 'Pause' : 'Animate'}</span>
                </button>
                <input
                  type="range"
                  min={0}
                  max={180}
                  step={5}
                  value={waveDeg}
                  onChange={(e) => {
                    setWavePlaying(false);
                    setWaveDeg(Number(e.target.value));
                  }}
                  className="h-1.5 flex-1 cursor-pointer accent-[#D99B26]"
                />
                <span className="w-10 text-right font-mono text-xs font-bold text-[#D99B26]">
                  {waveDeg}°
                </span>
              </div>
            </div>

            <div className="flex flex-col justify-between space-y-3">
              <div className="space-y-2.5">
                <div className="rounded-xl bg-black/35 p-3">
                  <div className="mb-1 text-[11px] font-semibold text-[#D99B26]">
                    Sine Arch Curve
                  </div>
                  <KaTeXMath
                    latex={`y = 4\\sin(${waveDeg}^\\circ) = ${(4 * Math.sin(waveRad)).toFixed(2)}\\text{ m}`}
                  />
                </div>
                <div className="rounded-xl bg-black/35 p-3">
                  <div className="mb-1 text-[11px] font-semibold text-[#2E9E78]">
                    Radians
                  </div>
                  <KaTeXMath
                    latex={`${waveDeg}^\\circ = ${((waveDeg / 180) * Math.PI).toFixed(2)}\\text{ rad}`}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={tryInLab}
                className="candy-btn flex w-full items-center justify-center gap-2 rounded-2xl border border-indigo-700 bg-gradient-to-r from-[#6366F1] via-[#A855F7] to-[#EC4899] py-3 text-xs font-extrabold text-white shadow-lg"
              >
                <span>Try Level {targetLevel.number}: {targetLevel.title}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : tab === 'quiz' ? (
          <div className="grid gap-5 md:grid-cols-2">
            {/* Practice Question Card */}
            <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0D1014] p-4">
              <div>
                <div className="mb-2 flex items-center justify-between text-[11px]">
                  <span className="font-bold uppercase tracking-wider text-[#D99B26]">
                    Question {quizIdx + 1} / {QUIZ_ITEMS.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSpeak(currentQuiz.question)}
                    className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-stone-200 hover:bg-white/20"
                  >
                    <Volume2 className="h-3 w-3 text-[#D99B26]" />
                    <span>Read</span>
                  </button>
                </div>

                <p className="text-sm font-medium text-[#F4F1EA]">{currentQuiz.question}</p>

                <div className="my-3 rounded-xl bg-black/45 p-2.5 text-center">
                  <KaTeXMath latex={currentQuiz.latex} />
                </div>

                <div className="space-y-2">
                  {currentQuiz.choices.map((choice, idx) => {
                    const answered = chosenQuizOpt !== null;
                    const isRight = idx === currentQuiz.correctIdx;
                    const isPicked = idx === chosenQuizOpt;
                    return (
                      <motion.button
                        key={choice}
                        whileHover={answered ? undefined : { scale: 1.02, x: 2 }}
                        whileTap={answered ? undefined : { scale: 0.98 }}
                        type="button"
                        disabled={answered}
                        onClick={() => answerQuiz(idx)}
                        className={`candy-btn flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                          !answered
                            ? 'border-sky-400/30 bg-sky-500/12 text-sky-50 hover:border-pink-400 hover:bg-pink-500/20'
                            : isRight
                              ? 'border-emerald-400 bg-emerald-500/25 text-[#A7F3D0]'
                              : isPicked
                                ? 'border-rose-400 bg-rose-500/25 text-[#FECDD3]'
                                : 'border-white/5 bg-black/20 text-stone-500'
                        }`}
                      >
                        <span>{choice}</span>
                        {answered && isRight && <CheckCircle2 className="h-4 w-4 text-[#34D399]" />}
                        {answered && isPicked && !isRight && (
                          <XCircle className="h-4 w-4 text-[#FB7185]" />
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {chosenQuizOpt !== null && (
                <div className="mt-3 space-y-2 border-t border-white/10 pt-3">
                  <div className="rounded-xl bg-black/45 p-2 text-center">
                    <KaTeXMath latex={currentQuiz.explanationLatex} className="text-xs text-[#6EE7B7]" />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleSpeak(currentQuiz.explanationSpoken)}
                      className="flex items-center gap-1 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/20"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-[#D99B26]" />
                      <span>Hear Why</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setChosenQuizOpt(null);
                        setQuizIdx((prev) => (prev + 1) % QUIZ_ITEMS.length);
                      }}
                      className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#F4F1EA] py-2 text-xs font-bold text-[#14171C] hover:bg-white"
                    >
                      <span>Next Question</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Concept Mastery Dashboard */}
            <div className="flex flex-col justify-between space-y-3">
              <div className="rounded-2xl bg-black/35 p-4">
                <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-300">
                  <Award className="h-4 w-4 text-[#D99B26]" />
                  <span>Your Trig Mastery</span>
                </div>
                <div className="space-y-2.5">
                  {(
                    [
                      { key: 'sin', label: 'Sine (P / H)', color: '#E07B39' },
                      { key: 'cos', label: 'Cosine (B / H)', color: '#2E9E78' },
                      { key: 'tan', label: 'Tangent (P / B)', color: '#D99B26' },
                      { key: 'forces', label: 'Force Components', color: '#3B7DD8' },
                      { key: 'radians', label: 'Radian Measure', color: '#A78BFA' },
                    ] as const
                  ).map((row) => {
                    const pct = conceptMastery[row.key] ?? 0;
                    return (
                      <div key={row.key}>
                        <div className="mb-1 flex justify-between text-[11px]">
                          <span className="text-stone-300">{row.label}</span>
                          <span className="font-mono font-semibold text-stone-200">{pct}%</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${pct}%`, backgroundColor: row.color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={tryInLab}
                className="candy-btn flex w-full items-center justify-center gap-2 rounded-2xl border border-pink-700 bg-gradient-to-r from-[#EC4899] to-[#F43F5E] py-3 text-xs font-extrabold text-white shadow-lg"
              >
                <span>Play {targetLevel.tierLabel}: {targetLevel.title}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            <div className="flex flex-col justify-between rounded-2xl border border-white/15 bg-[#0E1320] p-3 shadow-inner">
              <svg viewBox="0 0 340 210" className="h-48 w-full">
                <defs>
                  <pattern id="trig-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path
                      d="M 20 0 L 0 0 0 20"
                      fill="none"
                      stroke="rgba(148,163,184,0.09)"
                      strokeWidth="1"
                    />
                  </pattern>
                  <linearGradient id="tri-fill" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#F472B6" stopOpacity="0.18" />
                  </linearGradient>
                </defs>
                <rect width="340" height="210" fill="url(#trig-grid)" rx="12" />

                {/* Filled colorful right triangle area */}
                <polygon
                  points={`${originX},${originY} ${tipX},${originY} ${tipX},${tipY}`}
                  fill="url(#tri-fill)"
                />
                {/* Filled sunny angle wedge sector */}
                <path
                  d={`M ${originX} ${originY} L ${originX + 34} ${originY} A 34 34 0 0 0 ${
                    originX + 34 * Math.cos(rad)
                  } ${originY - 34 * Math.sin(rad)} Z`}
                  fill="rgba(251, 191, 36, 0.28)"
                />

                {/* Cable tower guide on cables tab */}
                {tab === 'cables' && (
                  <>
                    <line
                      x1={originX - 8}
                      y1={originY}
                      x2={tipX + 18}
                      y2={originY}
                      stroke="#64748B"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                    <line
                      x1={tipX}
                      y1={originY + 8}
                      x2={tipX}
                      y2={tipY - 12}
                      stroke="#CBD5E1"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                  </>
                )}

                <line
                  x1={originX}
                  y1={originY}
                  x2={tipX}
                  y2={originY}
                  stroke="#34D399"
                  strokeWidth="3.5"
                  strokeDasharray="6 4"
                />
                <line
                  x1={tipX}
                  y1={originY}
                  x2={tipX}
                  y2={tipY}
                  stroke="#FB923C"
                  strokeWidth="3.5"
                  strokeDasharray="6 4"
                />
                <line
                  x1={originX}
                  y1={originY}
                  x2={tipX}
                  y2={tipY}
                  stroke={
                    tab === 'cables'
                      ? cableT > 130
                        ? '#F43F5E'
                        : cableT > 80
                          ? '#FBBF24'
                          : '#2DD4BF'
                      : '#38BDF8'
                  }
                  strokeWidth="5.5"
                  strokeLinecap="round"
                />
                {/* Force vector arrows on forces tab */}
                {tab === 'forces' && (
                  <>
                    <line
                      x1={tipX}
                      y1={originY}
                      x2={tipX}
                      y2={tipY - 14}
                      stroke="#FBBF24"
                      strokeWidth="2.5"
                    />
                    <circle cx={tipX} cy={tipY - 14} r="3.5" fill="#FBBF24" />
                  </>
                )}
                <rect
                  x={tipX - 10}
                  y={originY - 10}
                  width="10"
                  height="10"
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth="1.5"
                />
                <path
                  d={`M ${originX + 34} ${originY} A 34 34 0 0 0 ${
                    originX + 34 * Math.cos(rad)
                  } ${originY - 34 * Math.sin(rad)}`}
                  fill="none"
                  stroke="#FBBF24"
                  strokeWidth="2.75"
                />
                <circle cx={originX} cy={originY} r="5.5" fill="#FBBF24" />
                <circle cx={tipX} cy={tipY} r="5.5" fill="#F4F1EA" />

                <text
                  x={(originX + tipX) * 0.5}
                  y={originY + 18}
                  fill="#2E9E78"
                  fontSize="11"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  B = {baseB.toFixed(1)}m
                </text>
                <text
                  x={tipX + 10}
                  y={(originY + tipY) * 0.5}
                  fill="#E07B39"
                  fontSize="11"
                  fontFamily="monospace"
                >
                  P = {perpP.toFixed(1)}m
                </text>
                <text
                  x={originX + 46}
                  y={originY - 10}
                  fill="#D99B26"
                  fontSize="12"
                  fontWeight="bold"
                  fontFamily="monospace"
                >
                  {angleDeg}°
                </text>
              </svg>

              <div className="mt-2 space-y-2 border-t border-white/10 pt-2.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAnglePlaying(!anglePlaying)}
                      className="candy-btn flex items-center gap-1 rounded-lg border border-amber-700 bg-gradient-to-r from-[#F59E0B] to-[#EC4899] px-2.5 py-1 text-[10px] font-extrabold text-white shadow"
                    >
                      {anglePlaying ? (
                        <Pause className="h-3 w-3" />
                      ) : (
                        <Play className="h-3 w-3 fill-current" />
                      )}
                      <span>{anglePlaying ? 'Pause' : 'Animate θ'}</span>
                    </button>
                    <span className="font-mono text-[11px] font-bold text-[#FDE047]">
                      θ = {angleDeg}°
                    </span>
                  </div>
                  <div className="flex gap-1">
                    {[30, 45, 60].map((a) => (
                      <button
                        key={a}
                        type="button"
                        onClick={() => {
                          setAnglePlaying(false);
                          setAngleDeg(a);
                        }}
                        className={`rounded-lg px-2 py-0.5 font-mono text-[10px] font-extrabold transition ${
                          angleDeg === a
                            ? 'bg-gradient-to-r from-[#38BDF8] to-[#06B6D4] text-white shadow'
                            : 'bg-white/10 text-stone-300 hover:bg-white/20'
                        }`}
                      >
                        {a}°
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="range"
                  min={15}
                  max={75}
                  step={5}
                  value={angleDeg}
                  onChange={(e) => {
                    setAnglePlaying(false);
                    setAngleDeg(Number(e.target.value));
                  }}
                  className="h-1.5 w-full cursor-pointer accent-[#FBBF24]"
                />
                <div>
                  <div className="mb-0.5 flex justify-between font-mono text-[11px]">
                    <span className="text-stone-400">Beam Hypotenuse (H)</span>
                    <span className="font-bold text-[#60A5FA]">{beamLen} m</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={13}
                    step={0.5}
                    value={beamLen}
                    onChange={(e) => setBeamLen(Number(e.target.value))}
                    className="h-1.5 w-full cursor-pointer accent-[#3B7DD8]"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between space-y-3">
              {tab === 'triangle' && (
                <div className="space-y-2">
                  <div className="rounded-xl border border-[#E07B39]/30 bg-[#E07B39]/10 p-2.5">
                    <div className="mb-0.5 flex items-center justify-between text-[11px] font-bold text-[#FDBA74]">
                      <span>Height P (Goes UP ↑)</span>
                      <span className="font-mono text-[10px]">sin = Height ÷ Beam</span>
                    </div>
                    <KaTeXMath
                      latex={`\\sin(${angleDeg}^\\circ) = ${exact ? `${exact.sin} = ` : ''}\\frac{${perpP.toFixed(1)}}{${beamLen}} = ${Math.sin(rad).toFixed(2)}`}
                    />
                  </div>
                  <div className="rounded-xl border border-[#2E9E78]/30 bg-[#2E9E78]/10 p-2.5">
                    <div className="mb-0.5 flex items-center justify-between text-[11px] font-bold text-[#6EE7B7]">
                      <span>Base B (Goes ACROSS →)</span>
                      <span className="font-mono text-[10px]">cos = Across ÷ Beam</span>
                    </div>
                    <KaTeXMath
                      latex={`\\cos(${angleDeg}^\\circ) = ${exact ? `${exact.cos} = ` : ''}\\frac{${baseB.toFixed(1)}}{${beamLen}} = ${Math.cos(rad).toFixed(2)}`}
                    />
                  </div>
                  <div className="rounded-xl border border-[#D99B26]/30 bg-[#D99B26]/10 p-2.5">
                    <div className="mb-0.5 flex items-center justify-between text-[11px] font-bold text-[#FCD34D]">
                      <span>Steepness tan θ</span>
                      <span className="font-mono text-[10px]">tan = Height ÷ Across</span>
                    </div>
                    <KaTeXMath
                      latex={`\\tan(${angleDeg}^\\circ) = ${exact ? `${exact.tan} = ` : ''}${Math.tan(rad).toFixed(2)}`}
                    />
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 font-mono text-[11px] text-stone-200">
                    Reach: <span className="text-[#6EE7B7]">{baseB.toFixed(1)}m</span> across ·{' '}
                    <span className="text-[#FDBA74]">{perpP.toFixed(1)}m</span> up
                  </div>
                </div>
              )}

              {tab === 'forces' && (
                <div className="space-y-2.5">
                  <div className="rounded-xl border border-[#E07B39]/30 bg-[#E07B39]/10 p-3">
                    <div className="mb-1 text-[11px] font-bold text-[#FDBA74]">
                      UP Lift Force (Holds Truck Weight!)
                    </div>
                    <KaTeXMath
                      latex={`F_y = F\\sin(${angleDeg}^\\circ) = ${(100 * Math.sin(rad)).toFixed(1)}\\text{ kN}`}
                    />
                  </div>
                  <div className="rounded-xl border border-[#2E9E78]/30 bg-[#2E9E78]/10 p-3">
                    <div className="mb-1 text-[11px] font-bold text-[#6EE7B7]">
                      SIDE Push Force (Squeezes Cliffs)
                    </div>
                    <KaTeXMath
                      latex={`F_x = F\\cos(${angleDeg}^\\circ) = ${(100 * Math.cos(rad)).toFixed(1)}\\text{ kN}`}
                    />
                  </div>
                  <div
                    className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                      angleDeg < 25
                        ? 'bg-[#E05A47]/20 text-[#FCA5A5]'
                        : 'bg-[#2E9E78]/20 text-[#6EE7B7]'
                    }`}
                  >
                    {angleDeg < 25 ? 'Too flat (<25°) — high overload risk' : 'Strong angle — safe vertical lift'}
                  </div>
                </div>
              )}

              {tab === 'cables' && (
                <div className="space-y-2.5">
                  <div className="rounded-xl border border-[#2E9E78]/30 bg-[#2E9E78]/10 p-3">
                    <div className="mb-1 text-[11px] font-bold text-[#6EE7B7]">
                      Cable Pull Force (100 kN Deck)
                    </div>
                    <KaTeXMath
                      latex={`T = \\frac{W}{2\\sin(${angleDeg}^\\circ)} = ${cableT.toFixed(1)}\\text{ kN}`}
                    />
                  </div>
                  {/* Visual Cable Strain Meter */}
                  <div className="rounded-xl bg-black/35 p-3">
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="text-stone-400">Cable Strain</span>
                      <span className="font-mono font-bold text-[#FCD34D]">
                        {cableT > 130 ? 'High!' : cableT > 80 ? 'Medium' : 'Relaxed'}
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, (cableT / 200) * 100)}%`,
                          backgroundColor:
                            cableT > 130 ? '#E05A47' : cableT > 80 ? '#D99B26' : '#2E9E78',
                        }}
                      />
                    </div>
                  </div>
                  <p className="text-xs text-stone-300">
                    Try sliding θ from 15° up to 60°: taller towers cut cable tension dramatically!
                  </p>
                </div>
              )}

              <motion.button
                whileHover={{ scale: 1.03, y: -1 }}
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={() => {
                  soundEngine.playPop(680);
                  tryInLab();
                }}
                className={`candy-btn flex w-full items-center justify-center gap-2 rounded-2xl border bg-gradient-to-r ${activeTabMeta.activeGrad} py-3 text-xs font-extrabold text-white shadow-lg`}
              >
                <span>Play Level {targetLevel.number}: {targetLevel.title}</span>
                <ArrowRight className="h-4 w-4" />
              </motion.button>
            </div>
          </div>
        )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
