import { renderBudget, type MotionPreset } from "../../lib/motion";

type Point = { x: number; y: number; dx: number; dy: number };

export function mountParticles(
  canvas: HTMLCanvasElement,
  preset: MotionPreset,
  simulateMobile: boolean,
) {
  const drawing = canvas.getContext("2d");
  if (!drawing || !("ResizeObserver" in window)) return;
  const context = drawing;
  let width = 0;
  let height = 0;
  let frame = 0;
  let last = 0;
  let nextFrame = 0;
  let points: Point[] = [];
  let pointer: { x: number; y: number } | undefined;
  let origin = { x: 0, y: 0 };
  const accent = preset.accent === "gold" ? "184,145,63" : "38,138,155";
  const pointColor = `rgba(${accent},${preset.intensity * 0.72})`;
  const lineColor = `rgba(${accent},${preset.intensity * 0.28})`;

  const device = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  const coarse = matchMedia("(pointer: coarse)");
  const budgetForDevice = () =>
    renderBudget(preset, {
      width: innerWidth,
      pixelRatio: devicePixelRatio,
      cores: device.hardwareConcurrency || 4,
      coarse: coarse.matches || simulateMobile,
      saveData: device.connection?.saveData === true,
      memory: device.deviceMemory,
    });
  let budget = budgetForDevice();

  function draw(time: number) {
    if (document.hidden || points.length === 0) {
      frame = 0;
      return;
    }
    const elapsed = time - last;
    if (time + 1 >= nextFrame) {
      const step = Math.min(elapsed || 16, 34) * 0.001 * preset.speed;
      const distance = Math.min(112, width * 0.23);
      const distanceSquared = distance * distance;
      context.clearRect(0, 0, width, height);
      context.fillStyle = pointColor;
      for (const point of points) {
        point.x += point.dx * step;
        point.y += point.dy * step;
        if (point.x < 0 || point.x > width) {
          point.dx *= -1;
          point.x = Math.min(width, Math.max(0, point.x));
        }
        if (point.y < 0 || point.y > height) {
          point.dy *= -1;
          point.y = Math.min(height, Math.max(0, point.y));
        }
        if (pointer) {
          const deltaX = pointer.x - point.x;
          const deltaY = pointer.y - point.y;
          if (deltaX * deltaX + deltaY * deltaY < 90 * 90) {
            point.x += deltaX * step * 0.13;
            point.y += deltaY * step * 0.13;
          }
        }
        context.fillRect(point.x - 1, point.y - 1, 2, 2);
      }
      context.strokeStyle = lineColor;
      context.beginPath();
      for (let index = 0; index < points.length; index++) {
        const point = points[index];
        for (let other = index + 1; other < points.length; other++) {
          const next = points[other];
          const dx = point.x - next.x;
          const dy = point.y - next.y;
          if (dx * dx + dy * dy >= distanceSquared) continue;
          context.moveTo(point.x, point.y);
          context.lineTo(next.x, next.y);
        }
      }
      context.stroke();
      const interval = 1000 / budget.fps;
      nextFrame = nextFrame
        ? Math.max(time, nextFrame + interval)
        : time + interval;
      last = time;
    }
    frame = requestAnimationFrame(draw);
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const bounds = canvas.getBoundingClientRect();
    origin = { x: bounds.left + scrollX, y: bounds.top + scrollY };
    budget = budgetForDevice();
    const count = width && height ? budget.particles : 0;
    canvas.dataset.particles = String(count);
    canvas.dataset.fpsCap = String(budget.fps);
    if (!count) {
      cancelAnimationFrame(frame);
      frame = 0;
      points = [];
      canvas.width = 0;
      canvas.height = 0;
      return;
    }
    canvas.width = Math.round(width * budget.dpr);
    canvas.height = Math.round(height * budget.dpr);
    context.setTransform(budget.dpr, 0, 0, budget.dpr, 0, 0);
    points = Array.from({ length: count }, (_, index) => {
      const seed = index + 1;
      return {
        x: ((seed * 0.61803398875) % 1) * width,
        y: ((seed * 0.41421356237) % 1) * height,
        dx: Math.sin(seed * 5.37) * 13,
        dy: Math.cos(seed * 2.79) * 12,
      };
    });
    if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
  }

  function move(event: PointerEvent) {
    if (!budget.interact || event.pointerType !== "mouse") return;
    // The canvas is decorative and therefore never receives pointer events.
    pointer = { x: event.pageX - origin.x, y: event.pageY - origin.y };
  }

  const clearPointer = () => {
    pointer = undefined;
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  if (preset.layers.pointer && budget.interact) {
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("blur", clearPointer);
  }
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("blur", clearPointer);
    delete canvas.dataset.particles;
    delete canvas.dataset.fpsCap;
    canvas.width = 0;
    canvas.height = 0;
  };
}
