import type { GestureState } from "./gestureInterpreter";
import type { Landmark } from "./handTracker";
import type { Particle } from "./ParticleSystem";

const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [0, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  [0, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  [0, 17],
  [17, 18],
  [18, 19],
  [19, 20],
  [5, 9],
  [9, 13],
  [13, 17],
];

/**
 * 只负责 Canvas 2D 绘制：视频背景、粒子、拖尾、手部骨架和手势反馈。
 */
export class CanvasRenderer {
  constructor(private readonly ctx: CanvasRenderingContext2D) {}

  clear(width: number, height: number): void {
    this.ctx.clearRect(0, 0, width, height);
  }

  drawBackground(video: HTMLVideoElement, width: number, height: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, width, height);
    ctx.restore();

    ctx.fillStyle = "rgba(5, 8, 12, 0.48)";
    ctx.fillRect(0, 0, width, height);
  }

  drawParticles(particles: Particle[], gesture: GestureState): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    for (const particle of particles) {
      const lifeRatio = particle.life / particle.maxLife;
      if (lifeRatio <= 0) continue;

      const hue = particle.hue + (gesture.isPinching ? 44 : gesture.isWaving ? 18 : 0);
      const alpha = Math.min(1, lifeRatio * 1.4);

      if (particle.trail.length > 2) {
        ctx.beginPath();
        ctx.moveTo(particle.trail[0].x, particle.trail[0].y);
        for (const point of particle.trail.slice(1)) {
          ctx.lineTo(point.x, point.y);
        }
        ctx.strokeStyle = `hsla(${hue}, 90%, 64%, ${alpha * 0.2})`;
        ctx.lineWidth = Math.max(1, particle.size * 0.55);
        ctx.stroke();
      }

      const radius = particle.size * (0.6 + lifeRatio);
      const glow = ctx.createRadialGradient(
        particle.x,
        particle.y,
        0,
        particle.x,
        particle.y,
        radius * 5,
      );
      glow.addColorStop(0, `hsla(${hue}, 95%, 72%, ${alpha})`);
      glow.addColorStop(0.35, `hsla(${hue}, 90%, 58%, ${alpha * 0.42})`);
      glow.addColorStop(1, `hsla(${hue}, 90%, 58%, 0)`);

      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, radius * 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `hsla(${hue}, 95%, 82%, ${alpha})`;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  drawHandSkeleton(landmarks: Landmark[], width: number, height: number): void {
    const ctx = this.ctx;
    const points = landmarks.map((point) => ({
      x: width - point.x * width,
      y: point.y * height,
    }));

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(94, 231, 255, 0.5)";
    ctx.lineWidth = 2;

    for (const [from, to] of HAND_CONNECTIONS) {
      ctx.beginPath();
      ctx.moveTo(points[from].x, points[from].y);
      ctx.lineTo(points[to].x, points[to].y);
      ctx.stroke();
    }

    for (const point of points) {
      ctx.fillStyle = "rgba(245, 252, 255, 0.88)";
      ctx.strokeStyle = "rgba(36, 210, 255, 0.85)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    const indexTip = points[8];
    ctx.strokeStyle = "rgba(255, 214, 88, 0.9)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(indexTip.x, indexTip.y, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawGestureEffects(gesture: GestureState, width: number, height: number): void {
    if (gesture.isPinching && gesture.indexTip) {
      this.drawPinchPulse(gesture.indexTip.x * width, gesture.indexTip.y * height, gesture);
    }

    if (gesture.isOpenPalm && gesture.palmCenter) {
      this.drawOpenPalmRing(gesture.palmCenter.x * width, gesture.palmCenter.y * height);
    }

    if (gesture.isWaving) {
      this.drawWindLines(width, height, gesture.waveVelocity.x);
    }
  }

  private drawPinchPulse(x: number, y: number, gesture: GestureState): void {
    const ctx = this.ctx;
    const pulse = 20 + Math.sin(performance.now() / 120) * 5;

    ctx.save();
    ctx.strokeStyle = `rgba(255, 139, 70, ${0.4 + gesture.pinchStrength * 0.35})`;
    ctx.fillStyle = `rgba(255, 139, 70, ${gesture.pinchStrength * 0.16})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawOpenPalmRing(x: number, y: number): void {
    const ctx = this.ctx;
    const radius = 48 + Math.sin(performance.now() / 160) * 8;

    ctx.save();
    ctx.strokeStyle = "rgba(113, 255, 177, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawWindLines(width: number, height: number, velocityX: number): void {
    const ctx = this.ctx;
    const direction = Math.sign(velocityX) || 1;

    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
    ctx.lineWidth = 1;

    for (let i = 0; i < 16; i += 1) {
      const y = (i / 16) * height;
      const wave = Math.sin(performance.now() / 260 + i * 0.55) * 26;
      ctx.beginPath();
      if (direction > 0) {
        ctx.moveTo(-30 + wave, y);
        ctx.lineTo(width + 30 + wave, y + 12);
      } else {
        ctx.moveTo(width + 30 + wave, y);
        ctx.lineTo(-30 + wave, y + 12);
      }
      ctx.stroke();
    }

    ctx.restore();
  }
}
