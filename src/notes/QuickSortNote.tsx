import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Code2,
  GitBranch,
  Layers,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';

type Mode = 'hole' | 'comprehension';
type PresetId = 'default' | 'sorted';

interface Preset {
  id: PresetId;
  label: string;
  values: number[];
}

const PRESETS: Preset[] = [
  { id: 'default', label: '默认数组 [6, 5, 8, 9, 3, 2, 7]', values: [6, 5, 8, 9, 3, 2, 7] },
  { id: 'sorted', label: '有序退化反例 [1, 2, 3, 4, 5, 6]', values: [1, 2, 3, 4, 5, 6] },
];

const HOLE_CODE = [
  'def quick_sort(qlist, start, end):',
  '    if start >= end:',
  '        return',
  '    pivot = qlist[start]',
  '    left, right = start, end',
  '    while left < right:',
  '        while left < right and qlist[right] >= pivot:',
  '            right -= 1',
  '        qlist[left] = qlist[right]',
  '        while left < right and qlist[left] < pivot:',
  '            left += 1',
  '        qlist[right] = qlist[left]',
  '    qlist[left] = pivot',
  '    quick_sort(qlist, start, left - 1)',
  '    quick_sort(qlist, left + 1, end)',
];

const COMPREHENSION_CODE = [
  'def quick_sort(qlist, start=0, end=None):',
  '    if end is None:',
  '        end = len(qlist) - 1',
  '    if start >= end:',
  '        return qlist',
  '    pivot = qlist[start]',
  '    left = [x for x in qlist[start + 1:end + 1] if x < pivot]',
  '    right = [x for x in qlist[start + 1:end + 1] if x >= pivot]',
  '    qlist[start:end + 1] = quick_sort(left) + [pivot] + quick_sort(right)',
  '    return qlist',
];

interface QuickStep {
  arr: number[];
  locked: boolean[];
  line: number;
  start: number;
  end: number;
  pivot: number | null;
  left: number | null;
  right: number | null;
  hole: number;
  candidate: number;
  scanSide: 'left' | 'right' | null;
  movedIdx: number;
  leftVals: number[];
  rightVals: number[];
  comparisons: number;
  depth: number;
  desc: string;
  done: boolean;
  scope: string;
}

interface QuickStats {
  comparisons: number;
  maxDepth: number;
  stepCount: number;
}

interface BuildResult {
  steps: QuickStep[];
  stats: QuickStats;
}

type Frame = Pick<QuickStep, 'start' | 'end' | 'pivot' | 'left' | 'right' | 'hole' | 'depth' | 'scope'>;

function buildHoleSteps(initial: number[]): BuildResult {
  const arr = [...initial];
  const locked = new Array<boolean>(arr.length).fill(false);
  const steps: QuickStep[] = [];
  let comparisons = 0;
  let maxDepth = 1;

  const push = (frame: Frame, line: number, desc: string, extra: Partial<QuickStep> = {}) => {
    steps.push({
      arr: [...arr],
      locked: [...locked],
      line,
      start: frame.start,
      end: frame.end,
      pivot: frame.pivot,
      left: frame.left,
      right: frame.right,
      hole: frame.hole,
      candidate: -1,
      scanSide: null,
      movedIdx: -1,
      leftVals: [],
      rightVals: [],
      comparisons,
      depth: frame.depth,
      desc,
      done: false,
      scope: frame.scope,
      ...extra,
    });
  };

  const sort = (start: number, end: number, depth: number, scope: string) => {
    const baseFrame: Frame = {
      start,
      end,
      pivot: null,
      left: null,
      right: null,
      hole: -1,
      depth,
      scope,
    };
    push(
      baseFrame,
      2,
      `[${scope}] 检查边界：start = ${start}, end = ${end}，${start >= end ? '满足 start >= end，区间长度 ≤ 1' : '满足 start < end，开始分区'}。`
    );
    if (start >= end) {
      push(baseFrame, 3, `[${scope}] 递归触底：区间长度 ≤ 1，直接返回，不再分区。`);
      return;
    }

    maxDepth = Math.max(maxDepth, depth);
    const pivot = arr[start];
    const frame: Frame = { ...baseFrame, pivot };
    push(frame, 4, `[${scope}] 定基准：pivot = qlist[start] = qlist[${start}] = ${pivot}，暂存到琥珀色槽位。`);

    let left = start;
    let right = end;
    let hole = start;
    const active = (): Frame => ({ ...frame, left, right, hole });
    push(
      active(),
      5,
      `双指针就位：left = ${start}（蓝，从左向右），right = ${end}（红，从右向左），当前坑位在 [${hole}]。`
    );

    while (left < right) {
      push(active(), 6, `left(${left}) < right(${right})，开始本轮交替扫描挖坑。`);

      while (left < right) {
        comparisons += 1;
        const value = arr[right];
        const stays = value >= pivot;
        push(
          active(),
          7,
          `right 扫描比较：qlist[${right}] = ${value} ${stays ? '≥' : '<'} pivot(${pivot})，${stays ? '应留在右侧，right 左移' : '小于 pivot，停在此处准备填坑'}。`,
          { candidate: right, scanSide: 'right' }
        );
        if (stays) {
          right -= 1;
          push(active(), 8, `right 左移为 ${right}。`, { candidate: -1 });
        } else {
          break;
        }
      }

      const fillLeft = left;
      const fromRight = right;
      const sameLeft = fillLeft === fromRight;
      arr[fillLeft] = arr[fromRight];
      hole = fromRight;
      push(
        active(),
        9,
        sameLeft
          ? `左右指针相遇于 [${fillLeft}]，坑位仍留在此处。`
          : `右坑填数：把 qlist[${fromRight}] = ${arr[fromRight]} 填入左侧坑位 qlist[${fillLeft}]，新坑位转移到 [${hole}]。`,
        { movedIdx: fillLeft }
      );

      while (left < right) {
        comparisons += 1;
        const value = arr[left];
        const moves = value < pivot;
        push(
          active(),
          10,
          `left 扫描比较：qlist[${left}] = ${value} ${moves ? '<' : '≥'} pivot(${pivot})，${moves ? '属于左侧，left 右移' : '大于等于 pivot，停在此处准备填坑'}。`,
          { candidate: left, scanSide: 'left' }
        );
        if (moves) {
          left += 1;
          push(active(), 11, `left 右移为 ${left}。`, { candidate: -1 });
        } else {
          break;
        }
      }

      const fillRight = right;
      const fromLeft = left;
      const sameRight = fillRight === fromLeft;
      arr[fillRight] = arr[fromLeft];
      hole = fromLeft;
      push(
        active(),
        12,
        sameRight
          ? `左右指针相遇于 [${fillRight}]，坑位仍留在此处。`
          : `左坑填数：把 qlist[${fromLeft}] = ${arr[fromLeft]} 填入右侧坑位 qlist[${fillRight}]，新坑位转移到 [${hole}]。`,
        { movedIdx: fillRight }
      );
    }

    hole = left;
    arr[left] = pivot;
    locked[left] = true;
    push(
      active(),
      13,
      `左右指针相遇于 [${left}]，pivot = ${pivot} 归位并永久锁定；左侧全 < pivot，右侧全 ≥ pivot。`,
      { movedIdx: left }
    );
    push(active(), 14, `递归左子区间 [${start}, ${left - 1}]。`);
    sort(start, left - 1, depth + 1, `左子区间 [${start}, ${left - 1}]`);
    push(active(), 15, `递归右子区间 [${left + 1}, ${end}]。`);
    sort(left + 1, end, depth + 1, `右子区间 [${left + 1}, ${end}]`);
  };

  sort(0, arr.length - 1, 1, '根调用');
  steps.push({
    arr: [...arr],
    locked: [...locked],
    line: 1,
    start: 0,
    end: arr.length - 1,
    pivot: null,
    left: null,
    right: null,
    hole: -1,
    candidate: -1,
    scanSide: null,
    movedIdx: -1,
    leftVals: [],
    rightVals: [],
    comparisons,
    depth: 1,
    desc: `排序完成！qlist = [${arr.join(', ')}]，共比较 ${comparisons} 次，最大分区递归深度 ${maxDepth} 层。`,
    done: true,
    scope: '全部完成',
  });

  return { steps, stats: { comparisons, maxDepth, stepCount: steps.length } };
}

function buildComprehensionSteps(initial: number[]): BuildResult {
  const steps: QuickStep[] = [];
  let comparisons = 0;
  let maxDepth = 1;

  const push = (
    arr: number[],
    locked: boolean[],
    frame: Frame,
    line: number,
    desc: string,
    extra: Partial<QuickStep> = {}
  ) => {
    steps.push({
      arr: [...arr],
      locked: [...locked],
      line,
      start: frame.start,
      end: frame.end,
      pivot: frame.pivot,
      left: frame.left,
      right: frame.right,
      hole: frame.hole,
      candidate: -1,
      scanSide: null,
      movedIdx: -1,
      leftVals: [],
      rightVals: [],
      comparisons,
      depth: frame.depth,
      desc,
      done: false,
      scope: frame.scope,
      ...extra,
    });
  };

  const recurse = (
    qlist: number[],
    start: number,
    end: number,
    depth: number,
    scope: string,
    lockedIn: boolean[]
  ): number[] => {
    const baseFrame: Frame = {
      start,
      end,
      pivot: null,
      left: null,
      right: null,
      hole: -1,
      depth,
      scope,
    };
    push(
      qlist,
      lockedIn,
      baseFrame,
      4,
      `[${scope}] 检查边界：start = ${start}, end = ${end}，${start >= end ? '满足 start >= end，直接返回当前 qlist' : '满足 start < end，开始切片分治'}。`
    );
    if (start >= end) {
      push(qlist, lockedIn, baseFrame, 5, `[${scope}] 区间长度 ≤ 1，返回 qlist = [${qlist.join(', ')}]。`);
      return [...qlist];
    }

    maxDepth = Math.max(maxDepth, depth);
    const pivot = qlist[start];
    const frame: Frame = { ...baseFrame, pivot };
    push(qlist, lockedIn, frame, 6, `[${scope}] 定基准：pivot = qlist[start] = qlist[${start}] = ${pivot}。`);

    const leftVals: number[] = [];
    const rightVals: number[] = [];
    for (let i = start + 1; i <= end; i += 1) {
      comparisons += 1;
      const value = qlist[i];
      const keep = value < pivot;
      if (keep) leftVals.push(value);
      push(
        qlist,
        lockedIn,
        frame,
        7,
        `构建 left：x = qlist[${i}] = ${value}，${keep ? '<' : '≥'} pivot(${pivot})，${keep ? '进入 left 切片' : '留给 right 切片'}。当前 left = [${leftVals.join(', ')}]。`,
        { candidate: i, scanSide: 'left', leftVals: [...leftVals], rightVals: [...rightVals] }
      );
    }
    for (let i = start + 1; i <= end; i += 1) {
      comparisons += 1;
      const value = qlist[i];
      const keep = value >= pivot;
      if (keep) rightVals.push(value);
      push(
        qlist,
        lockedIn,
        frame,
        8,
        `构建 right：x = qlist[${i}] = ${value}，${keep ? '≥' : '<'} pivot(${pivot})，${keep ? '进入 right 切片' : '留给 left 切片'}。当前 right = [${rightVals.join(', ')}]。`,
        { candidate: i, scanSide: 'right', leftVals: [...leftVals], rightVals: [...rightVals] }
      );
    }

    push(
      qlist,
      lockedIn,
      frame,
      9,
      `切片就绪：left = [${leftVals.join(', ')}]，pivot = ${pivot}，right = [${rightVals.join(', ')}]；准备递归拼接。`,
      { leftVals: [...leftVals], rightVals: [...rightVals] }
    );

    const sortedLeft = recurse(
      leftVals,
      0,
      leftVals.length - 1,
      depth + 1,
      'left 切片递归',
      new Array<boolean>(leftVals.length).fill(false)
    );
    push(qlist, lockedIn, frame, 9, `left 切片已排好：[${sortedLeft.join(', ')}]；接着递归 right 切片。`, {
      leftVals: sortedLeft,
      rightVals: [...rightVals],
    });

    const sortedRight = recurse(
      rightVals,
      0,
      rightVals.length - 1,
      depth + 1,
      'right 切片递归',
      new Array<boolean>(rightVals.length).fill(false)
    );

    const merged = [...qlist];
    merged.splice(start, end - start + 1, ...sortedLeft, pivot, ...sortedRight);
    const pivotIndex = start + sortedLeft.length;
    const mergedLocked = [...lockedIn];
    mergedLocked[pivotIndex] = true;
    push(
      merged,
      mergedLocked,
      frame,
      9,
      `拼接完成：qlist[${start}:${end + 1}] = [${sortedLeft.join(', ')}] + [${pivot}] + [${sortedRight.join(', ')}]，pivot 在 [${pivotIndex}] 锁定。`,
      { leftVals: sortedLeft, rightVals: sortedRight, movedIdx: pivotIndex }
    );
    push(merged, mergedLocked, frame, 10, `本层返回 qlist = [${merged.join(', ')}]。`, {
      leftVals: sortedLeft,
      rightVals: sortedRight,
    });
    return merged;
  };

  const root = [...initial];
  const rootLocked = new Array<boolean>(root.length).fill(false);
  const rootFrame: Frame = {
    start: 0,
    end: root.length - 1,
    pivot: null,
    left: null,
    right: null,
    hole: -1,
    depth: 1,
    scope: '根调用',
  };
  push(root, rootLocked, rootFrame, 2, `未传 end 参数，进入 if end is None 分支。`);
  push(root, rootLocked, rootFrame, 3, `计算 end = len(qlist) - 1 = ${root.length - 1}。`);
  const result = recurse(root, 0, root.length - 1, 1, '根调用', rootLocked);
  push(
    result,
    new Array<boolean>(result.length).fill(true),
    rootFrame,
    10,
    `排序完成！qlist = [${result.join(', ')}]，共比较 ${comparisons} 次，最大递归深度 ${maxDepth} 层。`,
    { done: true }
  );

  return { steps, stats: { comparisons, maxDepth, stepCount: steps.length } };
}

const QuickSortLab: React.FC = () => {
  const [mode, setMode] = useState<Mode>('hole');
  const [presetId, setPresetId] = useState<PresetId>('default');
  const [steps, setSteps] = useState<QuickStep[]>(() => buildHoleSteps(PRESETS[0].values).steps);
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const runRef = useRef(false);

  const preset = PRESETS.find((item) => item.id === presetId) ?? PRESETS[0];
  const s = steps[currentStep] ?? steps[0];
  const codeLines = mode === 'hole' ? HOLE_CODE : COMPREHENSION_CODE;

  const stats = useMemo(
    () => ({
      default:
        mode === 'hole'
          ? buildHoleSteps(PRESETS[0].values).stats
          : buildComprehensionSteps(PRESETS[0].values).stats,
      sorted:
        mode === 'hole'
          ? buildHoleSteps(PRESETS[1].values).stats
          : buildComprehensionSteps(PRESETS[1].values).stats,
    }),
    [mode]
  );

  const stopPlay = useCallback(() => {
    runRef.current = false;
    setIsPlaying(false);
  }, []);

  const nextStep = useCallback(() => {
    stopPlay();
    setCurrentStep((prev) => Math.min(prev + 1, steps.length - 1));
  }, [steps.length, stopPlay]);

  const prevStep = useCallback(() => {
    stopPlay();
    setCurrentStep((prev) => Math.max(prev - 1, 0));
  }, [stopPlay]);

  const resetStep = useCallback(() => {
    stopPlay();
    setCurrentStep(0);
  }, [stopPlay]);

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      stopPlay();
      return;
    }
    runRef.current = true;
    if (currentStep >= steps.length - 1) setCurrentStep(0);
    setIsPlaying(true);
  }, [currentStep, isPlaying, steps.length, stopPlay]);

  const switchMode = useCallback(
    (nextMode: Mode) => {
      if (nextMode === mode) return;
      stopPlay();
      setMode(nextMode);
      setSteps(
        nextMode === 'hole'
          ? buildHoleSteps(preset.values).steps
          : buildComprehensionSteps(preset.values).steps
      );
      setCurrentStep(0);
    },
    [mode, preset.values, stopPlay]
  );

  const applyPreset = useCallback(
    (nextId: PresetId) => {
      const nextPreset = PRESETS.find((item) => item.id === nextId) ?? PRESETS[0];
      stopPlay();
      setPresetId(nextId);
      setSteps(
        mode === 'hole'
          ? buildHoleSteps(nextPreset.values).steps
          : buildComprehensionSteps(nextPreset.values).steps
      );
      setCurrentStep(0);
    },
    [mode, stopPlay]
  );

  useEffect(() => {
    if (!isPlaying) {
      runRef.current = false;
      return;
    }
    runRef.current = true;
    const timer = window.setInterval(() => {
      if (!runRef.current) return;
      setCurrentStep((prev) => Math.min(prev + 1, steps.length - 1));
    }, 720);
    return () => {
      runRef.current = false;
      window.clearInterval(timer);
    };
  }, [isPlaying, steps.length]);

  useEffect(() => {
    if (isPlaying && currentStep >= steps.length - 1) {
      runRef.current = false;
      setIsPlaying(false);
    }
  }, [currentStep, isPlaying, steps.length]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        nextStep();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        prevStep();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [nextStep, prevStep]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 shadow-sm">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => switchMode('hole')}
            className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
              mode === 'hole'
                ? 'border-amber-600 bg-amber-600 text-white shadow-sm'
                : 'border-[#D8D0C5] bg-white text-[#3F3A36] hover:bg-[#F3EFE8]'
            }`}
          >
            法一：教材双指针挖坑法（重点推荐）
          </button>
          <button
            type="button"
            onClick={() => switchMode('comprehension')}
            className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
              mode === 'comprehension'
                ? 'border-amber-600 bg-amber-600 text-white shadow-sm'
                : 'border-[#D8D0C5] bg-white text-[#3F3A36] hover:bg-[#F3EFE8]'
            }`}
          >
            法二：Python 列表推导式分治法
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {PRESETS.map((item) => (
            <button
              type="button"
              key={item.id}
              onClick={() => applyPreset(item.id)}
              className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                presetId === item.id
                  ? 'border-blue-600 bg-blue-50 text-blue-800'
                  : 'border-[#D8D0C5] bg-white text-[#57534E] hover:bg-[#F3EFE8]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl border border-[#E6DFD3] bg-white">
          <table className="w-full text-sm">
            <thead className="bg-[#F8F7F4] text-[#57534E]">
              <tr>
                <th className="px-3 py-2 text-left font-bold">同一模式下的两种数组</th>
                <th className="px-3 py-2 text-center font-bold">比较次数</th>
                <th className="px-3 py-2 text-center font-bold">最大递归深度</th>
              </tr>
            </thead>
            <tbody>
              {PRESETS.map((item) => {
                const row = stats[item.id];
                const active = presetId === item.id;
                return (
                  <tr key={item.id} className={active ? 'bg-amber-50/70' : ''}>
                    <td className={`px-3 py-2 font-medium ${active ? 'text-amber-900' : 'text-[#4A443F]'}`}>
                      {item.label}
                    </td>
                    <td className="px-3 py-2 text-center font-mono font-bold text-[#2C2825]">
                      {row.comparisons}
                    </td>
                    <td className="px-3 py-2 text-center font-mono font-bold text-[#2C2825]">
                      {row.maxDepth}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
          当前共 {steps.length} 个可单步快照。切到有序反例时，可观察固定首元素作 pivot 如何让递归树退化为单链，
          <strong>比较次数与递归深度同步飙升</strong>。
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-4 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEAE1] pb-3">
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-md bg-blue-50 px-2.5 py-1 font-mono text-sm font-semibold text-blue-800">
                [start, end] = [{s.start}, {s.end}]
              </span>
              <span className="rounded-md bg-amber-50 px-2.5 py-1 font-mono text-sm font-semibold text-amber-800">
                pivot = {s.pivot === null ? '-' : s.pivot}
              </span>
              <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-sm font-semibold text-[#57534E]">
                比较 {s.comparisons} · 深度 {s.depth}
              </span>
              <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-sm font-semibold text-[#57534E]">
                {currentStep} / {steps.length - 1}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={prevStep}
                disabled={currentStep === 0}
                className="inline-flex items-center gap-1 rounded-lg bg-[#F3EFE8] px-3 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-[#E7E0D5] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                上一步
              </button>
              <button
                type="button"
                onClick={togglePlay}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    暂停
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    自动播放
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={nextStep}
                disabled={currentStep === steps.length - 1}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-45"
              >
                下一步
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={resetStep}
                className="inline-flex items-center gap-1 rounded-lg bg-[#F3EFE8] px-2.5 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-[#E7E0D5]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                重置
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-blue-100 px-2 py-0.5 font-mono text-sm font-bold text-blue-800">left / i</span>
                  <span className="text-[15px] font-bold text-blue-900">左哨兵 · 找大数</span>
                </div>
                <p className="mt-1 text-[15px] leading-relaxed text-blue-900/90">
                  从左向右扫描，专门揪出<strong>大于等于</strong>基准值（Pivot）的元素，准备填到右侧坑位。
                </p>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-rose-100 px-2 py-0.5 font-mono text-sm font-bold text-rose-800">right / j</span>
                  <span className="text-[15px] font-bold text-rose-900">右哨兵 · 找小数</span>
                </div>
                <p className="mt-1 text-[15px] leading-relaxed text-rose-900/90">
                  从右向左扫描，专门揪出<strong>小于</strong>基准值（Pivot）的元素，与左哨兵协同挖坑填数，直到相遇确定 Pivot 归位点。
                </p>
              </div>
            </div>
          </div>

          <div className="flex min-h-[54px] items-center rounded-lg border-l-4 border-blue-600 bg-[#F8F7F4] px-3.5 py-2.5 text-[15px] leading-relaxed text-[#2C2825]">
            {s.desc}
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-dashed border-amber-400 bg-amber-50/70 px-4 py-3">
            <div>
              <div className="text-[15px] font-bold text-amber-800">本轮 pivot 暂存槽（琥珀色）</div>
              <div className="mt-0.5 text-[15px] leading-relaxed text-amber-700/90">
                pivot = qlist[start] 先取出，原位置成为待填的坑，归位后转为绿色锁定
              </div>
            </div>
            <div
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl font-mono text-xl font-bold transition-all ${
                s.pivot === null
                  ? 'border-2 border-dashed border-[#CBD5E1] bg-white text-sm font-medium text-[#94A3B8]'
                  : 'border-2 border-amber-500 bg-amber-100 text-amber-900 shadow-sm'
              }`}
            >
              {s.pivot === null ? '空' : s.pivot}
            </div>
          </div>

          <div className="flex min-h-[210px] flex-wrap items-end justify-center gap-3 overflow-x-auto rounded-xl bg-[#F8F7F4] px-3 py-5">
            {s.arr.map((value, idx) => {
              const outOfRange = idx < s.start || idx > s.end;
              const isLocked = s.locked[idx];
              const isHole = mode === 'hole' && s.hole === idx && !s.done;
              const isPivotCell =
                mode === 'comprehension' && idx === s.start && s.pivot !== null && !isLocked && !s.done;
              const isCandidate = s.candidate === idx;
              const isMoved = s.movedIdx === idx;
              const isLeftPtr = mode === 'hole' && s.left === idx && !s.done;
              const isRightPtr = mode === 'hole' && s.right === idx && !s.done;

              const cellBg = isHole
                ? '#FFFFFF'
                : isLocked
                  ? '#059669'
                  : isPivotCell
                    ? '#FEF3C7'
                    : '#FFFFFF';
              const cellBorder = isHole
                ? 'border-2 border-dashed border-rose-500 text-sm font-semibold text-slate-400 shadow-none'
                : isLocked
                  ? 'text-xl font-bold text-white shadow-md'
                  : isPivotCell
                    ? 'border-2 border-amber-500 text-xl font-bold text-amber-900 shadow-sm'
                    : 'border border-[#D8D0C5] text-xl font-bold text-[#2C2825] shadow-sm';

              return (
                <div
                  key={idx}
                  className={`flex flex-col items-center gap-1.5 transition-opacity ${outOfRange ? 'opacity-45' : ''}`}
                >
                  <div className="flex min-h-[22px] items-center gap-1">
                    {isLeftPtr && (
                      <span className="rounded bg-blue-100 px-1.5 py-0.5 font-mono text-sm font-bold text-blue-700">
                        left
                      </span>
                    )}
                    {isRightPtr && (
                      <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-sm font-bold text-rose-700">
                        right
                      </span>
                    )}
                    {isHole && (
                      <span className="rounded bg-rose-50 px-1.5 py-0.5 font-mono text-sm font-bold text-rose-700">
                        坑
                      </span>
                    )}
                    {isPivotCell && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-sm font-bold text-amber-800">
                        pivot
                      </span>
                    )}
                  </div>

                  <div
                    style={{ backgroundColor: cellBg }}
                    className={`flex h-14 w-14 items-center justify-center rounded-xl font-mono transition-all duration-200 ${cellBorder} ${
                      isCandidate ? '-translate-y-1 ring-3 ring-amber-400' : ''
                    } ${isMoved ? 'ring-3 ring-emerald-500' : ''}`}
                  >
                    {isHole ? '空位' : value}
                  </div>

                  <div className="font-mono text-sm text-slate-500">[{idx}]</div>

                  <div className="flex min-h-[56px] flex-col items-center gap-0.5">
                    {isLeftPtr && (
                      <>
                        <ArrowUp className="h-4 w-4 text-blue-600" />
                        <span className="text-sm font-bold text-blue-700">left</span>
                      </>
                    )}
                    {isRightPtr && (
                      <>
                        <ArrowUp className="h-4 w-4 text-rose-600" />
                        <span className="text-sm font-bold text-rose-700">right</span>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {mode === 'comprehension' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3">
                <div className="text-sm font-bold text-blue-800">left 切片（{'<'} pivot）</div>
                <div className="mt-1.5 flex min-h-[28px] flex-wrap gap-1.5">
                  {s.leftVals.length === 0 ? (
                    <span className="text-sm text-blue-700/70">空列表</span>
                  ) : (
                    s.leftVals.map((value, idx) => (
                      <span
                        key={`left-${idx}`}
                        className="rounded-md border border-blue-300 bg-white px-2 py-0.5 font-mono text-sm font-bold text-blue-800"
                      >
                        {value}
                      </span>
                    ))
                  )}
                </div>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3">
                <div className="text-sm font-bold text-rose-800">right 切片（≥ pivot）</div>
                <div className="mt-1.5 flex min-h-[28px] flex-wrap gap-1.5">
                  {s.rightVals.length === 0 ? (
                    <span className="text-sm text-rose-700/70">空列表</span>
                  ) : (
                    s.rightVals.map((value, idx) => (
                      <span
                        key={`right-${idx}`}
                        className="rounded-md border border-rose-300 bg-white px-2 py-0.5 font-mono text-sm font-bold text-rose-800"
                      >
                        {value}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-4 text-[15px] text-[#57534E]">
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-3 w-3 rounded-[3px] border border-amber-500 bg-amber-100" />
              当前 pivot 暂存
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-3 w-3 rounded-[3px] border border-dashed border-rose-500 bg-white" />
              挖出的坑位
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-3 w-3 rounded-[3px] bg-emerald-600" />
              已永久归位
            </span>
            {mode === 'hole' && (
              <>
                <span className="inline-flex items-center gap-1.5 font-medium text-blue-700">蓝箭头 left</span>
                <span className="inline-flex items-center gap-1.5 font-medium text-rose-700">红箭头 right</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center gap-2 text-[15px] font-bold text-[#2C2825]">
            <Code2 className="h-4 w-4 text-amber-700" />
            {mode === 'hole' ? '教材原地挖坑法' : 'Python 列表推导式分治法'} · 代码实时高亮
          </div>

          <div className="overflow-x-auto rounded-xl bg-[#0F172A] py-3.5 font-mono text-[13px] leading-relaxed text-slate-200">
            {codeLines.map((line, idx) => {
              const lineNum = idx + 1;
              const isActive = lineNum === s.line;
              return (
                <div
                  key={lineNum}
                  className={`flex gap-3 border-l-[3px] px-4 py-0.5 whitespace-pre transition-colors ${
                    isActive ? 'border-sky-400 bg-sky-500/25 text-white' : 'border-transparent'
                  }`}
                >
                  <span className="w-6 shrink-0 select-none text-right text-slate-500">{lineNum}</span>
                  <span>{line}</span>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl bg-[#F8F7F4] p-3 text-[15px] leading-relaxed text-[#57534E]">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#2C2825]">
              <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
              当前调用
            </div>
            <p>
              {s.scope} · 第 {s.depth} 层 · 代码第 {s.line} 行高亮。支持键盘{' '}
              <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">←</code> /{' '}
              <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">→</code> 单步控制。
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export const QuickSortNote: React.FC = () => {
  type RowKind = 'initial' | 'scan' | 'final';

  const renderSvgRow = (values: number[], y: number, kind: RowKind) =>
    values.map((value, idx) => {
      const x = 120 + idx * 112;
      const isHole = (kind === 'initial' && idx === 0) || (kind === 'scan' && idx === 5);
      const isPivot = kind === 'final' && idx === 3;
      const fill = isHole
        ? '#FFFFFF'
        : isPivot
          ? '#D1FAE5'
          : kind === 'final' && idx < 3
            ? '#DBEAFE'
            : kind === 'final' && idx > 3
              ? '#FEE2E2'
              : '#FFFFFF';
      const stroke = isHole ? '#DC2626' : isPivot ? '#059669' : '#D8D0C5';
      const textFill = isPivot ? '#065F46' : '#2C2825';
      return (
        <g key={`${kind}-${idx}`}>
          <rect
            x={x}
            y={y}
            width="84"
            height="52"
            rx="10"
            fill={fill}
            stroke={stroke}
            strokeWidth={isHole || isPivot ? 2.4 : 1.4}
          />
          <text
            x={x + 42}
            y={y + 34}
            textAnchor="middle"
            fill={textFill}
            fontSize="19"
            fontWeight="700"
            fontFamily="Consolas, monospace"
          >
            {value}
          </text>
          <text x={x + 42} y={y + 68} textAnchor="middle" fill="#94A3B8" fontSize="11">
            [{idx}]
          </text>
        </g>
      );
    });

  return (
    <article className="space-y-10">
      <header className="border-b border-[#E8E2D9] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">
            CH.07 · 排序算法
          </span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">
            数据结构与算法
          </span>
          <span className="text-[#8C837A]">交互式笔记 · 约 10 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          快速排序（Quick Sort · 分治核心）
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#645D57]">
          快速排序用<strong>分治思想（Divide &amp; Conquer）</strong>把大问题切成小问题：先取一个
          <strong>基准 pivot</strong>，再通过<strong>左右双指针挖坑填数</strong>把数组分成
          <strong>小于 pivot</strong> 与<strong>大于等于 pivot</strong> 两段，最后递归处理子区间。
          它是<strong>内部排序综合性能王者</strong>，但也藏着<strong>有序数组退化成 O(n²)</strong> 的陷阱。
        </p>
      </header>

      <section className="space-y-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5 md:col-span-2">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <GitBranch className="h-4 w-4" />
              01 · 分治思想（Divide &amp; Conquer）三步曲
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-3">
                <div className="text-sm font-bold text-amber-800">① 定基准（Pivot）</div>
                <p className="mt-1 text-[15px] leading-relaxed text-amber-950">
                  <strong>取当前区间第一个元素做基准：</strong>
                  <code className="rounded bg-white/70 px-1 font-mono text-sm">pivot = qlist[start]</code>。
                  基准先被暂存到琥珀色槽位，原位置成为一个等待填入的<strong>坑位</strong>。
                </p>
              </div>
              <div className="rounded-xl border border-blue-200 bg-blue-50/60 px-3 py-3">
                <div className="text-sm font-bold text-blue-800">② 分区划分（Partition）</div>
                <p className="mt-1 text-[15px] leading-relaxed text-blue-950">
                  <strong>左右双指针 left 与 right 交替扫描挖坑填数：</strong>
                  <strong>小于 pivot 的元素全挪到左边，大于等于 pivot 的全挪到右边</strong>。
                  左右指针相遇时把 pivot 填入最后的坑，此后<strong>pivot 的最终位置永久确定</strong>。
                </p>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/60 px-3 py-3">
                <div className="text-sm font-bold text-rose-800">③ 递归求解</div>
                <p className="mt-1 text-[15px] leading-relaxed text-rose-950">
                  <strong>对左右两个子区间递归重复上述过程</strong>：
                  <code className="rounded bg-white/70 px-1 font-mono text-sm">quick_sort(qlist, start, left-1)</code> 与{' '}
                  <code className="rounded bg-white/70 px-1 font-mono text-sm">quick_sort(qlist, left+1, end)</code>，
                  <strong>直到区间长度 ≤ 1</strong> 自然返回。
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Layers className="h-4 w-4" />
              02 · 双写法对比
            </div>
            <div className="space-y-3">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                <div className="text-sm font-bold text-emerald-800">教材原地双指针挖坑法（重点推荐）</div>
                <p className="mt-1 text-[15px] leading-relaxed text-emerald-950">
                  <strong>只用一个 pivot 暂存变量与左右指针，不占额外数组；空间 O(log n)（平均递归栈深度）。</strong>
                  元素原地搬移，是考试与工程中最标准的写法。
                </p>
              </div>
              <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-3">
                <div className="text-sm font-bold text-violet-800">Python 列表推导式写法</div>
                <p className="mt-1 text-[15px] leading-relaxed text-violet-950">
                  <strong>代码极简：两行推导式分出 left / right，再拼接递归结果；但需要 O(n) 额外切片空间。</strong>
                  每层都复制新列表，直观易懂却牺牲了原地性。
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <TrendingUp className="h-4 w-4" />
              03 · 复杂度与退化陷阱
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              <strong>平均时间复杂度 O(n log n)</strong>，是<strong>内部排序综合性能王者</strong>；平均
              <strong>空间复杂度 O(log n)</strong>。但当
              <strong>原始数组已经完全有序或逆序</strong>，且每次<strong>固定选首元素做 pivot</strong> 时，
              每次划分都只甩掉 1 个元素，<strong>递归树退化成单链</strong>，
              <strong>最坏时间复杂度退化为 O(n²)</strong>，递归深度也飙到 <strong>O(n)</strong>。
              快速排序属于<strong>不稳定排序</strong>。
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-lg bg-emerald-50 px-2.5 py-2 text-center">
                <div className="text-sm font-semibold text-emerald-700">平均时间</div>
                <div className="font-mono text-base font-bold text-emerald-900">O(n log n)</div>
              </div>
              <div className="rounded-lg bg-rose-50 px-2.5 py-2 text-center">
                <div className="text-sm font-semibold text-rose-700">最坏时间</div>
                <div className="font-mono text-base font-bold text-rose-900">O(n²)</div>
              </div>
              <div className="rounded-lg bg-blue-50 px-2.5 py-2 text-center">
                <div className="text-sm font-semibold text-blue-700">平均空间</div>
                <div className="font-mono text-base font-bold text-blue-900">O(log n)</div>
              </div>
              <div className="rounded-lg bg-amber-50 px-2.5 py-2 text-center">
                <div className="text-sm font-semibold text-amber-700">稳定性</div>
                <div className="font-mono text-base font-bold text-amber-900">不稳定</div>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#2C2825]">一趟 Partition 扁平矢量原理图</h2>
            <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-sm text-[#645D57]">
              pivot 暂存 → right 左移 → left 右移 → 归位分区
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl bg-[#FAF8F5] p-3">
            <svg
              viewBox="0 0 980 560"
              className="mx-auto w-full max-w-[980px] min-w-[820px]"
              role="img"
              aria-label="快速排序双指针挖坑与分区完成后的结构示意图"
            >
              <defs>
                <marker
                  id="quick-red-arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#DC2626" />
                </marker>
                <marker
                  id="quick-blue-arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563EB" />
                </marker>
              </defs>

              <rect x="0" y="0" width="980" height="560" rx="16" fill="#FAF8F5" />
              <text x="30" y="32" fill="#2C2825" fontSize="17" fontWeight="700">
                快速排序一趟 Partition：挖坑、填坑、pivot 归位
              </text>
              <text x="30" y="56" fill="#78716C" fontSize="12">
                示例 qlist = [6, 5, 8, 9, 3, 2, 7]，start = 0，end = 6，pivot = qlist[start] = 6
              </text>

              <text x="30" y="86" fill="#B45309" fontSize="14" fontWeight="700">
                ① 初始：pivot = 6 暂存，坑位在 [0]，right 从右向左找 &lt; 6 的元素
              </text>
              <rect x="120" y="94" width="84" height="20" rx="10" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="1.2" />
              <text x="162" y="108" textAnchor="middle" fill="#B45309" fontSize="12" fontWeight="700">
                pivot = 6
              </text>
              {renderSvgRow([6, 5, 8, 9, 3, 2, 7], 120, 'initial')}
              <rect x="820" y="94" width="56" height="20" rx="10" fill="#FEE2E2" stroke="#DC2626" strokeWidth="1.2" />
              <text x="848" y="108" textAnchor="middle" fill="#B91C1C" fontSize="12" fontWeight="700">
                right
              </text>
              <path
                d="M 834 200 C 800 224, 758 224, 724 200"
                fill="none"
                stroke="#DC2626"
                strokeWidth="2.5"
                markerEnd="url(#quick-red-arrow)"
              />
              <text x="780" y="230" textAnchor="middle" fill="#B91C1C" fontSize="12" fontWeight="700">
                7 ≥ 6 继续左移 · 2 &lt; 6 停
              </text>

              <text x="30" y="252" fill="#1D4ED8" fontSize="14" fontWeight="700">
                ② 填坑：2 填入 [0]，坑位转移到 [5]；left 从左向右找 ≥ 6 的元素
              </text>
              <rect x="120" y="256" width="56" height="20" rx="10" fill="#DBEAFE" stroke="#3B82F6" strokeWidth="1.2" />
              <text x="148" y="270" textAnchor="middle" fill="#1D4ED8" fontSize="12" fontWeight="700">
                left
              </text>
              {renderSvgRow([2, 5, 8, 9, 3, 2, 7], 266, 'scan')}
              <path
                d="M 162 350 C 230 374, 318 374, 386 350"
                fill="none"
                stroke="#2563EB"
                strokeWidth="2.5"
                markerEnd="url(#quick-blue-arrow)"
              />
              <text x="274" y="380" textAnchor="middle" fill="#1D4ED8" fontSize="12" fontWeight="700">
                5 &lt; 6 继续右移 · 8 ≥ 6 停
              </text>

              <text x="30" y="400" fill="#047857" fontSize="14" fontWeight="700">
                ③ 一趟 Partition 完成：pivot = 6 绿色归位 [3]，左右两分区彻底分开
              </text>
              {renderSvgRow([2, 5, 3, 6, 9, 8, 7], 412, 'final')}
              <line x1="120" y1="492" x2="428" y2="492" stroke="#2563EB" strokeWidth="2" />
              <line x1="120" y1="486" x2="120" y2="498" stroke="#2563EB" strokeWidth="2" />
              <line x1="428" y1="486" x2="428" y2="498" stroke="#2563EB" strokeWidth="2" />
              <text x="274" y="514" textAnchor="middle" fill="#1D4ED8" fontSize="13" fontWeight="700">
                &lt; pivot 左侧区
              </text>
              <line x1="456" y1="492" x2="540" y2="492" stroke="#059669" strokeWidth="2" />
              <line x1="456" y1="486" x2="456" y2="498" stroke="#059669" strokeWidth="2" />
              <line x1="540" y1="486" x2="540" y2="498" stroke="#059669" strokeWidth="2" />
              <text x="498" y="514" textAnchor="middle" fill="#047857" fontSize="13" fontWeight="700">
                pivot 已归位
              </text>
              <line x1="568" y1="492" x2="876" y2="492" stroke="#DC2626" strokeWidth="2" />
              <line x1="568" y1="486" x2="568" y2="498" stroke="#DC2626" strokeWidth="2" />
              <line x1="876" y1="486" x2="876" y2="498" stroke="#DC2626" strokeWidth="2" />
              <text x="722" y="514" textAnchor="middle" fill="#B91C1C" fontSize="13" fontWeight="700">
                ≥ pivot 右侧区
              </text>

              <rect x="30" y="534" width="14" height="14" rx="4" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="1.2" />
              <text x="52" y="546" fill="#57534E" fontSize="12">
                pivot 暂存槽
              </text>
              <rect x="180" y="534" width="14" height="14" rx="4" fill="#FFFFFF" stroke="#DC2626" strokeWidth="1.2" strokeDasharray="3 2" />
              <text x="202" y="546" fill="#57534E" fontSize="12">
                挖出的坑位
              </text>
              <rect x="330" y="534" width="14" height="14" rx="4" fill="#D1FAE5" stroke="#059669" strokeWidth="1.2" />
              <text x="352" y="546" fill="#57534E" fontSize="12">
                归位并锁定
              </text>
              <rect x="490" y="534" width="14" height="14" rx="4" fill="#DBEAFE" stroke="#2563EB" strokeWidth="1.2" />
              <text x="512" y="546" fill="#57534E" fontSize="12">
                蓝色 left 扫描路径
              </text>
              <rect x="690" y="534" width="14" height="14" rx="4" fill="#FEE2E2" stroke="#DC2626" strokeWidth="1.2" />
              <text x="712" y="546" fill="#57534E" fontSize="12">
                红色 right 扫描路径
              </text>
            </svg>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Sparkles className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            快速排序双指针挖坑与分区实验室
          </h2>
        </div>
        <QuickSortLab />
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Lightbulb className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">为什么需要这两个指针？</h2>
        </div>
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
          <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">双指针协同口诀</div>
          <p className="text-[15px] leading-relaxed text-[#4A443F]">
            <strong>left/i 是“左哨兵”</strong>：从左往右抓大于等于 Pivot 的元素；<strong>right/j 是“右哨兵”</strong>：从右往左抓小于 Pivot 的元素。
            两人轮流挖坑填数、向中间逼近，相遇处就是 Pivot 的最终归位点。一句话：<strong>左右夹击分疆界，相遇一刻定基准</strong>。
          </p>
        </div>
      </section>
    </article>
  );
};
