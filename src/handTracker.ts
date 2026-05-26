import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";

/**
 * MediaPipe 输出的单个手部关键点。
 * x/y 是 0~1 的归一化坐标，z 表示相对深度。
 */
export interface Landmark {
  x: number;
  y: number;
  z: number;
}

export interface HandData {
  landmarks: Landmark[] | null;
}

/**
 * 封装 MediaPipe Tasks Vision HandLandmarker。
 * 负责加载 WASM/模型，并在视频帧上检测单手 21 个关键点。
 */
export class HandTracker {
  private handLandmarker: HandLandmarker | null = null;

  async initialize(): Promise<void> {
    const vision = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm",
    );

    this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath:
          "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
        delegate: "GPU",
      },
      runningMode: "VIDEO",
      numHands: 1,
    });
  }

  detect(video: HTMLVideoElement): HandData {
    if (!this.handLandmarker || video.readyState < 2) {
      return { landmarks: null };
    }

    const result = this.handLandmarker.detectForVideo(video, performance.now());
    const firstHand = result.landmarks[0];

    return {
      landmarks: firstHand
        ? firstHand.map((point) => ({ x: point.x, y: point.y, z: point.z }))
        : null,
    };
  }
}
