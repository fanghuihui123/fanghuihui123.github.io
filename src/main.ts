import { CanvasRenderer } from "./canvasRenderer";
import { GestureInterpreter, type GestureState, type Point2D } from "./gestureInterpreter";
import { HandTracker } from "./handTracker";
import { ParticleSystem } from "./ParticleSystem";
import "./style.css";

function requiredElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`页面缺少必要的 DOM 节点：${selector}`);
  }
  return element;
}

const video = requiredElement<HTMLVideoElement>("#webcam");
const canvas = requiredElement<HTMLCanvasElement>("#canvas");
const loadingOverlay = requiredElement<HTMLDivElement>("#loading-overlay");
const loadingText = requiredElement<HTMLParagraphElement>("#loading-text");
const gestureHint = requiredElement<HTMLDivElement>("#gesture-hint");

const ctx = canvas.getContext("2d");
if (!ctx) {
  throw new Error("当前浏览器不支持 Canvas 2D。");
}
const canvasContext = ctx;

const handTracker = new HandTracker();
const gestureInterpreter = new GestureInterpreter();
const particleSystem = new ParticleSystem(420);
const renderer = new CanvasRenderer(canvasContext);

let lastFrameTime = performance.now();

function setLoading(message: string): void {
  loadingText.textContent = message;
}

function resizeCanvas(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  canvasContext.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function viewWidth(): number {
  return canvas.width / Math.min(window.devicePixelRatio || 1, 2);
}

function viewHeight(): number {
  return canvas.height / Math.min(window.devicePixelRatio || 1, 2);
}

function mirrorPoint(point: Point2D | null): Point2D | null {
  return point ? { x: 1 - point.x, y: point.y } : null;
}

/**
 * 摄像头画面按自拍镜像显示，因此手势坐标也要镜像后再驱动粒子。
 */
function mirrorGesture(gesture: GestureState): GestureState {
  return {
    ...gesture,
    indexTip: mirrorPoint(gesture.indexTip),
    thumbTip: mirrorPoint(gesture.thumbTip),
    palmCenter: mirrorPoint(gesture.palmCenter),
    waveVelocity: { x: -gesture.waveVelocity.x, y: gesture.waveVelocity.y },
  };
}

function updateGestureHint(gesture: GestureState): void {
  if (gesture.isPinching) {
    gestureHint.textContent = "捏合：粒子向食指聚合";
  } else if (gesture.isOpenPalm) {
    gestureHint.textContent = "张掌：粒子向外扩散";
  } else if (gesture.isWaving) {
    gestureHint.textContent = "挥手：拖尾和风场增强";
  } else if (gesture.indexTip) {
    gestureHint.textContent = "食指控制粒子吸引点";
  } else {
    gestureHint.textContent = "";
  }
}

async function setupCamera(): Promise<void> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: "user",
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
  });

  video.srcObject = stream;
  await video.play();
}

function frame(): void {
  const now = performance.now();
  const deltaSeconds = (now - lastFrameTime) / 1000;
  lastFrameTime = now;

  const handData = handTracker.detect(video);
  const rawGesture = gestureInterpreter.interpret(handData.landmarks);
  const gesture = mirrorGesture(rawGesture);
  const width = viewWidth();
  const height = viewHeight();

  particleSystem.update(gesture, width, height, deltaSeconds);

  renderer.clear(width, height);
  renderer.drawBackground(video, width, height);
  renderer.drawParticles(particleSystem.particles, gesture);

  if (handData.landmarks) {
    renderer.drawHandSkeleton(handData.landmarks, width, height);
    renderer.drawGestureEffects(gesture, width, height);
  }

  updateGestureHint(gesture);
  requestAnimationFrame(frame);
}

async function main(): Promise<void> {
  try {
    setLoading("正在请求摄像头权限...");
    await setupCamera();

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
    particleSystem.init(viewWidth(), viewHeight());

    setLoading("正在加载 MediaPipe 手部识别模型...");
    await handTracker.initialize();

    loadingOverlay.classList.add("hidden");
    window.setTimeout(() => loadingOverlay.remove(), 650);

    lastFrameTime = performance.now();
    frame();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[main] 初始化失败", error);
    setLoading(`初始化失败：${message}。请确认摄像头可用，并通过 localhost 或 HTTPS 访问。`);
  }
}

main();
