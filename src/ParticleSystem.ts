import type { GestureState, Point2D } from "./gestureInterpreter";

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  hue: number;
  life: number;
  maxLife: number;
  trail: Point2D[];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizedToCanvas(point: Point2D, width: number, height: number): Point2D {
  return { x: point.x * width, y: point.y * height };
}

/**
 * Canvas 粒子物理系统。
 * 食指提供轻吸引，捏合加强聚合，张掌从掌心排斥，挥手叠加风场。
 */
export class ParticleSystem {
  particles: Particle[] = [];
  private spawnCarry = 0;

  constructor(private readonly maxParticles = 420) {}

  init(width: number, height: number): void {
    this.particles = Array.from({ length: this.maxParticles }, () =>
      this.createParticle(width, height),
    );
  }

  update(gesture: GestureState, width: number, height: number, deltaSeconds: number): void {
    const dt = clamp(deltaSeconds, 0.001, 0.033);
    this.particles = this.particles.filter((particle) => particle.life > 0);
    this.spawnParticles(gesture, width, height, dt);

    for (const particle of this.particles) {
      this.applyBaseMotion(particle, dt);
      this.applyFingerAttraction(particle, gesture, width, height, dt);
      this.applyOpenPalmRepulsion(particle, gesture, width, height, dt);
      this.applyWaveWind(particle, gesture, dt);
      this.limitSpeed(particle, gesture.isWaving ? 920 : 520);
      this.integrate(particle, width, height, dt);
      this.updateTrail(particle, gesture.isWaving ? 18 : 8);
    }
  }

  private createParticle(width: number, height: number, origin?: Point2D): Particle {
    return {
      x: origin?.x ?? Math.random() * width,
      y: origin?.y ?? Math.random() * height,
      vx: (Math.random() - 0.5) * 90,
      vy: (Math.random() - 0.5) * 90,
      size: 1.6 + Math.random() * 3.4,
      hue: 175 + Math.random() * 125,
      life: 5 + Math.random() * 4,
      maxLife: 9,
      trail: [],
    };
  }

  private spawnParticles(
    gesture: GestureState,
    width: number,
    height: number,
    deltaSeconds: number,
  ): void {
    const rate = gesture.isWaving ? 150 : gesture.isOpenPalm ? 95 : 50;
    this.spawnCarry += rate * deltaSeconds;

    const origin = gesture.indexTip
      ? normalizedToCanvas(gesture.indexTip, width, height)
      : undefined;

    while (this.spawnCarry >= 1 && this.particles.length < this.maxParticles) {
      this.particles.push(this.createParticle(width, height, origin));
      this.spawnCarry -= 1;
    }
  }

  private applyBaseMotion(particle: Particle, deltaSeconds: number): void {
    const damping = Math.pow(0.04, deltaSeconds);
    particle.vx *= damping;
    particle.vy *= damping;

    // 轻微随机游走让静态画面也有生命感。
    particle.vx += (Math.random() - 0.5) * 120 * deltaSeconds;
    particle.vy += (Math.random() - 0.5) * 120 * deltaSeconds;
  }

  private applyFingerAttraction(
    particle: Particle,
    gesture: GestureState,
    width: number,
    height: number,
    deltaSeconds: number,
  ): void {
    if (!gesture.indexTip) return;

    const target = normalizedToCanvas(gesture.indexTip, width, height);
    const dx = target.x - particle.x;
    const dy = target.y - particle.y;
    const distance = Math.hypot(dx, dy);

    if (distance <= 1) return;

    const baseForce = gesture.isPinching ? 2600 * gesture.pinchStrength : 180;
    const falloff = gesture.isPinching ? clamp(220 / distance, 0.25, 2.6) : 1;
    const force = baseForce * falloff * deltaSeconds;

    particle.vx += (dx / distance) * force;
    particle.vy += (dy / distance) * force;

    if (gesture.isPinching && distance < 34) {
      particle.vx *= 0.88;
      particle.vy *= 0.88;
    }
  }

  private applyOpenPalmRepulsion(
    particle: Particle,
    gesture: GestureState,
    width: number,
    height: number,
    deltaSeconds: number,
  ): void {
    if (!gesture.isOpenPalm || !gesture.palmCenter) return;

    const palm = normalizedToCanvas(gesture.palmCenter, width, height);
    const dx = particle.x - palm.x;
    const dy = particle.y - palm.y;
    const distance = Math.hypot(dx, dy);

    if (distance <= 0.1 || distance > 430) return;

    const force = 1700 * (1 - distance / 430) * deltaSeconds;
    particle.vx += (dx / distance) * force;
    particle.vy += (dy / distance) * force;
  }

  private applyWaveWind(particle: Particle, gesture: GestureState, deltaSeconds: number): void {
    if (!gesture.isWaving) return;

    const direction = Math.sign(gesture.waveVelocity.x) || 1;
    const turbulence = Math.sin(particle.y * 0.025 + performance.now() * 0.012) * 130;
    particle.vx += direction * 950 * deltaSeconds;
    particle.vy += turbulence * deltaSeconds + (Math.random() - 0.5) * 260 * deltaSeconds;
  }

  private limitSpeed(particle: Particle, maxSpeed: number): void {
    const speed = Math.hypot(particle.vx, particle.vy);
    if (speed <= maxSpeed) return;

    particle.vx = (particle.vx / speed) * maxSpeed;
    particle.vy = (particle.vy / speed) * maxSpeed;
  }

  private integrate(
    particle: Particle,
    width: number,
    height: number,
    deltaSeconds: number,
  ): void {
    particle.x += particle.vx * deltaSeconds;
    particle.y += particle.vy * deltaSeconds;
    particle.life -= deltaSeconds;

    const margin = 80;
    if (particle.x < -margin) particle.x = width + margin;
    if (particle.x > width + margin) particle.x = -margin;
    if (particle.y < -margin) particle.y = height + margin;
    if (particle.y > height + margin) particle.y = -margin;
  }

  private updateTrail(particle: Particle, maxTrail: number): void {
    particle.trail.push({ x: particle.x, y: particle.y });
    while (particle.trail.length > maxTrail) {
      particle.trail.shift();
    }
  }
}
