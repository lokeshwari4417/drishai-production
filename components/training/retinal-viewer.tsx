"use client";

import { useEffect, useRef, useState, useCallback, useId } from "react";
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minimize2,
  Move,
  Crosshair,
  Square,
  Layers,
  Eye,
  EyeOff,
  SlidersHorizontal,
  Info,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import { renderGradCamToCanvas, type GradCamResult } from "@/lib/ai-inference";
import {
  LESION_BY_ID,
  type ClinicalAnnotation,
  type LesionCategoryId,
} from "@/lib/training-cases";

export interface UserAnnotation {
  id: string;
  category: LesionCategoryId;
  shape: "circle" | "box";
  /** Normalized [0..1] center coordinates across full image width & height */
  x: number;
  y: number;
  /** Normalized radius relative to image width (when shape === "circle") */
  r?: number;
  /** Normalized width & height (when shape === "box") */
  w?: number;
  h?: number;
}

interface RetinalViewerProps {
  imagePath: string;
  caseCode: string;
  title: string;
  eyeSide: string;
  fieldOfView: string;
  resolutionLabel: string;
  sourceCredit: string;
  license: string;
  /** Controls whether clicking/dragging places lesion markers/boxes or pans */
  toolMode?: "pan" | "mark";
  onToolModeChange?: (mode: "pan" | "mark") => void;
  drawShape?: "circle" | "box";
  onDrawShapeChange?: (shape: "circle" | "box") => void;
  activeLesionCategory?: LesionCategoryId;
  annotationRadius?: number;
  userAnnotations?: UserAnnotation[];
  onAddAnnotation?: (annotation: Omit<UserAnnotation, "id">) => void;
  onRemoveAnnotation?: (id: string) => void;
  clinicalAnnotations?: ClinicalAnnotation[];
  allowClinicalAnnotations?: boolean;
  showClinicalAnnotations?: boolean;
  onToggleClinicalAnnotations?: (show: boolean) => void;
  gradCam?: GradCamResult | null;
  gradCamStatus?: "idle" | "running" | "available" | "unavailable";
  gradCamMessage?: string;
  allowGradCam?: boolean;
  showGradCam?: boolean;
  onToggleGradCam?: (show: boolean) => void;
  /** Optional pins for Module 03 anatomical learning */
  learningPins?: {
    id: string;
    label: string;
    detail: string;
    x: number;
    y: number;
    colorHex: string;
  }[];
  activeLearningPinId?: string | null;
  onSelectLearningPin?: (id: string) => void;
  /** Called once the underlying image loads so parent can run TF.js inference */
  onImageLoaded?: (img: HTMLImageElement) => void;
}

export default function RetinalViewer({
  imagePath,
  caseCode,
  title,
  eyeSide,
  fieldOfView,
  resolutionLabel,
  sourceCredit,
  license,
  toolMode = "pan",
  onToolModeChange,
  drawShape = "circle",
  onDrawShapeChange,
  activeLesionCategory = "microaneurysm",
  annotationRadius = 0.055,
  userAnnotations = [],
  onAddAnnotation,
  onRemoveAnnotation,
  clinicalAnnotations = [],
  allowClinicalAnnotations = false,
  showClinicalAnnotations = false,
  onToggleClinicalAnnotations,
  gradCam = null,
  gradCamStatus = "idle",
  gradCamMessage,
  allowGradCam = false,
  showGradCam = false,
  onToggleGradCam,
  learningPins = [],
  activeLearningPinId = null,
  onSelectLearningPin,
  onImageLoaded,
}: RetinalViewerProps) {
  const filterId = useId().replace(/:/g, "");
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const gradCamCanvasRef = useRef<HTMLCanvasElement>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [spacePressed, setSpacePressed] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const didDragRef = useRef(false);

  // Bounding-box drawing state (normalized coordinates)
  const [boxDraft, setBoxDraft] = useState<{
    startX: number;
    startY: number;
    currX: number;
    currY: number;
  } | null>(null);

  const [showOriginalImage, setShowOriginalImage] = useState(true);
  const [showUserAnnotations, setShowUserAnnotations] = useState(true);
  const [redFreeMode, setRedFreeMode] = useState(false);
  const [heatmapOpacity, setHeatmapOpacity] = useState(65);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [imgNaturalSize, setImgNaturalSize] = useState({ w: 1000, h: 1000 });
  const [hoverNorm, setHoverNorm] = useState<{ x: number; y: number } | null>(null);
  const [imageLoadError, setImageLoadError] = useState(false);
  const [retrySeed, setRetrySeed] = useState(0);
  const [hoveredAnnotationId, setHoveredAnnotationId] = useState<string | null>(null);

  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setImageLoadError(false);
    setShowOriginalImage(true);
    setBoxDraft(null);
  }, [imagePath]);

  useEffect(() => {
    if (!gradCam || !gradCamCanvasRef.current) return;
    renderGradCamToCanvas(gradCam, gradCamCanvasRef.current);
  }, [gradCam]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;

      if (e.code === "Space") {
        setSpacePressed(true);
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        setZoom((z) => Math.min(4.5, Number((z + 0.35).toFixed(2))));
      } else if (e.key === "-") {
        e.preventDefault();
        setZoom((z) => {
          const next = Math.max(1, Number((z - 0.35).toFixed(2)));
          if (next === 1) setPan({ x: 0, y: 0 });
          return next;
        });
      } else if (e.key === "0") {
        setZoom(1);
        setPan({ x: 0, y: 0 });
      } else if (e.key.toLowerCase() === "f") {
        toggleFullscreen();
      } else if (e.key.toLowerCase() === "r") {
        setRedFreeMode((v) => !v);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") setSpacePressed(false);
    };

    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    document.addEventListener("fullscreenchange", onFsChange);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("fullscreenchange", onFsChange);
    };
  }, []);

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  const clampPan = useCallback((nextX: number, nextY: number, z: number) => {
    const maxOffset = Math.max(0, (z - 1) * 380);
    return {
      x: Math.max(-maxOffset, Math.min(maxOffset, nextX)),
      y: Math.max(-maxOffset, Math.min(maxOffset, nextY)),
    };
  }, []);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    setZoom((prev) => {
      const next = Math.max(1, Math.min(4.5, Number((prev + delta).toFixed(2))));
      if (next === 1) {
        setPan({ x: 0, y: 0 });
      } else {
        setPan((p) => clampPan(p.x, p.y, next));
      }
      return next;
    });
  };

  const effectivePanMode = toolMode === "pan" || spacePressed;

  const getNormalizedCoords = (clientX: number, clientY: number) => {
    if (!stageRef.current) return null;
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return null;
    }
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    didDragRef.current = false;
    if (effectivePanMode || e.button === 1 || e.button === 2) {
      setIsDragging(true);
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }

    if (e.button === 0 && drawShape === "box" && onAddAnnotation) {
      const coords = getNormalizedCoords(e.clientX, e.clientY);
      if (coords) {
        setBoxDraft({
          startX: coords.x,
          startY: coords.y,
          currX: coords.x,
          currY: coords.y,
        });
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const coords = getNormalizedCoords(e.clientX, e.clientY);
    setHoverNorm(coords);

    if (isDragging && dragStartRef.current) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      if (Math.hypot(dx, dy) > 4) didDragRef.current = true;
      setPan(clampPan(dragStartRef.current.panX + dx, dragStartRef.current.panY + dy, zoom));
      return;
    }

    if (boxDraft && stageRef.current) {
      const rect = stageRef.current.getBoundingClientRect();
      const clampedX = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(rect.width, 1)));
      const clampedY = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(rect.height, 1)));
      setBoxDraft((prev) => (prev ? { ...prev, currX: clampedX, currY: clampedY } : null));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDragging) {
      setIsDragging(false);
      dragStartRef.current = null;
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }

    if (boxDraft && onAddAnnotation) {
      const x1 = Math.min(boxDraft.startX, boxDraft.currX);
      const y1 = Math.min(boxDraft.startY, boxDraft.currY);
      const x2 = Math.max(boxDraft.startX, boxDraft.currX);
      const y2 = Math.max(boxDraft.startY, boxDraft.currY);
      const w = Math.max(0.06, x2 - x1);
      const h = Math.max(0.06, y2 - y1);
      const cx = Math.min(0.97, Math.max(0.03, (x1 + x2) / 2));
      const cy = Math.min(0.97, Math.max(0.03, (y1 + y2) / 2));

      onAddAnnotation({
        category: activeLesionCategory,
        shape: "box",
        x: Number(cx.toFixed(4)),
        y: Number(cy.toFixed(4)),
        w: Number(w.toFixed(4)),
        h: Number(h.toFixed(4)),
      });
      setBoxDraft(null);
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }

    if (!effectivePanMode && drawShape === "circle" && e.button === 0 && !didDragRef.current && onAddAnnotation) {
      const coords = getNormalizedCoords(e.clientX, e.clientY);
      if (coords) {
        onAddAnnotation({
          category: activeLesionCategory,
          shape: "circle",
          x: Number(coords.x.toFixed(4)),
          y: Number(coords.y.toFixed(4)),
          r: annotationRadius,
        });
      }
    }
  };

  const aspectRatio = imgNaturalSize.w / Math.max(imgNaturalSize.h, 1);
  const resolvedSrc = retrySeed > 0 ? `${imagePath}${imagePath.includes("?") ? "&" : "?"}retry=${retrySeed}` : imagePath;

  return (
    <div
      ref={containerRef}
      className={`flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm ${
        isFullscreen ? "fixed inset-0 z-50 rounded-none border-0" : ""
      }`}
    >
      {/* Hidden SVG Filter for genuine Red-Free (Green Channel) Ophthalmic Contrast */}
      <svg className="absolute h-0 w-0" aria-hidden="true">
        <defs>
          <filter id={`red-free-${filterId}`}>
            <feColorMatrix
              type="matrix"
              values="
                0 1.05 0 0 -0.02
                0 1.05 0 0 -0.02
                0 1.05 0 0 -0.02
                0 0    0 1  0"
            />
          </filter>
        </defs>
      </svg>

      {/* Top Clinical Viewer Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {onToolModeChange && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => onToolModeChange("pan")}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  toolMode === "pan"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
                title="Pan & inspect image (hold Space anytime to pan)"
              >
                <Move size={13} />
                <span>Pan</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onToolModeChange("mark");
                  onDrawShapeChange?.("circle");
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  toolMode === "mark" && drawShape === "circle"
                    ? "bg-teal-700 text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
                title="Click image to place circular lesion marker"
              >
                <Crosshair size={13} />
                <span>Mark</span>
              </button>
              {onDrawShapeChange && (
                <button
                  type="button"
                  onClick={() => {
                    onToolModeChange("mark");
                    onDrawShapeChange("box");
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    toolMode === "mark" && drawShape === "box"
                      ? "bg-teal-700 text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                  title="Click and drag to draw bounding box ROI"
                >
                  <Square size={12} />
                  <span>Draw Box</span>
                </button>
              )}
            </div>
          )}

          {/* Zoom Controls */}
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() =>
                setZoom((z) => {
                  const next = Math.max(1, Number((z - 0.5).toFixed(2)));
                  if (next === 1) setPan({ x: 0, y: 0 });
                  return next;
                })
              }
              disabled={zoom <= 1}
              className="rounded-md p-1.5 text-slate-600 transition-colors hover:bg-white hover:text-slate-900 disabled:opacity-40"
              aria-label="Zoom out"
              title="Zoom out (-)"
            >
              <ZoomOut size={14} />
            </button>

            <span className="min-w-[50px] text-center font-mono text-xs font-semibold tabular-nums text-slate-800">
              {Math.round(zoom * 100)}%
            </span>

            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(4.5, Number((z + 0.5).toFixed(2))))}
              disabled={zoom >= 4.5}
              className="rounded-md p-1.5 text-slate-600 transition-colors hover:bg-white hover:text-slate-900 disabled:opacity-40"
              aria-label="Zoom in"
              title="Zoom in (+)"
            >
              <ZoomIn size={14} />
            </button>

            <div className="mx-0.5 h-4 w-px bg-slate-200" />

            {[1, 2, 3].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setZoom(preset);
                  if (preset === 1) setPan({ x: 0, y: 0 });
                }}
                className={`hidden rounded px-1.5 py-0.5 font-mono text-[11px] font-medium transition-colors sm:inline-flex ${
                  Math.abs(zoom - preset) < 0.1
                    ? "bg-white text-teal-800 shadow-sm"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                {preset}x
              </button>
            ))}

            <button
              type="button"
              onClick={resetView}
              className="rounded-md p-1.5 text-slate-600 transition-colors hover:bg-white hover:text-slate-900"
              aria-label="Reset view"
              title="Reset view (0)"
            >
              <RotateCcw size={13} />
            </button>
          </div>

          {/* Red-Free Optical Filter */}
          <button
            type="button"
            onClick={() => setRedFreeMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              redFreeMode
                ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`}
            title="Green-channel Red-Free filter enhances microaneurysms and hemorrhages (R)"
          >
            <SlidersHorizontal size={13} />
            <span>Red-Free</span>
          </button>
        </div>

        {/* Right: Separate Layer Controls & Fullscreen */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowOriginalImage((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              showOriginalImage
                ? "border-slate-300 bg-slate-100 text-slate-800"
                : "border-slate-200 bg-white text-slate-400"
            }`}
            title="Toggle base retinal image visibility"
          >
            {showOriginalImage ? <Eye size={12} /> : <EyeOff size={12} />}
            <span>Original</span>
          </button>

          {userAnnotations.length > 0 && (
            <button
              type="button"
              onClick={() => setShowUserAnnotations((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                showUserAnnotations
                  ? "border-cyan-300 bg-cyan-50 text-cyan-900"
                  : "border-slate-200 bg-white text-slate-500"
              }`}
            >
              <Crosshair size={12} />
              <span>User ({userAnnotations.length})</span>
            </button>
          )}

          {allowClinicalAnnotations && onToggleClinicalAnnotations && (
            <button
              type="button"
              onClick={() => onToggleClinicalAnnotations(!showClinicalAnnotations)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                showClinicalAnnotations
                  ? "border-teal-300 bg-teal-50 text-teal-900"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Layers size={12} />
              <span>Clinical</span>
            </button>
          )}

          {allowGradCam && onToggleGradCam && (
            <button
              type="button"
              onClick={() => onToggleGradCam(!showGradCam)}
              disabled={gradCamStatus === "unavailable"}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                showGradCam && gradCam
                  ? "border-amber-300 bg-amber-50 text-amber-900"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
              title={gradCamMessage || "Toggle live TensorFlow.js Grad-CAM attention map"}
            >
              <Sparkles size={12} />
              <span>
                {gradCamStatus === "running"
                  ? "Grad-CAM…"
                  : gradCamStatus === "unavailable"
                  ? "Heatmap Unavailable"
                  : "AI Heatmap"}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
            title="Toggle fullscreen viewport (F)"
          >
            {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            <span className="hidden md:inline">{isFullscreen ? "Exit" : "Fullscreen"}</span>
          </button>
        </div>
      </div>

      {/* Grad-CAM Opacity Sub-bar */}
      {allowGradCam && showGradCam && gradCam && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200/70 bg-amber-50/70 px-4 py-1.5 text-xs text-amber-950">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2 w-2 rounded-full bg-amber-600" />
            <span className="font-medium">
              Live TF.js Grad-CAM ({gradCam.layerName} · {gradCam.rows}×{gradCam.cols} · Target Grade {gradCam.targetGrade})
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <label htmlFor="gradcam-opacity" className="font-mono text-[11px] text-amber-900">
              Opacity {heatmapOpacity}%
            </label>
            <input
              id="gradcam-opacity"
              type="range"
              min={15}
              max={90}
              value={heatmapOpacity}
              onChange={(e) => setHeatmapOpacity(Number(e.target.value))}
              className="h-1.5 w-28 cursor-pointer accent-amber-600"
            />
          </div>
        </div>
      )}

      {/* Dark Optical Viewport — ONLY dark surface for maximum fundus diagnostic contrast */}
      <div
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          setHoverNorm(null);
          setIsDragging(false);
        }}
        onContextMenu={(e) => e.preventDefault()}
        className={`relative flex select-none items-center justify-center overflow-hidden bg-[#070B11] ${
          isFullscreen ? "flex-1" : "h-[430px] sm:h-[540px] lg:h-[620px]"
        } ${
          effectivePanMode
            ? isDragging
              ? "cursor-grabbing"
              : "cursor-grab"
            : "cursor-crosshair"
        }`}
      >
        {imageLoadError ? (
          <div className="flex flex-col items-center gap-3 px-6 text-center text-slate-300">
            <Info size={26} className="text-amber-400" />
            <div>
              <p className="text-sm font-semibold text-white">Retinal Image Unavailable</p>
              <p className="mt-1 font-mono text-xs text-slate-400">
                Could not load asset: {imagePath}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setImageLoadError(false);
                setRetrySeed((s) => s + 1);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <RefreshCw size={12} />
              Retry Image Load
            </button>
          </div>
        ) : (
          <div
            className="relative flex items-center justify-center transition-transform duration-75 ease-out will-change-transform"
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            }}
          >
            <div
              ref={stageRef}
              className="relative"
              style={{
                width:
                  aspectRatio >= 1
                    ? "min(88vw, 760px)"
                    : `calc(min(68vh, 560px) * ${aspectRatio})`,
                maxHeight: isFullscreen ? "82vh" : "580px",
                aspectRatio: `${imgNaturalSize.w} / ${imgNaturalSize.h}`,
              }}
            >
              {/* 1. Original High-Resolution Retinal Fundus Image */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={imgRef}
                src={resolvedSrc}
                alt={`${title} retinal fundus view`}
                draggable={false}
                onLoad={(e) => {
                  const img = e.currentTarget;
                  setImgNaturalSize({
                    w: img.naturalWidth || 1000,
                    h: img.naturalHeight || 1000,
                  });
                  setImageLoadError(false);
                  onImageLoaded?.(img);
                }}
                onError={() => setImageLoadError(true)}
                className="block h-full w-full rounded-sm object-contain transition-opacity duration-200"
                style={{
                  opacity: showOriginalImage ? 1 : 0.12,
                  filter: redFreeMode ? `url(#red-free-${filterId})` : "none",
                }}
              />

              {/* 2. Real TF.js Grad-CAM Canvas aligned to evaluated square crop */}
              {allowGradCam && showGradCam && gradCam && (
                <canvas
                  ref={gradCamCanvasRef}
                  width={224}
                  height={224}
                  className="pointer-events-none absolute mix-blend-screen transition-opacity duration-200"
                  style={{
                    left: `${gradCam.cropNorm.x * 100}%`,
                    top: `${gradCam.cropNorm.y * 100}%`,
                    width: `${gradCam.cropNorm.w * 100}%`,
                    height: `${gradCam.cropNorm.h * 100}%`,
                    opacity: heatmapOpacity / 100,
                  }}
                />
              )}

              {/* 3. Verified / Reference Clinical Annotations Overlay */}
              {allowClinicalAnnotations &&
                showClinicalAnnotations &&
                clinicalAnnotations.map((ann) => {
                  const meta = LESION_BY_ID[ann.category];
                  const isHovered = hoveredAnnotationId === ann.id;
                  return (
                    <div
                      key={ann.id}
                      onMouseEnter={() => setHoveredAnnotationId(ann.id)}
                      onMouseLeave={() => setHoveredAnnotationId(null)}
                      className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-all"
                      style={{
                        left: `${ann.x * 100}%`,
                        top: `${ann.y * 100}%`,
                        width: `${ann.r * 2 * 100}%`,
                        aspectRatio: "1 / 1",
                        border: `2px solid ${meta.colorHex}`,
                        backgroundColor: isHovered ? `${meta.colorHex}26` : `${meta.colorHex}12`,
                        boxShadow: `0 0 0 1px rgba(7,11,17,0.65)`,
                      }}
                    >
                      <span
                        className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white shadow"
                        style={{ backgroundColor: meta.colorHex }}
                      >
                        {meta.shortLabel}
                      </span>
                    </div>
                  );
                })}

              {/* 4. User Annotations Overlay (supports both Circles and Drawn Bounding Boxes) */}
              {showUserAnnotations &&
                userAnnotations.map((ann, idx) => {
                  const meta = LESION_BY_ID[ann.category];
                  const isBox = ann.shape === "box";
                  return (
                    <div
                      key={ann.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onRemoveAnnotation && !effectivePanMode) {
                          onRemoveAnnotation(ann.id);
                        }
                      }}
                      className={`group absolute -translate-x-1/2 -translate-y-1/2 transition-transform hover:scale-[1.03] ${
                        isBox ? "rounded-sm" : "rounded-full"
                      }`}
                      style={
                        isBox
                          ? {
                              left: `${ann.x * 100}%`,
                              top: `${ann.y * 100}%`,
                              width: `${(ann.w ?? 0.1) * 100}%`,
                              height: `${(ann.h ?? 0.1) * 100}%`,
                              border: `2px dashed #38BDF8`,
                              backgroundColor: "rgba(56, 189, 248, 0.14)",
                              boxShadow: `0 0 0 1px rgba(7,11,17,0.75)`,
                            }
                          : {
                              left: `${ann.x * 100}%`,
                              top: `${ann.y * 100}%`,
                              width: `${(ann.r ?? 0.055) * 2 * 100}%`,
                              aspectRatio: "1 / 1",
                              border: `2px dashed #38BDF8`,
                              backgroundColor: "rgba(56, 189, 248, 0.14)",
                              boxShadow: `0 0 0 1px rgba(7,11,17,0.75)`,
                            }
                      }
                      title={`${meta.name} (Your ROI #${idx + 1}) — click to remove`}
                    >
                      <span className="pointer-events-none absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-slate-900/90 px-1.5 py-0.5 font-mono text-[10px] font-medium text-sky-300 ring-1 ring-sky-400/50">
                        You · {meta.shortLabel}
                      </span>
                    </div>
                  );
                })}

              {/* Active Dragging Bounding-Box Draft */}
              {boxDraft && (
                <div
                  className="pointer-events-none absolute rounded-sm border-2 border-dashed border-sky-300 bg-sky-400/20"
                  style={{
                    left: `${Math.min(boxDraft.startX, boxDraft.currX) * 100}%`,
                    top: `${Math.min(boxDraft.startY, boxDraft.currY) * 100}%`,
                    width: `${Math.abs(boxDraft.currX - boxDraft.startX) * 100}%`,
                    height: `${Math.abs(boxDraft.currY - boxDraft.startY) * 100}%`,
                  }}
                />
              )}

              {/* 5. Module 03 Interactive Anatomical Pins */}
              {learningPins.map((pin) => {
                const isSelected = activeLearningPinId === pin.id;
                return (
                  <button
                    key={pin.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectLearningPin?.(pin.id);
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium text-white shadow-lg transition-all ${
                      isSelected ? "scale-110 ring-2 ring-white" : "opacity-90 hover:scale-105"
                    }`}
                    style={{
                      left: `${pin.x * 100}%`,
                      top: `${pin.y * 100}%`,
                      backgroundColor: pin.colorHex,
                    }}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-white" />
                    <span className="whitespace-nowrap">{pin.label}</span>
                  </button>
                );
              })}

              {/* Live Brush Reticle Preview while hovering in Circle Mark mode */}
              {!effectivePanMode && drawShape === "circle" && hoverNorm && onAddAnnotation && (
                <div
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-sky-300/90 bg-sky-400/10"
                  style={{
                    left: `${hoverNorm.x * 100}%`,
                    top: `${hoverNorm.y * 100}%`,
                    width: `${annotationRadius * 2 * 100}%`,
                    aspectRatio: "1 / 1",
                  }}
                />
              )}
            </div>
          </div>
        )}

        {/* Optical Status Overlay */}
        <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-md bg-slate-950/75 px-2.5 py-1 font-mono text-[11px] text-slate-200 ring-1 ring-white/10 backdrop-blur-sm">
          <span className="font-semibold text-teal-300">{caseCode}</span>
          <span className="text-slate-500">·</span>
          <span>{eyeSide}</span>
          {redFreeMode && (
            <>
              <span className="text-slate-500">·</span>
              <span className="text-emerald-400">RED-FREE</span>
            </>
          )}
        </div>

        {/* Clinical Annotation Hover Detail Pill */}
        {allowClinicalAnnotations && showClinicalAnnotations && hoveredAnnotationId && (
          <div className="pointer-events-none absolute bottom-3 left-3 max-w-md rounded-lg bg-slate-950/90 px-3 py-2 text-xs text-slate-100 ring-1 ring-white/15 backdrop-blur">
            {(() => {
              const ann = clinicalAnnotations.find((a) => a.id === hoveredAnnotationId);
              if (!ann) return null;
              const meta = LESION_BY_ID[ann.category];
              return (
                <>
                  <p className="font-semibold" style={{ color: meta.colorHex }}>
                    {meta.name} · {ann.anatomicalZone}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-300">{ann.description}</p>
                </>
              );
            })()}
          </div>
        )}
      </div>

      {/* Bottom Image Metadata Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-3.5 py-2 font-mono text-[11px] text-slate-600">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            <strong className="font-semibold text-slate-800">FOV:</strong> {fieldOfView}
          </span>
          <span>
            <strong className="font-semibold text-slate-800">Res:</strong> {resolutionLabel}
          </span>
          <span>
            <strong className="font-semibold text-slate-800">Cursor:</strong>{" "}
            {hoverNorm ? `${hoverNorm.x.toFixed(2)}, ${hoverNorm.y.toFixed(2)}` : "—"}
          </span>
        </div>
        <div className="truncate text-[11px] text-slate-500">
          {sourceCredit} · {license}
        </div>
      </div>
    </div>
  );
}
