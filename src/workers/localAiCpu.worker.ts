/**
 * Dedicated CPU Web Worker for Doctorian Local Neural AI
 * Performs multi-epoch SGD weight training & online reinforcement off the UI thread.
 */

import {
  SerializedCpuWeights,
  trainCpuNeuralEpochs,
  applyOnlineFeedbackSgdStep
} from '../services/localCpuMathKernel';

export type CpuWorkerRequest =
  | {
      type: 'TRAIN_CORPUS';
      requestId: string;
      samples: Array<{ vector: number[]; classIndex: number; weightMultiplier?: number }>;
      weights: SerializedCpuWeights;
      epochs: number;
      learningRate?: number;
    }
  | {
      type: 'FEEDBACK_STEP';
      requestId: string;
      queryVec: number[];
      weights: SerializedCpuWeights;
      positiveClassIdx?: number;
      negativeClassIdx?: number;
      learningRate?: number;
    };

export type CpuWorkerResponse =
  | {
      type: 'TRAIN_COMPLETE';
      requestId: string;
      weights: SerializedCpuWeights;
      loss: number;
      accuracy: number;
      durationMs: number;
    }
  | {
      type: 'FEEDBACK_COMPLETE';
      requestId: string;
      weights: SerializedCpuWeights;
    }
  | {
      type: 'ERROR';
      requestId: string;
      error: string;
    };

self.onmessage = (event: MessageEvent<CpuWorkerRequest>) => {
  const msg = event.data;
  try {
    if (msg.type === 'TRAIN_CORPUS') {
      const result = trainCpuNeuralEpochs(
        msg.samples,
        msg.weights,
        msg.epochs,
        msg.learningRate ?? 0.08
      );
      const reply: CpuWorkerResponse = {
        type: 'TRAIN_COMPLETE',
        requestId: msg.requestId,
        weights: result.weights,
        loss: result.loss,
        accuracy: result.accuracy,
        durationMs: result.durationMs
      };
      self.postMessage(reply);
    } else if (msg.type === 'FEEDBACK_STEP') {
      const updated = applyOnlineFeedbackSgdStep(
        new Float32Array(msg.queryVec),
        msg.weights,
        {
          positiveClassIdx: msg.positiveClassIdx,
          negativeClassIdx: msg.negativeClassIdx,
          learningRate: msg.learningRate
        }
      );
      const reply: CpuWorkerResponse = {
        type: 'FEEDBACK_COMPLETE',
        requestId: msg.requestId,
        weights: updated
      };
      self.postMessage(reply);
    }
  } catch (err: any) {
    const reply: CpuWorkerResponse = {
      type: 'ERROR',
      requestId: msg?.requestId || 'unknown',
      error: err?.message || 'CPU worker execution error'
    };
    self.postMessage(reply);
  }
};
