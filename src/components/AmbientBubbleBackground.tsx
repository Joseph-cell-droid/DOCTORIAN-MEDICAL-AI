import React, { useEffect, useRef, memo, useMemo } from 'react';

export type BubbleDensityLevel = 'minimal' | 'low' | 'balanced' | 'dynamic';

export interface BubbleDensityProfile {
  targetCount: number;
  maxAlpha: number;
  speedMultiplier: number;
  level: BubbleDensityLevel;
  category: 'dense_dashboard' | 'clinical_focus' | 'ambient_presentation';
  description: string;
}

/**
 * Dynamically determines the particle bubble density profile based on the active view.
 * Dense data views (telemetry, lab analyzers, clinical monitors) get minimal density
 * to reduce visual noise, while overview and presentation screens receive full dynamic ambiance.
 */
export function getViewBubbleDensity(view?: string, override?: BubbleDensityLevel | number): BubbleDensityProfile {
  if (typeof override === 'number') {
    const clamped = Math.max(16, Math.min(96, override));
    return {
      targetCount: clamped,
      maxAlpha: clamped < 36 ? 0.35 : clamped < 64 ? 0.5 : 0.7,
      speedMultiplier: clamped < 36 ? 0.5 : 0.85,
      level: clamped < 36 ? 'minimal' : clamped < 64 ? 'balanced' : 'dynamic',
      category: clamped < 36 ? 'dense_dashboard' : clamped < 64 ? 'clinical_focus' : 'ambient_presentation',
      description: `Custom density override (${clamped} nodes)`
    };
  }

  if (override === 'minimal') {
    return {
      targetCount: 24,
      maxAlpha: 0.28,
      speedMultiplier: 0.45,
      level: 'minimal',
      category: 'dense_dashboard',
      description: 'Ultra-clean minimal density for dense medical data'
    };
  }

  if (override === 'low') {
    return {
      targetCount: 40,
      maxAlpha: 0.4,
      speedMultiplier: 0.6,
      level: 'low',
      category: 'dense_dashboard',
      description: 'Low density for telemetry and reports'
    };
  }

  if (override === 'balanced') {
    return {
      targetCount: 64,
      maxAlpha: 0.52,
      speedMultiplier: 0.75,
      level: 'balanced',
      category: 'clinical_focus',
      description: 'Balanced ambient density for clinical interaction'
    };
  }

  if (override === 'dynamic') {
    return {
      targetCount: 96,
      maxAlpha: 0.72,
      speedMultiplier: 1.0,
      level: 'dynamic',
      category: 'ambient_presentation',
      description: 'Full dynamic Antigravity particle ambiance'
    };
  }

  const v = (view || '').toLowerCase().trim();

  // 1. High-Density Medical Dashboards, Lab Workstations & Real-Time Telemetry
  const denseDashboardViews = [
    'monitor',
    'vitality',
    'diagnostic_lab',
    'doctors_dashboard',
    'admin',
    'health_matrix',
    'dev_portal',
    'biosecurity',
    'training',
    'records',
    'anomaly_detail',
    'autonomous_sync'
  ];

  if (denseDashboardViews.includes(v)) {
    return {
      targetCount: 24,
      maxAlpha: 0.3,
      speedMultiplier: 0.48,
      level: 'minimal',
      category: 'dense_dashboard',
      description: 'Clean low-noise background for high-density clinical charts'
    };
  }

  // 2. Focused Clinical Chat, Forms & Interactive Workflow Views
  const clinicalFocusViews = [
    'ai_nexus',
    'symptoms',
    'specialist',
    'neuro',
    'clinical_roadmap',
    'tasks',
    'meds',
    'fitness',
    'billing',
    'gsm_sms_gateway',
    'health_trace',
    'profile'
  ];

  if (clinicalFocusViews.includes(v)) {
    return {
      targetCount: 48,
      maxAlpha: 0.48,
      speedMultiplier: 0.72,
      level: 'balanced',
      category: 'clinical_focus',
      description: 'Serene balanced density for interactive clinical tools'
    };
  }

  // 3. Overview, Explorer, Visualizer & Home Presentations (Default Dynamic)
  return {
    targetCount: 84,
    maxAlpha: 0.68,
    speedMultiplier: 0.95,
    level: 'dynamic',
    category: 'ambient_presentation',
    description: 'Dynamic Antigravity particle matrix'
  };
}

interface AmbientBubbleBackgroundProps {
  isDarkMode?: boolean;
  currentView?: string;
  densityOverride?: BubbleDensityLevel | number;
  className?: string;
}

export const AmbientBubbleBackground: React.FC<AmbientBubbleBackgroundProps> = memo(({ 
  isDarkMode = true,
  currentView = 'home',
  densityOverride,
  className = ''
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Compute profile based on view
  const densityProfile = useMemo(() => {
    return getViewBubbleDensity(currentView, densityOverride);
  }, [currentView, densityOverride]);

  // Keep a ref to the latest profile to allow seamless live transitions inside requestAnimationFrame
  const densityProfileRef = useRef(densityProfile);
  useEffect(() => {
    densityProfileRef.current = densityProfile;
  }, [densityProfile]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let animationFrameId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    window.addEventListener('resize', handleResize);

    // Google Antigravity & High-Tech Medical Palette
    const colors = isDarkMode
      ? [
          { r: 59, g: 130, b: 246 },  // Blue
          { r: 6, g: 182, b: 212 },   // Cyan
          { r: 168, g: 85, b: 247 },  // Purple
          { r: 236, g: 72, b: 153 },  // Pink/Magenta
          { r: 245, g: 158, b: 11 },  // Amber
          { r: 234, g: 179, b: 8 },   // Gold Yellow
          { r: 16, g: 185, b: 129 }   // Emerald
        ]
      : [
          { r: 37, g: 99, b: 235 },   // Electric Blue
          { r: 8, g: 145, b: 178 },   // Vivid Cyan
          { r: 147, g: 51, b: 234 },  // Deep Purple
          { r: 219, g: 39, b: 119 },  // Vibrant Magenta
          { r: 217, g: 119, b: 6 },   // Warm Amber
          { r: 202, g: 138, b: 4 },   // Warm Gold
          { r: 5, g: 150, b: 105 }    // Emerald
        ];

    const lowPowerDevice = typeof navigator !== 'undefined' && (navigator.hardwareConcurrency || 8) <= 4;
    const MAX_PARTICLES = lowPowerDevice ? 48 : 84;

    // Create micro-particles radiating radially like Google Antigravity
    const resetParticle = (p: any) => {
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.random() * Math.min(width, height) * 0.45 + 10;
      p.x = width / 2 + Math.cos(angle) * distance;
      p.y = height / 2 + Math.sin(angle) * distance;
      p.angle = angle;
      p.baseSpeed = Math.random() * 0.48 + 0.18;
      p.radius = Math.random() < 0.75 ? Math.random() * 1.5 + 0.8 : Math.random() * 2.5 + 1.5;
      p.length = Math.random() < 0.5 ? Math.random() * 4 + 2 : p.radius;
      p.color = colors[Math.floor(Math.random() * colors.length)];
      p.baseAlpha = Math.random() * 0.55 + 0.3;
      p.maxLife = Math.random() * 320 + 180;
      p.life = Math.random() * p.maxLife;
      p.isDash = Math.random() < 0.6;
      p.fadeFactor = 1;
    };

    const particles = Array.from({ length: MAX_PARTICLES }).map(() => {
      const p = {} as any;
      resetParticle(p);
      return p;
    });

    // Smoothly interpolated active density properties
    let currentParticleCount = densityProfileRef.current.targetCount;
    let currentAlphaMultiplier = densityProfileRef.current.maxAlpha;
    let currentSpeedMultiplier = densityProfileRef.current.speedMultiplier;
    let lastFrameTime = 0;

    ctx.lineCap = 'round';

    const drawFrame = () => {
      const targetProfile = densityProfileRef.current;

      currentParticleCount += (targetProfile.targetCount - currentParticleCount) * 0.06;
      currentAlphaMultiplier += (targetProfile.maxAlpha - currentAlphaMultiplier) * 0.06;
      currentSpeedMultiplier += (targetProfile.speedMultiplier - currentSpeedMultiplier) * 0.06;

      ctx.clearRect(0, 0, width, height);

      const activeCount = Math.floor(currentParticleCount);

      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = particles[i];
        const isActive = i < activeCount;

        if (isActive) {
          p.fadeFactor = Math.min(1, p.fadeFactor + 0.05);
        } else {
          p.fadeFactor = Math.max(0, p.fadeFactor - 0.06);
        }

        if (p.fadeFactor <= 0.01) {
          continue;
        }

        p.life += 1.6;
        if (p.life > p.maxLife) {
          resetParticle(p);
        }

        p.angle += 0.0014 * currentSpeedMultiplier;
        const currentSpeed = p.baseSpeed * currentSpeedMultiplier * (1 + (p.life / p.maxLife) * 0.5);
        p.x += Math.cos(p.angle) * currentSpeed;
        p.y += Math.sin(p.angle) * currentSpeed;

        if (p.x < -30 || p.x > width + 30 || p.y < -30 || p.y > height + 30) {
          resetParticle(p);
        }

        const fadeIn = Math.min(1, p.life / 35);
        const fadeOut = Math.min(1, (p.maxLife - p.life) / 35);
        const currentAlpha = p.baseAlpha * currentAlphaMultiplier * fadeIn * fadeOut * p.fadeFactor;

        if (currentAlpha <= 0.01) continue;

        const rgba = `rgba(${p.color.r}, ${p.color.g}, ${p.color.b}, ${currentAlpha.toFixed(2)})`;
        ctx.beginPath();

        if (p.isDash) {
          const dashX = p.x + Math.cos(p.angle) * p.length;
          const dashY = p.y + Math.sin(p.angle) * p.length;
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(dashX, dashY);
          ctx.strokeStyle = rgba;
          ctx.lineWidth = p.radius;
          ctx.stroke();
        } else {
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = rgba;
          ctx.fill();
        }
      }
    };

    if (prefersReducedMotion) {
      drawFrame();
      return () => {
        window.removeEventListener('resize', handleResize);
      };
    }

    const render = (now: number) => {
      if (document.hidden) {
        animationFrameId = 0;
        return;
      }

      if (now - lastFrameTime >= 42) {
        lastFrameTime = now;
        drawFrame();
      }

      animationFrameId = requestAnimationFrame(render);
    };

    const handleVisibilityChange = () => {
      if (!document.hidden && !animationFrameId) {
        lastFrameTime = performance.now();
        animationFrameId = requestAnimationFrame(render);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    animationFrameId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
    };
  }, [isDarkMode]);

  // Adjust center radial glow opacity and size based on active density
  const isMinimal = densityProfile.level === 'minimal';

  return (
    <div 
      aria-hidden="true" 
      data-view-density={densityProfile.level}
      data-view-category={densityProfile.category}
      style={{ contain: 'strict', transform: 'translateZ(0)' }}
      className={`fixed inset-0 pointer-events-none overflow-hidden z-[1] select-none transition-opacity duration-1000 ${className}`}
    >
      {/* Signature Airy Clinical Sky (Light) & Luminous Twilight Sapphire (Dark) Backdrop */}
      <div 
        className={`absolute inset-0 transition-all duration-700 ${
          isDarkMode 
            ? 'bg-gradient-to-br from-[#1b2d50] via-[#223760] to-[#1a2a4a]' 
            : 'bg-gradient-to-br from-[#edf4ff] via-[#f6f9ff] to-[#e4efff]'
        }`}
      />

      {/* Ambient Aurora Mesh Orbs (Zero-blur radial gradients for fast GPU compositing) */}
      <div 
        className={`absolute -top-[16%] -left-[10%] w-[58vw] h-[58vw] rounded-full pointer-events-none transition-opacity duration-1000 ${
          isDarkMode
            ? 'bg-radial from-sky-400/20 via-cyan-400/8 to-transparent'
            : 'bg-radial from-sky-400/18 via-blue-400/8 to-transparent'
        } ${isMinimal ? 'opacity-45' : 'opacity-100'}`}
      />
      <div 
        className={`absolute -bottom-[16%] -right-[10%] w-[54vw] h-[54vw] rounded-full pointer-events-none transition-opacity duration-1000 ${
          isDarkMode
            ? 'bg-radial from-indigo-400/18 via-blue-500/8 to-transparent'
            : 'bg-radial from-indigo-300/18 via-teal-300/8 to-transparent'
        } ${isMinimal ? 'opacity-45' : 'opacity-100'}`}
      />

      {/* Center Antigravity Soft Radial Glow with Adaptive View Intensity */}
      <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none transition-opacity duration-1000 ${
        isMinimal
          ? 'w-[460px] h-[460px] opacity-35'
          : 'w-[760px] h-[760px] opacity-90'
      } ${
        isDarkMode 
          ? 'bg-radial from-cyan-400/14 via-blue-500/6 to-transparent' 
          : 'bg-radial from-blue-400/14 via-cyan-200/8 to-transparent'
      }`} />

      {/* Precision Micro-Lattice Grid */}
      <div className={`absolute inset-0 bg-[linear-gradient(to_right,rgba(37,99,235,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(37,99,235,0.04)_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,rgba(148,197,255,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,197,255,0.045)_1px,transparent_1px)] bg-[size:36px_36px] transition-opacity duration-700 ${
        isMinimal 
          ? 'opacity-45' 
          : 'opacity-100'
      } [mask-image:radial-gradient(ellipse_at_center,black_78%,transparent_100%)]`} />

      {/* Google Antigravity Particle Field Canvas */}
      <canvas 
        ref={canvasRef} 
        className="absolute inset-0 w-full h-full pointer-events-none z-10"
      />

      {/* Gentle edge framing (no heavy black darkening vignette) */}
      <div className="absolute inset-0 bg-radial from-transparent via-transparent to-blue-900/[0.04] dark:to-[#0f1a33]/20 pointer-events-none" />
    </div>
  );
});
