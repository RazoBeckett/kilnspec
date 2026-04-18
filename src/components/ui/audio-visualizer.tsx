"use client";

import { useCallback, useEffect, useRef } from "react";

const AUDIO_CONFIG = {
  FFT_SIZE: 512,
  SMOOTHING: 0.8,
  MIN_BAR_HEIGHT: 2,
  MIN_BAR_WIDTH: 2,
  BAR_SPACING: 1,
  COLOR: {
    MIN_INTENSITY: 100,
    MAX_INTENSITY: 255,
    INTENSITY_RANGE: 155,
  },
} as const;

function getBarColor(normalizedHeight: number) {
  const intensity =
    Math.floor(normalizedHeight * AUDIO_CONFIG.COLOR.INTENSITY_RANGE) +
    AUDIO_CONFIG.COLOR.MIN_INTENSITY;
  return `rgb(${intensity}, ${intensity}, ${intensity})`;
}

function drawBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  centerY: number,
  width: number,
  height: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.fillRect(x, centerY - height, width, height);
  ctx.fillRect(x, centerY, width, height);
}

interface AudioVisualizerProps {
  stream: MediaStream | null;
  isRecording: boolean;
  onClick: () => void;
}

export function AudioVisualizer({
  stream,
  isRecording,
  onClick,
}: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number>(0);
  const containerRef = useRef<HTMLButtonElement>(null);

  const cleanup = useCallback(() => {
    if (animationFrameRef.current)
      cancelAnimationFrame(animationFrameRef.current);
    if (audioContextRef.current) audioContextRef.current.close();
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const draw = useCallback(() => {
    if (!isRecording) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !analyserRef.current) return;

    const dpr = window.devicePixelRatio || 1;
    ctx.scale(dpr, dpr);

    const analyser = analyserRef.current;
    const bufferLength = analyser.frequencyBinCount;
    const frequencyData = new Uint8Array(bufferLength);

    const drawFrame = () => {
      animationFrameRef.current = requestAnimationFrame(drawFrame);
      analyser.getByteFrequencyData(frequencyData);
      ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
      const barWidth = Math.max(
        AUDIO_CONFIG.MIN_BAR_WIDTH,
        canvas.width / dpr / bufferLength - AUDIO_CONFIG.BAR_SPACING,
      );
      const centerY = canvas.height / dpr / 2;
      let x = 0;
      for (let i = 0; i < bufferLength; i++) {
        const normalizedHeight = (frequencyData[i] ?? 0) / 255;
        const barHeight = Math.max(
          AUDIO_CONFIG.MIN_BAR_HEIGHT,
          normalizedHeight * centerY,
        );
        drawBar(
          ctx,
          x,
          centerY,
          barWidth,
          barHeight,
          getBarColor(normalizedHeight),
        );
        x += barWidth + AUDIO_CONFIG.BAR_SPACING;
      }
    };
    drawFrame();
  }, [isRecording]);

  const startVisualization = useCallback(async () => {
    if (!stream) return;
    try {
      const audioContext = new AudioContext();
      audioContextRef.current = audioContext;
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = AUDIO_CONFIG.FFT_SIZE;
      analyser.smoothingTimeConstant = AUDIO_CONFIG.SMOOTHING;
      analyserRef.current = analyser;
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);
      draw();
    } catch (error) {
      console.error("Error starting visualization:", error);
    }
  }, [stream, draw]);

  useEffect(() => {
    if (stream && isRecording) {
      startVisualization();
    } else {
      cleanup();
    }
  }, [stream, isRecording, startVisualization, cleanup]);

  useEffect(() => {
    const handleResize = () => {
      if (canvasRef.current && containerRef.current) {
        const container = containerRef.current;
        const canvas = canvasRef.current;
        const dpr = window.devicePixelRatio || 1;
        const rect = container.getBoundingClientRect();
        canvas.width = (rect.width - 2) * dpr;
        canvas.height = (rect.height - 2) * dpr;
        canvas.style.width = `${rect.width - 2}px`;
        canvas.style.height = `${rect.height - 2}px`;
      }
    };
    window.addEventListener("resize", handleResize);
    handleResize();
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return (
    <button
      ref={containerRef}
      type="button"
      className="h-full w-full cursor-pointer bg-background/80 backdrop-blur"
      onClick={onClick}
      aria-label="Stop recording"
    >
      <canvas ref={canvasRef} className="h-full w-full" />
    </button>
  );
}
