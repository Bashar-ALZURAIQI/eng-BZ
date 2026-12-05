"use client";

import {
  useEffect,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";

const constrainedViewport = "(max-width: 47.999rem), (pointer: coarse)";
function subscribeToViewport(change: () => void) {
  const media = matchMedia(constrainedViewport);
  media.addEventListener("change", change);
  return () => media.removeEventListener("change", change);
}

export function useStaticViewport() {
  return useSyncExternalStore(
    subscribeToViewport,
    () => matchMedia(constrainedViewport).matches,
    () => false,
  );
}

export function useSceneVisible(ref: RefObject<HTMLElement | null>) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || !("IntersectionObserver" in window)) return;
    let intersects = false;
    const update = () => setVisible(intersects && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      intersects = entry.isIntersecting;
      update();
    });
    observer.observe(element);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [ref]);
  return visible;
}

export function useScenePointer(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
) {
  useEffect(() => {
    const element = ref.current;
    if (
      !active ||
      !element ||
      !matchMedia("(hover: hover) and (pointer: fine)").matches
    )
      return;
    let frame = 0;
    let x = 0;
    let y = 0;
    const commit = () => {
      frame = 0;
      element.style.setProperty("--pointer-x", `${x}%`);
      element.style.setProperty("--pointer-y", `${y}%`);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      x = (event.clientX / Math.max(1, innerWidth) - 0.5) * 14;
      y = (event.clientY / Math.max(1, innerHeight) - 0.5) * 10;
      if (!frame) frame = requestAnimationFrame(commit);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
      element.style.removeProperty("--pointer-x");
      element.style.removeProperty("--pointer-y");
    };
  }, [ref, active]);
}
