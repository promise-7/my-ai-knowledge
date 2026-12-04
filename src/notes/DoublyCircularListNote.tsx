import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';

type ListMode = 'linear' | 'circular';
type LabOp = 'insert' | 'delete';
type EdgeColor = 'gray' | 'blue' | 'green' | 'amber' | 'rose';

const BASE_VALUES = ['10', '20', '30', '40'];
const DEFAULT_INSERT_VALUE = '99';

const NODE_W = 120;
const NODE_H = 66;
const NODE_Y = 100;
const START_X = 36;
const GAP = 46;
const ROW_STEP = NODE_W + GAP;
const CY = NODE_Y + NODE_H / 2;
const VIEW_H = 420;

const EDGE_COLORS: Record<EdgeColor, string> = {
  gray: '#9C948B',
  blue: '#2563EB',
  green: '#059669',
  amber: '#B77932',
  rose: '#E11D48',
};

const INSERT_STEPS = [
  { no: '①', color: '#2563EB', code: 's->next = p->next', label: '先接住原后继' },
  { no: '②', color: '#059669', code: 'p->next->prior = s', label: '后继回指新结点' },
  { no: '③', color: '#B77932', code: 's->prior = p', label: '新结点回指前驱' },
  { no: '④', color: '#E11D48', code: 'p->next = s', label: '最后才断旧连接' },
];

const DELETE_STEPS = [
  { no: '①', color: '#E11D48', code: 'p->next = q->next', label: '前驱跨过 q' },
  { no: '②', color: '#059669', code: 'q->next->prior = p', label: '后继回指前驱' },
  { no: '③', color: '#B77932', code: 'free(q)', label: '释放结点' },
];

const INSERT_CODE = [
  '// 在 p 之后插入 s（四步防断链）',
  's->next = p->next;        // ① 先接住原后继',
  'if (p->next != NULL)      // ② 非循环表尾时 p->next 为 NULL',
  '    p->next->prior = s;    //    后继回指新结点',
  's->prior = p;             // ③ 新结点回指前驱',
  'p->next = s;              // ④ 最后才断开旧连接',
];

const DELETE_CODE = [
  '// 删除 p 的后继 q',
  'q = p->next;',
  'p->next = q->next;        // ① 前驱跨过 q',
  'if (q->next != NULL)      // ② 循环表里 q->next 可能是 L',
  '    q->next->prior = p;    //    后继回指前驱',
  'free(q);                  // ③ 释放结点',
];

interface PointerPair {
  next: string | null;
  prior: string | null;
}

interface LabNode {
  key: string;
  row: number;
  label: string;
  isHead: boolean;
  isNew: boolean;
  isTarget: boolean;
  isFreed: boolean;
}

interface LabEdge {
  fromKey: string;
  toKey: string;
  kind: 'next' | 'prior';
  fromRow: number;
  toRow: number;
  color: EdgeColor;
}

interface LabState {
  mode: ListMode;
  op: LabOp;
  phase: number;
  chain: string[];
  targetIndex: number;
  pKey: string;
  sKey: string;
  qKey: string;
  succKey: string | null;
  tailKey: string | null;
  nodes: LabNode[];
  edges: LabEdge[];
  pointers: Record<string, PointerPair>;
}

const slotX = (row: number) => START_X + row * ROW_STEP;

const keyLabel = (key: string | null, chain: string[]) => {
  if (!key) return 'NULL';
  if (key === 'L') return 'L（头结点）';
  const idx = Number(key.slice(1));
  return `data ${chain[idx] ?? '?'}`;
};

function buildLabState(
  mode: ListMode,
  op: LabOp,
  pos: number,
  value: string,
  phase: number
): LabState {
  const chain =
    op === 'insert'
      ? [...BASE_VALUES.slice(0, pos - 1), value, ...BASE_VALUES.slice(pos - 1)]
      : [...BASE_VALUES];
  const targetIndex = pos - 1;
  const pKey = targetIndex === 0 ? 'L' : `d${targetIndex - 1}`;
  const sKey = `d${targetIndex}`;
  const qKey = sKey;
  const succKey =
    targetIndex + 1 < chain.length ? `d${targetIndex + 1}` : mode === 'circular' ? 'L' : null;
  const tailKey = chain.length > 0 ? `d${chain.length - 1}` : null;

  const keys = ['L', ...chain.map((_, idx) => `d${idx}`)];
  const pointers: Record<string, PointerPair> = {};
  keys.forEach((key) => {
    pointers[key] = { next: null, prior: null };
  });

  if (chain.length > 0) {
    pointers.L.next = 'd0';
    pointers.d0.prior = 'L';
    for (let i = 0; i < chain.length - 1; i += 1) {
      pointers[`d${i}`].next = `d${i + 1}`;
      pointers[`d${i + 1}`].prior = `d${i}`;
    }
    if (mode === 'circular') {
      pointers[`d${chain.length - 1}`].next = 'L';
      pointers.L.prior = `d${chain.length - 1}`;
    }
  }

  if (op === 'insert') {
    pointers[sKey] = { next: null, prior: null };
    pointers[pKey].next = succKey;
    if (succKey) pointers[succKey].prior = pKey;
    if (phase >= 1) pointers[sKey].next = succKey;
    if (phase >= 2 && succKey) pointers[succKey].prior = sKey;
    if (phase >= 3) pointers[sKey].prior = pKey;
    if (phase >= 4) pointers[pKey].next = sKey;
  } else {
    if (phase >= 1) pointers[pKey].next = succKey;
    if (phase >= 2 && succKey) pointers[succKey].prior = pKey;
    if (phase >= 3) pointers[qKey] = { next: null, prior: null };
  }

  const nodes: LabNode[] = keys.map((key, row) => ({
    key,
    row,
    label: key === 'L' ? 'L' : chain[row - 1],
    isHead: key === 'L',
    isNew: op === 'insert' && key === sKey,
    isTarget: op === 'delete' && key === qKey,
    isFreed: op === 'delete' && key === qKey && phase >= 3,
  }));
  const rowOf = new Map(nodes.map((node) => [node.key, node.row]));

  const edges: LabEdge[] = [];
  keys.forEach((fromKey) => {
    const pair = pointers[fromKey];
    (['next', 'prior'] as const).forEach((kind) => {
      const toKey = pair[kind];
      if (!toKey) return;
      let color: EdgeColor = 'gray';
      if (op === 'insert') {
        if (kind === 'next' && fromKey === sKey) color = 'blue';
        else if (kind === 'prior' && fromKey === succKey && toKey === sKey) color = 'green';
        else if (kind === 'prior' && fromKey === sKey) color = 'amber';
        else if (kind === 'next' && fromKey === pKey && toKey === sKey) color = 'rose';
      } else {
        if (kind === 'next' && fromKey === pKey && toKey === succKey) color = 'rose';
        else if (kind === 'prior' && fromKey === succKey && toKey === pKey) color = 'green';
      }
      edges.push({
        fromKey,
        toKey,
        kind,
        fromRow: rowOf.get(fromKey) ?? 0,
        toRow: rowOf.get(toKey) ?? 0,
        color,
      });
    });
  });

  return {
    mode,
    op,
    phase,
    chain,
    targetIndex,
    pKey,
    sKey,
    qKey,
    succKey,
    tailKey,
    nodes,
    edges,
    pointers,
  };
}

function edgeGeometry(
  fromRow: number,
  toRow: number,
  kind: 'next' | 'prior',
  colored: boolean
): { d: string; badgeX: number; badgeY: number } {
  const fromX = slotX(fromRow);
  const toX = slotX(toRow);

  if (kind === 'next') {
    const startX = fromX + NODE_W;
    if (!colored && toRow === fromRow + 1) {
      return {
        d: `M ${startX} ${CY - 11} L ${toX - 3} ${CY - 11}`,
        badgeX: 0,
        badgeY: 0,
      };
    }
    const lane = colored ? (toX <= fromX ? 56 : 62) : 26;
    const midX = (startX + toX) / 2;
    const d =
      toX > startX
        ? `M ${startX} ${CY} C ${midX} ${lane}, ${midX} ${lane}, ${toX} ${CY}`
        : `M ${startX} ${CY} C ${startX} ${lane}, ${toX} ${lane}, ${toX} ${CY}`;
    return { d, badgeX: midX, badgeY: lane };
  }

  const startX = fromX;
  if (!colored && toRow === fromRow - 1) {
    const endX = toX + NODE_W;
    return {
      d: `M ${startX} ${CY + 11} L ${endX + 3} ${CY + 11}`,
      badgeX: 0,
      badgeY: 0,
    };
  }
  const lane = colored ? (toX >= fromX ? 342 : 202) : 386;
  const endX = toX + NODE_W;
  const midX = (startX + endX) / 2;
  const d =
    toX < fromX
      ? `M ${startX} ${CY} C ${midX} ${lane}, ${midX} ${lane}, ${endX} ${CY}`
      : `M ${startX} ${CY} C ${startX} ${lane}, ${endX} ${lane}, ${endX} ${CY}`;
  return { d, badgeX: midX, badgeY: lane };
}

function stepBadge(edge: LabEdge, op: LabOp): string {
  if (op === 'insert') {
    if (edge.color === 'blue') return '①';
    if (edge.color === 'green') return '②';
    if (edge.color === 'amber') return '③';
    return '④';
  }
  return edge.color === 'rose' ? '①' : '②';
}

function DLinkDiagram({ state }: { state: LabState }) {
  const uid = useId().replace(/:/g, '');
  const width = START_X * 2 + state.nodes.length * NODE_W + (state.nodes.length - 1) * GAP + 40;

  return (
    <svg
      viewBox={`0 0 ${width} ${VIEW_H}`}
      className="h-auto w-full"
      style={{ minWidth: width }}
      role="img"
      aria-label="双链表指针四步连线与循环闭环示意图"
    >
      <defs>
        {(Object.keys(EDGE_COLORS) as EdgeColor[]).map((color) => (
          <marker
            key={color}
            id={`${uid}-${color}`}
            markerWidth="8"
            markerHeight="8"
            refX="7"
            refY="4"
            orient="auto"
          >
            <path d="M 0 0 L 8 4 L 0 8 z" fill={EDGE_COLORS[color]} />
          </marker>
        ))}
      </defs>

      <text x={START_X} y="22" fontSize="13" fontWeight="700" fill="#78716C">
        上层箭头 = next 后继 · 下层箭头 = prior 前驱
      </text>

      {state.edges.map((edge, idx) => {
        const colored = edge.color !== 'gray';
        const geometry = edgeGeometry(edge.fromRow, edge.toRow, edge.kind, colored);
        return (
          <g key={`${edge.fromKey}-${edge.kind}-${edge.toKey}-${idx}`}>
            <path
              d={geometry.d}
              fill="none"
              stroke={EDGE_COLORS[edge.color]}
              strokeWidth={colored ? 2.7 : 1.5}
              markerEnd={`url(#${uid}-${edge.color})`}
              opacity={colored ? 1 : 0.75}
            />
            {colored && (
              <>
                <circle
                  cx={geometry.badgeX}
                  cy={geometry.badgeY}
                  r="10"
                  fill="#FFFCF7"
                  stroke={EDGE_COLORS[edge.color]}
                  strokeWidth="1.8"
                />
                <text
                  x={geometry.badgeX}
                  y={geometry.badgeY + 4}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="700"
                  fill={EDGE_COLORS[edge.color]}
                >
                  {stepBadge(edge, state.op)}
                </text>
              </>
            )}
          </g>
        );
      })}

      {state.nodes.map((node) => {
        const x = slotX(node.row);
        const fill = node.isFreed
          ? '#F8F7F4'
          : node.isNew
            ? '#FEF3C7'
            : node.isTarget
              ? '#FEE2E2'
              : node.isHead
                ? '#F3EFE8'
                : '#FFFFFF';
        const stroke = node.isFreed
          ? '#C9BFB2'
          : node.isNew
            ? '#C4925A'
            : node.isTarget
              ? '#DC2626'
              : node.isHead
                ? '#9C948B'
                : '#D8D0C5';
        const textColor = node.isFreed
          ? '#9C948B'
          : node.isNew
            ? '#7C4A12'
            : node.isTarget
              ? '#991B1B'
              : node.isHead
                ? '#3F3A36'
                : '#2C2825';
        return (
          <g key={node.key}>
            {node.isNew && (
              <text x={x + NODE_W / 2} y={NODE_Y - 12} textAnchor="middle" fontSize="12" fontWeight="700" fill="#9A6B2E">
                新结点 s
              </text>
            )}
            {node.isTarget && !node.isFreed && (
              <text x={x + NODE_W / 2} y={NODE_Y - 12} textAnchor="middle" fontSize="12" fontWeight="700" fill="#B91C1C">
                待删除 q
              </text>
            )}
            {node.isFreed && (
              <text x={x + NODE_W / 2} y={NODE_Y - 12} textAnchor="middle" fontSize="12" fontWeight="700" fill="#9C948B">
                free(q)
              </text>
            )}
            <rect
              x={x}
              y={NODE_Y}
              width={NODE_W}
              height={NODE_H}
              rx="11"
              fill={fill}
              stroke={stroke}
              strokeWidth={node.isNew || node.isTarget ? 2.3 : 1.6}
              strokeDasharray={node.isFreed || node.isNew ? '6 4' : undefined}
            />
            <line x1={x + 32} y1={NODE_Y} x2={x + 32} y2={NODE_Y + NODE_H} stroke={stroke} strokeWidth="1" opacity="0.55" />
            <line x1={x + NODE_W - 32} y1={NODE_Y} x2={x + NODE_W - 32} y2={NODE_Y + NODE_H} stroke={stroke} strokeWidth="1" opacity="0.55" />
            <text x={x + 16} y={NODE_Y + 20} textAnchor="middle" fontSize="11" fill="#8C837A">
              prior
            </text>
            <text x={x + NODE_W - 16} y={NODE_Y + 20} textAnchor="middle" fontSize="11" fill="#8C837A">
              next
            </text>
            <text
              x={x + NODE_W / 2}
              y={NODE_Y + 46}
              textAnchor="middle"
              fontSize={node.isHead ? 18 : 19}
              fontWeight="700"
              fontFamily="Consolas, monospace"
              fill={textColor}
            >
              {node.label}
            </text>
            {node.isHead && (
              <text x={x + NODE_W / 2} y={NODE_Y - 12} textAnchor="middle" fontSize="12" fill="#78716C">
                头结点
              </text>
            )}
          </g>
        );
      })}

      {state.mode === 'linear' && !state.pointers.L.prior && (
        <text x={START_X} y={CY + 44} fontSize="12" fill="#9C948B">
          L.prior = NULL
        </text>
      )}
      {state.mode === 'linear' &&
        state.tailKey &&
        !state.pointers[state.tailKey]?.next &&
        !(state.op === 'insert' && state.tailKey === state.sKey && state.phase < 1) && (
          <text x={slotX(state.nodes.length - 1) + NODE_W + 10} y={CY - 5} fontSize="12" fontWeight="700" fill="#9C948B">
            NULL
          </text>
        )}

      <g transform={`translate(${START_X}, ${VIEW_H - 26})`}>
        <line x1="0" y1="0" x2="0" y2="0" stroke="#9C948B" />
        <text x="0" y="0" fontSize="12" fill="#78716C">
          {state.mode === 'circular'
            ? '循环双链表：表尾 next 回到 L，L.prior 指回表尾，形成双向闭环。'
            : '非循环双链表：L.prior 与表尾 next 都以 NULL 封口。'}
        </text>
      </g>
    </svg>
  );
}

function DLinkStructureSketch() {
  const uid = useId().replace(/:/g, '');
  const w = 112;
  const h = 54;
  const gap = 48;
  const step = w + gap;
  const xs = [0, 1, 2, 3].map((i) => 44 + i * step);
  const labels = ['L', '10', '20', '30'];
  const y1 = 52;
  const y2 = 206;
  const cy1 = y1 + h / 2;
  const cy2 = y2 + h / 2;

  const node = (x: number, y: number, label: string, head: boolean) => (
    <g key={`${x}-${y}`}>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx="9"
        fill={head ? '#F3EFE8' : '#FFFFFF'}
        stroke={head ? '#9C948B' : '#D8D0C5'}
        strokeWidth="1.5"
      />
      <line x1={x + 32} y1={y} x2={x + 32} y2={y + h} stroke="#E0D8CC" />
      <line x1={x + w - 32} y1={y} x2={x + w - 32} y2={y + h} stroke="#E0D8CC" />
      <text x={x + 16} y={y + 18} textAnchor="middle" fontSize="11" fill="#8C837A">prior</text>
      <text x={x + w - 16} y={y + 18} textAnchor="middle" fontSize="11" fill="#8C837A">next</text>
      <text x={x + w / 2} y={y + 39} textAnchor="middle" fontSize="17" fontWeight="700" fontFamily="Consolas, monospace" fill="#2C2825">
        {label}
      </text>
    </g>
  );

  return (
    <svg viewBox="0 0 720 330" className="h-auto w-full" style={{ minWidth: 680 }} role="img" aria-label="非循环双链表与循环双链表结构对比">
      <defs>
        <marker id={`${uid}-gray`} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M 0 0 L 8 4 L 0 8 z" fill="#8C837A" />
        </marker>
        <marker id={`${uid}-green`} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M 0 0 L 8 4 L 0 8 z" fill="#6B8E78" />
        </marker>
      </defs>

      <text x="20" y="26" fontSize="14" fontWeight="700" fill="#2C2825">① 非循环双链表：两端用 NULL 封口</text>
      {xs.map((x, idx) => node(x, y1, labels[idx], idx === 0))}
      {xs.slice(0, -1).map((x, idx) => (
        <g key={`n1-${idx}`}>
          <line x1={x + w} y1={cy1 - 9} x2={xs[idx + 1] - 4} y2={cy1 - 9} stroke="#8C837A" strokeWidth="1.6" markerEnd={`url(#${uid}-gray)`} />
          <line x1={xs[idx + 1]} y1={cy1 + 9} x2={x + w + 4} y2={cy1 + 9} stroke="#8C837A" strokeWidth="1.6" markerEnd={`url(#${uid}-gray)`} />
        </g>
      ))}
      <text x={xs[0]} y={cy1 + 34} fontSize="12" fill="#9C948B">L.prior = NULL</text>
      <text x={xs[3] + w + 8} y={cy1 - 4} fontSize="12" fontWeight="700" fill="#9C948B">NULL</text>

      <text x="20" y="168" fontSize="14" fontWeight="700" fill="#2C2825">② 循环双链表：尾结点 next == L，L.prior == 尾结点</text>
      {xs.map((x, idx) => node(x, y2, labels[idx], idx === 0))}
      {xs.slice(0, -1).map((x, idx) => (
        <g key={`n2-${idx}`}>
          <line x1={x + w} y1={cy2 - 9} x2={xs[idx + 1] - 4} y2={cy2 - 9} stroke="#8C837A" strokeWidth="1.6" markerEnd={`url(#${uid}-gray)`} />
          <line x1={xs[idx + 1]} y1={cy2 + 9} x2={x + w + 4} y2={cy2 + 9} stroke="#8C837A" strokeWidth="1.6" markerEnd={`url(#${uid}-gray)`} />
        </g>
      ))}
      <path
        d={`M ${xs[3] + w} ${cy2 - 9} C ${xs[3] + w} 188, ${xs[0]} 188, ${xs[0]} ${cy2 - 9}`}
        fill="none"
        stroke="#6B8E78"
        strokeWidth="1.8"
        markerEnd={`url(#${uid}-green)`}
      />
      <path
        d={`M ${xs[0]} ${cy2 + 9} C ${xs[0]} 296, ${xs[3] + w} 296, ${xs[3] + w} ${cy2 + 9}`}
        fill="none"
        stroke="#6B8E78"
        strokeWidth="1.8"
        markerEnd={`url(#${uid}-green)`}
      />
      <text x="360" y="202" textAnchor="middle" fontSize="12" fontWeight="700" fill="#4F7A60">next 回环</text>
      <text x="360" y="312" textAnchor="middle" fontSize="12" fontWeight="700" fill="#4F7A60">prior 回环</text>
    </svg>
  );
}

function useStepPlayer(total: number) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const runRef = useRef(0);

  const stop = useCallback(() => {
    runRef.current += 1;
    setPlaying(false);
  }, []);

  const next = useCallback(() => {
    stop();
    setStep((prev) => Math.min(prev + 1, total - 1));
  }, [stop, total]);

  const prev = useCallback(() => {
    stop();
    setStep((current) => Math.max(current - 1, 0));
  }, [stop]);

  const reset = useCallback(() => {
    stop();
    setStep(0);
  }, [stop]);

  const toggle = useCallback(() => {
    runRef.current += 1;
    if (playing) {
      setPlaying(false);
      return;
    }
    if (step >= total - 1) setStep(0);
    setPlaying(true);
  }, [playing, step, total]);

  useEffect(() => {
    if (!playing) return;
    const runId = runRef.current;
    const timer = window.setInterval(() => {
      if (runId !== runRef.current) return;
      setStep((current) => Math.min(current + 1, total - 1));
    }, 1100);
    return () => window.clearInterval(timer);
  }, [playing, total]);

  useEffect(() => {
    if (playing && step >= total - 1) setPlaying(false);
  }, [playing, step, total]);

  return { step, playing, next, prev, reset, toggle, stop };
}

function PlayerControls({
  step,
  total,
  playing,
  onPrev,
  onNext,
  onToggle,
  onReset,
}: {
  step: number;
  total: number;
  playing: boolean;
  onPrev: () => void;
  onNext: () => void;
  onToggle: () => void;
  onReset: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-[#EFEAE1] pb-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-lg bg-[#F3EFE8] px-3 py-1.5 font-mono text-sm font-semibold text-[#57534E]">
          步骤 {step} / {total - 1}
        </span>
        <span className="text-sm text-[#78716C]">慢动作分步 · 自动演示 · 随时回退</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onPrev}
          disabled={step === 0}
          className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-[#FDFBF7] px-3 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-45"
        >
          <ChevronLeft className="h-4 w-4" />
          上一步
        </button>
        <button
          type="button"
          onClick={onToggle}
          className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          {playing ? '暂停' : '自动播放'}
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={step === total - 1}
          className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-45"
        >
          下一步
          <ChevronRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-[#F3EFE8]"
        >
          <RotateCcw className="h-4 w-4" />
          重置
        </button>
      </div>
    </div>
  );
}

function describeStep(state: LabState): { title: string; desc: string } {
  const { op, phase, chain, pKey, succKey } = state;
  const pLabel = keyLabel(pKey, chain);
  const succLabel = keyLabel(succKey, chain);
  const pIsHead = pKey === 'L';

  if (op === 'insert') {
    const value = chain[state.targetIndex];
    if (phase === 0) {
      return {
        title: '步骤 0 · 定位并创建 s',
        desc: `目标：把 ${value} 插到第 ${state.targetIndex + 1} 位。p = ${pLabel}，原后继是 ${succLabel}。新结点 s 已创建，但 s->next 与 s->prior 都还没设置，此时 p->next 仍然指向原后继。`,
      };
    }
    if (phase === 1) {
      return {
        title: '第 1 步 · s->next = p->next',
        desc: `① 先让新结点接住原后继：s->next = ${succKey ? succLabel : 'NULL'}。注意此刻 p->next 仍是 ${succLabel}，旧链没有被破坏，这就是“先连新线、后断旧线”的第一层保险。`,
      };
    }
    if (phase === 2) {
      return succKey
        ? {
            title: '第 2 步 · p->next->prior = s',
            desc: `② 原后继 ${succLabel} 的 prior 回指 s。现在 s 同时握住了后继和“后继的前驱”两条线，即使下一步改动 p，也不会丢掉 ${succLabel}。`,
          }
        : {
            title: '第 2 步 · 条件不成立',
            desc: '② 检查 p->next：非循环表尾插入时 p->next == NULL，条件不成立，直接跳过。表尾没有后继需要回指，s->next 已在第 1 步置为 NULL。',
          };
    }
    if (phase === 3) {
      return {
        title: '第 3 步 · s->prior = p',
        desc: `③ s->prior = ${pIsHead ? 'L（头结点）' : pLabel}。四条指针已经连好三条，但 p->next 仍然指向 ${succLabel}，旧连接还在。`,
      };
    }
    return {
      title: '第 4 步 · p->next = s',
      desc: `④ 最后才让 p->next 指向 s，前驱正式跨过新结点。为什么必须最后：若先执行这一步，p->next 被改成 s，原后继 ${succLabel} 的地址就丢了，①② 再也找不到它，后半条链表直接失联。`,
    };
  }

  const qValue = chain[state.targetIndex];
  if (phase === 0) {
    return {
      title: '步骤 0 · 定位 q 与其前驱 p',
      desc: `目标：删除第 ${state.targetIndex + 1} 位的 q(data=${qValue})。p = ${pLabel}，q 的后继是 ${succLabel}。先看清三者的相对位置，再动指针。`,
    };
  }
  if (phase === 1) {
    return {
      title: '第 1 步 · p->next = q->next',
      desc: `① 让前驱 p 跨过 q，直接指向 q 的后继 ${succLabel}。此时 q 仍保留自己的 next / prior，方便下一步继续找到后继。`,
    };
  }
  if (phase === 2) {
    return succKey
      ? {
          title: '第 2 步 · q->next->prior = p',
          desc: `② 后继 ${succLabel} 的 prior 回指 p${succKey === 'L' ? '（循环表里 q 的后继就是头结点 L）' : ''}。双向链条重新闭合，q 已经被两头让开。`,
        }
      : {
          title: '第 2 步 · 条件不成立',
          desc: '② 检查 q->next：删除非循环表尾时 q->next == NULL，条件不成立，跳过。p->next 已经是 NULL。',
        };
  }
  return {
    title: '第 3 步 · free(q)',
    desc: `③ q 的前驱与后继引用都已让出，可以安全 free(q)。${
      state.mode === 'circular'
        ? '循环双链表的闭环仍然保持：表尾 next 回到 L，L.prior 指回表尾。'
        : '非循环表仍以 NULL 封口。'
    }`,
  };
}

export const DLinkLab: React.FC = () => {
  const [mode, setMode] = useState<ListMode>('linear');
  const [op, setOp] = useState<LabOp>('insert');
  const [pos, setPos] = useState(2);
  const [valueInput, setValueInput] = useState(DEFAULT_INSERT_VALUE);
  const [appliedValue, setAppliedValue] = useState(DEFAULT_INSERT_VALUE);
  const [inputError, setInputError] = useState<string | null>(null);

  const total = op === 'insert' ? 5 : 4;
  const maxPos = op === 'insert' ? BASE_VALUES.length + 1 : BASE_VALUES.length;
  const player = useStepPlayer(total);
  const phase = Math.min(player.step, total - 1);
  const state = useMemo(
    () => buildLabState(mode, op, pos, appliedValue, phase),
    [mode, op, pos, appliedValue, phase]
  );
  const info = useMemo(() => describeStep(state), [state]);

  const changeMode = (nextMode: ListMode) => {
    player.stop();
    setMode(nextMode);
    player.reset();
  };

  const changeOp = (nextOp: LabOp) => {
    player.stop();
    setOp(nextOp);
    setPos((prev) => Math.min(prev, nextOp === 'insert' ? BASE_VALUES.length + 1 : BASE_VALUES.length));
    player.reset();
  };

  const changePos = (nextPos: number) => {
    player.stop();
    setPos(nextPos);
    player.reset();
  };

  const applyValue = () => {
    const trimmed = valueInput.trim();
    if (!trimmed) {
      setInputError('新结点 data 不能为空');
      return;
    }
    setInputError(null);
    player.stop();
    setAppliedValue(trimmed);
    player.reset();
  };

  const activeLine =
    op === 'insert'
      ? phase === 0
        ? 1
        : phase === 1
          ? 2
          : phase === 2
            ? 3
            : phase === 3
              ? 5
              : 6
      : phase === 0
        ? 1
        : phase === 1
          ? 3
          : phase === 2
            ? (state.succKey ? 5 : 4)
            : 6;

  const codeLines = op === 'insert' ? INSERT_CODE : DELETE_CODE;
  const legend = op === 'insert' ? INSERT_STEPS : DELETE_STEPS;
  const currentSteps = op === 'insert' ? 4 : 3;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-bold text-[#2C2825]">双链表指针四步连线与循环闭环实验室</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-[#645D57]">
              切换链型与操作，再按“下一步”慢放四条彩色指针曲线；第 ④ 步永远最后执行。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {([
              { id: 'linear', label: '非循环双链表' },
              { id: 'circular', label: '循环双链表' },
            ] as const).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => changeMode(item.id)}
                className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                  mode === item.id
                    ? 'border-amber-600 bg-amber-50 text-amber-900'
                    : 'border-[#D8D0C5] bg-white text-[#4A443F] hover:bg-[#F3EFE8]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-[#EFEAE1] pt-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {([
              { id: 'insert', label: '指定位置插入节点' },
              { id: 'delete', label: '删除节点' },
            ] as const).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => changeOp(item.id)}
                className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
                  op === item.id
                    ? 'bg-[#2C2825] text-white'
                    : 'border border-[#D8D0C5] bg-white text-[#4A443F] hover:bg-[#F3EFE8]'
                }`}
              >
                {item.label}
              </button>
            ))}
            {op === 'insert' && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={valueInput}
                  onChange={(event) => setValueInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') applyValue();
                  }}
                  placeholder="新值"
                  className="w-20 rounded-lg border border-[#D8D0C5] bg-white px-3 py-1.5 font-mono text-sm text-[#2C2825] outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-600/15"
                />
                <button
                  type="button"
                  onClick={applyValue}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-[#F3EFE8]"
                >
                  <Check className="h-4 w-4" />
                  应用新值
                </button>
              </div>
            )}
            {inputError && (
              <span className="inline-flex items-center gap-1 text-[15px] font-semibold text-rose-700">
                <AlertTriangle className="h-4 w-4" />
                {inputError}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm font-semibold text-[#57534E]">位置</span>
            {Array.from({ length: maxPos }, (_, idx) => idx + 1).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => changePos(item)}
                className={`rounded-md border px-2.5 py-1.5 font-mono text-sm font-semibold transition ${
                  pos === item
                    ? 'border-amber-600 bg-amber-50 text-amber-900'
                    : 'border-[#E0D8CC] bg-white text-[#57534E] hover:bg-[#F3EFE8]'
                }`}
              >
                第 {item} 位
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-4 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-7">
          <PlayerControls
            step={phase}
            total={total}
            playing={player.playing}
            onPrev={player.prev}
            onNext={player.next}
            onToggle={player.toggle}
            onReset={player.reset}
          />

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-[#F3EFE8] px-3 py-1.5 font-mono text-sm font-semibold text-[#57534E]">
              {op === 'insert' ? 'insert_after(p, s)' : 'delete_after(p)'}
            </span>
            <span className="rounded-lg bg-amber-50 px-3 py-1.5 text-sm font-semibold text-amber-900">
              {info.title}
            </span>
            <span className="rounded-lg bg-[#F3EFE8] px-3 py-1.5 text-sm font-semibold text-[#57534E]">
              {mode === 'linear' ? '两端 NULL' : '双向闭环'}
            </span>
          </div>

          <div className="rounded-xl border-l-4 border-blue-700 bg-[#F8F7F4] px-4 py-3 text-[15px] leading-relaxed text-[#2C2825]">
            {info.desc}
          </div>

          <div className="grid grid-cols-2 gap-2 text-[15px] leading-relaxed text-[#4A443F] sm:grid-cols-4">
            <div className="rounded-lg border border-[#E8E2D9] bg-[#FDFBF7] px-3 py-2">
              <strong className="text-amber-800">p = </strong>
              {keyLabel(state.pKey, state.chain)}
            </div>
            <div className="rounded-lg border border-[#E8E2D9] bg-[#FDFBF7] px-3 py-2">
              <strong className="text-amber-800">{op === 'insert' ? 's = ' : 'q = '}</strong>
              {op === 'insert' ? state.chain[state.targetIndex] : state.chain[state.targetIndex]}
            </div>
            <div className="rounded-lg border border-[#E8E2D9] bg-[#FDFBF7] px-3 py-2">
              <strong className="text-amber-800">后继 = </strong>
              {keyLabel(state.succKey, state.chain)}
            </div>
            <div className="rounded-lg border border-[#E8E2D9] bg-[#FDFBF7] px-3 py-2">
              <strong className="text-amber-800">当前阶段 = </strong>
              {phase} / {currentSteps}
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#EFEAE1] bg-[#F8F7F4] p-3">
            <DLinkDiagram state={state} />
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {legend.map((item, idx) => {
              const reached = phase >= idx + 1;
              return (
                <div
                  key={item.no}
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2 transition ${
                    reached ? 'border-[#E0D8CC] bg-white' : 'border-[#EFEAE1] bg-[#FBF8F2] opacity-55'
                  }`}
                >
                  <span
                    className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-sm font-bold"
                    style={{ color: item.color, borderColor: item.color }}
                  >
                    {item.no}
                  </span>
                  <div className="min-w-0">
                    <div className="break-all font-mono text-sm font-bold text-[#2C2825]">{item.code}</div>
                    <div className="text-sm text-[#78716C]">{item.label}</div>
                  </div>
                  {reached && <Check className="ml-auto h-4 w-4 shrink-0 text-emerald-700" />}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center gap-2 text-base font-bold text-[#2C2825]">
            <Code2 className="h-5 w-5 text-amber-700" />
            课堂 C 代码实时高亮
          </div>

          <div className="w-full overflow-x-auto rounded-xl bg-[#0F172A] py-4 font-mono text-[14px] leading-relaxed text-slate-200">
            {codeLines.map((line, idx) => {
              const lineNum = idx + 1;
              const isActive = lineNum === activeLine;
              return (
                <div
                  key={lineNum}
                  className={`flex w-full gap-3 border-l-[3px] px-4 py-0.5 whitespace-pre transition-colors ${
                    isActive ? 'border-sky-400 bg-sky-500/25 text-white' : 'border-transparent'
                  }`}
                >
                  <span className="w-6 shrink-0 select-none text-right text-[13px] text-slate-500">
                    {lineNum}
                  </span>
                  <span>{line || ' '}</span>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl bg-[#F8F7F4] p-4 text-[15px] leading-relaxed text-[#57534E]">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#2C2825]">
              <Lightbulb className="h-4 w-4 text-amber-600" />
              第 ④ 步为什么必须最后
            </div>
            插入时 <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">p-&gt;next</code> 是通往原后继的唯一线索。先执行{' '}
            <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">p-&gt;next = s</code>，这个线索被覆盖，
            ① 的 <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">s-&gt;next</code> 和 ② 的{' '}
            <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">p-&gt;next-&gt;prior</code> 都再也找不到原后继。
          </div>

          <div className="rounded-xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 text-[15px] leading-relaxed text-[#57534E]">
            <div className="mb-1 font-semibold text-[#2C2825]">循环表的小差别</div>
            非循环表尾插入时 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">p-&gt;next == NULL</code>，第 ② 步跳过；
            循环表里 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">p-&gt;next</code> 永远非空，表尾插入时它正好是头结点{' '}
            <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">L</code>，所以第 ② 步会更新{' '}
            <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">L-&gt;prior</code>。
          </div>
        </div>
      </div>
    </div>
  );
};

const COMPARISON_ROWS = [
  {
    item: '前驱查找',
    singly: '从头再走一遍，O(n)',
    doubly: '沿 prior 一步回退，O(1)',
  },
  {
    item: '删除已知结点',
    singly: '必须再找前驱，O(n)',
    doubly: 'p->prior 直接拿到前驱，O(1)',
  },
  {
    item: '遍历方向',
    singly: '只能 next 单向前进',
    doubly: 'next 正向、prior 反向都行',
  },
  {
    item: '空间代价',
    singly: '每个结点 1 个指针域',
    doubly: '每个结点 2 个指针域，空间换时间',
  },
];

const PITFALLS = [
  {
    title: '误区一 · 先改 p->next 再连后继',
    body: '插入的第一步就去改 p->next，原后继的地址立刻丢失，s->next 和 p->next->prior 都无从下手。口诀：先让新结点接住旧线，最后才剪断旧线。',
  },
  {
    title: '误区二 · 忘记判断 p->next 是否为空',
    body: '非循环双链表在表尾插入或删除表尾时，p->next 或 q->next 是 NULL，直接写 p->next->prior 会空指针崩溃。循环表则永远非空，这一步反而不能省。',
  },
  {
    title: '误区三 · 循环表用 p->next == NULL 判尾',
    body: '循环双链表里任何结点的 next 都不为 NULL，表尾的判定是 p->next == L。若照搬单链表的 NULL 判尾，遍历会绕圈不止。',
  },
  {
    title: '误区四 · 只维护 next 忘了 prior',
    body: '双链表的 prior 与 next 必须成对更新，任何一次插入或删除只改一半，反向遍历就会走进已释放结点或跳过结点，形成“静默脏链”。',
  },
];

export const DoublyCircularListNote: React.FC = () => {
  return (
    <article className="space-y-10">
      <header className="border-b border-[#E8E2D9] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">
            CH.11 · 线性结构
          </span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">
            数据结构与算法
          </span>
          <span className="text-[#8C837A]">交互式笔记 · 约 12 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          双链表与循环链表（前驱后继指针与循环环路）
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#645D57]">
          单链表只能顺着 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono text-base">next</code>{' '}
          一路向前，想找前驱就得从头再走一遍。双链表给每个结点补上{' '}
          <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono text-base">prior</code>{' '}
          指针，让前进与后退都只需一步；再把表尾接回头结点，就得到首尾相衔、可以无限绕行的循环链表。
        </p>
      </header>

      <section className="space-y-5">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">核心概念与指针操作</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              一 · 结点结构：prior + data + next
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              双链表结点 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">DLinkNode</code> 由三部分组成：
              <strong>prior 指向前驱</strong>、<strong>data 存数据</strong>、<strong>next 指向后继</strong>。
              它克服了单链表“找前驱要 O(n) 重扫”和“只能单向遍历”的两个硬伤，代价是每个结点多花一个指针的空间。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              二 · 插入四步：顺序不能乱
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              在 p 之后插入 s，必须按这个顺序：<strong>① <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">s-&gt;next = p-&gt;next</code></strong>；
              <strong>② 若 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">p-&gt;next != NULL</code> 则 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">p-&gt;next-&gt;prior = s</code></strong>；
              <strong>③ <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">s-&gt;prior = p</code></strong>；
              <strong>④ <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">p-&gt;next = s</code> 必须最后</strong>。
              前三步都在“连新线”，只有第 ④ 步才剪断 p 与原后继的旧线，因此永远不会丢失后继地址。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              三 · 循环链表：表尾判据变了
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              循环单链表把表尾的 next 指回头结点，于是<strong>表尾结点满足 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">p-&gt;next == L</code>，而不是 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">p-&gt;next == NULL</code></strong>；空表时则是 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">L-&gt;next == L</code>。
              循环双链表把两个方向都闭合：表尾 next 回到 L，同时 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">L-&gt;prior</code> 直接指向表尾，因此找表尾也是 <strong>O(1)</strong>，不必从头遍历。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              四 · 为什么要带一个头结点 L
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              头结点不存业务数据，只负责“占住开头”。有了它，<strong>在表头插入、删除第一个元素都和在中间操作完全同构</strong>，
              不必为“改 head 指针”单独写分支；循环表里它还是环路的固定锚点——所有回环都指向 L，判空、判尾、遍历都有统一坐标。
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-lg font-bold text-[#2C2825]">
              <Code2 className="h-5 w-5 text-amber-700" />
              双链表 vs 单链表：核心差异
            </h3>
            <span className="rounded-md bg-[#F3EFE8] px-3 py-1 font-mono text-[15px] text-[#645D57]">
              空间换时间
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-[15px] leading-relaxed text-[#4A443F]">
              <thead>
                <tr className="border-b-2 border-[#E6DFD3] text-left">
                  <th className="py-2 pr-4 font-bold text-[#2C2825]">对比维度</th>
                  <th className="py-2 pr-4 font-bold text-[#2C2825]">单链表</th>
                  <th className="py-2 font-bold text-[#2C2825]">双链表</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.item} className="border-b border-[#EFEAE1] align-top">
                    <td className="py-2.5 pr-4 font-bold text-amber-800">{row.item}</td>
                    <td className="py-2.5 pr-4">{row.singly}</td>
                    <td className="py-2.5">{row.doubly}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-lg font-bold text-[#2C2825]">
              <Sparkles className="h-5 w-5 text-amber-700" />
              结构对照：非循环 → 循环
            </h3>
            <span className="rounded-md bg-[#F3EFE8] px-3 py-1 text-[15px] text-[#645D57]">
              上层 next · 下层 prior
            </span>
          </div>
          <div className="overflow-x-auto">
            <DLinkStructureSketch />
          </div>
          <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
            ① 非循环表的两端都以 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">NULL</code> 封口，走到头就停；
            ② 循环表把表尾的 next 折回 L、把 L 的 prior 折回表尾，形成双向闭环——
            任意结点出发都能沿环走回自己，表尾指针也不必再额外保存，直接读 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">L-&gt;prior</code> 即可。
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Sparkles className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            双链表指针四步连线与循环闭环实验室
          </h2>
        </div>
        <p className="text-[15px] leading-relaxed text-[#57534E]">
          先在“非循环 / 循环”之间切一次，看清两端封口与双向闭环的差别；然后选择“指定位置插入节点”或“删除节点”，
          按“下一步”逐条点亮彩色指针曲线。左图是真实指针拓扑，右侧 C 代码同步高亮当前语句。
        </p>
        <DLinkLab />
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <AlertTriangle className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">常见误区</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {PITFALLS.map((item) => (
            <div key={item.title} className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
              <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
                {item.title}
              </div>
              <p className="text-[15px] leading-relaxed text-[#4A443F]">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <ArrowRight className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">一句话记忆</h2>
        </div>
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
          <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">指针口诀</div>
          <p className="text-[15px] leading-relaxed text-[#4A443F]">
            <strong>插入：先连新线，后断旧线</strong>——s 先接后继、后继再回指 s、s 认前驱，
            最后才让 p 跨过去；<strong>删除：先让两头绕开 q，再 free</strong>。
            循环表只改一个判据：<strong>表尾不是 NULL，而是回到 L</strong>；双链表多一个方向：
            <strong>next 与 prior 必须成对更新</strong>。
          </p>
        </div>
      </section>
    </article>
  );
};

export default DoublyCircularListNote;
