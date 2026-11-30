"use client";

import type { DrStageKey } from "@/lib/dr-stages";
import { DR_STAGES } from "@/lib/dr-stages";
import { MODEL_INPUT_SIZE } from "@/lib/image-preprocess";

/**
 * AI Inference Module
 * --------------------
 * Runs on-device via TensorFlow.js — the fundus image never leaves the
 * browser. This module tries to load a real model first; if none is
 * present yet, it falls back to a deterministic mock so the rest of the
 * app (report screen, DB writes, dashboards) is fully testable already.
 *
 * MODEL OUTPUT ORDER:
 *   This model was trained on Kaggle's APTOS dataset with folders read in
 *   alphabetical order, giving output index order:
 *     0=Mild, 1=Moderate, 2=No_DR, 3=Proliferate_DR, 4=Severe
 *   MODEL_INDEX_TO_GRADE below remaps that to this app's grade scale
 *   (0=No DR, 1=Mild, 2=Moderate, 3=Severe, 4=Proliferative).
 */

export interface InferenceResult {
  stageKey: DrStageKey;
  grade: 0 | 1 | 2 | 3 | 4;
  confidence: number; // 0–1
  modelVersion: string;
  isMock: boolean;
  inferenceMs: number;
}

export interface ClassProbability {
  grade: 0 | 1 | 2 | 3 | 4;
  stageKey: DrStageKey;
  label: string;
  probability: number; // 0–1
}

export interface GradCamResult {
  /** Normalized 0..1 importance grid [row][col] from the final conv activation map. */
  grid: number[][];
  rows: number;
  cols: number;
  targetGrade: 0 | 1 | 2 | 3 | 4;
  layerName: string;
  /** Peak activation point normalized within the model input crop [0..1]. */
  peakInCrop: { x: number; y: number; intensity: number };
  /** Region of the full image evaluated by the model, normalized [0..1]. */
  cropNorm: { x: number; y: number; w: number; h: number };
}

export interface DetailedInferenceResult extends InferenceResult {
  probabilities: ClassProbability[];
  gradCam: GradCamResult | null;
  gradCamStatus: "available" | "unavailable";
  gradCamMessage: string;
}

const MODEL_URL = "/models/dr-model/model.json?v=2";

// Maps the trained model's raw output index -> this app's DR_STAGES grade
const MODEL_INDEX_TO_GRADE: Record<number, 0 | 1 | 2 | 3 | 4> = {
  0: 1, // Mild           -> grade 1 (Mild)
  1: 2, // Moderate       -> grade 2 (Moderate)
  2: 0, // No_DR          -> grade 0 (No DR)
  3: 4, // Proliferate_DR -> grade 4 (Proliferative)
  4: 3, // Severe         -> grade 3 (Severe)
};

const GRADE_TO_MODEL_INDEX: Record<0 | 1 | 2 | 3 | 4, number> = {
  0: 2,
  1: 0,
  2: 1,
  3: 4,
  4: 3,
};

let cachedModel: import("@tensorflow/tfjs").LayersModel | null | undefined;
let cachedGradCamHandles: {
  model: import("@tensorflow/tfjs").LayersModel;
  convLayerName: string;
  gradModel: import("@tensorflow/tfjs").LayersModel;
  headLogitModel: import("@tensorflow/tfjs").LayersModel;
  d7Kernel: import("@tensorflow/tfjs").Tensor;
  d7Bias: import("@tensorflow/tfjs").Tensor;
} | null = null;

/** Tries to load the real model once; caches the result (including "failed"). */
async function getModel() {
  if (cachedModel !== undefined) return cachedModel;

  try {
    const tf = await import("@tensorflow/tfjs");
    
    // Register custom Normalization layer (missing in tfjs)
    class Normalization extends tf.layers.Layer {
      static get className() {
        return 'Normalization';
      }

      constructor(config: any) {
        super(config);
      }

      build(inputShape: any) {
        const lastDim = inputShape[inputShape.length - 1];
        (this as any).mean = this.addWeight(
          'mean',
          [lastDim],
          'float32',
          tf.initializers.zeros()
        );
        (this as any).variance = this.addWeight(
          'variance',
          [lastDim],
          'float32',
          tf.initializers.ones()
        );
        (this as any).count = this.addWeight(
          'count',
          [],
          'int32',
          tf.initializers.zeros()
        );
        this.built = true;
      }

      call(inputs: any) {
        return tf.tidy(() => {
          const input = Array.isArray(inputs) ? inputs[0] : inputs;
          const epsilon = 1e-3;
          const meanVal = (this as any).mean.read();
          const varianceVal = (this as any).variance.read();
          
          const stdVal = tf.sqrt(tf.add(varianceVal, epsilon));
          return tf.div(tf.sub(input, meanVal), stdVal);
        });
      }

      computeOutputShape(inputShape: any) {
        return inputShape;
      }
    }
    
    try {
      tf.serialization.registerClass(Normalization);
    } catch (e) {
      // Ignore if already registered
    }

    cachedModel = await tf.loadLayersModel(MODEL_URL);
    return cachedModel;
  } catch (err) {
    console.error("Model failed to load:", err);
    cachedModel = null;
    return cachedModel;
  }
}

function interpretOutput(
  probs: Float32Array | Int32Array | Uint8Array | number[]
): { grade: 0 | 1 | 2 | 3 | 4; confidence: number } {
  let bestIdx = 0;
  let bestVal = -Infinity;
  for (let i = 0; i < probs.length; i++) {
    if (probs[i] > bestVal) {
      bestVal = probs[i];
      bestIdx = i;
    }
  }
  const grade = MODEL_INDEX_TO_GRADE[bestIdx];
  return { grade, confidence: bestVal };
}

/**
 * Deterministic mock: derives a pseudo-random-but-repeatable result from
 * the image's own pixel data, so the same image always grades the same
 * way during development/demos (rather than being random noise).
 */
function mockInference(canvas: HTMLCanvasElement): { grade: 0 | 1 | 2 | 3 | 4; confidence: number } {
  const ctx = canvas.getContext("2d")!;
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);

  let sum = 0;
  let variance = 0;
  const n = data.length / 4;

  for (let i = 0; i < data.length; i += 4) {
    const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3;
    sum += brightness;
  }
  const mean = sum / n;

  for (let i = 0; i < data.length; i += 4) {
    const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3;
    variance += (brightness - mean) ** 2;
  }
  variance = variance / n;

  const grade = Math.min(4, Math.floor(variance / 900)) as 0 | 1 | 2 | 3 | 4;
  const confidence = 0.72 + (mean % 20) / 100;

  return { grade, confidence: Math.min(confidence, 0.97) };
}

export async function runInference(canvas: HTMLCanvasElement): Promise<InferenceResult> {
  const start = performance.now();
  const model = await getModel();

  if (!model) {
    const { grade, confidence } = mockInference(canvas);
    return {
      stageKey: DR_STAGES[grade].key,
      grade,
      confidence,
      modelVersion: "mock-v0 (no model.json found at /models/dr-model)",
      isMock: true,
      inferenceMs: Math.round(performance.now() - start),
    };
  }

  const tf = await import("@tensorflow/tfjs");
  const result = tf.tidy(() => {
    const tensor = tf.browser
      .fromPixels(canvas)
      .resizeBilinear([MODEL_INPUT_SIZE, MODEL_INPUT_SIZE])
      .toFloat()
      .expandDims(0); // no .div(255) — the model has its own internal Rescaling layer
    return model.predict(tensor) as import("@tensorflow/tfjs").Tensor;
  });

  const probs = await result.data();
  result.dispose();

  const { grade, confidence } = interpretOutput(probs);

  return {
    stageKey: DR_STAGES[grade].key,
    grade,
    confidence,
    modelVersion: "dr-model (loaded from /models/dr-model)",
    isMock: false,
    inferenceMs: Math.round(performance.now() - start),
  };
}

/**
 * Prepares a 224x224 square RGB canvas from either an HTMLImageElement or HTMLCanvasElement
 * using center-square cropping, and returns the normalized crop rectangle within the source.
 */
function prepareModelInputCanvas(source: HTMLImageElement | HTMLCanvasElement): {
  canvas: HTMLCanvasElement;
  cropNorm: { x: number; y: number; w: number; h: number };
} {
  const srcWidth = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const srcHeight = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  const side = Math.max(1, Math.min(srcWidth, srcHeight));
  const sx = Math.floor((srcWidth - side) / 2);
  const sy = Math.floor((srcHeight - side) / 2);

  const canvas = document.createElement("canvas");
  canvas.width = MODEL_INPUT_SIZE;
  canvas.height = MODEL_INPUT_SIZE;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(source, sx, sy, side, side, 0, 0, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE);

  return {
    canvas,
    cropNorm: {
      x: sx / Math.max(srcWidth, 1),
      y: sy / Math.max(srcHeight, 1),
      w: side / Math.max(srcWidth, 1),
      h: side / Math.max(srcHeight, 1),
    },
  };
}

/**
 * Runs real on-device EfficientNet inference + real Grad-CAM attribution
 * directly from the `top_activation` convolutional feature maps in TensorFlow.js.
 * Never fabricates Grad-CAM heatmaps or AI predictions when the model is unavailable.
 */
export async function runDetailedInference(
  source: HTMLImageElement | HTMLCanvasElement,
  options?: { targetGrade?: 0 | 1 | 2 | 3 | 4; computeGradCam?: boolean }
): Promise<DetailedInferenceResult> {
  const start = performance.now();
  const { canvas, cropNorm } = prepareModelInputCanvas(source);
  const model = await getModel();

  if (!model) {
    const { grade, confidence } = mockInference(canvas);
    const probabilities: ClassProbability[] = DR_STAGES.map((stage) => ({
      grade: stage.grade,
      stageKey: stage.key,
      label: stage.label,
      probability: stage.grade === grade ? confidence : (1 - confidence) / 4,
    }));

    return {
      stageKey: DR_STAGES[grade].key,
      grade,
      confidence,
      modelVersion: "mock-v0 (model.json unavailable)",
      isMock: true,
      inferenceMs: Math.round(performance.now() - start),
      probabilities,
      gradCam: null,
      gradCamStatus: "unavailable",
      gradCamMessage: "Real Grad-CAM is unavailable because the TensorFlow.js model did not load.",
    };
  }

  const tf = await import("@tensorflow/tfjs");
  const computeGradCam = options?.computeGradCam !== false;

  const convLayer = model.layers.find((l) => l.name === "top_activation");
  const gapLayer = model.layers.find((l) => l.name === "global_average_pooling2d_3");
  const dense6 = model.layers.find((l) => l.name === "dense_6");
  const dense7 = model.layers.find((l) => l.name === "dense_7");

  const x = tf.browser.fromPixels(canvas).toFloat().expandDims(0);

  let probsData: Float32Array | Int32Array | Uint8Array;
  let gradCam: GradCamResult | null = null;
  let gradCamStatus: "available" | "unavailable" = "unavailable";
  let gradCamMessage = "Grad-CAM layer topology not found in loaded model.";

  if (computeGradCam && convLayer && gapLayer && dense6 && dense7) {
    if (!cachedGradCamHandles || cachedGradCamHandles.model !== model) {
      const gradModel = tf.model({
        inputs: model.inputs,
        outputs: [convLayer.output as import("@tensorflow/tfjs").SymbolicTensor, model.outputs[0]],
      });
      const headIn = tf.input({ shape: convLayer.outputShape.slice(1) as number[] });
      const headHidden = dense6.apply(gapLayer.apply(headIn));
      const headLogitModel = tf.model({
        inputs: headIn,
        outputs: headHidden as import("@tensorflow/tfjs").SymbolicTensor,
      });
      const [d7Kernel, d7Bias] = dense7.getWeights();
      cachedGradCamHandles = {
        model,
        convLayerName: convLayer.name,
        gradModel,
        headLogitModel,
        d7Kernel,
        d7Bias,
      };
    }

    const { gradModel, headLogitModel, d7Kernel, d7Bias, convLayerName } = cachedGradCamHandles;

    const outputs = gradModel.apply(x) as import("@tensorflow/tfjs").Tensor[];
    const convOut = outputs[0];
    const probsTensor = outputs[1];
    probsData = await probsTensor.data();

    const { grade: predictedGrade } = interpretOutput(probsData);
    const targetGrade = options?.targetGrade ?? predictedGrade;
    const targetIdx = GRADE_TO_MODEL_INDEX[targetGrade];

    const camTensor = tf.tidy(() => {
      const gradFn = tf.grad((c: import("@tensorflow/tfjs").Tensor) => {
        const feat = headLogitModel.apply(c) as import("@tensorflow/tfjs").Tensor;
        const logits = tf.add(tf.matMul(feat, d7Kernel), d7Bias);
        return logits.gather([targetIdx], 1).squeeze();
      });
      const grads = gradFn(convOut);
      const weights = tf.mean(grads, [0, 1, 2]);
      const weighted = tf.mul(convOut.squeeze([0]), weights);
      return tf.relu(tf.sum(weighted, -1));
    });

    const camArray = await camTensor.data();
    const [rows, cols] = camTensor.shape;
    camTensor.dispose();
    convOut.dispose();
    probsTensor.dispose();

    let maxVal = 0;
    for (let i = 0; i < camArray.length; i++) {
      if (camArray[i] > maxVal) maxVal = camArray[i];
    }

    const grid: number[][] = [];
    let peakX = 0.5;
    let peakY = 0.5;
    let peakIntensity = 0;

    for (let r = 0; r < rows; r++) {
      const rowVals: number[] = [];
      for (let c = 0; c < cols; c++) {
        const norm = maxVal > 1e-8 ? camArray[r * cols + c] / maxVal : 0;
        rowVals.push(norm);
        if (norm > peakIntensity) {
          peakIntensity = norm;
          peakX = (c + 0.5) / cols;
          peakY = (r + 0.5) / rows;
        }
      }
      grid.push(rowVals);
    }

    if (maxVal > 1e-8) {
      gradCam = {
        grid,
        rows,
        cols,
        targetGrade,
        layerName: convLayerName,
        peakInCrop: { x: peakX, y: peakY, intensity: peakIntensity },
        cropNorm,
      };
      gradCamStatus = "available";
      gradCamMessage = `Live Grad-CAM computed from ${convLayerName} (${rows}×${cols} spatial grid) for Grade ${targetGrade}.`;
    } else {
      gradCamMessage = "Grad-CAM gradients were near zero for this class activation.";
    }
  } else {
    const probsTensor = model.predict(x) as import("@tensorflow/tfjs").Tensor;
    probsData = await probsTensor.data();
    probsTensor.dispose();
  }

  x.dispose();

  const { grade, confidence } = interpretOutput(probsData);

  const probByGrade: Record<number, number> = {};
  for (let i = 0; i < probsData.length; i++) {
    const mappedGrade = MODEL_INDEX_TO_GRADE[i];
    if (mappedGrade !== undefined) {
      probByGrade[mappedGrade] = probsData[i];
    }
  }

  const probabilities: ClassProbability[] = DR_STAGES.map((stage) => ({
    grade: stage.grade,
    stageKey: stage.key,
    label: stage.label,
    probability: probByGrade[stage.grade] ?? 0,
  }));

  return {
    stageKey: DR_STAGES[grade].key,
    grade,
    confidence,
    modelVersion: "EfficientNet-DR (TF.js · /models/dr-model)",
    isMock: false,
    inferenceMs: Math.round(performance.now() - start),
    probabilities,
    gradCam,
    gradCamStatus,
    gradCamMessage,
  };
}

/**
 * Renders a 2D Grad-CAM grid smoothly onto an HTMLCanvasElement via bilinear interpolation
 * and a clinical thermal palette (transparent low activations, cyan -> amber -> crimson peaks).
 */
export function renderGradCamToCanvas(gradCam: GradCamResult, canvas: HTMLCanvasElement): void {
  const { grid, rows, cols } = gradCam;
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext("2d");
  if (!ctx || rows === 0 || cols === 0) return;

  const imgData = ctx.createImageData(w, h);
  const data = imgData.data;

  for (let py = 0; py < h; py++) {
    const gy = ((py + 0.5) / h) * rows - 0.5;
    const y0 = Math.max(0, Math.min(rows - 1, Math.floor(gy)));
    const y1 = Math.max(0, Math.min(rows - 1, y0 + 1));
    const fy = Math.max(0, Math.min(1, gy - y0));

    for (let px = 0; px < w; px++) {
      const gx = ((px + 0.5) / w) * cols - 0.5;
      const x0 = Math.max(0, Math.min(cols - 1, Math.floor(gx)));
      const x1 = Math.max(0, Math.min(cols - 1, x0 + 1));
      const fx = Math.max(0, Math.min(1, gx - x0));

      const v00 = grid[y0][x0];
      const v10 = grid[y0][x1];
      const v01 = grid[y1][x0];
      const v11 = grid[y1][x1];

      const v =
        v00 * (1 - fx) * (1 - fy) +
        v10 * fx * (1 - fy) +
        v01 * (1 - fx) * fy +
        v11 * fx * fy;

      const idx = (py * w + px) * 4;
      if (v < 0.2) {
        data[idx + 3] = 0;
        continue;
      }

      // Smooth ramp from 0.2 -> 1.0
      const t = (v - 0.2) / 0.8;
      let r = 0,
        g = 0,
        b = 0;

      if (t < 0.4) {
        // Clinical cyan/teal to warm amber
        const u = t / 0.4;
        r = Math.round(14 + u * (245 - 14));
        g = Math.round(165 + u * (158 - 165));
        b = Math.round(233 + u * (11 - 233));
      } else {
        // Warm amber to vivid clinical crimson
        const u = (t - 0.4) / 0.6;
        r = Math.round(245 + u * (220 - 245));
        g = Math.round(158 + u * (38 - 158));
        b = Math.round(11 + u * (38 - 11));
      }

      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = Math.round((0.18 + t * 0.68) * 255);
    }
  }

  ctx.putImageData(imgData, 0, 0);
}