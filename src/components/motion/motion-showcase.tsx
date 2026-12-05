"use client";

import { useMemo, useState } from "react";
import type { Locale } from "../../lib/locales";
import {
  defaultMotion,
  motionLayers,
  motionPages,
  motionRanges,
  validateMotionPreset,
  type MotionPage,
  type MotionPreset,
} from "../../lib/motion";
import { motionCopy } from "../../lib/motion-copy";
import { showcaseCopy } from "../../lib/motion-showcase-copy";
import { defaultPortraitPresentation } from "../../lib/portrait";
import { PortraitStage } from "../portrait-stage";
import { EngineeringScene } from "./engineering-scene";
import { SignatureIntro } from "./signature-intro";

const previewLayers = motionLayers.filter(
  (layer) =>
    layer !== "cards" &&
    layer !== "transitions" &&
    layer !== "reveals" &&
    layer !== "intro",
);

export function MotionShowcase({
  locale,
  pageNames,
}: {
  locale: Locale;
  pageNames: Readonly<Record<string, string>>;
}) {
  const copy = showcaseCopy[locale];
  const [page, setPage] = useState<MotionPage>("home");
  const [adjustments, setAdjustments] = useState<Partial<MotionPreset>>({});
  const [theme, setTheme] = useState("dark");
  const [enabled, setEnabled] = useState(true);
  const [mobile, setMobile] = useState(false);
  const [intro, setIntro] = useState(0);
  const preset = useMemo(
    () => validateMotionPreset(adjustments, defaultMotion.presets[page]),
    [adjustments, page],
  );
  const presentation = useMemo(
    () => ({
      ...defaultPortraitPresentation,
      effects: { ...defaultPortraitPresentation.effects, parallax: true },
    }),
    [],
  );

  return (
    <div className="motion-showcase" data-motion-showcase>
      <div className="motion-showcase-controls">
        <label>
          {copy.preset}
          <select
            value={page}
            onChange={(event) => {
              setPage(event.currentTarget.value as MotionPage);
              setAdjustments({});
            }}
          >
            {motionPages.map((name) => (
              <option key={name} value={name}>
                {name === "quiet" ? copy.quiet : pageNames[name]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {copy.theme}
          <select
            value={theme}
            onChange={(event) => setTheme(event.currentTarget.value)}
          >
            <option value="dark">{copy.dark}</option>
            <option value="light">{copy.light}</option>
          </select>
        </label>
        <label>
          {copy.behavior}
          <select
            value={preset.mobile}
            onChange={(event) =>
              setAdjustments({
                ...adjustments,
                mobile: event.currentTarget.value as MotionPreset["mobile"],
              })
            }
          >
            <option value="limited">{copy.limited}</option>
            <option value="static">{copy.static}</option>
          </select>
        </label>
        <label>
          {copy.fallback}
          <select
            value={preset.fallback}
            onChange={(event) =>
              setAdjustments({
                ...adjustments,
                fallback: event.currentTarget.value as MotionPreset["fallback"],
              })
            }
          >
            {(["geometry", "grid", "none"] as const).map((value) => (
              <option key={value} value={value}>
                {copy[value]}
              </option>
            ))}
          </select>
        </label>
        {(["intensity", "speed", "density"] as const).map((key) => (
          <label key={key}>
            {copy[key]} <span aria-hidden="true">{preset[key].toFixed(2)}</span>
            <input
              type="range"
              min={motionRanges[key].min}
              max={motionRanges[key].max}
              step="0.01"
              value={preset[key]}
              onChange={(event) =>
                setAdjustments({
                  ...adjustments,
                  [key]: event.currentTarget.valueAsNumber,
                })
              }
            />
          </label>
        ))}
        <label className="motion-showcase-check">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(event) => setEnabled(event.currentTarget.checked)}
          />
          {copy.enabled}
        </label>
        <label className="motion-showcase-check">
          <input
            type="checkbox"
            checked={mobile}
            onChange={(event) => setMobile(event.currentTarget.checked)}
          />
          {copy.mobile}
        </label>
        <button
          type="button"
          onClick={() => {
            setAdjustments({});
            setEnabled(true);
            setMobile(false);
          }}
        >
          {copy.restore}
        </button>
        <button
          id="play-motion-intro"
          type="button"
          disabled={!enabled}
          onClick={() => setIntro((count) => count + 1)}
        >
          {copy.intro}
        </button>
      </div>
      <fieldset className="motion-showcase-layers">
        <legend>{copy.layers}</legend>
        {previewLayers.map((layer) => (
          <label key={layer} className="motion-showcase-check">
            <input
              type="checkbox"
              checked={preset.layers[layer]}
              onChange={(event) =>
                setAdjustments({
                  ...adjustments,
                  layers: {
                    ...preset.layers,
                    [layer]: event.currentTarget.checked,
                  },
                })
              }
            />
            {copy.layerNames[motionLayers.indexOf(layer)]}
          </label>
        ))}
      </fieldset>
      <div
        className="motion-showcase-preview"
        data-demo-theme={theme}
        data-simulate-mobile={mobile}
      >
        <EngineeringScene
          page={page}
          preset={preset}
          enabled={enabled}
          local
          simulateMobile={mobile}
        />
        <figure>
          <PortraitStage
            presentation={presentation}
            motion={preset}
            enabled={enabled}
            simulateMobile={mobile}
          />
          <figcaption>{copy.portrait}</figcaption>
          {intro > 0 && enabled ? (
            <SignatureIntro
              key={intro}
              skip={motionCopy[locale].skip}
              focusTarget="play-motion-intro"
            />
          ) : null}
        </figure>
      </div>
    </div>
  );
}
