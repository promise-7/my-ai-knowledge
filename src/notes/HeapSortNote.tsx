import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Gauge,
  Lightbulb,
  Lock,
  Network,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';

const SIFT_CODE = [
  'def sift(A, k, m):',
  '    i = k',
  '    j = 2 * i',
  '    while j <= m:',
  '        if j < m and A[j] < A[j + 1]:',
  '            j += 1',
  '        if A[i] >= A[j]:',
  '            break',
  '        A[i], A[j] = A[j], A[i]',
  '        i, j = j, 2 * i',
];

const HEAP_SORT_CODE = [
  'def heap_sort(A, n):',
  '    # 阶段一：自底向上建大根堆',
  '    for i in range(n // 2, 0, -1):',
  '        sift(A, i, n)',
  '    # 阶段二：反复取堆顶并重建',
  '    for end in range(n, 1, -1):',
  '        A[1], A[end] = A[end], A[1]',
  '        sift(A, 1, end - 1)',
  '    return A',
];

const PRESETS: { id: 'classic' | 'compact'; label: string; hint: string; values: number[] }[] = [
  {
    id: 'classic',
    label: '课堂经典 · 10 元素',
    hint: '包含多层下沉，最能看清建堆与取堆顶的区别',
    values: [75, 87, 68, 92, 88, 61, 77, 96, 80, 72],
  },
  {
    id: 'compact',
    label: '精简演示 · 7 元素',
    hint: '树高只有 3 层，适合快速走完整套流程',
    values: [46, 79, 56, 38, 40, 84, 33],
  },
];

const PREVIEW_VALUES = [84, 79, 56, 38, 40, 46, 33];

const PREVIEW_NODES: ({ x: number; y: number } | null)[] = [
  null,
  { x: 590, y: 92 },
  { x: 520, y: 168 },
  { x: 660, y: 168 },
  { x: 485, y: 244 },
  { x: 555, y: 244 },
  { x: 625, y: 244 },
  { x: 695, y: 244 },
];

type HeapPhase = 'init' | 'build' | 'extract' | 'done';
type CodeKind = 'sift' | 'heapsort';

interface SwapInfo {
  parent: number;
  child: number;
  parentValue: number;
  childValue: number;
}

interface HeapStep {
  arr: number[];
  heapSize: number;
  parent: number | null;
  child: number | null;
  otherChild: number | null;
  compare: [number, number] | null;
  swap: SwapInfo | null;
  phase: HeapPhase;
  code: CodeKind;
  line: number;
  compareCount: number;
  swapCount: number;
  desc: string;
  done: boolean;
}

interface PushArgs {
  code: CodeKind;
  line: number;
  phase: HeapPhase;
  desc: string;
  parent?: number | null;
  child?: number | null;
  otherChild?: number | null;
  compare?: [number, number] | null;
  swap?: SwapInfo | null;
  heapSize?: number;
  done?: boolean;
}

interface TreeLayout {
  positions: ({ x: number; y: number } | null)[];
  width: number;
  height: number;
}

const NODE_R = 24;
const TREE_TOP = 58;
const LEVEL_GAP = 96;
const LEAF_GAP = 104;

function layoutTree(n: number): TreeLayout {
  if (n < 1) {
    return { positions: [null], width: 620, height: 300 };
  }

  const positions: ({ x: number; y: number } | null)[] = new Array(n + 1).fill(null);
  let leafIndex = 0;

  const walk = (index: number, depth: number): { x: number; y: number } | null => {
    if (index > n) return null;
    const left = walk(index * 2, depth + 1);
    const right = walk(index * 2 + 1, depth + 1);

    let x: number;
    if (!left && !right) {
      x = leafIndex * LEAF_GAP;
      leafIndex += 1;
    } else if (left && right) {
      x = (left.x + right.x) / 2;
    } else {
      x = (left ?? right)!.x;
    }

    const placed = { x, y: TREE_TOP + depth * LEVEL_GAP };
    positions[index] = placed;
    return placed;
  };

  walk(1, 0);

  let minX = Infinity;
  let maxX = -Infinity;
  let maxY = TREE_TOP;

  for (let i = 1; i <= n; i += 1) {
    const p = positions[i];
    if (!p) continue;
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }

  const span = maxX - minX;
  const width = Math.max(620, span + 112);
  const offset = (width - span) / 2 - minX;

  for (let i = 1; i <= n; i += 1) {
    const p = positions[i];
    if (p) positions[i] = { x: p.x + offset, y: p.y };
  }

  return { positions, width, height: maxY + 58 };
}

function generateHeapSteps(source: number[]): HeapStep[] {
  const total = source.length;
  const A = [0, ...source];
  let heapSize = total;
  let compareCount = 0;
  let swapCount = 0;
  const steps: HeapStep[] = [];

  const push = (args: PushArgs) => {
    steps.push({
      arr: [...A],
      heapSize: args.heapSize ?? heapSize,
      parent: args.parent ?? null,
      child: args.child ?? null,
      otherChild: args.otherChild ?? null,
      compare: args.compare ?? null,
      swap: args.swap ?? null,
      phase: args.phase,
      code: args.code,
      line: args.line,
      compareCount,
      swapCount,
      desc: args.desc,
      done: args.done ?? false,
    });
  };

  push({
    code: 'heapsort',
    line: 1,
    phase: 'init',
    desc: `初始序列 [${source.join(', ')}]，共 n = ${total} 个元素。物理上它是一维连续数组，逻辑上按层序编号可以直接看作一棵完全二叉树。`,
  });

  push({
    code: 'heapsort',
    line: 3,
    phase: 'build',
    desc: `阶段一：从最后一个分支结点 i = ⌊n / 2⌋ = ${Math.floor(total / 2)} 开始，倒序向根结点 1 逐个调用 Sift。下标大于 ${Math.floor(total / 2)} 的结点全是叶子，天然满足堆性质，不需要筛选。`,
  });

  const sift = (k: number, m: number, phase: HeapPhase) => {
    let i = k;
    let j = 2 * i;

    push({
      code: 'sift',
      line: 1,
      phase,
      parent: i,
      child: j <= m ? j : null,
      desc: `Sift(A, ${k}, ${m})：以 i = ${k} 为待下滤结点，堆的有效边界为 m = ${m}。这次筛选只修复从 ${k} 开始的一条下降路径。`,
    });

    push({
      code: 'sift',
      line: 2,
      phase,
      parent: i,
      child: j <= m ? j : null,
      desc: `先令 i = k = ${i}。下滤的核心就是让这个位置的值沿着较大的孩子一路向下找到合适位置。`,
    });

    push({
      code: 'sift',
      line: 3,
      phase,
      parent: i,
      child: j <= m ? j : null,
      desc:
        j <= m
          ? `计算左孩子 j = 2i = ${j}，它落在堆边界 m = ${m} 内，准备比较。`
          : `计算左孩子 j = 2i = ${j}，已经超过堆边界 m = ${m}，说明结点 ${i} 是叶子，无需下滤。`,
    });

    while (j <= m) {
      if (j < m) {
        const leftValue = A[j];
        const rightValue = A[j + 1];
        const larger = rightValue > leftValue ? j + 1 : j;
        compareCount += 1;

        push({
          code: 'sift',
          line: 5,
          phase,
          parent: i,
          child: j,
          otherChild: j + 1,
          compare: [j, j + 1],
          desc: `第 ${compareCount} 次比较：左右孩子 A[${j}] = ${leftValue}，A[${j + 1}] = ${rightValue}。大根堆必须拿父结点和“较大的孩子”比，否则较小孩子过了关，较大的孩子仍可能压过父结点。`,
        });

        j = larger;

        push({
          code: 'sift',
          line: 6,
          phase,
          parent: i,
          child: j,
          compare: [i, j],
          desc: `动作：把 j 锁定到较大的孩子 A[${j}] = ${A[j]}。接下来只比较父结点 A[${i}] 与这个较大的孩子。`,
        });
      } else {
        push({
          code: 'sift',
          line: 5,
          phase,
          parent: i,
          child: j,
          compare: [i, j],
          desc: `j = m = ${m}，只有一个左孩子，直接把 j = ${j} 作为比较对象。`,
        });
      }

      compareCount += 1;
      const parentValue = A[i];
      const childValue = A[j];

      if (parentValue >= childValue) {
        push({
          code: 'sift',
          line: 7,
          phase,
          parent: i,
          child: j,
          compare: [i, j],
          desc: `第 ${compareCount} 次比较：A[${i}] = ${parentValue} ≥ A[${j}] = ${childValue}，父结点已不小于较大孩子，大根堆性质满足，停止下滤。`,
        });

        push({
          code: 'sift',
          line: 8,
          phase,
          parent: null,
          child: null,
          desc: `执行 break：结点 ${i} 停留在原位。这条路径以下本来就有序，不需要继续往下看。`,
        });
        return;
      }

      push({
        code: 'sift',
        line: 7,
        phase,
        parent: i,
        child: j,
        compare: [i, j],
        desc: `第 ${compareCount} 次比较：A[${i}] = ${parentValue} < A[${j}] = ${childValue}，父结点被较大孩子压过，违反大根堆，必须交换。`,
      });

      push({
        code: 'sift',
        line: 9,
        phase,
        parent: i,
        child: j,
        compare: [i, j],
        swap: { parent: i, child: j, parentValue, childValue },
        desc: `动作：交换 A[${i}] 与 A[${j}]，让 ${childValue} 上浮到父位置，${parentValue} 下沉。观察上方与下方两个视图中的同一组下标。`,
      });

      swapCount += 1;
      A[i] = childValue;
      A[j] = parentValue;

      push({
        code: 'sift',
        line: 9,
        phase,
        parent: j,
        child: null,
        desc: `交换完成：A[${i}] = ${childValue}，A[${j}] = ${parentValue}。下沉后的结点可能仍小于新孩子，需要继续检查。`,
      });

      i = j;
      j = 2 * i;

      push({
        code: 'sift',
        line: 10,
        phase,
        parent: i,
        child: j <= m ? j : null,
        desc:
          j <= m
            ? `继续下滤：i 更新为 ${i}，j = 2i = ${j}，仍在堆内。`
            : `继续下滤：i 更新为 ${i}，j = 2i = ${j}，已越过 m = ${m}，下滤即将结束。`,
      });
    }

    push({
      code: 'sift',
      line: 4,
      phase,
      parent: null,
      child: null,
      desc: `j = ${j} > m = ${m}，已到达堆底，本次 Sift 结束。`,
    });
  };

  for (let i = Math.floor(total / 2); i >= 1; i -= 1) {
    push({
      code: 'heapsort',
      line: 3,
      phase: 'build',
      parent: i,
      desc: `建堆倒序遍历到分支结点 i = ${i}。此时它的左右子树都已经是合法大根堆，只有 A[${i}] = ${A[i]} 可能偏小，因此一次下滤就能修复整棵子树。`,
    });
    sift(i, total, 'build');
  }

  push({
    code: 'heapsort',
    line: 4,
    phase: 'build',
    desc: `阶段一完成：堆顶 A[1] = ${A[1]} 是全局最大值，整棵树满足大根堆性质。当前堆为 [${A.slice(1).join(', ')}]。`,
  });

  for (let end = total; end >= 2; end -= 1) {
    heapSize = end;

    push({
      code: 'heapsort',
      line: 6,
      phase: 'extract',
      parent: 1,
      child: end,
      compare: [1, end],
      desc: `阶段二第 ${total - end + 1} 趟：当前无序区是 A[1..${end}]，堆顶 A[1] = ${A[1]} 就是这一轮的最大值。`,
    });

    push({
      code: 'heapsort',
      line: 7,
      phase: 'extract',
      parent: 1,
      child: end,
      compare: [1, end],
      swap: { parent: 1, child: end, parentValue: A[1], childValue: A[end] },
      desc: `动作：把堆顶 A[1] = ${A[1]} 与无序区末尾 A[${end}] = ${A[end]} 交换，最大值即将被锁定到最终位置 ${end}。`,
    });

    swapCount += 1;
    const maxValue = A[1];
    A[1] = A[end];
    A[end] = maxValue;
    heapSize = end - 1;

    push({
      code: 'heapsort',
      line: 7,
      phase: 'extract',
      parent: null,
      child: null,
      desc: `交换完成：最大值 ${maxValue} 归位到 A[${end}] 并锁定为绿色，无序区缩小为 A[1..${end - 1}]。但新的堆顶 A[1] = ${A[1]} 很可能不满足大根堆，需要下滤修复。`,
    });

    push({
      code: 'heapsort',
      line: 8,
      phase: 'extract',
      parent: 1,
      desc: `调用 Sift(A, 1, ${end - 1})：只修复堆顶这一条路径，其余子树仍然是大根堆，所以不必整体重建。`,
    });

    sift(1, end - 1, 'extract');
  }

  heapSize = 0;

  push({
    code: 'heapsort',
    line: 9,
    phase: 'done',
    desc: `排序完成！最终升序结果：[${A.slice(1).join(', ')}]。全程共比较 ${compareCount} 次、交换 ${swapCount} 次，所有结点均已归位。`,
    done: true,
  });

  return steps;
}

const PHASE_META: Record<HeapPhase, { label: string; className: string }> = {
  init: { label: '准备阶段', className: 'bg-[#F3EFE8] text-[#57534E]' },
  build: { label: '阶段一 · 建初始堆', className: 'bg-amber-50 text-amber-800 border border-amber-200' },
  extract: { label: '阶段二 · 取堆顶重建', className: 'bg-blue-50 text-blue-800 border border-blue-200' },
  done: { label: '排序完成', className: 'bg-emerald-50 text-emerald-800 border border-emerald-200' },
};

export const HeapSortSimulator: React.FC = () => {
  const [presetId, setPresetId] = useState<'classic' | 'compact'>('classic');
  const [steps, setSteps] = useState<HeapStep[]>(() => generateHeapSteps(PRESETS[0].values));
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const runRef = useRef(0);

  const s = steps[currentStep] ?? steps[0];
  const total = s.arr.length - 1;
  const tree = useMemo(() => layoutTree(total), [total]);

  const edges = useMemo(() => {
    const list: { parent: number; child: number }[] = [];
    for (let i = 1; i <= total; i += 1) {
      for (const child of [i * 2, i * 2 + 1]) {
        if (child <= total) list.push({ parent: i, child });
      }
    }
    return list;
  }, [total]);

  const stopPlay = useCallback(() => {
    runRef.current += 1;
    setIsPlaying(false);
  }, []);

  const nextStep = useCallback(() => {
    stopPlay();
    setCurrentStep((prev) => Math.min(prev + 1, steps.length - 1));
  }, [stopPlay, steps.length]);

  const prevStep = useCallback(() => {
    stopPlay();
    setCurrentStep((prev) => Math.max(prev - 1, 0));
  }, [stopPlay]);

  const resetStep = useCallback(() => {
    stopPlay();
    setCurrentStep(0);
  }, [stopPlay]);

  const togglePlay = useCallback(() => {
    runRef.current += 1;
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (currentStep >= steps.length - 1) setCurrentStep(0);
    setIsPlaying(true);
  }, [currentStep, isPlaying, steps.length]);

  useEffect(() => {
    if (!isPlaying) return;
    const runId = runRef.current;
    const timer = window.setInterval(() => {
      if (runId !== runRef.current) return;
      setCurrentStep((prev) => Math.min(prev + 1, steps.length - 1));
    }, 650);
    return () => window.clearInterval(timer);
  }, [isPlaying, steps.length]);

  useEffect(() => {
    if (isPlaying && currentStep >= steps.length - 1) setIsPlaying(false);
  }, [currentStep, isPlaying, steps.length]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        nextStep();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prevStep();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [nextStep, prevStep]);

  const applyPreset = (id: 'classic' | 'compact') => {
    stopPlay();
    const preset = PRESETS.find((item) => item.id === id) ?? PRESETS[0];
    setPresetId(id);
    setSteps(generateHeapSteps(preset.values));
    setCurrentStep(0);
  };

  const phaseMeta = PHASE_META[s.phase];
  const activeEdgeKey =
    s.otherChild === null && s.parent !== null && s.child !== null ? `${s.parent}-${s.child}` : null;

  const siblingStart = s.otherChild !== null && s.child !== null ? tree.positions[s.child] : null;
  const siblingEnd = s.otherChild !== null ? tree.positions[s.otherChild] : null;

  const swapParentPos = s.swap ? tree.positions[s.swap.parent] : null;
  const swapChildPos = s.swap ? tree.positions[s.swap.child] : null;

  const swapPath =
    swapParentPos && swapChildPos
      ? `M ${swapParentPos.x} ${swapParentPos.y} Q ${
          (swapParentPos.x + swapChildPos.x) / 2 + (swapParentPos.x < swapChildPos.x ? -26 : 26)
        } ${(swapParentPos.y + swapChildPos.y) / 2} ${swapChildPos.x} ${swapChildPos.y}`
      : '';
  const swapPathBack =
    swapParentPos && swapChildPos
      ? `M ${swapChildPos.x} ${swapChildPos.y} Q ${
          (swapParentPos.x + swapChildPos.x) / 2 + (swapParentPos.x < swapChildPos.x ? 26 : -26)
        } ${(swapParentPos.y + swapChildPos.y) / 2} ${swapParentPos.x} ${swapParentPos.y}`
      : '';

  const renderCodeBlock = (title: string, lines: string[], kind: CodeKind) => (
    <div className="overflow-hidden rounded-xl border border-[#243047] bg-[#0F172A]">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
        <span className="text-sm font-bold tracking-wide text-slate-300">{title}</span>
        <span className="font-mono text-sm text-slate-500">{kind === 'sift' ? 'Sift' : 'HeapSort'}</span>
      </div>
      <div className="overflow-x-auto py-2 font-mono text-[15px] leading-relaxed text-slate-200">
        {lines.map((line, idx) => {
          const lineNum = idx + 1;
          const isActive = s.code === kind && s.line === lineNum;
          return (
            <div
              key={lineNum}
              className={`flex min-w-max gap-3 border-l-[3px] px-4 py-0.5 whitespace-pre transition-colors ${
                isActive ? 'border-sky-400 bg-sky-500/25 text-white' : 'border-transparent'
              }`}
            >
              <span className="w-6 shrink-0 select-none text-right text-sm text-slate-500">{lineNum}</span>
              <span>{line || ' '}</span>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 shadow-sm xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h3 className="text-base font-bold text-[#2C2825]">完全二叉树 ↔ 一维数组双视图联动实验室</h3>
          <p className="mt-1 text-[15px] leading-relaxed text-[#645D57]">
            逻辑上是一棵树，物理上是一段连续内存。上方 SVG 与下方数组始终同步高亮；代码面板随步骤标出正在执行的语句。
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:items-end">
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((preset) => {
              const isActive = presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  className={`rounded-lg border px-3 py-1.5 text-sm font-semibold transition ${
                    isActive
                      ? 'border-amber-600 bg-amber-50 text-amber-900 shadow-sm'
                      : 'border-[#D8D0C5] bg-white text-[#3F3A36] hover:bg-[#F3EFE8]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          <span className="text-sm text-[#8C837A]">
            {PRESETS.find((preset) => preset.id === presetId)?.hint}
          </span>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E6DFD3] bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-md px-3 py-1.5 text-sm font-bold ${phaseMeta.className}`}>{phaseMeta.label}</span>
          <span className="rounded-md bg-[#F3EFE8] px-3 py-1.5 font-mono text-sm font-semibold text-[#57534E]">
            n = {total}
          </span>
          <span className="rounded-md bg-emerald-50 px-3 py-1.5 font-mono text-sm font-semibold text-emerald-800">
            无序区 1..{s.heapSize}
          </span>
          <span className="rounded-md bg-amber-50 px-3 py-1.5 font-mono text-sm font-semibold text-amber-800">
            i = {s.parent ?? '—'}
          </span>
          <span className="rounded-md bg-rose-50 px-3 py-1.5 font-mono text-sm font-semibold text-rose-800">
            j = {s.child ?? '—'}
          </span>
          <span className="rounded-md bg-[#F3EFE8] px-3 py-1.5 font-mono text-sm font-semibold text-[#57534E]">
            步骤 {currentStep} / {steps.length - 1}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={prevStep}
            disabled={currentStep === 0}
            className="inline-flex items-center gap-1 rounded-lg bg-[#F3EFE8] px-3 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-[#E7E0D5] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ChevronLeft className="h-4 w-4" />
            上一步
          </button>
          <button
            type="button"
            onClick={togglePlay}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {isPlaying ? '暂停' : '自动播放'}
          </button>
          <button
            type="button"
            onClick={nextStep}
            disabled={currentStep === steps.length - 1}
            className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-45"
          >
            下一步
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={resetStep}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-[#F3EFE8]"
            title="重置到第 0 步"
          >
            <RotateCcw className="h-4 w-4" />
            重置
          </button>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-amber-100 px-2 py-0.5 font-mono text-sm font-bold text-amber-800">i</span>
              <span className="text-[15px] font-bold text-amber-900">父结点 · 正在下滤的位置</span>
            </div>
            <p className="mt-1 text-[15px] leading-relaxed text-amber-900/90">
              从 <code className="rounded bg-white/70 px-1 font-mono">A[i]</code> 出发，沿较大的孩子一路向下，直到父结点不小于孩子或到达堆底。
            </p>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2.5">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-rose-100 px-2 py-0.5 font-mono text-sm font-bold text-rose-800">j</span>
              <span className="text-[15px] font-bold text-rose-900">较大孩子 · 交换的对象</span>
            </div>
            <p className="mt-1 text-[15px] leading-relaxed text-rose-900/90">
              先比较左右孩子选出较大者，再与父结点比较。交换后 <code className="rounded bg-white/70 px-1 font-mono">i = j</code>，继续向下检查。
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-7">
          <div className="rounded-2xl border border-[#E6DFD3] bg-white p-4 shadow-sm">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Network className="h-5 w-5 text-amber-700" />
                <span className="text-base font-bold text-[#2C2825]">上方视图 · 完全二叉树</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono font-semibold text-[#57534E]">
                  下标 1..{total}
                </span>
                <span className="rounded-md bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
                  绿色 = 已锁定
                </span>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#EFEAE1] bg-[#FAF8F5]">
              <svg
                width={tree.width}
                height={tree.height}
                viewBox={`0 0 ${tree.width} ${tree.height}`}
                className="block"
                role="img"
                aria-label="堆排序完全二叉树视图，节点实时同步数组下标与数值"
              >
                <defs>
                  <marker id="heapArrow" markerWidth="9" markerHeight="9" refX="7" refY="4.5" orient="auto">
                    <path d="M 0 0 L 9 4.5 L 0 9 z" fill="#B77932" />
                  </marker>
                </defs>

                {edges.map(({ parent, child }) => {
                  const from = tree.positions[parent];
                  const to = tree.positions[child];
                  if (!from || !to) return null;
                  if (parent > s.heapSize || child > s.heapSize) return null;
                  const isActive = activeEdgeKey === `${parent}-${child}`;
                  return (
                    <line
                      key={`edge-${parent}-${child}`}
                      x1={from.x}
                      y1={from.y + NODE_R}
                      x2={to.x}
                      y2={to.y - NODE_R}
                      stroke={isActive ? '#D97706' : '#C9BFB2'}
                      strokeWidth={isActive ? 4 : 2.2}
                      strokeLinecap="round"
                      opacity={isActive ? 1 : 0.85}
                    />
                  );
                })}

                {siblingStart && siblingEnd && (
                  <g>
                    <line
                      x1={siblingStart.x + NODE_R}
                      y1={siblingStart.y}
                      x2={siblingEnd.x - NODE_R}
                      y2={siblingEnd.y}
                      stroke="#E11D48"
                      strokeWidth="2.6"
                      strokeDasharray="5 4"
                    />
                    <rect
                      x={(siblingStart.x + siblingEnd.x) / 2 - 34}
                      y={siblingStart.y - 38}
                      width="68"
                      height="22"
                      rx="7"
                      fill="#FFF1F2"
                      stroke="#E11D48"
                      strokeWidth="1.2"
                    />
                    <text
                      x={(siblingStart.x + siblingEnd.x) / 2}
                      y={siblingStart.y - 22}
                      textAnchor="middle"
                      fontSize="12.5"
                      fontWeight="700"
                      fill="#BE123C"
                    >
                      先比大小
                    </text>
                  </g>
                )}

                {Array.from({ length: total }, (_, index) => index + 1).map((idx) => {
                  const p = tree.positions[idx];
                  if (!p) return null;
                  const isLocked = idx > s.heapSize;
                  const isParent = s.parent === idx;
                  const isChild = s.child === idx;
                  const isOtherChild = s.otherChild === idx;
                  const isSwapNode = Boolean(s.swap && (s.swap.parent === idx || s.swap.child === idx));

                  let fill = '#FFFDF8';
                  let stroke = '#CFC5B8';
                  let textColor = '#2C2825';
                  let strokeWidth = 1.8;

                  if (isLocked) {
                    fill = '#DCFCE7';
                    stroke = '#16A34A';
                    textColor = '#14532D';
                    strokeWidth = 2;
                  }
                  if (isOtherChild) {
                    fill = '#FFE4E6';
                    stroke = '#E11D48';
                    textColor = '#881337';
                    strokeWidth = 2.6;
                  }
                  if (isChild) {
                    fill = '#FFE4E6';
                    stroke = '#E11D48';
                    textColor = '#881337';
                    strokeWidth = 3;
                  }
                  if (isParent) {
                    fill = '#FEF3C7';
                    stroke = '#D97706';
                    textColor = '#78350F';
                    strokeWidth = 3;
                  }

                  return (
                    <g key={`node-${idx}`}>
                      {isSwapNode && (
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={NODE_R + 7}
                          fill="none"
                          stroke={isParent ? '#D97706' : '#E11D48'}
                          strokeWidth="2"
                          strokeDasharray="4 4"
                        />
                      )}
                      <circle cx={p.x} cy={p.y} r={NODE_R} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
                      <text
                        x={p.x}
                        y={p.y + 6}
                        textAnchor="middle"
                        fontSize="18"
                        fontWeight="700"
                        fill={textColor}
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                      >
                        {s.arr[idx]}
                      </text>
                      <circle
                        cx={p.x + NODE_R - 7}
                        cy={p.y - NODE_R + 7}
                        r="11"
                        fill={isLocked ? '#16A34A' : '#F3EFE8'}
                        stroke={isLocked ? '#15803D' : '#D8D0C5'}
                        strokeWidth="1.2"
                      />
                      <text
                        x={p.x + NODE_R - 7}
                        y={p.y - NODE_R + 11}
                        textAnchor="middle"
                        fontSize="12"
                        fontWeight="700"
                        fill={isLocked ? '#FFFFFF' : '#57534E'}
                      >
                        {idx}
                      </text>
                      {isLocked && (
                        <text
                          x={p.x - NODE_R + 2}
                          y={p.y + NODE_R - 2}
                          fontSize="13"
                          fontWeight="800"
                          fill="#15803D"
                        >
                          ✓
                        </text>
                      )}
                    </g>
                  );
                })}

                {s.swap && swapParentPos && swapChildPos && (
                  <g key={`swap-anim-${currentStep}`} pointerEvents="none">
                    <g>
                      <animateMotion dur="0.72s" path={swapPath} fill="freeze" />
                      <g>
                        <animate attributeName="opacity" values="1;1;0" keyTimes="0;0.72;1" dur="0.72s" fill="freeze" />
                        <circle
                          cx="0"
                          cy="0"
                          r={NODE_R - 3}
                          fill="#FDE68A"
                          stroke="#B45309"
                          strokeWidth="2.4"
                        />
                        <text
                          x="0"
                          y="6"
                          textAnchor="middle"
                          fontSize="17"
                          fontWeight="700"
                          fill="#78350F"
                          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                        >
                          {s.swap.parentValue}
                        </text>
                      </g>
                    </g>
                    <g>
                      <animateMotion dur="0.72s" path={swapPathBack} fill="freeze" />
                      <g>
                        <animate attributeName="opacity" values="1;1;0" keyTimes="0;0.72;1" dur="0.72s" fill="freeze" />
                        <circle
                          cx="0"
                          cy="0"
                          r={NODE_R - 3}
                          fill="#FECDD3"
                          stroke="#BE123C"
                          strokeWidth="2.4"
                        />
                        <text
                          x="0"
                          y="6"
                          textAnchor="middle"
                          fontSize="17"
                          fontWeight="700"
                          fill="#881337"
                          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                        >
                          {s.swap.childValue}
                        </text>
                      </g>
                    </g>
                    <line
                      x1={swapParentPos.x}
                      y1={swapParentPos.y}
                      x2={swapChildPos.x}
                      y2={swapChildPos.y}
                      stroke="#B77932"
                      strokeWidth="2"
                      strokeDasharray="5 5"
                      markerEnd="url(#heapArrow)"
                      opacity="0.55"
                    />
                  </g>
                )}
              </svg>
            </div>

            <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">
              树边表示父子关系：<strong>下标 i 的左孩子是 2i，右孩子是 2i+1</strong>。已归位的最大值变成绿色并断开与堆的连线，不再参与后续筛选。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E6DFD3] bg-white p-4 shadow-sm">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Code2 className="h-5 w-5 text-amber-700" />
                <span className="text-base font-bold text-[#2C2825]">下方视图 · 物理一维数组</span>
              </div>
              <span className="text-sm text-[#8C837A]">A[1..n]，A[0] 仅作占位</span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#EFEAE1] bg-[#FAF8F5] px-3 py-4">
              <div className="flex min-w-max items-start gap-2">
                {Array.from({ length: total }, (_, index) => index + 1).map((idx) => {
                  const isLocked = idx > s.heapSize;
                  const isParent = s.parent === idx;
                  const isChild = s.child === idx;
                  const isOtherChild = s.otherChild === idx;
                  const isSwapNode = Boolean(s.swap && (s.swap.parent === idx || s.swap.child === idx));

                  let boxClass = 'border-[#E2DBD0] bg-white text-[#2C2825]';
                  if (isLocked) boxClass = 'border-emerald-500 bg-emerald-100 text-emerald-900';
                  if (isOtherChild) boxClass = 'border-rose-300 bg-rose-50 text-rose-900';
                  if (isChild) boxClass = 'border-rose-500 bg-rose-100 text-rose-900';
                  if (isParent) boxClass = 'border-amber-500 bg-amber-100 text-amber-900';

                  return (
                    <div key={`cell-${idx}`} className="flex w-[54px] shrink-0 flex-col items-center gap-1.5">
                      <div className="flex min-h-[24px] flex-wrap items-center justify-center gap-1">
                        {isParent && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-sm font-bold text-amber-800">
                            i
                          </span>
                        )}
                        {isChild && (
                          <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-sm font-bold text-rose-800">
                            j
                          </span>
                        )}
                        {isOtherChild && (
                          <span className="rounded bg-rose-50 px-1.5 py-0.5 font-mono text-sm font-bold text-rose-700">
                            孩子
                          </span>
                        )}
                        {isLocked && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-emerald-100 px-1.5 py-0.5 text-sm font-bold text-emerald-800">
                            <Lock className="h-3.5 w-3.5" />
                            锁定
                          </span>
                        )}
                      </div>

                      <div
                        className={`flex h-[54px] w-[54px] items-center justify-center rounded-xl border-2 font-mono text-xl font-bold transition-all duration-200 ${boxClass} ${
                          isSwapNode ? 'scale-105 ring-3 ring-amber-300' : ''
                        }`}
                      >
                        {s.arr[idx]}
                      </div>

                      <div className="font-mono text-sm font-semibold text-[#8C837A]">[{idx}]</div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="rounded-md bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
                无序区 A[1..{s.heapSize}]
              </span>
              <ArrowRight className="h-4 w-4 text-[#9C948B]" />
              <span className="rounded-md bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
                已锁定 A[{Math.min(s.heapSize + 1, total)}..{total}]
              </span>
              <span className="text-[#8C837A]">同一处高亮在树与数组里同步出现。</span>
            </div>
          </div>

          <div className="flex min-h-[54px] items-center rounded-lg border-l-4 border-blue-700 bg-[#F8F7F4] px-4 py-3 text-[15px] leading-relaxed text-[#2C2825]">
            {s.desc}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="rounded-xl border border-[#E8E2D9] bg-[#FDFBF7] px-4 py-3">
              <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">比较次数</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-bold text-[#2C2825]">{s.compareCount}</span>
                <span className="text-[15px] text-[#8C837A]">父子 / 兄弟比较</span>
              </div>
            </div>
            <div className="rounded-xl border border-[#E8E2D9] bg-[#FDFBF7] px-4 py-3">
              <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">交换次数</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-bold text-[#2C2825]">{s.swapCount}</span>
                <span className="text-[15px] text-[#8C837A]">含建堆与取堆顶</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-3 lg:col-span-5">
          <div className="rounded-2xl border border-[#E6DFD3] bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-2 text-base font-bold text-[#2C2825]">
              <Code2 className="h-5 w-5 text-amber-700" />
              核心代码实时高亮
            </div>
            <div className="space-y-3">
              {renderCodeBlock('Sift · 下滤筛选', SIFT_CODE, 'sift')}
              {renderCodeBlock('HeapSort · 两阶段', HEAP_SORT_CODE, 'heapsort')}
            </div>
            <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
              代码采用课堂常用的 <strong>下标从 1 开始</strong> 的写法。若换成 Python / JavaScript 的 0 基数组，左孩子变为{' '}
              <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">2i + 1</code>、右孩子变为{' '}
              <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">2i + 2</code>。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4">
            <div className="mb-3 flex items-center gap-2 text-base font-bold text-[#2C2825]">
              <Gauge className="h-5 w-5 text-amber-700" />
              图例与观察重点
            </div>
            <div className="space-y-2 text-[15px] leading-relaxed text-[#57534E]">
              <div className="flex items-start gap-2">
                <span className="mt-1 inline-block h-3.5 w-3.5 shrink-0 rounded-full border-2 border-amber-500 bg-amber-100" />
                <span>
                  <strong>琥珀色 i</strong>：当前正在下滤的父结点。
                </span>
              </div>
              <div className="flex items-start gap-2">
                <span className="mt-1 inline-block h-3.5 w-3.5 shrink-0 rounded-full border-2 border-rose-500 bg-rose-100" />
                <span>
                  <strong>玫红色 j</strong>：左右孩子中较大的那个，下一句就要和父结点比较。
                </span>
              </div>
              <div className="flex items-start gap-2">
                <span className="mt-1 inline-block h-3.5 w-3.5 shrink-0 rounded-full border-2 border-emerald-600 bg-emerald-100" />
                <span>
                  <strong>绿色节点</strong>：已经交换到无序区末尾并锁定的最大值，树边断开。
                </span>
              </div>
              <div className="flex items-start gap-2">
                <span className="mt-1 inline-block h-3.5 w-3.5 shrink-0 rounded-full border-2 border-dashed border-[#B77932] bg-white" />
                <span>
                  <strong>虚线交换动画</strong>：两个数值沿弧线平移，直观看到“谁上浮、谁下沉”。
                </span>
              </div>
            </div>
            <div className="mt-3 rounded-lg bg-white px-3 py-2 text-[15px] leading-relaxed text-[#57534E]">
              重点观察：当 <strong>i = 1</strong> 时，一次下滤可能连续交换多层；这就是单趟重建 O(log n) 的来源。
            </div>
          </div>

          <div className="rounded-2xl border border-[#E6DFD3] bg-[#FFFCF7] p-4">
            <div className="mb-2 flex items-center gap-1.5 text-[15px] font-bold text-[#2C2825]">
              <Lightbulb className="h-4 w-4 text-amber-600" />
              操作提示
            </div>
            <p className="text-[15px] leading-relaxed text-[#57534E]">
              支持键盘 <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">←</code> /{' '}
              <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">→</code> 单步控制。切换预设数组会重新生成完整步骤序列；自动播放到末尾会自动暂停。
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const COMPARISON_ROWS = [
  {
    dimension: '最坏时间复杂度',
    heap: 'O(n log₂ n)，任何输入都有保证',
    quick: 'O(n²)，取决于 pivot 是否退化',
    merge: 'O(n log₂ n)',
  },
  {
    dimension: '平均时间复杂度',
    heap: 'O(n log₂ n)',
    quick: 'O(n log₂ n)',
    merge: 'O(n log₂ n)',
  },
  {
    dimension: '额外空间',
    heap: 'O(1)，原地排序',
    quick: 'O(log n) 递归栈（平均）',
    merge: 'O(n) 辅助数组',
  },
  {
    dimension: '稳定性',
    heap: '不稳定',
    quick: '不稳定',
    merge: '稳定',
  },
  {
    dimension: '典型优势场景',
    heap: '最坏时间有保证、内存极紧、Top-K',
    quick: '通用内存排序，平均常数小',
    merge: '要求稳定或外部排序',
  },
];

const HAND_SNAPSHOTS = [
  {
    label: '初始序列',
    values: [75, 87, 68, 92, 88, 61, 77, 96, 80, 72],
    note: 'n = 10，建堆从 i = 5 开始。',
  },
  {
    label: '建堆完成',
    values: [96, 92, 77, 87, 88, 61, 68, 75, 80, 72],
    note: '堆顶 96 是全局最大值。',
  },
  {
    label: '第 1 趟结束',
    values: [92, 88, 77, 87, 72, 61, 68, 75, 80, 96],
    note: '96 锁定在 A[10]，新堆顶 92。',
  },
  {
    label: '第 2 趟结束',
    values: [88, 87, 77, 80, 72, 61, 68, 75, 92, 96],
    note: '92 锁定，无序区缩到 1..8。',
  },
  {
    label: '最终结果',
    values: [61, 68, 72, 75, 77, 80, 87, 88, 92, 96],
    note: '升序完成，共 9 趟取堆顶。',
  },
];

const PITFALLS = [
  {
    title: '1 基编号与 0 基数组混用',
    body: '课堂公式默认根在下标 1：left = 2i、right = 2i+1、parent = ⌊i/2⌋。真正写 Python / JavaScript 时根在下标 0：left = 2i+1、right = 2i+2、parent = ⌊(i-1)/2⌋。两套公式不能混着套，否则会访问错孩子。',
  },
  {
    title: '建堆从 n 开始逐个筛选',
    body: '叶子结点没有孩子，调用 Sift 只会立刻返回。真正需要处理的最后一个分支结点是 ⌊n/2⌋，从它倒序向根推进即可。这样每个结点最多被筛选一次，建堆总代价是 O(n)。',
  },
  {
    title: '只和左孩子比较，或选较小的孩子',
    body: '下滤时必须先比较左右孩子，选出较大的那个 j，再让 A[i] 与 A[j] 比较。如果只盯着左孩子，右孩子可能仍然大于父结点，交换后依然不是大根堆。',
  },
  {
    title: '误以为堆排序是稳定排序',
    body: '堆顶与无序区末尾的远距离交换会跨过大量元素，相等关键字的相对顺序可能被彻底打乱。典型反例：相同值分布在不同子树时，交换后前后关系无法保证。',
  },
  {
    title: '认为建堆也要 O(n log n)',
    body: '虽然有 n 个结点、每次下滤最多 O(log n)，但绝大多数结点靠近堆底、下滤路径极短。按层求和后总代价收敛到 O(n)，只有后面的 n-1 趟取堆顶才是 O(n log n)。',
  },
  {
    title: 'Top-K 也把全部数据建成大根堆',
    body: '海量数据求最大的 K 个，应维护一个大小为 K 的小根堆：新元素比堆顶大就替换堆顶并下滤，时间 O(n log K)、额外空间 O(K)。若把全部 n 个元素建堆再取 K 次，空间和常数都更大。',
  },
];

export const HeapSortNote: React.FC = () => {
  return (
    <article className="space-y-10">
      <header className="border-b border-[#E8E2D9] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">
            CH.09 · 排序算法
          </span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">
            数据结构与算法
          </span>
          <span className="text-[#8C837A]">交互式笔记 · 约 12 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          堆排序（Heap Sort · 大根堆与下滤筛选）
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#645D57]">
          把一维数组想成一棵完全二叉树：先自底向上建出大根堆，再反复把堆顶最大值换到无序区末尾并锁定，最后对新的堆顶执行一次{' '}
          <strong>下滤（Sift）</strong>。逻辑上是树，物理上始终是同一段数组，空间开销只有 O(1)。
        </p>
      </header>

      <section className="space-y-5">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">核心概念精讲</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5 md:col-span-2">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              概念一 · 什么是堆（Heap）
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              把一维顺序表按层序编号，就得到一棵<strong>完全二叉树</strong>：<strong>根结点下标为 1</strong>，结点{' '}
              <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">i</code> 的<strong>左孩子为 2i</strong>、
              <strong>右孩子为 2i+1</strong>、<strong>双亲为 ⌊i/2⌋</strong>。所谓<strong>大根堆</strong>，就是每个父结点都不小于它的左右孩子，即{' '}
              <strong>A[i] ≥ A[2i] 且 A[i] ≥ A[2i+1]</strong>，因此<strong>堆顶 A[1] 必然是全局最大值</strong>。小根堆则恰好相反。
            </p>
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-[#E8E2D9] bg-white px-3 py-2.5">
                <div className="text-sm font-semibold text-[#8C837A]">根结点</div>
                <div className="mt-0.5 font-mono text-[15px] font-bold text-[#2C2825]">index = 1</div>
              </div>
              <div className="rounded-xl border border-[#E8E2D9] bg-white px-3 py-2.5">
                <div className="text-sm font-semibold text-[#8C837A]">左孩子</div>
                <div className="mt-0.5 font-mono text-[15px] font-bold text-[#2C2825]">left(i) = 2i</div>
              </div>
              <div className="rounded-xl border border-[#E8E2D9] bg-white px-3 py-2.5">
                <div className="text-sm font-semibold text-[#8C837A]">右孩子</div>
                <div className="mt-0.5 font-mono text-[15px] font-bold text-[#2C2825]">right(i) = 2i + 1</div>
              </div>
              <div className="rounded-xl border border-[#E8E2D9] bg-white px-3 py-2.5">
                <div className="text-sm font-semibold text-[#8C837A]">双亲</div>
                <div className="mt-0.5 font-mono text-[15px] font-bold text-[#2C2825]">parent(i) = ⌊i/2⌋</div>
              </div>
            </div>
            <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
              <strong>堆只要求“父 ≥ 子”的偏序，不要求左右孩子之间有序</strong>，更不要求整棵树像二叉搜索树那样中序有序。也正因为约束更弱，建堆和调整才能做到原地、低常数。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              概念二 · 阶段一：自底向上建初始堆
            </div>
            <div className="space-y-2 text-[15px] leading-relaxed text-[#4A443F]">
              <p>
                从<strong>最后一个分支结点 i = ⌊n/2⌋</strong> 开始，倒序向根结点 <strong>1</strong> 依次调用{' '}
                <strong>Sift 筛选（下滤）</strong>。
              </p>
              <p>
                为什么从 ⌊n/2⌋ 开始：<strong>下标大于 ⌊n/2⌋ 的结点全是叶子</strong>，没有孩子，天然满足堆性质，调用 Sift 只会立刻返回。
              </p>
              <p>
                为什么倒序：处理结点 i 时，它的左右子树已经分别是大根堆，所以<strong>只需修复 A[i] 这一条下降路径</strong>，整棵子树就重新合法。
              </p>
              <p>
                <strong>建堆总时间是 O(n)</strong>，不是 O(n log n)。越靠近堆底的结点越多，但它们的下滤路径越短；按层求和后总代价收敛到线性。
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              概念三 · 阶段二：堆顶交换与反复重建
            </div>
            <div className="space-y-2 text-[15px] leading-relaxed text-[#4A443F]">
              <p>
                把<strong>堆顶最大值 A[1] 与当前无序区末尾 A[i] 交换</strong>，最大值落到最终位置并被锁定，<strong>无序区长度减 1</strong>。
              </p>
              <p>
                此时新的堆顶来自原来的末尾，可能很小，于是调用 <strong>Sift(A, 1, i-1)</strong> 恢复大根堆。注意：<strong>除堆顶外，其余子树仍然合法</strong>，所以只修复一条路径即可。
              </p>
              <p>
                重复上述过程 <strong>n-1 趟</strong>，每一趟确定一个最大值，最后整个数组升序。
              </p>
              <p>
                <strong>每次 Sift 最多走树高 O(log₂ n)</strong>，乘上 n-1 趟，得到阶段二的 O(n log₂ n)。堆排序不需要递归，也不需要额外数组。
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm md:col-span-2">
            <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">
              核心结论 · 性能总结与适用场景
            </div>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              <div className="rounded-xl border border-[#E8E2D9] bg-[#FDFBF7] px-3 py-3">
                <div className="text-sm font-semibold text-[#8C837A]">最好 / 平均 / 最坏</div>
                <div className="mt-1 font-mono text-lg font-bold text-[#2C2825]">O(n log₂ n)</div>
                <div className="mt-0.5 text-sm text-[#57534E]">三种情况同阶</div>
              </div>
              <div className="rounded-xl border border-[#E8E2D9] bg-[#FDFBF7] px-3 py-3">
                <div className="text-sm font-semibold text-[#8C837A]">额外空间</div>
                <div className="mt-1 font-mono text-lg font-bold text-[#2C2825]">O(1)</div>
                <div className="mt-0.5 text-sm text-[#57534E]">原地交换，无递归</div>
              </div>
              <div className="rounded-xl border border-[#E8E2D9] bg-[#FDFBF7] px-3 py-3">
                <div className="text-sm font-semibold text-[#8C837A]">稳定性</div>
                <div className="mt-1 text-lg font-bold text-[#2C2825]">不稳定</div>
                <div className="mt-0.5 text-sm text-[#57534E]">远距离交换打乱相等元素</div>
              </div>
              <div className="rounded-xl border border-[#E8E2D9] bg-[#FDFBF7] px-3 py-3">
                <div className="text-sm font-semibold text-[#8C837A]">典型优势</div>
                <div className="mt-1 text-lg font-bold text-[#2C2825]">最坏时间有保证</div>
                <div className="mt-0.5 text-sm text-[#57534E]">海量数据 Top-K</div>
              </div>
            </div>
            <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
              <strong>建堆 O(n) + 取堆顶 n-1 趟 × 下滤 O(log₂ n) = O(n log₂ n)</strong>。堆排序的最大优势不是平均速度，而是<strong>最坏情况也稳定在 O(n log₂ n)</strong>，且无论数据规模多大都只借用常数级额外空间。它的短板是访问跳跃、缓存不友好，实际常数通常比快速排序大。
            </p>
            <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">
              求海量数据的 <strong>Top-K</strong> 时，不要对全部数据排序：维护一个<strong>大小为 K 的小根堆</strong>，新元素比堆顶大就替换堆顶并下滤，时间 <strong>O(n log₂ K)</strong>、空间 <strong>O(K)</strong>。这里用小根堆而不是大根堆，是为了让“当前第 K 名”始终留在堆顶，方便淘汰。
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm">
          <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">
            堆排序 vs 快速排序 vs 归并排序
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-[15px] leading-relaxed text-[#4A443F]">
              <thead>
                <tr className="border-b-2 border-[#E6DFD3] text-left">
                  <th className="py-2 pr-4 font-bold text-[#2C2825]">对比维度</th>
                  <th className="py-2 pr-4 font-bold text-[#2C2825]">堆排序</th>
                  <th className="py-2 pr-4 font-bold text-[#2C2825]">快速排序</th>
                  <th className="py-2 font-bold text-[#2C2825]">归并排序</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.dimension} className="border-b border-[#EFEAE1] align-top">
                    <td className="py-2.5 pr-4 font-bold text-amber-800">{row.dimension}</td>
                    <td className="py-2.5 pr-4">{row.heap}</td>
                    <td className="py-2.5 pr-4">{row.quick}</td>
                    <td className="py-2.5">{row.merge}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-lg font-bold text-[#2C2825]">
              <Network className="h-5 w-5 text-amber-700" />
              逻辑树 ↔ 物理数组：下标映射速览
            </h3>
            <span className="rounded-md bg-[#F3EFE8] px-3 py-1 font-mono text-[15px] text-[#645D57]">
              层序编号 · 根为 1
            </span>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[700px]">
              <svg viewBox="0 0 740 320" className="h-auto w-full" role="img" aria-label="完全二叉树与一维数组下标映射示意图">
                <defs>
                  <marker id="previewArrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                    <path d="M 0 0 L 8 4 L 0 8 z" fill="#B77932" />
                  </marker>
                </defs>

                <text x="26" y="30" fontSize="14" fontWeight="700" fill="#8C837A">
                  物理存储 · 一维数组 A[1..7]
                </text>
                <text x="485" y="30" fontSize="14" fontWeight="700" fill="#8C837A">
                  逻辑结构 · 完全二叉树
                </text>

                <line x1="432" y1="42" x2="432" y2="256" stroke="#DDD4C6" strokeWidth="1.5" strokeDasharray="5 5" />
                <text x="432" y="166" textAnchor="middle" fontSize="12" fill="#B8AFA4" transform="rotate(-90 432 166)">
                  层序编号
                </text>

                {PREVIEW_VALUES.map((value, index) => {
                  const idx = index + 1;
                  const x = 26 + index * 56;
                  return (
                    <g key={`preview-cell-${idx}`}>
                      <text x={x + 23} y="64" textAnchor="middle" fontSize="13" fontWeight="700" fill="#B77932">
                        {idx}
                      </text>
                      <rect
                        x={x}
                        y="76"
                        width="46"
                        height="46"
                        rx="9"
                        fill="#FFFDF8"
                        stroke="#D8D0C5"
                        strokeWidth="1.6"
                      />
                      <text
                        x={x + 23}
                        y="106"
                        textAnchor="middle"
                        fontSize="18"
                        fontWeight="700"
                        fill="#2C2825"
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                      >
                        {value}
                      </text>
                    </g>
                  );
                })}

                <text x="26" y="150" fontSize="14" fill="#8C837A">
                  A[0] 不用，A[1] 就是堆顶
                </text>

                <line x1="408" y1="196" x2="470" y2="196" stroke="#B77932" strokeWidth="2" markerEnd="url(#previewArrow)" />
                <text x="439" y="186" textAnchor="middle" fontSize="12" fill="#B77932">
                  映射
                </text>

                {[1, 2, 3, 4, 5, 6, 7].map((idx) => {
                  const parent = Math.floor(idx / 2);
                  if (parent < 1) return null;
                  const from = PREVIEW_NODES[parent];
                  const to = PREVIEW_NODES[idx];
                  if (!from || !to) return null;
                  return (
                    <line
                      key={`preview-edge-${idx}`}
                      x1={from.x}
                      y1={from.y + 22}
                      x2={to.x}
                      y2={to.y - 22}
                      stroke="#C9BFB2"
                      strokeWidth="2"
                    />
                  );
                })}

                {PREVIEW_NODES.map((node, idx) => {
                  if (!node || idx === 0) return null;
                  return (
                    <g key={`preview-node-${idx}`}>
                      <circle cx={node.x} cy={node.y} r="22" fill="#FFFDF8" stroke="#CFC5B8" strokeWidth="1.8" />
                      <text
                        x={node.x}
                        y={node.y + 6}
                        textAnchor="middle"
                        fontSize="18"
                        fontWeight="700"
                        fill="#2C2825"
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                      >
                        {PREVIEW_VALUES[idx - 1]}
                      </text>
                      <circle cx={node.x + 16} cy={node.y - 16} r="10" fill="#F3EFE8" stroke="#D8D0C5" strokeWidth="1.2" />
                      <text x={node.x + 16} y={node.y - 12} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#57534E">
                        {idx}
                      </text>
                    </g>
                  );
                })}

                <rect x="26" y="278" width="688" height="32" rx="9" fill="#FAF1E6" stroke="#E3C6A4" strokeWidth="1.2" />
                <text x="370" y="299" textAnchor="middle" fontSize="15" fontWeight="700" fill="#7A4B17">
                  结点 i：左孩子 = 2i · 右孩子 = 2i + 1 · 双亲 = ⌊i / 2⌋
                </text>
              </svg>
            </div>
          </div>

          <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">
            树中的编号就是数组下标，所以<strong>孩子和双亲可以在 O(1) 时间内互相定位</strong>，不需要真的创建指针或节点对象。这正是堆排序能够原地完成的关键。
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Sparkles className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            完全二叉树与顺序表双视图联动实验室
          </h2>
        </div>
        <p className="text-[15px] leading-relaxed text-[#57534E]">
          选择课堂经典序列或精简预设，逐帧观察建堆与取堆顶的完整过程。上方树图、下方数组、右侧代码三者同步：高亮到哪个下标，两个视图就一起亮起。
        </p>
        <HeapSortSimulator />
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <ArrowRight className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">五步手算速览</h2>
        </div>
        <p className="text-[15px] leading-relaxed text-[#57534E]">
          以课堂经典序列 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">[75, 87, 68, 92, 88, 61, 77, 96, 80, 72]</code> 为准，核对建堆完成后的前两趟取堆顶快照。
        </p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
          {HAND_SNAPSHOTS.map((snapshot) => (
            <div key={snapshot.label} className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-4">
              <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">{snapshot.label}</div>
              <div className="mt-2 font-mono text-[15px] leading-relaxed font-bold break-words text-[#2C2825]">
                [{snapshot.values.join(', ')}]
              </div>
              <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">{snapshot.note}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <AlertTriangle className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">常见误区</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {PITFALLS.map((item) => (
            <div key={item.title} className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
              <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">{item.title}</div>
              <p className="text-[15px] leading-relaxed text-[#4A443F]">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Check className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">一句话记忆</h2>
        </div>
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
          <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">堆排序口诀</div>
          <p className="text-[15px] leading-relaxed text-[#4A443F]">
            <strong>建堆从 ⌊n/2⌋ 倒着筛，堆顶最大值换到末尾锁死，再对根下滤恢复大根堆；逻辑是树、物理是数组，时间恒为 O(n log₂ n)，空间只有 O(1)。</strong>
          </p>
        </div>
      </section>
    </article>
  );
};

export default HeapSortNote;
