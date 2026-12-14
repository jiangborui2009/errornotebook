import React, { useId } from 'react';

export function RadarChart({ items = [], size = 320, max = 100, showLabels = true, className = '' }) {
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.33;
  const count = Math.max(3, items.length);
  const angleFor = (i) => (Math.PI * 2 * i) / count - Math.PI / 2;
  const point = (i, r) => [cx + Math.cos(angleFor(i)) * r, cy + Math.sin(angleFor(i)) * r];

  const rings = [0.25, 0.5, 0.75, 1];
  const dataPoints = items.map((item, i) => point(i, (Math.max(0, Math.min(max, item.value || 0)) / max) * radius));
  const polygon = dataPoints.map(([x, y]) => `${x},${y}`).join(' ');
  const weakIndex = items.reduce((best, item, i) => (item.value < items[best].value ? i : best), 0);

  return (
    <svg className={`radar ${className}`} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="能力雷达图">
      <defs>
        <linearGradient id="radarFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2E5E7E" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#2E5E7E" stopOpacity="0.07" />
        </linearGradient>
      </defs>
      {rings.map((ring) => {
        const pts = Array.from({ length: count }, (_, i) => point(i, radius * ring));
        return (
          <polygon
            key={ring}
            points={pts.map(([x, y]) => `${x},${y}`).join(' ')}
            fill={ring === 1 ? '#FBF9F4' : 'none'}
            stroke="#DDD6C8"
            strokeWidth={ring === 1 ? 1.1 : 0.7}
          />
        );
      })}
      {items.map((item, i) => {
        const [x, y] = point(i, radius);
        return <line key={item.label} x1={cx} y1={cy} x2={x} y2={y} stroke="#DDD6C8" strokeWidth="0.7" />;
      })}
      <polygon points={polygon} fill="url(#radarFill)" stroke="#2E5E7E" strokeWidth="1.6" strokeLinejoin="round" />
      {dataPoints.map(([x, y], i) => (
        <g key={items[i].label}>
          <circle cx={x} cy={y} r={i === weakIndex ? 5.2 : 3.2} fill={i === weakIndex ? '#B24A33' : '#2E5E7E'} stroke="#FBF9F4" strokeWidth="1.4">
            <title>{`${items[i].label}：${items[i].value} 分`}</title>
          </circle>
        </g>
      ))}
      {showLabels && items.map((item, i) => {
        const [x, y] = point(i, radius + 30);
        const anchor = Math.abs(x - cx) < 8 ? 'middle' : x > cx ? 'start' : 'end';
        return (
          <g key={`label-${item.label}`}>
            <text x={x} y={y - 3} textAnchor={anchor} className="radar-label">
              {item.label}
            </text>
            <text x={x} y={y + 12} textAnchor={anchor} className="radar-score">
              {item.value == null ? '—' : item.value}
              <tspan className="radar-score__unit"> 分</tspan>
            </text>
          </g>
        );
      })}
      {!items.length && (
        <text x={cx} y={cy} textAnchor="middle" className="chart-empty-label">
          暂无数据
        </text>
      )}
    </svg>
  );
}

export function TrendChart({ data = [], height = 220, className = '', showAdded = true }) {
  const id = useId().replace(/:/g, '');
  const width = 640;
  const pad = { top: 18, right: 18, bottom: 30, left: 34 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const points = data.map((d, i) => ({
    ...d,
    x: pad.left + (data.length === 1 ? innerW / 2 : (i * innerW) / (data.length - 1)),
    y: d.accuracy == null ? null : pad.top + innerH - (d.accuracy / 100) * innerH,
  }));
  const validPoints = points.filter((p) => p.y != null);
  const path = validPoints.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
  const area = validPoints.length
    ? `${path} L${validPoints[validPoints.length - 1].x},${pad.top + innerH} L${validPoints[0].x},${pad.top + innerH} Z`
    : '';
  const maxAdded = Math.max(4, ...data.map((d) => d.added || 0));
  const barW = Math.min(28, innerW / Math.max(1, data.length) / 3.3);

  return (
    <div className={`trend ${className}`}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="复盘趋势图">
        <defs>
          <linearGradient id={`area-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2E5E7E" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#2E5E7E" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = pad.top + innerH - (tick / 100) * innerH;
          return (
            <g key={tick}>
              <line x1={pad.left} y1={y} x2={width - pad.right} y2={y} stroke="#E6E0D5" strokeWidth="0.8" strokeDasharray={tick === 0 ? '0' : '3 4'} />
              <text x={pad.left - 9} y={y + 3.5} textAnchor="end" className="chart-tick">{tick}</text>
            </g>
          );
        })}
        {showAdded && points.map((p) => {
          const h = ((p.added || 0) / maxAdded) * innerH * 0.38;
          return (
            <rect
              key={`bar-${p.label}`}
              x={p.x - barW / 2}
              y={pad.top + innerH - h}
              width={barW}
              height={h}
              rx="2"
              fill="#D7C7AF"
              opacity="0.55"
            >
              <title>{`${p.label}：新增 ${p.added || 0} 题`}</title>
            </rect>
          );
        })}
        {area && <path d={area} fill={`url(#area-${id})`} />}
        {validPoints.length > 1 && <path d={path} fill="none" stroke="#2E5E7E" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />}
        {points.map((p) => (
          <g key={`point-${p.label}`}>
            {p.y != null ? (
              <>
                <circle cx={p.x} cy={p.y} r="4" fill="#FBF9F4" stroke="#2E5E7E" strokeWidth="2">
                  <title>{`${p.label}：复盘正确率 ${p.accuracy}%`}</title>
                </circle>
                <text x={p.x} y={p.y - 10} textAnchor="middle" className="chart-value">{p.accuracy}%</text>
              </>
            ) : null}
            <text x={p.x} y={height - 9} textAnchor="middle" className="chart-label">{p.label}</text>
          </g>
        ))}
        {!validPoints.length && (
          <text x={width / 2} y={pad.top + innerH / 2} textAnchor="middle" className="chart-empty-label">
            完成复盘后，这里会显示趋势
          </text>
        )}
      </svg>
      <div className="chart-legend">
        <span><i className="legend-line legend-line--blue" />复盘正确率</span>
        <span><i className="legend-bar" />新增错题</span>
      </div>
    </div>
  );
}

export function Donut({ items = [], size = 180, thickness = 22, centerLabel, centerValue }) {
  const total = items.reduce((s, i) => s + i.count, 0);
  let acc = 0;
  const r = (size - thickness) / 2;
  const c = size / 2;
  const circumference = 2 * Math.PI * r;
  const colors = ['#B24A33', '#2E5E7E', '#9A682D', '#567544', '#655687', '#6F7D80'];
  return (
    <div className="donut-wrap" style={{ width: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="错因分布">
        <circle cx={c} cy={c} r={r} fill="none" stroke="#EDE8DF" strokeWidth={thickness} />
        {items.map((item, i) => {
          const frac = total ? item.count / total : 0;
          const dash = frac * circumference;
          const offset = acc * circumference;
          acc += frac;
          return (
            <circle
              key={item.name}
              cx={c}
              cy={c}
              r={r}
              fill="none"
              stroke={colors[i % colors.length]}
              strokeWidth={thickness}
              strokeDasharray={`${Math.max(0, dash - 2)} ${circumference}`}
              strokeDashoffset={-offset}
              transform={`rotate(-90 ${c} ${c})`}
              strokeLinecap="butt"
            >
              <title>{`${item.name}：${item.count} 题（${item.share}%）`}</title>
            </circle>
          );
        })}
        <text x={c} y={c - 3} textAnchor="middle" className="donut-value">{centerValue ?? total}</text>
        <text x={c} y={c + 16} textAnchor="middle" className="donut-label">{centerLabel || '错题'}</text>
      </svg>
    </div>
  );
}

export function MiniBars({ data = [], height = 60 }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="mini-bars" style={{ height }}>
      {data.map((d) => (
        <span key={d.label} className="mini-bars__col">
          <i style={{ height: `${Math.max(4, (d.value / max) * 100)}%`, background: d.color }} title={`${d.label}：${d.value}`} />
          <em>{d.label}</em>
        </span>
      ))}
    </div>
  );
}

export function HorizontalBars({ items = [], max, color = '#2E5E7E' }) {
  const top = max || Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="hbar-list">
      {items.map((item) => (
        <div className="hbar" key={item.label}>
          <div className="hbar__head">
            <span className="hbar__label">{item.label}</span>
            <span className="hbar__value">{item.display ?? item.value}</span>
          </div>
          <div className="hbar__track">
            <span className="hbar__fill" style={{ width: `${(item.value / top) * 100}%`, background: item.color || color }} />
          </div>
        </div>
      ))}
    </div>
  );
}
