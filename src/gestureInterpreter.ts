import type { Landmark } from "./handTracker";

export interface Point2D {
  x: number;
  y: number;
}

export interface GestureState {
  indexTip: Point2D | null;
  thumbTip: Point2D | null;
  palmCenter: Point2D | null;
  isPinching: boolean;
  pinchStrength: number;
  isOpenPalm: boolean;
  isWaving: boolean;
  waveVelocity: Point2D;
}

const WRIST = 0;
const THUMB_TIP = 4;
const INDEX_TIP = 8;
const MIDDLE_MCP = 9;
const MIDDLE_TIP = 12;
const RING_TIP = 16;
const PINKY_TIP = 20;

const FINGER_MCPS = [2, 5, 9, 13, 17];
const FINGER_TIPS = [THUMB_TIP, INDEX_TIP, MIDDLE_TIP, RING_TIP, PINKY_TIP];
const PALM_POINTS = [WRIST, 5, 9, 13, 17];

const EMPTY_GESTURE: GestureState = {
  indexTip: null,
  thumbTip: null,
  palmCenter: null,
  isPinching: false,
  pinchStrength: 0,
  isOpenPalm: false,
  isWaving: false,
  waveVelocity: { x: 0, y: 0 },
};

function distance(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function pointOf(landmarks: Landmark[], index: number): Point2D {
  return { x: landmarks[index].x, y: landmarks[index].y };
}

function averagePoint(landmarks: Landmark[], indexes: number[]): Point2D {
  const sum = indexes.reduce(
    (acc, index) => {
      acc.x += landmarks[index].x;
      acc.y += landmarks[index].y;
      return acc;
    },
    { x: 0, y: 0 },
  );

  return { x: sum.x / indexes.length, y: sum.y / indexes.length };
}

/**
 * 通过“指尖到掌心距离 / MCP 到掌心距离”估算手指是否伸展。
 * 这个判断不依赖屏幕方向，适合摄像头里的自然手势。
 */
function isFingerExtended(
  landmarks: Landmark[],
  tipIndex: number,
  mcpIndex: number,
  palmCenter: Point2D,
): boolean {
  const tipDistance = distance(pointOf(landmarks, tipIndex), palmCenter);
  const mcpDistance = distance(pointOf(landmarks, mcpIndex), palmCenter);
  return mcpDistance > 0 && tipDistance / mcpDistance > 1.25;
}

/**
 * 将 21 个手部关键点解释为粒子系统需要的高层手势状态。
 */
export class GestureInterpreter {
  private wristHistory: Array<{ point: Point2D; time: number }> = [];
  private readonly maxHistoryLength = 10;

  interpret(landmarks: Landmark[] | null): GestureState {
    if (!landmarks || landmarks.length < 21) {
      this.reset();
      return { ...EMPTY_GESTURE, waveVelocity: { x: 0, y: 0 } };
    }

    const indexTip = pointOf(landmarks, INDEX_TIP);
    const thumbTip = pointOf(landmarks, THUMB_TIP);
    const palmCenter = averagePoint(landmarks, PALM_POINTS);

    const referenceDistance = distance(pointOf(landmarks, MIDDLE_MCP), pointOf(landmarks, WRIST));
    const normalizedPinch =
      referenceDistance > 0 ? distance(indexTip, thumbTip) / referenceDistance : 1;
    const isPinching = normalizedPinch < 0.23;
    const pinchStrength = Math.max(0, Math.min(1, 1 - normalizedPinch / 0.23));

    const extendedCount = FINGER_TIPS.filter((tipIndex, fingerIndex) =>
      isFingerExtended(landmarks, tipIndex, FINGER_MCPS[fingerIndex], palmCenter),
    ).length;
    const isOpenPalm = extendedCount >= 4 && !isPinching;

    const waveVelocity = this.updateWaveVelocity(pointOf(landmarks, WRIST));
    const isWaving = Math.abs(waveVelocity.x) > 1.35;

    return {
      indexTip,
      thumbTip,
      palmCenter,
      isPinching,
      pinchStrength,
      isOpenPalm,
      isWaving,
      waveVelocity,
    };
  }

  reset(): void {
    this.wristHistory = [];
  }

  private updateWaveVelocity(wrist: Point2D): Point2D {
    const now = performance.now();
    this.wristHistory.push({ point: wrist, time: now });

    if (this.wristHistory.length > this.maxHistoryLength) {
      this.wristHistory.shift();
    }

    if (this.wristHistory.length < 4) {
      return { x: 0, y: 0 };
    }

    const first = this.wristHistory[0];
    const last = this.wristHistory[this.wristHistory.length - 1];
    const seconds = (last.time - first.time) / 1000;

    if (seconds <= 0) {
      return { x: 0, y: 0 };
    }

    return {
      x: (last.point.x - first.point.x) / seconds,
      y: (last.point.y - first.point.y) / seconds,
    };
  }
}
