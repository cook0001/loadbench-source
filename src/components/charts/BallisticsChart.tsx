import React, { useRef, useEffect, useState, useMemo } from 'react';
import { SimulationResult, SimulationStep, OBTNode } from '../../types/ballistics';
import { PressureUnit } from '../../types/settings';
import { formatPressure, formatVelocity, formatLength } from '../../utils/formatters';

interface BallisticsChartProps {
  result: SimulationResult;
  barrelLengthInches: number;
  caseLengthInches?: number;
  mapPressureBar: number;
  isMetric: boolean;
  pressureUnit: PressureUnit;
  obtNodes?: OBTNode[];
}

const CHART_PADDING = { top: 28, right: 82, bottom: 60, left: 88 };

export const BallisticsChart: React.FC<BallisticsChartProps> = ({
  result,
  barrelLengthInches,
  caseLengthInches = 1.92,
  mapPressureBar,
  isMetric,
  pressureUnit,
  obtNodes = [],
}) => {
  const baseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);

  const [size, setSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const [showPressure, setShowPressure] = useState<boolean>(true);
  const [showVelocity, setShowVelocity] = useState<boolean>(true);
  const [showBurnPct, setShowBurnPct] = useState<boolean>(true);
  const [showOBT, setShowOBT] = useState<boolean>(false);
  const [hoverStep, setHoverStep] = useState<SimulationStep | null>(null);

  const maxTravel = Math.max(barrelLengthInches, 2);
  const maxPressure = Math.max(result.max_pressure_bar * 1.15, mapPressureBar * 1.1);
  const maxVelocity = Math.max(result.muzzle_velocity_fps * 1.15, 1000);

  // Track canvas wrapper dimensions dynamically on window/split resize
  useEffect(() => {
    const el = canvasWrapRef.current;
    if (!el) return;

    const updateSize = () => {
      const w = Math.floor(el.clientWidth);
      const h = Math.floor(el.clientHeight);
      if (w > 0 && h > 0) {
        setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    };

    updateSize();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateSize);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  const obtMarkerLocations = useMemo(() => {
    if (!obtNodes || obtNodes.length === 0 || result.steps.length === 0) return [];
    return obtNodes
      .map((node) => {
        let closest = result.steps[0];
        let minDiff = Math.abs(closest.time_ms - node.target_time_ms);
        for (const s of result.steps) {
          const diff = Math.abs(s.time_ms - node.target_time_ms);
          if (diff < minDiff) {
            minDiff = diff;
            closest = s;
          }
        }
        return {
          nodeNumber: node.node_number,
          targetTimeMs: node.target_time_ms,
          travelIn: closest.bullet_travel_in,
          status: node.status,
        };
      })
      .filter((item) => item.travelIn <= maxTravel && item.travelIn > 0.1);
  }, [obtNodes, result.steps, maxTravel]);

  // Base static layer: redraws only when simulation, toggles, or canvas size change (never on mousemove)
  useEffect(() => {
    const canvas = baseCanvasRef.current;
    const { width, height } = size;
    if (!canvas || width <= 0 || height <= 0) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const chartWidth = width - CHART_PADDING.left - CHART_PADDING.right;
    const chartHeight = height - CHART_PADDING.top - CHART_PADDING.bottom;
    if (chartWidth <= 20 || chartHeight <= 20) return;

    const getX = (travelIn: number) => CHART_PADDING.left + (travelIn / maxTravel) * chartWidth;
    const getYPressure = (pBar: number) =>
      CHART_PADDING.top + chartHeight - (pBar / maxPressure) * chartHeight;
    const getYVelocity = (vFps: number) =>
      CHART_PADDING.top + chartHeight - (vFps / maxVelocity) * chartHeight;
    const getYBurn = (pct: number) => CHART_PADDING.top + chartHeight - (pct / 100) * chartHeight;

    // Grid lines and axis labels
    ctx.strokeStyle = '#252a34';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 4]);

    const travelSteps = 6;
    for (let i = 0; i <= travelSteps; i++) {
      const xVal = (maxTravel / travelSteps) * i;
      const xPos = getX(xVal);
      ctx.beginPath();
      ctx.moveTo(xPos, CHART_PADDING.top);
      ctx.lineTo(xPos, CHART_PADDING.top + chartHeight);
      ctx.stroke();

      ctx.fillStyle = '#8b949e';
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(formatLength(xVal, 1, isMetric), xPos, CHART_PADDING.top + chartHeight + 15);
    }

    const pressureSteps = 5;
    for (let i = 0; i <= pressureSteps; i++) {
      const pVal = (maxPressure / pressureSteps) * i;
      const yPos = getYPressure(pVal);
      ctx.beginPath();
      ctx.moveTo(CHART_PADDING.left, yPos);
      ctx.lineTo(CHART_PADDING.left + chartWidth, yPos);
      ctx.stroke();

      if (showPressure) {
        ctx.fillStyle = '#dc6b6b';
        ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'right';
        ctx.fillText(formatPressure(pVal, isMetric, pressureUnit), CHART_PADDING.left - 8, yPos + 3);
      }

      if (showVelocity) {
        const vVal = (maxVelocity / pressureSteps) * i;
        const yVelPos = getYVelocity(vVal);
        ctx.fillStyle = '#3b82f6';
        ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(formatVelocity(vVal, isMetric), CHART_PADDING.left + chartWidth + 8, yVelPos + 3);
      }
    }
    ctx.setLineDash([]);

    // Chamber & barrel schematic cross-section
    const barrelY = CHART_PADDING.top + chartHeight + 24;
    const barrelH = 9;
    const chamberEndIn = Math.min(caseLengthInches, maxTravel);
    const chamberEndX = getX(chamberEndIn);
    const boreEndX = getX(maxTravel);

    ctx.fillStyle = '#222730';
    ctx.strokeStyle = '#475060';
    ctx.lineWidth = 1.25;
    ctx.fillRect(CHART_PADDING.left, barrelY - 2, chamberEndX - CHART_PADDING.left, barrelH + 4);
    ctx.strokeRect(CHART_PADDING.left, barrelY - 2, chamberEndX - CHART_PADDING.left, barrelH + 4);

    ctx.fillStyle = '#8b949e';
    ctx.font = '9px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Chamber (${formatLength(chamberEndIn, 2, isMetric)})`, CHART_PADDING.left + 2, barrelY + barrelH + 14);

    ctx.fillStyle = '#161a20';
    ctx.strokeStyle = '#323945';
    ctx.fillRect(chamberEndX, barrelY, boreEndX - chamberEndX, barrelH);
    ctx.strokeRect(chamberEndX, barrelY, boreEndX - chamberEndX, barrelH);

    ctx.strokeStyle = '#252a34';
    ctx.lineWidth = 1;
    for (let bx = chamberEndX + 14; bx < boreEndX - 5; bx += 14) {
      ctx.beginPath();
      ctx.moveTo(bx, barrelY + 1);
      ctx.lineTo(bx + 4, barrelY + barrelH - 1);
      ctx.stroke();
    }

    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(boreEndX, barrelY - 2);
    ctx.lineTo(boreEndX, barrelY + barrelH + 2);
    ctx.stroke();

    ctx.fillStyle = '#9ca3af';
    ctx.textAlign = 'right';
    ctx.fillText('Muzzle Exit', boreEndX, barrelY + barrelH + 14);

    // MAP limit line
    const mapY = getYPressure(mapPressureBar);
    if (mapY >= CHART_PADDING.top && mapY <= CHART_PADDING.top + chartHeight) {
      ctx.strokeStyle = 'rgba(220, 76, 76, 0.75)';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(CHART_PADDING.left, mapY);
      ctx.lineTo(CHART_PADDING.left + chartWidth, mapY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#dc6b6b';
      ctx.font = '10px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`MAP (${formatPressure(mapPressureBar, isMetric, pressureUnit)})`, CHART_PADDING.left + 6, mapY - 5);
    }

    if (result.steps.length === 0) return;

    // OBT node lines
    if (showOBT && obtMarkerLocations.length > 0) {
      for (const marker of obtMarkerLocations) {
        const markerX = getX(marker.travelIn);
        ctx.strokeStyle = marker.status === 'exact' ? '#93c5fd' : 'rgba(147, 197, 253, 0.35)';
        ctx.lineWidth = marker.status === 'exact' ? 1.5 : 1;
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.moveTo(markerX, CHART_PADDING.top);
        ctx.lineTo(markerX, CHART_PADDING.top + chartHeight);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#93c5fd';
        ctx.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`N${marker.nodeNumber}`, markerX, CHART_PADDING.top - 6);
      }
    }

    // Burn % curve
    if (showBurnPct) {
      ctx.strokeStyle = '#d49a3a';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(getX(result.steps[0].bullet_travel_in), getYBurn(result.steps[0].propellant_burnt_pct));
      for (const s of result.steps) {
        ctx.lineTo(getX(s.bullet_travel_in), getYBurn(s.propellant_burnt_pct));
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Chamber pressure curve
    if (showPressure) {
      ctx.fillStyle = 'rgba(220, 76, 76, 0.1)';
      ctx.beginPath();
      ctx.moveTo(getX(result.steps[0].bullet_travel_in), CHART_PADDING.top + chartHeight);
      for (const s of result.steps) {
        ctx.lineTo(getX(s.bullet_travel_in), getYPressure(s.chamber_pressure_bar));
      }
      ctx.lineTo(getX(result.steps[result.steps.length - 1].bullet_travel_in), CHART_PADDING.top + chartHeight);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#dc4c4c';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(getX(result.steps[0].bullet_travel_in), getYPressure(result.steps[0].chamber_pressure_bar));
      for (const s of result.steps) {
        ctx.lineTo(getX(s.bullet_travel_in), getYPressure(s.chamber_pressure_bar));
      }
      ctx.stroke();

      const pmaxX = getX(result.max_pressure_travel_in);
      const pmaxY = getYPressure(result.max_pressure_bar);
      ctx.fillStyle = '#dc4c4c';
      ctx.beginPath();
      ctx.arc(pmaxX, pmaxY, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e6edf3';
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }

    // Velocity curve
    if (showVelocity) {
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(getX(result.steps[0].bullet_travel_in), getYVelocity(result.steps[0].bullet_velocity_fps));
      for (const s of result.steps) {
        ctx.lineTo(getX(s.bullet_travel_in), getYVelocity(s.bullet_velocity_fps));
      }
      ctx.stroke();
    }
  }, [
    size,
    result,
    maxTravel,
    maxPressure,
    maxVelocity,
    caseLengthInches,
    mapPressureBar,
    isMetric,
    pressureUnit,
    showPressure,
    showVelocity,
    showBurnPct,
    showOBT,
    obtMarkerLocations,
  ]);

  // Size overlay canvas only when container dimensions change
  useEffect(() => {
    const overlay = overlayCanvasRef.current;
    const { width, height } = size;
    if (!overlay || width <= 0 || height <= 0) return;
    const dpr = window.devicePixelRatio || 1;
    overlay.width = width * dpr;
    overlay.height = height * dpr;
  }, [size]);

  // Lightweight crosshair overlay draw on hover without touching the base curve canvas
  useEffect(() => {
    const overlay = overlayCanvasRef.current;
    const { width, height } = size;
    if (!overlay || width <= 0 || height <= 0) return;

    const dpr = window.devicePixelRatio || 1;
    const ctx = overlay.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    if (!hoverStep) return;

    const chartWidth = width - CHART_PADDING.left - CHART_PADDING.right;
    const chartHeight = height - CHART_PADDING.top - CHART_PADDING.bottom;
    if (chartWidth <= 20 || chartHeight <= 20) return;

    const curX = CHART_PADDING.left + (hoverStep.bullet_travel_in / maxTravel) * chartWidth;
    ctx.strokeStyle = 'rgba(230, 237, 243, 0.35)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(curX, CHART_PADDING.top);
    ctx.lineTo(curX, CHART_PADDING.top + chartHeight + 16);
    ctx.stroke();
    ctx.setLineDash([]);

    if (showPressure) {
      const py = CHART_PADDING.top + chartHeight - (hoverStep.chamber_pressure_bar / maxPressure) * chartHeight;
      ctx.fillStyle = '#dc4c4c';
      ctx.beginPath();
      ctx.arc(curX, py, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e6edf3';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    if (showVelocity) {
      const vy = CHART_PADDING.top + chartHeight - (hoverStep.bullet_velocity_fps / maxVelocity) * chartHeight;
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.arc(curX, vy, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e6edf3';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }, [size, hoverStep, maxTravel, maxPressure, maxVelocity, showPressure, showVelocity]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = overlayCanvasRef.current;
    if (!canvas || result.steps.length === 0) return;

    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const chartWidth = rect.width - CHART_PADDING.left - CHART_PADDING.right;
    if (chartWidth <= 0) return;

    const clampedX = Math.max(0, Math.min(chartWidth, mouseX - CHART_PADDING.left));
    const targetTravel = (clampedX / chartWidth) * maxTravel;

    // Binary search over monotonic bullet_travel_in steps
    const steps = result.steps;
    let lo = 0;
    let hi = steps.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (steps[mid].bullet_travel_in <= targetTravel) lo = mid;
      else hi = mid;
    }
    const closest =
      Math.abs(steps[lo].bullet_travel_in - targetTravel) <=
      Math.abs(steps[hi].bullet_travel_in - targetTravel)
        ? steps[lo]
        : steps[hi];

    setHoverStep((prev) => (prev === closest ? prev : closest));
  };

  const handleMouseLeave = () => {
    setHoverStep(null);
  };

  return (
    <div className="chart-panel">
      <div className="chart-header">
        <div className="chart-legend-group">
          <label className="chart-toggle">
            <input type="checkbox" checked={showPressure} onChange={(e) => setShowPressure(e.target.checked)} />
            <span className="legend-swatch swatch-pressure" />
            <span className="legend-label-pressure">Pressure P(x)</span>
          </label>

          <label className="chart-toggle">
            <input type="checkbox" checked={showVelocity} onChange={(e) => setShowVelocity(e.target.checked)} />
            <span className="legend-swatch swatch-velocity" />
            <span className="legend-label-velocity">Velocity V(x)</span>
          </label>

          <label className="chart-toggle">
            <input type="checkbox" checked={showBurnPct} onChange={(e) => setShowBurnPct(e.target.checked)} />
            <span className="legend-swatch swatch-burn" />
            <span className="legend-label-burn">Burn Z(x)</span>
          </label>

          <label className="chart-toggle">
            <input type="checkbox" checked={showOBT} onChange={(e) => setShowOBT(e.target.checked)} />
            <span className="legend-swatch swatch-obt" />
            <span className="legend-label-obt">OBT Nodes</span>
          </label>
        </div>

        {hoverStep ? (
          <div className="chart-hud">
            <span>
              x: <strong>{formatLength(hoverStep.bullet_travel_in, 2, isMetric)}</strong>
            </span>
            <span>
              P: <strong className="legend-label-pressure">{formatPressure(hoverStep.chamber_pressure_bar, isMetric, pressureUnit)}</strong>
            </span>
            <span>
              V: <strong className="legend-label-velocity">{formatVelocity(hoverStep.bullet_velocity_fps, isMetric)}</strong>
            </span>
            <span>
              Z: <strong className="legend-label-burn">{hoverStep.propellant_burnt_pct}%</strong>
            </span>
            <span>
              t: <strong>{hoverStep.time_ms.toFixed(3)} ms</strong>
            </span>
          </div>
        ) : (
          <div className="chart-meta">
            <span>
              Peak: <strong>{formatLength(result.max_pressure_travel_in, 2, isMetric)}</strong>
            </span>
            <span>
              Muzzle: <strong>{formatLength(barrelLengthInches, 1, isMetric)}</strong>
            </span>
          </div>
        )}
      </div>

      <div ref={canvasWrapRef} className="chart-canvas-wrap">
        <canvas ref={baseCanvasRef} className="chart-canvas" />
        <canvas
          ref={overlayCanvasRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          className="chart-canvas chart-overlay"
        />
      </div>
    </div>
  );
};
