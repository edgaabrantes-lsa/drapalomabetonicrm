import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './optical-pilot.css';

const DecorativeSource = createContext(null);

// Única fonte de pixels do shader: arte original desenhada localmente.
// Nunca ler a tela, o DOM do dashboard, a câmera ou conteúdo de prontuário.
export function paintHealthivoBackdrop(canvas, width, height, light, pixelRatio = 1) {
  if (!width || !height) return false;
  const dpr = Math.min(1.25, Math.max(1, pixelRatio));
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return false;
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const gradient = ctx.createLinearGradient(0, light ? 0 : -height * .18, 0, height);
  if (light) {
    gradient.addColorStop(0, '#DCE3EF');
    gradient.addColorStop(1, '#98A9C4');
  } else {
    gradient.addColorStop(0, '#536684');
    gradient.addColorStop(.54 / 1.18, '#303D59');
    gradient.addColorStop(.90 / 1.18, '#1E263B');
    gradient.addColorStop(1, '#111522');
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  // Uma fita de luz azul-prata, discreta, revela a refração em um fundo liso.
  // Sem imagens externas e sem animação contínua.
  const ribbon = ctx.createLinearGradient(0, 0, width, height * .40);
  const tint = light ? '48,61,89' : '152,169,196';
  ribbon.addColorStop(0, 'rgba(' + tint + ',0)');
  ribbon.addColorStop(.43, 'rgba(' + tint + ',0)');
  ribbon.addColorStop(.50, 'rgba(' + tint + ',.17)');
  ribbon.addColorStop(.515, 'rgba(' + tint + ',.31)');
  ribbon.addColorStop(.521, 'rgba(' + tint + ',.08)');
  ribbon.addColorStop(.58, 'rgba(' + tint + ',0)');
  ribbon.addColorStop(1, 'rgba(' + tint + ',0)');
  ctx.fillStyle = ribbon;
  ctx.fillRect(0, 0, width, height);
  return true;
}

export function OpticalPilot({ children }) {
  const marker = useRef(null);
  const [host, setHost] = useState(null);
  const [canvas, setCanvas] = useState(null);
  const [source, setSource] = useState(null);
  useLayoutEffect(() => {
    setHost(marker.current?.closest('.svShell') || null);
  }, []);
  useLayoutEffect(() => {
    if (!canvas) return;
    let frame = 0;
    const draw = () => {
      frame = 0;
      try {
        const rect = canvas.getBoundingClientRect();
        const ok = paintHealthivoBackdrop(canvas, rect.width, rect.height,
          document.documentElement.classList.contains('light'), window.devicePixelRatio || 1);
        setSource(ok ? canvas : null);
      } catch { setSource(null); }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(draw); };
    draw();
    window.addEventListener('resize', schedule);
    const theme = new MutationObserver(schedule);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      theme.disconnect();
      window.removeEventListener('resize', schedule);
      setSource(null);
    };
  }, [canvas]);

  return <DecorativeSource.Provider value={source}>
    <div ref={marker} className="hv-optical-pilot">{children}</div>
    {host && createPortal(
      <canvas ref={setCanvas} className="hv-optical-backdrop" aria-hidden="true" data-hv-decorative-source="true" />,
      host
    )}
  </DecorativeSource.Provider>;
}

// Lente decorativa independente; texto, links e valores permanecem HTML normal.
// Adia o carregamento do motor e libera recursos fora da área visível.
export function OpticalLayer({ radius = 24 }) {
  const source = useContext(DecorativeSource);
  const holder = useRef(null);
  useEffect(() => {
    const output = holder.current;
    const surface = output?.parentElement;
    if (!surface || !output || !(source instanceof HTMLCanvasElement)
      || source.dataset.hvDecorativeSource !== 'true') return;
    let disposed = false, inView = false, serial = 0, engine = null;
    const transparency = window.matchMedia('(prefers-reduced-transparency: reduce)');
    const status = value => {
      if (disposed) return;
      surface.dataset.hvOpticStatus = value;
      output.dataset.hvOpticStatus = value;
    };
    const stop = () => {
      serial++;
      if (engine) { try { engine.destroy(); } catch {} engine = null; }
      status('fallback');
    };
    const start = async () => {
      if (disposed || !inView || engine || transparency.matches) return;
      const attempt = ++serial;
      status('pending');
      try {
        const { createWebGLSurface } = await import('simple-liquid-glass/webgl');
        if (disposed || !inView || attempt !== serial || transparency.matches) return;
        engine = createWebGLSurface(surface, output, source, {
          optics: 'liquidgl', map: '', scale: 0, dispersion: 0, specular: 0,
          classic: false, radius, blur: 0, saturation: 110, shadow: false, maxScale: 1.25,
          liquidGL: { refraction: .012, bevelDepth: .024, bevelWidth: .18, frost: 0,
            aberration: .06, specular: false },
        }, value => {
          if (!disposed && attempt === serial) status(value === 'active' ? 'active' :
            value === 'pending' ? 'pending' : 'fallback');
        });
      } catch { if (attempt === serial) status('fallback'); }
    };
    const update = visible => {
      if (inView === visible) return;
      inView = visible;
      if (visible) void start(); else stop();
    };
    const observer = typeof IntersectionObserver === 'function' ?
      new IntersectionObserver(entries => update(entries[0]?.isIntersecting === true), { threshold: 0.01 }) : null;
    if (observer) observer.observe(surface); else update(true);
    const preference = () => { if (transparency.matches) stop(); else if (inView) void start(); };
    transparency.addEventListener?.('change', preference);
    return () => {
      observer?.disconnect();
      transparency.removeEventListener?.('change', preference);
      stop();
      disposed = true;
      delete surface.dataset.hvOpticStatus;
      delete output.dataset.hvOpticStatus;
    };
  }, [source, radius]);
  return <span ref={holder} className="hv-optical-layer" aria-hidden="true" />;
}
