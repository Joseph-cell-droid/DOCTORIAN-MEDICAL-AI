/**
 * Electron ML Training Engine powered by TensorFlow.js (@tensorflow/tfjs)
 * -----------------------------------------------------------------------
 * Trains a multi-layer deep neural classifier (Dense -> Dropout -> Dense -> Softmax)
 * with Adam optimization and L2 regularization directly on the device CPU/WebGL
 * across Hugging Face open medical/science datasets and clinical protocols.
 */

import * as tf from '@tensorflow/tfjs';
import { CPU_EMBED_DIM, CPU_HIDDEN_DIM } from './localCpuMathKernel';

export interface SerializedTfjsLayerWeights {
  name: string;
  units: number;
  kernelShape: number[];
  kernel: number[];
  bias: number[];
}

export interface SerializedElectronTfjsModel {
  modelName: 'Electron';
  framework: string;
  backend: string;
  embedDim: number;
  hiddenDim: number;
  bottleneckDim: number;
  numClasses: number;
  categories: string[];
  totalParams: number;
  epochsTrained: number;
  finalLoss: number;
  finalAccuracy: number;
  valLoss: number;
  valAccuracy: number;
  trainedAt: string;
  layers: SerializedTfjsLayerWeights[];
}

export interface TfjsEpochTelemetry {
  epoch: number;
  totalEpochs: number;
  loss: number;
  accuracy: number;
  valLoss: number;
  valAccuracy: number;
  durationMs: number;
}

export interface ElectronTfjsTrainResult {
  tfjsModel: SerializedElectronTfjsModel;
  epochLogs: TfjsEpochTelemetry[];
  totalDurationMs: number;
}

function createElectronSequentialModel(
  embedDim: number,
  hiddenDim: number,
  bottleneckDim: number,
  numClasses: number,
  learningRate: number
): tf.LayersModel {
  const model = tf.sequential({ name: 'ElectronMedicalLocalAI' });
  model.add(
    tf.layers.dense({
      name: 'electron_encoder_1',
      inputShape: [embedDim],
      units: hiddenDim,
      activation: 'relu',
      kernelInitializer: 'heNormal',
      kernelRegularizer: tf.regularizers.l2({ l2: 0.00025 })
    })
  );
  model.add(tf.layers.dropout({ name: 'electron_reg_dropout', rate: 0.15 }));
  model.add(
    tf.layers.dense({
      name: 'electron_clinical_bottleneck',
      units: bottleneckDim,
      activation: 'relu',
      kernelInitializer: 'heNormal',
      kernelRegularizer: tf.regularizers.l2({ l2: 0.0002 })
    })
  );
  model.add(
    tf.layers.dense({
      name: 'electron_specialty_head',
      units: numClasses,
      activation: 'softmax',
      kernelInitializer: 'glorotUniform'
    })
  );

  model.compile({
    optimizer: tf.train.adam(learningRate),
    loss: 'categoricalCrossentropy',
    metrics: ['accuracy']
  });

  return model;
}

function hydrateSequentialModel(
  snapshot: SerializedElectronTfjsModel,
  learningRate: number
): tf.LayersModel {
  const model = createElectronSequentialModel(
    snapshot.embedDim,
    snapshot.hiddenDim,
    snapshot.bottleneckDim,
    snapshot.numClasses,
    learningRate
  );

  const denseLayers = model.layers.filter(
    (l) => l.name.startsWith('electron_') && l.getWeights().length === 2
  );

  if (denseLayers.length === snapshot.layers.length) {
    for (let i = 0; i < denseLayers.length; i++) {
      const saved = snapshot.layers[i];
      const kTensor = tf.tensor(saved.kernel, saved.kernelShape, 'float32');
      const bTensor = tf.tensor1d(saved.bias, 'float32');
      denseLayers[i].setWeights([kTensor, bTensor]);
      kTensor.dispose();
      bTensor.dispose();
    }
  }
  return model;
}

function serializeSequentialModel(
  model: tf.LayersModel,
  categories: string[],
  meta: {
    embedDim: number;
    hiddenDim: number;
    bottleneckDim: number;
    epochsTrained: number;
    finalLoss: number;
    finalAccuracy: number;
    valLoss: number;
    valAccuracy: number;
  }
): SerializedElectronTfjsModel {
  const denseLayers = model.layers.filter(
    (l) => l.name.startsWith('electron_') && l.getWeights().length === 2
  );
  const layers: SerializedTfjsLayerWeights[] = denseLayers.map((layer) => {
    const [kTensor, bTensor] = layer.getWeights();
    return {
      name: layer.name,
      units: bTensor.shape[0] || 0,
      kernelShape: [...kTensor.shape],
      kernel: Array.from(kTensor.dataSync()).map((v) => Number(v.toFixed(6))),
      bias: Array.from(bTensor.dataSync()).map((v) => Number(v.toFixed(6)))
    };
  });

  return {
    modelName: 'Electron',
    framework: `@tensorflow/tfjs v${tf.version.tfjs}`,
    backend: tf.getBackend() || 'cpu',
    embedDim: meta.embedDim,
    hiddenDim: meta.hiddenDim,
    bottleneckDim: meta.bottleneckDim,
    numClasses: categories.length,
    categories: [...categories],
    totalParams: model.countParams(),
    epochsTrained: meta.epochsTrained,
    finalLoss: Number(meta.finalLoss.toFixed(4)),
    finalAccuracy: Number(meta.finalAccuracy.toFixed(4)),
    valLoss: Number(meta.valLoss.toFixed(4)),
    valAccuracy: Number(meta.valAccuracy.toFixed(4)),
    trainedAt: new Date().toISOString(),
    layers
  };
}

/**
 * Train Electron neural network with TensorFlow.js Adam optimizer & categorical cross-entropy
 */
export async function trainElectronWithTfjs(
  samples: Array<{ vector: number[]; classIndex: number }>,
  categories: string[],
  options?: {
    epochs?: number;
    batchSize?: number;
    learningRate?: number;
    existingModel?: SerializedElectronTfjsModel | null;
    onEpoch?: (telemetry: TfjsEpochTelemetry) => void;
  }
): Promise<ElectronTfjsTrainResult> {
  await tf.ready();
  const totalStart = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const epochs = Math.max(1, Math.min(30, options?.epochs ?? 8));
  const batchSize = Math.max(8, Math.min(64, options?.batchSize ?? 32));
  const learningRate = options?.learningRate ?? 0.008;
  const bottleneckDim = 64;
  const numClasses = Math.max(1, categories.length);

  const validExisting =
    options?.existingModel &&
    options.existingModel.embedDim === CPU_EMBED_DIM &&
    options.existingModel.hiddenDim === CPU_HIDDEN_DIM &&
    options.existingModel.numClasses === numClasses &&
    Array.isArray(options.existingModel.layers) &&
    options.existingModel.layers.length === 3
      ? options.existingModel
      : null;

  const model = validExisting
    ? hydrateSequentialModel(validExisting, learningRate)
    : createElectronSequentialModel(CPU_EMBED_DIM, CPU_HIDDEN_DIM, bottleneckDim, numClasses, learningRate);

  const sampleCount = samples.length;
  const xsData = new Float32Array(sampleCount * CPU_EMBED_DIM);
  const labelIndices = new Int32Array(sampleCount);

  for (let i = 0; i < sampleCount; i++) {
    const s = samples[i];
    const offset = i * CPU_EMBED_DIM;
    for (let j = 0; j < CPU_EMBED_DIM; j++) {
      xsData[offset + j] = s.vector[j] || 0;
    }
    labelIndices[i] = Math.max(0, Math.min(numClasses - 1, s.classIndex));
  }

  const xs = tf.tensor2d(xsData, [sampleCount, CPU_EMBED_DIM], 'float32');
  const labelTensor = tf.tensor1d(labelIndices, 'int32');
  const ys = tf.oneHot(labelTensor, numClasses);
  labelTensor.dispose();

  const epochLogs: TfjsEpochTelemetry[] = [];
  let epochStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let lastLoss = validExisting?.finalLoss ?? 1.5;
  let lastAcc = validExisting?.finalAccuracy ?? 0;
  let lastValLoss = validExisting?.valLoss ?? 1.5;
  let lastValAcc = validExisting?.valAccuracy ?? 0;

  try {
    await model.fit(xs, ys, {
      epochs,
      batchSize,
      validationSplit: sampleCount >= 30 ? 0.12 : 0,
      shuffle: true,
      verbose: 0,
      callbacks: {
        onEpochBegin: () => {
          epochStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
        },
        onEpochEnd: (epoch, logs) => {
          const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
          lastLoss = Number(logs?.loss ?? lastLoss);
          lastAcc = Number(logs?.acc ?? logs?.accuracy ?? lastAcc);
          lastValLoss = Number(logs?.val_loss ?? lastLoss);
          lastValAcc = Number(logs?.val_acc ?? logs?.val_accuracy ?? lastAcc);
          const item: TfjsEpochTelemetry = {
            epoch: epoch + 1,
            totalEpochs: epochs,
            loss: Number(lastLoss.toFixed(4)),
            accuracy: Number(lastAcc.toFixed(4)),
            valLoss: Number(lastValLoss.toFixed(4)),
            valAccuracy: Number(lastValAcc.toFixed(4)),
            durationMs: Math.max(1, Math.round(now - epochStart))
          };
          epochLogs.push(item);
          options?.onEpoch?.(item);
        }
      }
    });

    const totalEnd = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const tfjsModel = serializeSequentialModel(model, categories, {
      embedDim: CPU_EMBED_DIM,
      hiddenDim: CPU_HIDDEN_DIM,
      bottleneckDim,
      epochsTrained: (validExisting?.epochsTrained ?? 0) + epochs,
      finalLoss: lastLoss,
      finalAccuracy: lastAcc,
      valLoss: lastValLoss,
      valAccuracy: lastValAcc
    });

    return {
      tfjsModel,
      epochLogs,
      totalDurationMs: Math.max(1, Math.round(totalEnd - totalStart))
    };
  } finally {
    xs.dispose();
    ys.dispose();
    model.dispose();
  }
}

/**
 * Fast synchronous Dense-ReLU-Dense-Softmax forward pass using TensorFlow.js-trained layers
 * (zero tensor allocation overhead during interactive clinical & natural-language chat)
 */
export function forwardElectronTfjsLayers(
  x: Float32Array,
  snapshot: SerializedElectronTfjsModel
): Float32Array | null {
  if (!snapshot || !Array.isArray(snapshot.layers) || snapshot.layers.length !== 3) {
    return null;
  }

  let current = x;
  for (let lIdx = 0; lIdx < snapshot.layers.length; lIdx++) {
    const layer = snapshot.layers[lIdx];
    const inDim = layer.kernelShape[0];
    const outDim = layer.kernelShape[1] || layer.units;
    if (current.length !== inDim || outDim <= 0) return null;

    const next = new Float32Array(outDim);
    const { kernel, bias } = layer;

    for (let o = 0; o < outDim; o++) {
      let sum = bias[o] || 0;
      for (let i = 0; i < inDim; i++) {
        const xi = current[i];
        if (xi !== 0) {
          sum += xi * (kernel[i * outDim + o] || 0);
        }
      }
      next[o] = lIdx < snapshot.layers.length - 1 ? (sum > 0 ? sum : 0) : sum;
    }
    current = next;
  }

  // Final softmax stabilization on output logits
  let maxLogit = -Infinity;
  for (let i = 0; i < current.length; i++) {
    if (current[i] > maxLogit) maxLogit = current[i];
  }
  let sumExp = 0;
  const probs = new Float32Array(current.length);
  for (let i = 0; i < current.length; i++) {
    const e = Math.exp(Math.max(-30, Math.min(30, current[i] - maxLogit)));
    probs[i] = e;
    sumExp += e;
  }
  const inv = sumExp > 0 ? 1 / sumExp : 1 / current.length;
  for (let i = 0; i < probs.length; i++) probs[i] *= inv;
  return probs;
}
