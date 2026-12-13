"use client";

import { useEffect, useRef } from "react";

/** Give a desktop split the space remaining below its in-flow controls. */
export function useWorkspaceSplit(enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const split = ref.current;
    const main = split?.closest<HTMLElement>(".admin-main");
    if (!enabled || !split || !main) return;

    const desktop = window.matchMedia("(min-width: 64rem)");
    let frame = 0;
    const measure = () => {
      const mainStyle = getComputedStyle(main);
      const top =
        split.getBoundingClientRect().top -
        main.getBoundingClientRect().top +
        main.scrollTop;
      const height = Math.floor(
        main.clientHeight - top - Number.parseFloat(mainStyle.paddingBlockEnd),
      );
      // Short windows retain normal page flow so the controls and both panes stay reachable.
      const minimum =
        Number.parseFloat(getComputedStyle(document.documentElement).fontSize) *
        16;
      const sized =
        desktop.matches &&
        split.getClientRects().length > 0 &&
        height >= minimum;
      split.toggleAttribute("data-workspace-split-scroll", sized);
      if (sized)
        split.style.setProperty("--workspace-split-size", `${height}px`);
      else split.style.removeProperty("--workspace-split-size");
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(main);
    for (
      let element: Element | null = split;
      element && element !== main;
      element = element.parentElement
    ) {
      for (
        let previous = element.previousElementSibling;
        previous;
        previous = previous.previousElementSibling
      ) {
        observer.observe(previous);
      }
    }
    desktop.addEventListener("change", schedule);
    measure();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      desktop.removeEventListener("change", schedule);
      split.removeAttribute("data-workspace-split-scroll");
      split.style.removeProperty("--workspace-split-size");
    };
  }, [enabled]);

  return ref;
}
