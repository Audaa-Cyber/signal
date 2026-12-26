"use client";

import { useEffect, useRef, type CSSProperties } from "react";

type ContourTideProps = {
  className?: string;
  style?: CSSProperties;
  backgroundColor?: string;
  density?: number;
  speed?: number;
};

export function ContourTide({
  className = "",
  style,
  backgroundColor = "transparent",
  density = 0.72,
  speed = 0.62,
}: ContourTideProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d", { alpha: true });
    if (!canvas || !context) return;

    let frame = 0;
    let animation = 0;
    let width = 0;
    let height = 0;
    let pixelRatio = 1;
    const silver = "220, 228, 239";

    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      width = Math.max(1, bounds.width);
      height = Math.max(1, bounds.height);
      pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * pixelRatio);
      canvas.height = Math.floor(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    const render = () => {
      frame += 0.008 * speed;
      context.clearRect(0, 0, width, height);
      if (backgroundColor !== "transparent") {
        context.fillStyle = backgroundColor;
        context.fillRect(0, 0, width, height);
      }

      const columns = Math.max(34, Math.floor(width / 9 * density));
      const rows = Math.max(12, Math.floor(height / 5.2 * density));
      const horizon = height * 0.12;

      for (let row = 0; row < rows; row++) {
        const depth = row / Math.max(1, rows - 1);
        const yBase = horizon + Math.pow(depth, 1.28) * height * 0.9;
        const amplitude = 2 + depth * height * 0.075;
        const spacing = width / columns;

        for (let column = 0; column <= columns; column++) {
          const x = column * spacing;
          const phase = x * 0.012 - frame + row * 0.19;
          const wave = Math.sin(phase) * amplitude
            + Math.sin(phase * 0.48 + frame * 0.72) * amplitude * 0.42
            + Math.cos(x * 0.004 + row * 0.31 - frame * 0.5) * amplitude * 0.22;
          const perspective = 0.3 + depth * 0.7;
          const y = yBase + wave;
          const crest = Math.max(0, Math.sin(phase + 0.8));
          const edgeFade = Math.min(1, column / 8, (columns - column) / 8);
          const alpha = (0.12 + depth * 0.34 + crest * 0.16) * edgeFade;
          const radius = (0.45 + depth * 0.5) * perspective;

          context.beginPath();
          context.fillStyle = `rgba(${silver}, ${alpha})`;
          context.arc(x, y, radius, 0, Math.PI * 2);
          context.fill();
        }
      }

      animation = window.requestAnimationFrame(render);
    };

    animation = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(animation);
      observer.disconnect();
    };
  }, [backgroundColor, density, speed]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className}
      style={style}
    />
  );
}
