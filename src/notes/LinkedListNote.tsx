import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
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

const LOCATE_CODE_LINES = [
  'class Node:',
  '    def __init__(self, data=None):',
  '        self.data = data',
  '        self.next = None',
  '',
  'def locate_node(L, i):',
  '    p = L.next  # 跳过头结点，从第一个数据结点开始',
  '    j = 1',
  '    while j < i:',
  '        p = p.next',
  '        j += 1',
  '    if p is not None and j == i:',
  '        return 1  # 查找成功',
  '    else:',
  '        return 0  # 查找失败',
];

const INSERT_CODE_LINES = [
  'def insert_elem(L, i, x):',
  '    if i < 1:',
  '        return 0',
  '    # 查找第 i-1 个结点',
  '    p = L',
  '    j = 0',
  '    while j < i - 1:',
  '        p = p.next',
  '        j += 1',
  '    # 未找到第 i-1 个结点',
  '    if p is None:',
  '        return 0',
  '    # 创建新结点并插入到 p 之后',
  '    s = Node(x)',
  '    s.next = p.next',
  '    p.next = s',
  '    return 1',
];

const GUARD_INSERT_CODE_LINES = INSERT_CODE_LINES.map((line, idx) =>
  idx === 6 ? '    while p is not None and j < i - 1:' : line
);

const BASE_VALUES = ['10', '20', '30'];
const DEFAULT_INSERT_VALUE = '99';
const NODE_W = 94;
const NODE_H = 56;
const TOP_Y = 42;
const NEW_Y = 168;
const HEAD_X = 24;
const DATA_START_X = 176;
const STEP_X = 138;

type StepStatus = 'info' | 'success' | 'danger';
type NodeTone = 'head' | 'data' | 'new' | 'none';
type PointerTarget = 'head' | 'none' | number | null;

interface DiagramNode {
  id: string;
  x: number;
  y: number;
  label: string;
  caption: string;
  tone: NodeTone;
}

interface DiagramLink {
  from: string;
  to: string;
  dashed?: boolean;
  muted?: boolean;
  label?: string;
  fromSide?: 'right' | 'top';
  toSide?: 'left' | 'bottom';
}

interface PointerBadge {
  nodeId: string;
  label: string;
  danger?: boolean;
}

interface LocateStep {
  line: number;
  pTarget: string | null;
  j: number | null;
  desc: string;
  status: StepStatus;
}

interface InsertStep {
  line: number;
  variant: 'classic' | 'guard';
  pTarget: PointerTarget;
  j: number | null;
  chain: string[];
  sVisible: boolean;
  sLinked: boolean;
  sNext: string;
  inserted: boolean;
  insertedIndex: number | null;
  stage: string;
  desc: string;
  status: StepStatus;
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
    }, 900);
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
        <span className="text-sm text-[#78716C]">单步推演 · 自动播放 · 随时回退</span>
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

function CodePanel({
  lines,
  activeLine,
  title,
  badge,
  tip,
}: {
  lines: string[];
  activeLine: number;
  title: string;
  badge?: string;
  tip: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Code2 className="h-5 w-5 text-amber-700" />
        <h3 className="text-base font-bold text-[#2C2825]">{title}</h3>
        {badge && (
          <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-800">
            {badge}
          </span>
        )}
      </div>
      <div className="overflow-x-auto rounded-xl bg-[#0F172A] py-4 font-mono text-sm leading-relaxed text-slate-200">
        {lines.map((line, idx) => {
          const lineNum = idx + 1;
          const active = lineNum === activeLine;
          return (
            <div
              key={lineNum}
              className={`flex gap-3 border-l-[3px] px-4 py-0.5 whitespace-pre transition-colors ${
                active
                  ? 'border-amber-400 bg-amber-400/20 text-white'
                  : 'border-transparent'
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
          读码提示
        </div>
        {tip}
      </div>
    </div>
  );
}

function LinkedListDiagram({
  nodes,
  links,
  pointer,
}: {
  nodes: DiagramNode[];
  links: DiagramLink[];
  pointer?: PointerBadge | null;
}) {
  const rawId = useId();
  const id = rawId.replace(/:/g, '');
  const maxX = Math.max(...nodes.map((node) => node.x + NODE_W));
  const maxY = Math.max(...nodes.map((node) => node.y + NODE_H));
  const width = maxX + 60;
  const height = Math.max(maxY + 48, 236);
  const byId = new Map(nodes.map((node) => [node.id, node]));

  const anchor = (node: DiagramNode, side?: 'right' | 'top') => {
    if (side === 'top') return { x: node.x + NODE_W / 2, y: node.y };
    return { x: node.x + NODE_W, y: node.y + NODE_H / 2 };
  };

  const targetAnchor = (node: DiagramNode, side?: 'left' | 'bottom') => {
    if (side === 'bottom') return { x: node.x + NODE_W / 2, y: node.y + NODE_H };
    return { x: node.x, y: node.y + NODE_H / 2 };
  };

  const toneStyle: Record<NodeTone, { fill: string; stroke: string; text: string; caption: string }> = {
    head: { fill: '#F3EFE8', stroke: '#9C948B', text: '#3F3A36', caption: '#78716C' },
    data: { fill: '#FFFFFF', stroke: '#D8D0C5', text: '#2C2825', caption: '#78716C' },
    new: { fill: '#FEF3C7', stroke: '#C4925A', text: '#7C4A12', caption: '#9A6B2E' },
    none: { fill: '#F8F7F4', stroke: '#DDD6CB', text: '#9C948B', caption: '#A8A096' },
  };

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full"
      role="img"
      aria-label="带头结点单链表指针状态示意图"
    >
      <defs>
        <marker id={`${id}-arrow`} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M 0 0 L 8 4 L 0 8 z" fill="#8C837A" />
        </marker>
        <marker id={`${id}-arrow-amber`} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M 0 0 L 8 4 L 0 8 z" fill="#B77932" />
        </marker>
      </defs>

      {links.map((link, idx) => {
        const from = byId.get(link.from);
        const to = byId.get(link.to);
        if (!from || !to) return null;
        const start = anchor(from, link.fromSide);
        const end = targetAnchor(to, link.toSide);
        const midY = (start.y + end.y) / 2;
        const path =
          start.y === end.y
            ? `M ${start.x} ${start.y} L ${end.x - 2} ${end.y}`
            : `M ${start.x} ${start.y} C ${start.x} ${midY}, ${end.x} ${midY}, ${end.x} ${end.y - 2}`;
        const stroke = link.label ? '#B77932' : '#8C837A';
        return (
          <g key={`${link.from}-${link.to}-${idx}`}>
            <path
              d={path}
              fill="none"
              stroke={stroke}
              strokeWidth={link.label ? 2.2 : 1.8}
              strokeDasharray={link.dashed ? '6 5' : undefined}
              opacity={link.muted ? 0.32 : 1}
              markerEnd={`url(#${id}-${link.label ? 'arrow-amber' : 'arrow'})`}
            />
            {link.label && (
              <text
                x={(start.x + end.x) / 2}
                y={start.y === end.y ? start.y - 8 : midY - 8}
                textAnchor="middle"
                fontSize="12"
                fontWeight="700"
                fill="#9A6B2E"
              >
                {link.label}
              </text>
            )}
          </g>
        );
      })}

      {nodes.map((node) => {
        const style = toneStyle[node.tone];
        return (
          <g key={node.id} className="transition-all duration-300">
            <rect
              x={node.x}
              y={node.y}
              width={NODE_W}
              height={NODE_H}
              rx="11"
              fill={style.fill}
              stroke={style.stroke}
              strokeWidth={node.tone === 'new' ? 2.4 : 1.6}
              strokeDasharray={node.tone === 'new' ? '6 4' : undefined}
            />
            <text
              x={node.x + NODE_W / 2}
              y={node.y + 25}
              textAnchor="middle"
              fontSize="16"
              fontWeight="700"
              fill={style.text}
            >
              {node.label}
            </text>
            <text
              x={node.x + NODE_W / 2}
              y={node.y + 43}
              textAnchor="middle"
              fontSize="11"
              fill={style.caption}
            >
              {node.caption}
            </text>
          </g>
        );
      })}

      {pointer && (() => {
        const target = byId.get(pointer.nodeId);
        if (!target) return null;
        const fill = pointer.danger ? '#FEE2E2' : '#FEF3C7';
        const stroke = pointer.danger ? '#DC2626' : '#C4925A';
        const text = pointer.danger ? '#B91C1C' : '#92400E';
        return (
          <g className="transition-all duration-300">
            <rect
              x={target.x + NODE_W / 2 - 60}
              y={target.y - 30}
              width="120"
              height="23"
              rx="7"
              fill={fill}
              stroke={stroke}
              strokeWidth="1.5"
            />
            <text
              x={target.x + NODE_W / 2}
              y={target.y - 14}
              textAnchor="middle"
              fontSize="13"
              fontWeight="700"
              fill={text}
            >
              {pointer.label}
            </text>
            <path
              d={`M ${target.x + NODE_W / 2} ${target.y - 7} L ${target.x + NODE_W / 2} ${target.y - 1}`}
              stroke={stroke}
              strokeWidth="2"
              markerEnd={`url(#${id}-${pointer.danger ? 'arrow' : 'arrow-amber'})`}
            />
          </g>
        );
      })()}
    </svg>
  );
}

function generateLocateSteps(i: number): LocateStep[] {
  const steps: LocateStep[] = [];
  const ids = ['n10', 'n20', 'n30', 'none'];
  const labels = ['10', '20', '30', 'None'];
  let p: string | null = null;
  let j: number | null = null;

  const push = (line: number, desc: string, status: StepStatus = 'info') => {
    steps.push({ line, pTarget: p, j, desc, status });
  };

  push(6, `调用 locate_node(L, ${i})：目标位序 i = ${i}，初始 p 与 j 尚未赋值。`);
  p = 'n10';
  push(7, 'p = L.next：跳过头结点 L，p 从第一个数据结点 10 出发。');
  j = 1;
  push(8, `j = 1：当前 p 指向第 ${j} 个数据结点 10。`);

  let idx = 0;
  while (j !== null && j < i) {
    push(9, `检查 while j < i：${j} < ${i} 成立，还需要继续向后移动。`);
    idx = Math.min(idx + 1, labels.length - 1);
    p = ids[idx];
    push(
      10,
      `p = p.next：p 移动到 ${labels[idx]}${idx === labels.length - 1 ? '，已经越过最后一个数据结点' : ''}。`
    );
    j = (j ?? 0) + 1;
    push(11, `j += 1：计数器更新为 j = ${j}。`);
  }

  push(9, `再次检查 while j < i：${j} < ${i} 不成立，退出循环。`);

  if (p !== 'none') {
    push(12, `判断 p is not None and j == i：p 指向 ${labels[idx]}，j = ${i}，两个条件都成立。`);
    push(13, `return 1：第 ${i} 位查找成功，返回 1。`, 'success');
  } else {
    push(
      12,
      '判断 p is not None and j == i：p 已经是 None，守卫条件不成立。注意 while j < i 缺少 p is not None 保护；若 i 再增大，下一轮 p.next 会触发 AttributeError。',
      'danger'
    );
    push(15, 'return 0：查找越界，返回 0。这里的 0 来自末尾守卫，而不是循环中的空指针保护。', 'danger');
  }

  return steps;
}

function pointerLabel(target: PointerTarget): string {
  if (target === null) return '未赋值';
  if (target === 'head') return 'L（头结点）';
  if (target === 'none') return 'None';
  return `${BASE_VALUES[target]}（第 ${target + 1} 个数据结点）`;
}

function stageFromLine(line: number, status: StepStatus, variant: 'classic' | 'guard'): string {
  if (status === 'danger' && (line === 2 || line === 3 || line === 12)) return '非法位置';
  if (line <= 9) return variant === 'guard' && line === 7 ? '1 指针寻址 · 空指针加固' : '1 指针寻址';
  if (line === 14) return '2 创建孤立新结点';
  if (line === 15) return '3 接住原后继';
  if (line === 16) return '4 改前驱指针';
  return status === 'success' ? '5 插入完成' : '检查与收尾';
}

function generateInsertSteps(i: number, x: string): InsertStep[] {
  const steps: InsertStep[] = [];
  const guard = i > BASE_VALUES.length + 1;
  const variant: 'classic' | 'guard' = guard ? 'guard' : 'classic';
  let pTarget: PointerTarget = null;
  let j: number | null = null;
  let sVisible = false;
  let sLinked = false;
  let inserted = false;
  let insertedIndex: number | null = null;
  let chain = [...BASE_VALUES];

  const push = (line: number, desc: string, status: StepStatus = 'info') => {
    steps.push({
      line,
      variant,
      pTarget,
      j,
      chain: [...chain],
      sVisible: sVisible && !inserted,
      sLinked,
      sNext: '',
      inserted,
      insertedIndex,
      stage: stageFromLine(line, status, variant),
      desc,
      status,
    });
  };

  push(1, `调用 insert_elem(L, ${i}, ${x})：目标是在第 ${i} 位插入 ${x}，初始链表为 L → 10 → 20 → 30 → None。`);

  if (i < 1) {
    push(2, `检查 if i < 1：i = ${i}，位序从 1 开始，属于非法位置。`);
    push(3, 'return 0：不修改链表，插入失败。', 'danger');
    return steps;
  }

  pTarget = 'head';
  push(5, 'p = L：要找第 i-1 个结点，必须从头结点 L 出发，这样 i = 1 时也能统一处理。');
  j = 0;
  push(6, 'j = 0：头结点记为第 0 个结点，p 此时位于 L。');

  for (let current = 0; current < i - 1; current++) {
    if (guard && pTarget === 'none') break;
    const condition = guard
      ? `p 非空且 ${current} < ${i - 1} 成立`
      : `${current} < ${i - 1} 成立`;
    push(7, `检查 while ${guard ? 'p is not None and ' : ''}j < i - 1：${condition}，继续向后寻址。`);
    if (pTarget === 'head') {
      pTarget = 0;
    } else if (typeof pTarget === 'number') {
      pTarget = pTarget + 1 >= BASE_VALUES.length ? 'none' : pTarget + 1;
    } else {
      pTarget = 'none';
    }
    push(
      8,
      `p = p.next：p 移动到 ${pointerLabel(pTarget)}${pTarget === 'none' ? '，已经越过表尾' : ''}。`
    );
    j = current + 1;
    push(9, `j += 1：当前已找到第 ${j} 个结点，p = ${pointerLabel(pTarget)}。`);
  }

  push(
    7,
    guard
      ? '检查 while p is not None and j < i - 1：p 已经是 None，短路条件不成立，安全退出循环。'
      : `检查 while j < i - 1：${j} < ${i - 1} 不成立，退出循环。`
  );
  push(11, `检查 if p is None：p = ${pointerLabel(pTarget)}。`);

  if (pTarget === 'none') {
    push(12, 'return 0：第 i-1 个结点不存在，插入失败，原链表保持不变。', 'danger');
    return steps;
  }

  const pIdx = pTarget === 'head' ? -1 : pTarget;
  const successor = pIdx === -1 ? BASE_VALUES[0] : BASE_VALUES[pIdx + 1] ?? 'None';
  sVisible = true;
  push(14, `s = Node(${x})：创建孤立的新结点 s，data = ${x}，next 暂时为空。`);
  sLinked = true;
  push(
    15,
    `s.next = p.next：先把新结点 s 指向原后继 ${successor}，原链表仍然完整，后继结点没有丢失。`
  );
  chain = [...BASE_VALUES];
  chain.splice(pIdx + 1, 0, x);
  inserted = true;
  insertedIndex = pIdx + 1;
  push(
    16,
    `p.next = s：再把前驱 ${pointerLabel(pTarget)} 的 next 改指向 s，新结点无缝接入链表。`
  );
  push(17, `return 1：插入成功，链表变为 L → ${chain.join(' → ')} → None。`, 'success');

  return steps;
}

function buildLocateDiagram(step: LocateStep) {
  const nodes: DiagramNode[] = [
    { id: 'head', x: HEAD_X, y: TOP_Y, label: 'L', caption: '头结点 · None', tone: 'head' },
    ...BASE_VALUES.map((value, idx) => ({
      id: `n${value}`,
      x: DATA_START_X + idx * STEP_X,
      y: TOP_Y,
      label: value,
      caption: `第 ${idx + 1} 个结点`,
      tone: 'data' as NodeTone,
    })),
    {
      id: 'none',
      x: DATA_START_X + BASE_VALUES.length * STEP_X,
      y: TOP_Y,
      label: 'None',
      caption: '表尾标记',
      tone: 'none',
    },
  ];

  const links: DiagramLink[] = [
    { from: 'head', to: 'n10' },
    { from: 'n10', to: 'n20' },
    { from: 'n20', to: 'n30' },
    { from: 'n30', to: 'none' },
  ];

  const pointer: PointerBadge | null = step.pTarget
    ? {
        nodeId: step.pTarget,
        label: `p · j = ${step.j === null ? '-' : step.j}`,
        danger: step.pTarget === 'none' && step.status === 'danger',
      }
    : null;

  return { nodes, links, pointer };
}

function buildInsertDiagram(step: InsertStep, x: string) {
  const nodes: DiagramNode[] = [
    { id: 'head', x: HEAD_X, y: TOP_Y, label: 'L', caption: '头结点 · None', tone: 'head' },
    ...step.chain.map((value, idx) => ({
      id: `c${idx}`,
      x: DATA_START_X + idx * STEP_X,
      y: TOP_Y,
      label: value,
      caption: idx === step.insertedIndex ? '新结点 s' : `第 ${idx + 1} 位`,
      tone: (idx === step.insertedIndex ? 'new' : 'data') as NodeTone,
    })),
    {
      id: 'none',
      x: DATA_START_X + step.chain.length * STEP_X,
      y: TOP_Y,
      label: 'None',
      caption: '表尾标记',
      tone: 'none',
    },
  ];

  const links: DiagramLink[] = step.chain.map((_, idx) => {
    const from = idx === 0 ? 'head' : `c${idx - 1}`;
    const to = idx === step.chain.length - 1 ? 'none' : `c${idx + 1}`;
    if (idx === step.insertedIndex) {
      return { from, to, label: 'p.next → s' };
    }
    if (idx === (step.insertedIndex ?? -2) + 1) {
      return { from, to, label: 's.next' };
    }
    return { from, to };
  });

  if (step.pTarget === 'none' && !step.inserted) {
    const last = `c${step.chain.length - 1}`;
    links[links.length - 1] = { from: last, to: 'none', muted: false };
  }

  if (step.sVisible && step.pTarget !== null && step.pTarget !== 'none') {
    const pIdx = step.pTarget === 'head' ? -1 : step.pTarget;
    const successorIdx = pIdx + 1;
    const successorId =
      step.pTarget === 'head'
        ? 'c0'
        : successorIdx < step.chain.length
          ? `c${successorIdx}`
          : 'none';
    const successorLabel =
      step.pTarget === 'head'
        ? step.chain[0]
        : successorIdx < step.chain.length
          ? step.chain[successorIdx]
          : 'None';
    const sX = DATA_START_X + Math.max(0, pIdx) * STEP_X + (pIdx === -1 ? 0 : STEP_X / 3);
    nodes.push({
      id: 'snode',
      x: sX,
      y: NEW_Y,
      label: x,
      caption: '新结点 s',
      tone: 'new',
    });
    links.push({
      from: 'snode',
      to: successorId,
      dashed: true,
      fromSide: 'top',
      toSide: 'bottom',
      label: step.sLinked ? `s.next → ${successorLabel}` : 's.next = ?',
    });
  }

  const pointerNodeId =
    step.pTarget === 'head'
      ? 'head'
      : step.pTarget === 'none'
        ? 'none'
        : typeof step.pTarget === 'number'
          ? `c${step.pTarget}`
          : null;

  const pointer: PointerBadge | null = pointerNodeId
    ? {
        nodeId: pointerNodeId,
        label: `p · j = ${step.j === null ? '-' : step.j}`,
        danger: step.pTarget === 'none' && step.status === 'danger',
      }
    : null;

  return { nodes, links, pointer };
}

export const LocateNodeSimulator: React.FC = () => {
  const [caseId, setCaseId] = useState<'A' | 'B'>('A');
  const steps = useMemo(() => generateLocateSteps(caseId === 'A' ? 2 : 4), [caseId]);
  const player = useStepPlayer(steps.length);
  const step = steps[Math.min(player.step, steps.length - 1)];
  const diagram = useMemo(() => buildLocateDiagram(step), [step]);

  const selectCase = (nextCase: 'A' | 'B') => {
    player.stop();
    setCaseId(nextCase);
    player.reset();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-bold text-[#2C2825]">测试用例切换</h3>
          <p className="mt-1 text-[15px] leading-relaxed text-[#645D57]">
            内置链表固定为 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">L → 10 → 20 → 30 → None</code>。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(['A', 'B'] as const).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => selectCase(id)}
              className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                caseId === id
                  ? 'border-amber-600 bg-amber-50 text-amber-900'
                  : 'border-[#D8D0C5] bg-white text-[#4A443F] hover:bg-[#F3EFE8]'
              }`}
            >
              用例 {id} · {id === 'A' ? '查找成功' : '越界失败'}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[15px] leading-relaxed text-[#57534E]">
        <span className="rounded-lg bg-white px-3 py-1.5 font-mono font-semibold text-[#2C2825]">
          {caseId === 'A' ? 'locate_node(L, 2)' : 'locate_node(L, 4)'}
        </span>
        <span>
          当前 p ={' '}
          {!step.pTarget
            ? '未赋值'
            : step.pTarget === 'none'
              ? 'None'
              : step.pTarget === 'n10'
                ? '10（第 1 位）'
                : step.pTarget === 'n20'
                  ? '20（第 2 位）'
                  : step.pTarget === 'n30'
                    ? '30（第 3 位）'
                    : step.pTarget}
        </span>
        <span>·</span>
        <span>j = {step.j === null ? '未赋值' : step.j}</span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-4 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-7">
          <PlayerControls
            step={Math.min(player.step, steps.length - 1)}
            total={steps.length}
            playing={player.playing}
            onPrev={player.prev}
            onNext={player.next}
            onToggle={player.toggle}
            onReset={player.reset}
          />
          <div
            className={`rounded-xl border-l-4 px-4 py-3 text-[15px] leading-relaxed ${
              step.status === 'danger'
                ? 'border-rose-600 bg-rose-50 text-[#7F1D1D]'
                : step.status === 'success'
                  ? 'border-emerald-600 bg-emerald-50 text-[#14532D]'
                  : 'border-blue-700 bg-[#F8F7F4] text-[#2C2825]'
            }`}
          >
            {step.desc}
          </div>
          <div className="overflow-x-auto rounded-xl border border-[#EFEAE1] bg-[#F8F7F4] p-4">
            <div className="min-w-[720px]">
              <LinkedListDiagram {...diagram} />
            </div>
          </div>
          <div className="text-[15px] leading-relaxed text-[#57534E]">
            <strong className="text-[#2C2825]">指针读法：</strong>
            金色浮标表示 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">p</code> 当前所指结点，浮标内同时显示计数器{' '}
            <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">j</code>。查找从第一个数据结点开始，<code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">j</code> 从 1 计数。
          </div>
        </div>

        <div className="lg:col-span-5">
          <CodePanel
            lines={LOCATE_CODE_LINES}
            activeLine={step.line}
            title="课堂 Python 代码实时高亮"
            tip={
              caseId === 'B' ? (
                <>
                  用例 B 会停在 <code className="rounded bg-[#EAE4DA] px-1 font-mono">while j &lt; i</code> 的边界讨论上：位序 4 时末尾守卫让它返回 0；若 <code className="rounded bg-[#EAE4DA] px-1 font-mono">i</code> 继续增大，缺少的 <code className="rounded bg-[#EAE4DA] px-1 font-mono">p is not None</code> 保护会导致 <code className="rounded bg-[#EAE4DA] px-1 font-mono">AttributeError</code>。
                </>
              ) : (
                <>
                  观察 <code className="rounded bg-[#EAE4DA] px-1 font-mono">p = L.next</code> 与{' '}
                  <code className="rounded bg-[#EAE4DA] px-1 font-mono">j = 1</code> 如何一一对应：p 指向第 j 个数据结点，因此循环结束后可直接用 <code className="rounded bg-[#EAE4DA] px-1 font-mono">j == i</code> 判定成功。
                </>
              )
            }
          />
        </div>
      </div>
    </div>
  );
}

export const InsertElemSimulator: React.FC = () => {
  const [iInput, setIInput] = useState('2');
  const [xInput, setXInput] = useState(DEFAULT_INSERT_VALUE);
  const [applied, setApplied] = useState({ i: 2, x: DEFAULT_INSERT_VALUE });
  const [inputError, setInputError] = useState<string | null>(null);
  const steps = useMemo(() => generateInsertSteps(applied.i, applied.x), [applied]);
  const player = useStepPlayer(steps.length);
  const step = steps[Math.min(player.step, steps.length - 1)];
  const diagram = useMemo(() => buildInsertDiagram(step, applied.x), [step, applied.x]);

  const apply = (i: number, x: string) => {
    if (!Number.isInteger(i) || i < 0 || i > 6) {
      setInputError('位序 i 请输入 0 到 6 的整数');
      return;
    }
    if (!x.trim()) {
      setInputError('新结点 data 不能为空');
      return;
    }
    setInputError(null);
    setIInput(String(i));
    setXInput(x.trim());
    player.stop();
    setApplied({ i, x: x.trim() });
    player.reset();
  };

  const quickCases = [
    { i: 2, label: 'i = 2 · 中间插入（课堂用例）' },
    { i: 1, label: 'i = 1 · 首元结点前' },
    { i: 4, label: 'i = 4 · 表尾插入' },
    { i: 0, label: 'i = 0 · 非法位置' },
    { i: 6, label: 'i = 6 · 越界（加固版）' },
  ];

  const codeLines = step.variant === 'guard' ? GUARD_INSERT_CODE_LINES : INSERT_CODE_LINES;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4">
        <div>
          <h3 className="text-base font-bold text-[#2C2825]">课堂用例与自定义输入</h3>
          <p className="mt-1 text-[15px] leading-relaxed text-[#645D57]">
            先定位第 <strong>i-1</strong> 个结点，再按 <strong>s.next</strong>、<strong>p.next</strong> 的顺序改指针。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {quickCases.map((item) => (
            <button
              key={item.i}
              type="button"
              onClick={() => apply(item.i, DEFAULT_INSERT_VALUE)}
              className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                applied.i === item.i
                  ? 'border-amber-600 bg-amber-50 text-amber-900'
                  : 'border-[#D8D0C5] bg-white text-[#4A443F] hover:bg-[#F3EFE8]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-[15px] font-semibold text-[#4A443F]">
            位序 i
            <input
              type="number"
              min={0}
              max={6}
              value={iInput}
              onChange={(event) => setIInput(event.target.value)}
              className="ml-2 w-20 rounded-lg border border-[#D8D0C5] bg-white px-3 py-1.5 font-mono text-sm text-[#2C2825] outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-600/15"
            />
          </label>
          <label className="text-[15px] font-semibold text-[#4A443F]">
            新值 x
            <input
              type="text"
              value={xInput}
              onChange={(event) => setXInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') apply(Number(iInput), xInput);
              }}
              className="ml-2 w-28 rounded-lg border border-[#D8D0C5] bg-white px-3 py-1.5 font-mono text-sm text-[#2C2825] outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-600/15"
            />
          </label>
          <button
            type="button"
            onClick={() => apply(Number(iInput), xInput)}
            className="inline-flex items-center gap-1 rounded-lg bg-amber-700 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-amber-800"
          >
            <Check className="h-4 w-4" />
            应用用例
          </button>
          {inputError && (
            <span className="inline-flex items-center gap-1 text-[15px] font-semibold text-rose-700">
              <AlertTriangle className="h-4 w-4" />
              {inputError}
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-4 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-7">
          <PlayerControls
            step={Math.min(player.step, steps.length - 1)}
            total={steps.length}
            playing={player.playing}
            onPrev={player.prev}
            onNext={player.next}
            onToggle={player.toggle}
            onReset={player.reset}
          />

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-[#F3EFE8] px-3 py-1.5 font-mono text-sm font-semibold text-[#57534E]">
              insert_elem(L, {applied.i}, {applied.x})
            </span>
            <span className="rounded-lg bg-amber-50 px-3 py-1.5 text-sm font-semibold text-amber-900">
              {step.stage}
            </span>
          </div>

          <div
            className={`rounded-xl border-l-4 px-4 py-3 text-[15px] leading-relaxed ${
              step.status === 'danger'
                ? 'border-rose-600 bg-rose-50 text-[#7F1D1D]'
                : step.status === 'success'
                  ? 'border-emerald-600 bg-emerald-50 text-[#14532D]'
                  : 'border-blue-700 bg-[#F8F7F4] text-[#2C2825]'
            }`}
          >
            {step.desc}
          </div>

          <div className="grid grid-cols-1 gap-2 text-[15px] leading-relaxed text-[#4A443F] sm:grid-cols-3">
            <div className="rounded-lg border border-[#E8E2D9] bg-[#FDFBF7] px-3 py-2">
              <strong className="text-amber-800">p = </strong>
              {pointerLabel(step.pTarget)}
            </div>
            <div className="rounded-lg border border-[#E8E2D9] bg-[#FDFBF7] px-3 py-2">
              <strong className="text-amber-800">j = </strong>
              {step.j === null ? '未赋值' : step.j}
            </div>
            <div className="rounded-lg border border-[#E8E2D9] bg-[#FDFBF7] px-3 py-2">
              <strong className="text-amber-800">s = </strong>
              {step.inserted
                ? `已插入 ${applied.x}`
                : step.sVisible
                  ? step.sLinked
                    ? `孤立 ${applied.x}，next 已接住后继`
                    : `孤立 ${applied.x}，next 未设置`
                  : '尚未创建'}
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#EFEAE1] bg-[#F8F7F4] p-4">
            <div className="min-w-[820px]">
              <LinkedListDiagram {...diagram} />
            </div>
          </div>

          <div className="rounded-xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 text-[15px] leading-relaxed text-[#57534E]">
            <strong className="text-[#2C2825]">断链与重连动画看点：</strong>
            金色虚线框是孤立新结点 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">s</code>；先出现{' '}
            <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">s.next</code> 指向原后继的虚线箭头，此时原链表不断开；再出现{' '}
            <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">p.next → s</code> 的实线箭头，前驱结点改指向 s，整条链表完成重连。
          </div>
        </div>

        <div className="lg:col-span-5">
          <CodePanel
            lines={codeLines}
            activeLine={step.line}
            title="课堂 Python 代码实时高亮"
            badge={step.variant === 'guard' ? '空指针加固版' : undefined}
            tip={
              step.variant === 'guard' ? (
                <>
                  i = 6 已超过表长。课堂原版 <code className="rounded bg-[#EAE4DA] px-1 font-mono">while j &lt; i - 1</code> 会在 p 变为 None 后继续访问 <code className="rounded bg-[#EAE4DA] px-1 font-mono">p.next</code>；这里切换到{' '}
                  <code className="rounded bg-[#EAE4DA] px-1 font-mono">while p is not None and j &lt; i - 1</code> 的安全写法，才能走到 <code className="rounded bg-[#EAE4DA] px-1 font-mono">return 0</code>。
                </>
              ) : (
                <>
                  注意第 15、16 行：先让 <code className="rounded bg-[#EAE4DA] px-1 font-mono">s</code> 接住后继，再把前驱的 <code className="rounded bg-[#EAE4DA] px-1 font-mono">next</code> 改指向 <code className="rounded bg-[#EAE4DA] px-1 font-mono">s</code>。顺序颠倒会丢失原后继整条链。
                </>
              )
            }
          />
        </div>
      </div>
    </div>
  );
};

const SQ_LIST_CODE = [
  'class SqList:',
  '    """模拟定长顺序表（对应教材 2.2 节）"""',
  '    def __init__(self, capacity=10):',
  '        self.data = [None] * capacity  # 连续内存空间',
  '        self.length = 0                 # 当前实际长度',
  '',
  '    def build_from_list(self, arr):',
  '        for i, val in enumerate(arr):',
  '            self.data[i] = val',
  '        self.length = len(arr)',
  '',
  '# 创建顺序表 [10, 20, 30]',
  'sq = SqList()',
  'sq.build_from_list([10, 20, 30])',
  '# sq.data = [10, 20, 30, None, None, ...]',
  '# sq.length = 3',
];

const TAIL_INSERT_CODE = [
  'class Node:',
  '    """单链表结点（data 数据域 + next 指针域）"""',
  '    def __init__(self, data=None):',
  '        self.data = data',
  '        self.next = None',
  '',
  'def create_tail(arr):',
  '    """尾插法建表：保持与 arr 一致的元素顺序"""',
  '    L = Node()        # 1. 创建带头结点 L',
  '    tail = L          # 2. 尾指针初始指向头结点',
  '    for x in arr:',
  '        s = Node(x)   # 3. 创建新结点',
  '        tail.next = s # 4. 挂到表尾之后',
  '        tail = s      # 5. 更新尾指针到新结点',
  '    return L',
  '',
  '# 建表结果：L -> 10 -> 20 -> 30 -> None',
  'L = create_tail([10, 20, 30])',
];

const HEAD_INSERT_CODE = [
  'def create_head(arr):',
  '    """头插法建表：建出的链表顺序与 arr 相反"""',
  '    L = Node()          # 1. 创建带头结点 L',
  '    for x in arr:',
  '        s = Node(x)     # 2. 创建新结点',
  '        s.next = L.next # 3. 新结点指向原首元结点',
  '        L.next = s      # 4. 头结点指向新结点',
  '    return L',
  '',
  '# 输入 [10, 20, 30]，结果逆序',
  '# L -> 30 -> 20 -> 10 -> None',
  'L = create_head([10, 20, 30])',
];

const CodeBlock: React.FC<{ lines: string[]; lang?: string }> = ({ lines, lang }) => (
  <div className="w-full overflow-x-auto rounded-xl bg-[#0F172A] p-4 font-mono text-[15px] leading-relaxed text-slate-200">
    {lang && (
      <div className="mb-2 text-sm font-semibold tracking-wider text-slate-400 uppercase">{lang}</div>
    )}
    {lines.map((line, index) => (
      <div key={index} className="flex gap-3 whitespace-pre-wrap break-all">
        <span className="w-6 shrink-0 select-none text-right text-sm text-slate-500">{index + 1}</span>
        <span>{line || ' '}</span>
      </div>
    ))}
  </div>
);

const BuildListModule: React.FC = () => {
  const [tab, setTab] = useState<'sqlist' | 'tail' | 'head'>('sqlist');

  return (
    <section className="space-y-5">
      <div className="flex items-center gap-2">
        <Code2 className="h-5 w-5 text-amber-700" />
        <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
          第一阶：先用 Python 代码把顺序表和单链表建出来
        </h2>
      </div>
      <p className="text-[15px] leading-relaxed text-[#57534E]">
        在做按位查找和插入之前，先看三份最基础的建表代码。<strong>顺序表</strong>用一块连续内存存数据，下标直接定位；
        <strong>单链表</strong>用结点串联，每个结点挂一个 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">next</code> 指向下一个。
        切换 Tab 看清三种建表方式，下面的实验室都基于单链表 <strong>Node</strong> 类展开。
      </p>

      {/* Tab 切换按钮 */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('sqlist')}
          className={`rounded-lg border px-4 py-2 text-[15px] font-bold transition ${
            tab === 'sqlist'
              ? 'border-[#B77932] bg-amber-50 text-amber-900 shadow-sm'
              : 'border-[#D8D0C5] bg-[#FDFBF7] text-[#4A443F] hover:bg-[#F3EFE8]'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Lightbulb className="h-4 w-4" />
            顺序表 SqList 类实现
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab('tail')}
          className={`rounded-lg border px-4 py-2 text-[15px] font-bold transition ${
            tab === 'tail'
              ? 'border-[#B77932] bg-amber-50 text-amber-900 shadow-sm'
              : 'border-[#D8D0C5] bg-[#FDFBF7] text-[#4A443F] hover:bg-[#F3EFE8]'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-4 w-4" />
            单链表尾插法 create_tail
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab('head')}
          className={`rounded-lg border px-4 py-2 text-[15px] font-bold transition ${
            tab === 'head'
              ? 'border-[#B77932] bg-amber-50 text-amber-900 shadow-sm'
              : 'border-[#D8D0C5] bg-[#FDFBF7] text-[#4A443F] hover:bg-[#F3EFE8]'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <RotateCcw className="h-4 w-4" />
            单链表头插法 create_head
          </span>
        </button>
      </div>

      {/* Tab 内容 */}
      <div className="rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-5 shadow-sm">
        {tab === 'sqlist' && (
          <>
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              顺序表 SqList 类实现（对应教材 2.2 节）
            </div>
            <p className="mb-3 text-[15px] leading-relaxed text-[#4A443F]">
              顺序表用一块<strong>定长连续内存</strong>存放数据，<strong>data</strong> 是容量为 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">capacity</code> 的 Python 列表，
              <strong>length</strong> 跟踪当前有效元素个数。下标从 0 开始，随机访问任意位置只需 <strong>O(1)</strong>，但插入和删除需要移动后续元素。
            </p>
            <CodeBlock lines={SQ_LIST_CODE} lang="Python · 顺序表" />
            <p className="mt-3 text-[15px] leading-relaxed text-[#645D57]">
              <strong>顺序表的核心优势：</strong>下标即地址，读取任意位置极快。代价是<strong>定长</strong>，空间用满后扩容成本高。
            </p>
          </>
        )}
        {tab === 'tail' && (
          <>
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              单链表尾插法 create_tail(arr) — 最常用的建表方式
            </div>
            <p className="mb-3 text-[15px] leading-relaxed text-[#4A443F]">
              <strong>尾插法</strong>保持输入顺序不变。核心是维护一个始终指向<strong>最后一个结点</strong>的 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">tail</code> 指针：
              每插入一个新结点 <strong>s</strong>，先让 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">tail.next = s</code>，
              再令 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">tail = s</code>。初始时 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">tail</code> 指向头结点 <strong>L</strong>，即空链表时头尾重合。
            </p>
            <CodeBlock lines={TAIL_INSERT_CODE} lang="Python · 尾插法" />
            <div className="mt-3 rounded-lg border-l-4 border-blue-700 bg-[#F8F7F4] px-4 py-3 text-[15px] leading-relaxed text-[#2C2825]">
              <strong>衔接提示：</strong>下面实验室中用到的固定链表 <code className="rounded bg-[#EAE4DA] px-1 font-mono">L → 10 → 20 → 30</code> 就是通过尾插法构建的。看懂尾插法，<code className="rounded bg-[#EAE4DA] px-1 font-mono">locate_node</code> 和 <code className="rounded bg-[#EAE4DA] px-1 font-mono">insert_elem</code> 的 p → next 指针移动就完全水到渠成了。
            </div>
          </>
        )}
        {tab === 'head' && (
          <>
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              单链表头插法 create_head(arr) — 逆序建表，面试高频
            </div>
            <p className="mb-3 text-[15px] leading-relaxed text-[#4A443F]">
              <strong>头插法</strong>每次把新结点插在<strong>头结点 L 之后、当前首元结点之前</strong>。两步操作固定不变：
              先让 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">s.next = L.next</code>（新结点先拉住原来的开头），
              再让 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">L.next = s</code>（头结点指向新结点）。
              因为每次都插在最前面，最终链表顺序与输入 <strong>相反</strong>。头插法无需记录尾指针，代码更短。
            </p>
            <CodeBlock lines={HEAD_INSERT_CODE} lang="Python · 头插法" />
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2.5">
                <div className="text-sm font-bold text-amber-900">尾插法适用场景</div>
                <div className="mt-1 text-sm leading-relaxed text-amber-900/90">需要保持输入顺序，是生产中最常用的建表方式。</div>
              </div>
              <div className="rounded-lg border border-[#B8D0C1] bg-[#EFF5F1] px-3 py-2.5">
                <div className="text-sm font-bold text-[#3D5C4A]">头插法适用场景</div>
                <div className="mt-1 text-sm leading-relaxed text-[#3D5C4A]">需要逆序建表（如多项式合并），也是面试高频考点。</div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Tab 间建表结果摘要 — 始终显示 */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E8E2D9] bg-white p-3 text-center">
          <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">顺序表</div>
          <div className="mt-1 font-mono text-[15px] font-semibold text-[#2C2825]">{'[10, 20, 30]'}</div>
          <div className="mt-0.5 text-sm text-[#8C837A]">连续内存 · O(1) 随机访问</div>
        </div>
        <div className="rounded-xl border border-[#E8E2D9] bg-white p-3 text-center">
          <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">尾插法</div>
          <div className="mt-1 font-mono text-[15px] font-semibold text-[#2C2825]">L → 10 → 20 → 30 → None</div>
          <div className="mt-0.5 text-sm text-[#8C837A]">保持输入顺序 · 需尾指针</div>
        </div>
        <div className="rounded-xl border border-[#E8E2D9] bg-white p-3 text-center">
          <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">头插法</div>
          <div className="mt-1 font-mono text-[15px] font-semibold text-[#2C2825]">L → 30 → 20 → 10 → None</div>
          <div className="mt-0.5 text-sm text-[#8C837A]">逆序 · 无需尾指针</div>
        </div>
      </div>
    </section>
  );
};

const PITFALLS = [
  {
    no: '01',
    title: '起始指针与计数器差异',
    body: (
      <>
        按位查找要访问第 i 个数据结点本身，因此从 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">p = L.next</code>、<code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">j = 1</code> 开始。按位插入要找第 i-1 个前驱结点，必须从{' '}
        <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">p = L</code>、<code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">j = 0</code> 开始；这样 i = 1 时前驱就是头结点，插在首元结点前无需特殊分支。
      </>
    ),
  },
  {
    no: '02',
    title: '插入两步指针顺序不可颠倒',
    body: (
      <>
        必须先执行 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">s.next = p.next</code>，让新结点接住原后继；再执行 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">p.next = s</code>。若先改 p.next，原后继地址被覆盖，p 之后整条链表将再也找不回来，形成断链。
      </>
    ),
  },
  {
    no: '03',
    title: 'while 循环的空指针边界',
    body: (
      <>
        当 i 远大于表长时，<code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">while j &lt; i - 1:</code> 只检查计数器，p 变为 None 后仍会执行 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">p = p.next</code>，触发 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">AttributeError</code>。工程写法应改为{' '}
        <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">while p is not None and j &lt; i - 1:</code>。
      </>
    ),
  },
];

export const LinkedListNote: React.FC = () => {
  return (
    <article className="space-y-10">
      <header className="border-b border-[#E8E2D9] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">
            CH.08 · 线性表
          </span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">
            数据结构与算法
          </span>
          <span className="text-[#8C837A]">交互式笔记 · 约 14 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          线性表的代码实现：顺序表与带头结点单链表建表、查找与插入实战
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#645D57]">
          本笔记按三阶递进展开：<strong>① 顺序表与单链表建表代码</strong> →
          <strong>② 单链表按位查找</strong> → <strong>③ 指定位置插入与断链重连动画</strong>。
          先看懂三份基础建表代码，再进入可单步回放的实验室，把 <strong>p / j 的起始差异</strong>和<strong>两次改指针的黄金顺序</strong>一次看透。
        </p>
      </header>

      {/* ── 第一阶（新增）：顺序表与单链表建表代码 ── */}
      <BuildListModule />

      {/* ── 第二阶：单链表按位查找 ── */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Sparkles className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            第二阶：单链表按位查找 locate_node(L, i)
          </h2>
        </div>
        <p className="text-[15px] leading-relaxed text-[#57534E]">
          现在链表 <strong>L</strong> 已经建好（尾插法，L → 10 → 20 → 30 → None）。下面用可单步回放的方式追踪
          <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">p</code> 指针与计数器 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">j</code>
          的同步移动，看清为什么查找从 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">L.next</code> 起步、<code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">j</code> 从 1 开始计数。
        </p>
        <LocateNodeSimulator />
      </section>

      {/* ── 第三阶：按位插入 ── */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Sparkles className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            第三阶：单链表按位插入 insert_elem(L, i, x)
          </h2>
        </div>
        <p className="text-[15px] leading-relaxed text-[#57534E]">
          插入需要先定位到第 <strong>i-1</strong> 个结点（前驱），再按 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">s.next = p.next</code> →
          <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">p.next = s</code> 的固定顺序改指针。
          测试越界用例 6 时，代码自动切换为带 <strong>空指针保护</strong>的加固版本。
        </p>
        <InsertElemSimulator />
      </section>

      {/* ── 易错点 ── */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <AlertTriangle className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            课堂易错点对比卡片
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {PITFALLS.map((item) => (
            <div
              key={item.no}
              className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5 shadow-sm"
            >
              <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
                {item.no} · {item.title}
              </div>
              <p className="text-[15px] leading-relaxed text-[#4A443F]">{item.body}</p>
            </div>
          ))}
        </div>
      </section>
    </article>
  );
};

export default LinkedListNote;
