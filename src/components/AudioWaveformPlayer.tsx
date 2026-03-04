import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Play, Pause, SkipBack, SkipForward, Download, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";

/* ─── Types ─── */
interface TranscriptLine {
  speaker: string;
  text: string;
  /** estimated start second for this line */
  startSec: number;
}

interface Props {
  src: string;
  transcript?: string;
  durationSeconds?: number;
}

/* ─── Parse "Speaker: text\n" transcript into lines with estimated timestamps ─── */
function parseTranscript(raw: string, totalDur: number): TranscriptLine[] {
  if (!raw || !raw.trim()) return [];
  const lines: TranscriptLine[] = [];
  const parts = raw.split("\n").filter(l => l.trim());
  const avgDur = totalDur > 0 ? totalDur / Math.max(parts.length, 1) : 3;

  for (let i = 0; i < parts.length; i++) {
    const line = parts[i].trim();
    const match = line.match(/^(Agent|User|System|AI|Bot|Caller|Rep|Customer)\s*:\s*(.+)/i);
    if (match) {
      lines.push({ speaker: match[1], text: match[2], startSec: i * avgDur });
    } else {
      lines.push({ speaker: "", text: line, startSec: i * avgDur });
    }
  }
  return lines;
}

/* ─── Waveform canvas (fake bars generated from audio analyser or random seed) ─── */
const BARS = 80;

function drawWaveform(
  canvas: HTMLCanvasElement,
  bars: number[],
  progress: number,
  primaryColor: string,
  mutedColor: string
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const gap = 2;
  const barW = (w - (BARS - 1) * gap) / BARS;
  const progressIdx = Math.floor(progress * BARS);

  for (let i = 0; i < BARS; i++) {
    const barH = Math.max(4, bars[i] * h);
    const x = i * (barW + gap);
    const y = (h - barH) / 2;
    ctx.fillStyle = i <= progressIdx ? primaryColor : mutedColor;
    ctx.beginPath();
    ctx.roundRect(x, y, barW, barH, 2);
    ctx.fill();
  }
}

function generateBarsFromAudio(buffer: AudioBuffer): number[] {
  const raw = buffer.getChannelData(0);
  const blockSize = Math.floor(raw.length / BARS);
  const bars: number[] = [];
  for (let i = 0; i < BARS; i++) {
    let sum = 0;
    const start = i * blockSize;
    for (let j = start; j < start + blockSize && j < raw.length; j++) {
      sum += Math.abs(raw[j]);
    }
    bars.push(sum / blockSize);
  }
  // Normalise to 0–1
  const max = Math.max(...bars, 0.01);
  return bars.map(b => Math.max(0.08, b / max));
}

function generateFakeBars(): number[] {
  return Array.from({ length: BARS }, (_, i) => {
    const center = BARS / 2;
    const dist = Math.abs(i - center) / center;
    return Math.max(0.08, (1 - dist * 0.6) * (0.3 + Math.random() * 0.7));
  });
}

/* ─── Format seconds to m:ss ─── */
function fmt(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/* ─── Component ─── */
export default function AudioWaveformPlayer({ src, transcript, durationSeconds }: Props) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>();

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrent] = useState(0);
  const [duration, setDuration] = useState(durationSeconds || 0);
  const [bars, setBars] = useState<number[]>(generateFakeBars);
  const [muted, setMuted] = useState(false);
  const [barsReady, setBarsReady] = useState(false);

  const progress = duration > 0 ? currentTime / duration : 0;

  /* Parse transcript */
  const lines = useMemo(() => parseTranscript(transcript || "", duration), [transcript, duration]);
  const activeLineIdx = useMemo(() => {
    let idx = 0;
    for (let i = 0; i < lines.length; i++) {
      if (currentTime >= lines[i].startSec) idx = i;
    }
    return idx;
  }, [currentTime, lines]);

  /* Load audio and generate real waveform bars */
  useEffect(() => {
    if (!src) return;
    let cancelled = false;
    (async () => {
      try {
        const resp = await fetch(src);
        const arrBuf = await resp.arrayBuffer();
        const audioCtx = new AudioContext();
        const decoded = await audioCtx.decodeAudioData(arrBuf);
        if (!cancelled) {
          setBars(generateBarsFromAudio(decoded));
          setBarsReady(true);
          if (!durationSeconds) setDuration(decoded.duration);
        }
        audioCtx.close();
      } catch {
        // Fallback to fake bars (CORS etc.)
        setBars(generateFakeBars());
        setBarsReady(true);
      }
    })();
    return () => { cancelled = true; };
  }, [src, durationSeconds]);

  /* Animation loop for canvas */
  useEffect(() => {
    const draw = () => {
      if (canvasRef.current) {
        const primary = getComputedStyle(document.documentElement).getPropertyValue("--primary").trim();
        const primaryHsl = primary ? `hsl(${primary})` : "#22c55e";
        drawWaveform(canvasRef.current, bars, progress, primaryHsl, "hsl(220 13% 91%)");
      }
      animRef.current = requestAnimationFrame(draw);
    };
    draw();
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current); };
  }, [bars, progress]);

  /* Audio event listeners */
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const onTime = () => setCurrent(el.currentTime);
    const onMeta = () => { if (!durationSeconds && el.duration && isFinite(el.duration)) setDuration(el.duration); };
    const onEnd = () => setPlaying(false);
    el.addEventListener("timeupdate", onTime);
    el.addEventListener("loadedmetadata", onMeta);
    el.addEventListener("ended", onEnd);
    return () => {
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("loadedmetadata", onMeta);
      el.removeEventListener("ended", onEnd);
    };
  }, [durationSeconds]);

  const togglePlay = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) { el.pause(); setPlaying(false); }
    else { el.play().then(() => setPlaying(true)).catch(() => {}); }
  }, [playing]);

  const seek = useCallback((val: number[]) => {
    const el = audioRef.current;
    if (!el || !duration) return;
    const t = (val[0] / 100) * duration;
    el.currentTime = t;
    setCurrent(t);
  }, [duration]);

  const skip = useCallback((delta: number) => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, Math.min(el.currentTime + delta, duration));
  }, [duration]);

  const seekToLine = useCallback((sec: number) => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = sec;
    setCurrent(sec);
    if (!playing) { el.play().then(() => setPlaying(true)).catch(() => {}); }
  }, [playing]);

  const handleCanvasClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const pct = x / rect.width;
    seek([pct * 100]);
  }, [seek]);

  return (
    <div className="space-y-3">
      <audio ref={audioRef} src={src} preload="metadata" muted={muted} />

      {/* ─── Waveform ─── */}
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={640}
          height={64}
          className="w-full h-16 cursor-pointer rounded-lg bg-muted/30"
          onClick={handleCanvasClick}
        />
      </div>

      {/* ─── Controls ─── */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => skip(-10)}>
          <SkipBack className="h-4 w-4" />
        </Button>
        <Button
          size="icon"
          className="h-10 w-10 rounded-full"
          onClick={togglePlay}
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => skip(10)}>
          <SkipForward className="h-4 w-4" />
        </Button>

        <span className="text-xs font-mono text-muted-foreground min-w-[80px]">
          {fmt(currentTime)} / {fmt(duration)}
        </span>

        <Slider
          min={0}
          max={100}
          step={0.1}
          value={[progress * 100]}
          onValueChange={seek}
          className="flex-1 max-w-[200px]"
        />

        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setMuted(m => !m)}>
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </Button>

        <Button variant="outline" size="sm" className="h-8 gap-1.5 ml-auto" asChild>
          <a href={src} download target="_blank" rel="noopener noreferrer">
            <Download className="h-3.5 w-3.5" />
            Download
          </a>
        </Button>
      </div>

      {/* ─── Inline synced transcript ─── */}
      {lines.length > 0 && (
        <div className="rounded-lg border border-border bg-muted/30 max-h-48 overflow-y-auto p-3 space-y-1">
          {lines.map((line, i) => {
            const isActive = i === activeLineIdx && playing;
            const speakerColor = line.speaker.toLowerCase() === "agent"
              ? "text-primary"
              : line.speaker.toLowerCase() === "user"
                ? "text-blue-600"
                : "text-muted-foreground";
            return (
              <div
                key={i}
                className={cn(
                  "flex gap-2 text-sm rounded px-2 py-1 cursor-pointer transition-colors",
                  isActive ? "bg-primary/10 ring-1 ring-primary/30" : "hover:bg-accent/50"
                )}
                onClick={() => seekToLine(line.startSec)}
                data-active={isActive || undefined}
                ref={el => {
                  if (isActive && el) {
                    el.scrollIntoView({ behavior: "smooth", block: "nearest" });
                  }
                }}
              >
                <span className="text-[10px] font-mono text-muted-foreground/60 min-w-[36px] pt-0.5">
                  {fmt(line.startSec)}
                </span>
                {line.speaker && (
                  <span className={cn("font-semibold text-xs min-w-[48px]", speakerColor)}>
                    {line.speaker}:
                  </span>
                )}
                <span className={cn("text-xs leading-relaxed", isActive ? "text-foreground font-medium" : "text-foreground/80")}>
                  {line.text}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
