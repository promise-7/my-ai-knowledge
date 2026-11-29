import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Shuffle,
  Sparkles,
} from 'lucide-react';

const CODE_LINES = [
  'def shell_sort(slist):',
  '    length = len(slist)',
  '    gap = round(length / 2)',
  '    while gap > 0:',
  '        for i in range(gap, length):',
  '            temp = slist[i]',
  '            j = i',
  '            while j >= gap and slist[j - gap] > temp:',
  '                slist[j] = slist[j - gap]',
  '                j -= gap',
  '            slist[j] = temp',
  '        gap = round(gap / 2)',
  '    return slist',
];

const ANNOTATED_PYTHON_CODE = `def shell_sort(slist):
    length = len(slist)
    # 1. 初始步长取长度的一半（Python round 采用银行家舍入）
    gap = round(length / 2)

    # 2. 当步长 gap > 0 时，持续缩小步长并分组插入排序
    while gap > 0:
        # 3. 从第 gap 个元素开始，对每个元素在各自所属分组内向前插入
        for i in range(gap, length):
            temp = slist[i]   # 取出待插入元素到暂存槽，原位置腾出空位
            j = i             # j 始终指向当前的“空位”下标

            # 4. 同组向前比较：若前面相距 gap 的元素更大，则将其后移 gap 步
            while j >= gap and slist[j - gap] > temp:
                slist[j] = slist[j - gap]
                j -= gap      # 空位指针向前移动 gap 步

            # 5. 找到合适位置，将暂存的 temp 填入空位
            slist[j] = temp

        # 6. 本轮分组排序结束，步长减半，直到 gap == 1 完成最终微调
        gap = round(gap / 2)

    return slist`;

const GROUP_COLORS = ['#2563eb', '#e11d48', '#059669', '#7c3aed', '#d97706', '#0891b2'];
const DEFAULT_ARRAY = [8, 3, 9, 1, 5, 2];
const CARD_W = 60;
const CARD_GAP = 12;
const ARC_HEIGHT = 82;

interface SortStep {
  arr: number[];
  line: number;
  gap: number | null;
  i: number | null;
  j: number | null;
  temp: number | null;
  holeIdx: number;
  compareIdx: number;
  movedIdx: number;
  compareCount: number;
  moveCount: number;
  desc: string;
  done: boolean;
}

interface PushStateArgs {
  line: number;
  gap: number | null;
  i?: number | null;
  j?: number | null;
  temp?: number | null;
  holeIdx?: number;
  compareIdx?: number;
  movedIdx?: number;
  desc: string;
  done?: boolean;
}

interface GroupView {
  index: number;
  indices: number[];
  values: number[];
  color: string;
}

function pyRoundHalf(n: number): number {
  const half = n / 2;
  const floor = Math.floor(half);
  const diff = half - floor;
  if (Math.abs(diff - 0.5) < 1e-9) {
    return floor % 2 === 0 ? floor : floor + 1;
  }
  return Math.round(half);
}

function countInsertionShifts(arr: number[]): number {
  const work = [...arr];
  let shifts = 0;
  for (let i = 1; i < work.length; i++) {
    const temp = work[i];
    let j = i;
    while (j > 0 && work[j - 1] > temp) {
      work[j] = work[j - 1];
      shifts += 1;
      j -= 1;
    }
    work[j] = temp;
  }
  return shifts;
}

function generateSteps(initialArr: number[]): SortStep[] {
  const arr = [...initialArr];
  const length = arr.length;
  const recorded: SortStep[] = [];
  let compareCount = 0;
  let moveCount = 0;

  const pushState = (args: PushStateArgs) => {
    recorded.push({
      arr: [...arr],
      line: args.line,
      gap: args.gap,
      i: args.i ?? null,
      j: args.j ?? null,
      temp: args.temp ?? null,
      holeIdx: args.holeIdx ?? -1,
      compareIdx: args.compareIdx ?? -1,
      movedIdx: args.movedIdx ?? -1,
      compareCount,
      moveCount,
      desc: args.desc,
      done: args.done ?? false,
    });
  };

  pushState({
    line: 1,
    gap: null,
    desc: `初始列表 slist = [${arr.join(', ')}]，共 ${length} 个元素。目标：让每个元素最终落到自己的有序位置，先记住起点，再按步长分组处理。`,
  });

  let gap = pyRoundHalf(length);
  pushState({
    line: 3,
    gap,
    desc: `计算初始步长 gap = round(${length} / 2) = ${gap}。为什么从一半开始：跨度大时，躲在表尾的小元素几步就能跳到前半区，先做“宏观整理”最省事。`,
  });

  while (gap > 0) {
    pushState({
      line: 4,
      gap,
      desc: `当前 gap = ${gap} > 0，把数组拆成 ${Math.min(gap, length)} 条“相隔 ${gap} 步”的交错子序列，每条内部各做一次插入排序；本轮目标是把相距 ${gap} 的元素先调顺。`,
    });

    for (let i = gap; i < length; i++) {
      const temp = arr[i];
      let j = i;
      pushState({
        line: 6,
        gap,
        i,
        j,
        temp,
        holeIdx: i,
        desc: `扫描到 i = ${i}，目标是把 slist[${i}] = ${temp} 插进本组前面的有序段。先把 temp 取出暂存，下标 ${i} 就腾出一个空位 j = ${j}，后面的比较才有地方挪元素。`,
      });

      while (j >= gap) {
        compareCount += 1;
        if (!(arr[j - gap] > temp)) {
          pushState({
            line: 8,
            gap,
            i,
            j,
            temp,
            holeIdx: j,
            compareIdx: j - gap,
            desc: `第 ${compareCount} 次比较：目标是为 temp(${temp}) 找插入点。判断 slist[${j - gap}] = ${arr[j - gap]} ≤ temp，前面的元素不比它大，说明位置已经合适；动作：停止前移，准备把 temp 放进空位 j = ${j}。`,
          });
          break;
        }

        pushState({
          line: 8,
          gap,
          i,
          j,
          temp,
          holeIdx: j,
          compareIdx: j - gap,
          desc: `第 ${compareCount} 次比较：目标是给 temp(${temp}) 腾出更靠前的位置。判断 slist[${j - gap}] = ${arr[j - gap]} > temp，这个较大的元素挡在前面；动作：把它往后挪，空位继续前移。`,
        });

        arr[j] = arr[j - gap];
        moveCount += 1;
        const prevJ = j;
        j -= gap;
        pushState({
          line: 9,
          gap,
          i,
          j,
          temp,
          holeIdx: j,
          movedIdx: prevJ,
          desc: `第 ${moveCount} 次搬移：动作是把挡路的 ${arr[prevJ]} 向后跨 ${gap} 步填进空位 [${prevJ}]，空位随之左移到 j = ${j}，为 temp 让出更靠前的位置。`,
        });
      }

      arr[j] = temp;
      pushState({
        line: 11,
        gap,
        i,
        j,
        temp: null,
        movedIdx: j,
        desc: `动作：把暂存的 temp(${temp}) 填入最终空位 slist[${j}]。此时它前面都不大于它、同组后面都大于它，本元素在本组内归位。`,
      });
    }

    const nextGap = pyRoundHalf(gap);
    pushState({
      line: 12,
      gap: nextGap,
      desc: `本轮 gap = ${gap} 完成：比较 ${compareCount} 次、元素后移 ${moveCount} 次。动作：步长缩小为 round(${gap} / 2) = ${nextGap}；原因是跨度越小、分组越细，数组才一步步逼近完全有序。`,
    });
    compareCount = 0;
    moveCount = 0;
    gap = nextGap;
  }

  pushState({
    line: 13,
    gap: 0,
    desc: `gap = 0，外层循环结束！排序完成，最终结果：[${arr.join(', ')}]。回顾：大步长先粗调、小步长再细调，所以比普通插入排序搬移次数更少。`,
    done: true,
  });

  return recorded;
}

function buildGroups(arr: number[], gap: number | null): GroupView[] {
  if (!gap || gap < 1) {
    if (arr.length === 0) return [];
    return [
      {
        index: 0,
        indices: arr.map((_, idx) => idx),
        values: [...arr],
        color: '#059669',
      },
    ];
  }
  const count = Math.min(gap, arr.length);
  return Array.from({ length: count }, (_, g) => ({
    index: g,
    indices: arr.map((_, idx) => idx).filter((idx) => idx % gap === g),
    values: arr.filter((_, idx) => idx % gap === g),
    color: GROUP_COLORS[g % GROUP_COLORS.length],
  }));
}

export const ShellSortSimulator: React.FC = () => {
  const [arrayInput, setArrayInput] = useState('8, 3, 9, 1, 5, 2');
  const [inputError, setInputError] = useState<string | null>(null);
  const [steps, setSteps] = useState<SortStep[]>(() => generateSteps(DEFAULT_ARRAY));
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const runRef = useRef(0);

  const s = steps[currentStep] ?? steps[0];
  const initialArr = steps[0]?.arr ?? DEFAULT_ARRAY;
  const baselineShifts = useMemo(() => countInsertionShifts(initialArr), [initialArr]);
  const groups = useMemo(() => buildGroups(s.arr, s.gap), [s.arr, s.gap]);
  const activeGroupIndex = s.i !== null && s.gap && s.gap > 0 ? s.i % s.gap : -1;
  const stageWidth = s.arr.length * CARD_W + Math.max(0, s.arr.length - 1) * CARD_GAP;
  const cardCenter = (idx: number) => idx * (CARD_W + CARD_GAP) + CARD_W / 2;

  const arcFrom = s.compareIdx >= 0 ? s.compareIdx : s.line === 9 ? s.holeIdx : -1;
  const arcTo = s.compareIdx >= 0 ? s.holeIdx : s.line === 9 ? s.movedIdx : -1;
  const arcLabel = s.compareIdx >= 0 ? `跨越 gap = ${s.gap} 比较` : `后移 gap = ${s.gap}`;
  const arcColor = s.compareIdx >= 0 ? '#B77932' : '#047857';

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
    }, 900);
    return () => window.clearInterval(timer);
  }, [isPlaying, steps.length]);

  useEffect(() => {
    if (isPlaying && currentStep >= steps.length - 1) setIsPlaying(false);
  }, [currentStep, isPlaying]);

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

  const applyCustomArray = (rawOverride?: string) => {
    stopPlay();
    const raw = rawOverride ?? arrayInput;
    const nums = raw
      .split(/[,，\s]+/)
      .map((item) => item.trim())
      .filter((item) => item.length > 0)
      .map(Number)
      .filter((n) => !Number.isNaN(n));

    if (nums.length < 2 || nums.length > 12) {
      setInputError('请输入 2 到 12 个有效数字（用逗号或空格分隔）');
      return;
    }

    setInputError(null);
    setSteps(generateSteps(nums));
    setCurrentStep(0);
  };

  const randomArray = () => {
    const len = 8;
    const arr = Array.from({ length: len }, () => Math.floor(Math.random() * 90) + 10);
    const formatted = arr.join(', ');
    setArrayInput(formatted);
    applyCustomArray(formatted);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-bold text-[#2C2825]">希尔排序交互式动画演示</h3>
          <p className="mt-1 text-[15px] leading-relaxed text-[#645D57]">
            完全对应课堂 Python 代码 · 相同颜色代表当前 gap 下的同一分组 · 弓形弧线表示跨步比较与后移
          </p>
        </div>

        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={arrayInput}
              onChange={(e) => setArrayInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') applyCustomArray();
              }}
              placeholder="如: 8, 3, 9, 1, 5, 2"
              title="输入逗号分隔的数字"
              className="w-48 rounded-lg border border-[#D8D0C5] bg-white px-3 py-1.5 font-mono text-sm text-[#2C2825] outline-none transition focus:border-amber-600 focus:ring-2 focus:ring-amber-600/15"
            />
            <button
              type="button"
              onClick={() => applyCustomArray()}
              className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-[#F3EFE8]"
            >
              <Check className="h-4 w-4" />
              应用数组
            </button>
            <button
              type="button"
              onClick={randomArray}
              className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-[#F3EFE8]"
            >
              <Shuffle className="h-4 w-4" />
              随机生成
            </button>
          </div>
          {inputError && <span className="text-[15px] font-semibold text-rose-700">{inputError}</span>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-4 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-6">
          <div className="flex flex-col gap-3 border-b border-[#EFEAE1] pb-3">
            <div className="flex flex-wrap gap-2">
              <span className="rounded-md bg-blue-50 px-3 py-1.5 font-mono text-sm font-semibold text-blue-800">
                gap = {s.gap === null ? '-' : s.gap}
              </span>
              <span className="rounded-md bg-amber-50 px-3 py-1.5 font-mono text-sm font-semibold text-amber-800">
                i = {s.i === null ? '-' : s.i}
              </span>
              <span className="rounded-md bg-amber-50 px-3 py-1.5 font-mono text-sm font-semibold text-amber-800">
                j = {s.j === null ? '-' : s.j}
              </span>
              <span className="rounded-md bg-[#F3EFE8] px-3 py-1.5 font-mono text-sm font-semibold text-[#57534E]">
                步骤 {currentStep} / {steps.length - 1}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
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
                className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-[#F3EFE8]"
                title="重置到第 0 步"
              >
                <RotateCcw className="h-4 w-4" />
                重置
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-blue-100 px-2 py-0.5 font-mono text-sm font-bold text-blue-800">i</span>
                  <span className="text-[15px] font-bold text-blue-900">外层侦察兵 · 只进不退</span>
                </div>
                <p className="mt-1 text-[15px] leading-relaxed text-blue-900/90">
                  从 <code className="rounded bg-white/70 px-1 font-mono">gap</code> 向右推进，锁定待插入新元素{' '}
                  <code className="rounded bg-white/70 px-1 font-mono">temp = slist[i]</code>。
                </p>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-rose-100 px-2 py-0.5 font-mono text-sm font-bold text-rose-800">j</span>
                  <span className="text-[15px] font-bold text-rose-900">内层搬运工 · 跨步回溯</span>
                </div>
                <p className="mt-1 text-[15px] leading-relaxed text-rose-900/90">
                  从 <code className="rounded bg-white/70 px-1 font-mono">i</code> 起步按{' '}
                  <code className="rounded bg-white/70 px-1 font-mono">gap</code> 向左跳（
                  <code className="rounded bg-white/70 px-1 font-mono">j -= gap</code>），标记空位并将比{' '}
                  <code className="rounded bg-white/70 px-1 font-mono">temp</code> 大的同组前驱右移。
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#E6DFD3] bg-[#FDFBF7] p-3">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              实时性能对比仪表盘
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="rounded-lg bg-amber-50 px-3 py-1.5 font-mono text-sm font-bold text-amber-900">
                本轮已执行比较次数：{s.compareCount}
              </span>
              <span className="rounded-lg bg-emerald-50 px-3 py-1.5 font-mono text-sm font-bold text-emerald-800">
                本轮元素搬移次数（后移）：{s.moveCount}
              </span>
            </div>
            <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">
              对照：普通插入排序完成当前数组 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">[{initialArr.join(', ')}]</code> 需要{' '}
              <strong className="text-[#2C2825]">{baselineShifts}</strong> 次后移。希尔排序前期的大 gap 让躲在表尾的小元素几步就能跳到前半区，因此总后移次数明显减少。
            </p>
          </div>

          <div className="flex min-h-[54px] items-center rounded-lg border-l-4 border-blue-700 bg-[#F8F7F4] px-4 py-3 text-[15px] leading-relaxed text-[#2C2825]">
            {s.desc}
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-dashed border-amber-400 bg-amber-50/70 px-4 py-3">
            <div>
              <div className="text-[15px] font-bold text-amber-900">
                temp 暂存槽（提出来的待插入元素）
              </div>
              <div className="mt-0.5 text-[15px] leading-relaxed text-amber-800/90">
                执行 temp = slist[i] 时元素暂存此处，原位置腾出空位 j
              </div>
            </div>
            <div
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl font-mono transition-all ${
                s.temp !== null
                  ? 'border-2 border-amber-500 bg-amber-100 text-xl font-bold text-amber-900 shadow-sm'
                  : 'border-2 border-dashed border-[#CBD5E1] bg-white text-sm font-semibold text-[#94A3B8]'
              }`}
            >
              {s.temp !== null ? s.temp : '空'}
            </div>
          </div>

          <div className="rounded-xl bg-[#F8F7F4] px-4 py-4">
            <div className="overflow-x-auto">
              <div className="relative mx-auto" style={{ width: stageWidth, minWidth: stageWidth }}>
                <svg
                  width={stageWidth}
                  height={ARC_HEIGHT}
                  className="absolute top-0 left-0"
                  role="img"
                  aria-label="跨步比较与搬移弧线指示"
                >
                  <defs>
                    <marker id="shellArcAmber" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                      <path d="M 0 0 L 8 4 L 0 8 z" fill="#B77932" />
                    </marker>
                    <marker id="shellArcGreen" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                      <path d="M 0 0 L 8 4 L 0 8 z" fill="#047857" />
                    </marker>
                  </defs>
                  {arcFrom >= 0 && arcTo >= 0 && s.gap ? (
                    <g>
                      <path
                        d={`M ${cardCenter(arcFrom)} ${ARC_HEIGHT - 12} Q ${(cardCenter(arcFrom) + cardCenter(arcTo)) / 2} 10 ${cardCenter(arcTo)} ${ARC_HEIGHT - 12}`}
                        fill="none"
                        stroke={arcColor}
                        strokeWidth="2.4"
                        markerEnd={`url(#${s.compareIdx >= 0 ? 'shellArcAmber' : 'shellArcGreen'})`}
                      />
                      <rect
                        x={(cardCenter(arcFrom) + cardCenter(arcTo)) / 2 - 78}
                        y="6"
                        width="156"
                        height="25"
                        rx="8"
                        fill="#FDFBF7"
                        stroke={arcColor}
                        strokeWidth="1.4"
                      />
                      <text
                        x={(cardCenter(arcFrom) + cardCenter(arcTo)) / 2}
                        y="23"
                        textAnchor="middle"
                        fontSize="13"
                        fontWeight="700"
                        fill={arcColor}
                      >
                        {arcLabel}
                      </text>
                    </g>
                  ) : null}
                </svg>

                <div className="flex gap-3 pt-[82px]">
                  {s.arr.map((val, idx) => {
                    const groupId = s.gap && s.gap > 0 ? idx % s.gap : 0;
                    const bgColor = s.done ? '#059669' : GROUP_COLORS[groupId % GROUP_COLORS.length];
                    const isHole = s.holeIdx === idx;
                    const isCompare = s.compareIdx === idx;
                    const isMoved = s.movedIdx === idx;
                    const groupText = s.gap && s.gap > 0 ? `第${groupId + 1}组` : '全体1组';

                    return (
                      <div key={idx} className="flex w-[60px] shrink-0 flex-col items-center gap-1.5">
                        <div className="flex min-h-[22px] flex-wrap items-center justify-center gap-1">
                          {s.i === idx && (
                            <span className="rounded bg-blue-100 px-1.5 py-0.5 font-mono text-sm font-bold text-blue-800">
                              i
                            </span>
                          )}
                          {s.j === idx && (
                            <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-sm font-bold text-rose-800">
                              j(空位)
                            </span>
                          )}
                          {s.compareIdx === idx && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-sm font-bold text-amber-900">
                              j-gap
                            </span>
                          )}
                        </div>

                        <div
                          style={{ backgroundColor: isHole ? '#ffffff' : bgColor }}
                          className={`flex h-[60px] w-[60px] items-center justify-center rounded-xl font-mono transition-all duration-200 ${
                            isHole
                              ? 'border-2 border-dashed border-rose-500 text-sm font-semibold text-slate-400 shadow-none'
                              : 'text-xl font-bold text-white shadow-md'
                          } ${isCompare ? '-translate-y-2 scale-105 border-2 border-dashed border-amber-500 ring-3 ring-amber-400 shadow-amber-500/35' : ''} ${
                            isMoved ? 'scale-105 ring-3 ring-emerald-500' : ''
                          }`}
                        >
                          {isHole ? '空位' : val}
                        </div>

                        <div className="font-mono text-sm text-slate-600">[{idx}]</div>
                        <div className="text-sm text-slate-600">{groupText}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#E6DFD3] bg-[#FDFBF7] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">
                子序列分组拆解透视
              </div>
              <span className="text-[15px] font-semibold text-[#57534E]">
                {s.done ? '最终全体有序' : s.gap && s.gap > 0 ? `当前 gap = ${s.gap}，共 ${groups.length} 组` : '等待初始化步长'}
              </span>
            </div>
            <div className="space-y-2">
              {groups.map((group) => (
                <div
                  key={group.index}
                  className={`flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 transition ${
                    activeGroupIndex === group.index
                      ? 'border-amber-500 bg-amber-50/70 shadow-sm'
                      : 'border-[#E8E2D9] bg-white'
                  }`}
                >
                  <span
                    className="inline-flex h-3 w-3 shrink-0 rounded-[3px]"
                    style={{ backgroundColor: group.color }}
                  />
                  <span className="text-[15px] font-bold text-[#2C2825]">组 {group.index + 1}</span>
                  <span className="font-mono text-[15px] text-[#57534E]">
                    下标 [{group.indices.join(', ')}]
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#9C948B]" />
                  <span className="font-mono text-[15px] font-bold text-[#2C2825]">
                    [{group.values.join(', ')}]
                  </span>
                  {s.i !== null && group.indices.includes(s.i) && (
                    <span className="rounded bg-blue-100 px-1.5 py-0.5 font-mono text-sm font-bold text-blue-800">i</span>
                  )}
                  {s.j !== null && group.indices.includes(s.j) && (
                    <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-sm font-bold text-rose-800">j</span>
                  )}
                  {s.compareIdx >= 0 && group.indices.includes(s.compareIdx) && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-sm font-bold text-amber-900">j-gap</span>
                  )}
                  {activeGroupIndex === group.index && (
                    <span className="text-[15px] font-semibold text-amber-800">正在此组插入</span>
                  )}
                </div>
              ))}
            </div>
            <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
              每条子序列内部才做插入排序：元素是沿组内下标 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">j - gap</code> 向前跳跃比较，不会跨组混排。
            </p>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-6">
          <div className="flex items-center gap-2 text-base font-bold text-[#2C2825]">
            <Code2 className="h-5 w-5 text-amber-700" />
            课堂 Python 代码实时高亮追踪
          </div>

          <div className="w-full overflow-x-auto rounded-xl bg-[#0F172A] py-4 font-mono text-[15px] leading-relaxed text-slate-200">
            {CODE_LINES.map((line, idx) => {
              const lineNum = idx + 1;
              const isActive = lineNum === s.line;
              return (
                <div
                  key={lineNum}
                  className={`flex w-full gap-3 border-l-[3px] px-4 py-0.5 whitespace-pre transition-colors ${
                    isActive ? 'border-sky-400 bg-sky-500/25 text-white' : 'border-transparent'
                  }`}
                >
                  <span className="w-6 shrink-0 select-none text-right text-sm text-slate-500">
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
              操作提示
            </div>
            支持键盘 <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">←</code> /{' '}
            <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">→</code> 单步控制。重点观察第 8 行完整条件{' '}
            <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">while j &gt;= gap and slist[j - gap] &gt; temp</code>{' '}
            如何在每组内触发跨步比较，以及第 9 行如何把较大元素向后跨 gap 步覆盖。
          </div>
        </div>
      </div>
    </div>
  );
};

const COMPARISON_ROWS = [
  {
    item: '步长规则',
    insertion: '固定为 1，每次只和紧邻的前一个元素比较。',
    shell: '动态折半：gap → … → 1，前期跨组大步跳跃，最后回到 1。',
  },
  {
    item: '插入排序特性利用',
    insertion: '对基本有序数组很快，但初始完全逆序时搬移代价高。',
    shell: '前期子序列规模小，后期数组已基本有序，同时踩中插入排序的两个高效甜点区。',
  },
  {
    item: '稳定性',
    insertion: '稳定：相等元素不会跨过彼此。',
    shell: '不稳定：相同元素可能被分到不同组各自跳跃，相对顺序会被打乱。',
  },
  {
    item: '时间复杂度',
    insertion: '最好 O(n)，平均与最坏 O(n²)。',
    shell: '依赖增量序列；平均可突破 O(n²)，常见经验值约 O(n^1.3)，原地空间 O(1)。',
  },
];

const HAND_SNAPSHOTS = [
  { label: '初始数组', gap: '—', arr: DEFAULT_ARRAY, note: '尚未分组，原始顺序。' },
  { label: 'gap = 3 结束', gap: '3', arr: [1, 3, 2, 8, 5, 9], note: '三条交错子序列各自有序。' },
  { label: 'gap = 2 结束', gap: '2', arr: [1, 3, 2, 8, 5, 9], note: '本例已基本有序，未发生后移。' },
  { label: 'gap = 1 完成', gap: '1', arr: [1, 2, 3, 5, 8, 9], note: '最后一趟标准插入排序兜底。' },
];

const PITFALLS = [
  {
    title: '误把 gap 只看成“分组跨度”',
    body: 'gap 同时承担两个角色：它决定哪些下标属于同一组，也决定元素向前跳跃的步长。下标差恰好是 gap，才叫“同组相邻”。',
  },
  {
    title: '忽视 Python round 的银行家舍入',
    body: '课堂代码使用 round(length / 2)。长度为 6 时 gap = 3；随后 round(3 / 2) = 2（银行家舍入取偶数），round(2 / 2) = 1，round(1 / 2) = 0 而非普通四舍五入的 1。',
  },
  {
    title: 'while 条件漏掉 j >= gap',
    body: '若只写 while slist[j - gap] > temp，当 j < gap 时 j - gap 为负数。Python 负下标会从数组末尾取值，导致完全错误的跨边界比较。',
  },
  {
    title: '以为 gap = 1 可以省略',
    body: 'gap > 1 时只保证同组子序列有序，不保证全局有序。gap = 1 是标准直接插入排序，负责把前面几轮的粗略成果收拢成 100% 有序；同时它也解释了希尔排序为什么不稳定。',
  },
];

export const ShellSortNote: React.FC = () => {
  return (
    <article className="space-y-10">
      <header className="border-b border-[#E8E2D9] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">
            Ch.01 · 排序算法
          </span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">
            数据结构与算法
          </span>
          <span className="text-[#8C837A]">交互式笔记 · 约 10 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          希尔排序 (Shell Sort)
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#645D57]">
          把“远距离大跨步”引入插入排序：先通过较大的步长 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono text-base">gap</code>{' '}
          将数组拆分为若干子序列分别进行插入排序，让较小元素迅速跨越到前方；再逐步缩小步长至{' '}
          <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono text-base">gap = 1</code>，在数组几乎有序的状态下完成最终微调。
        </p>
      </header>

      <section className="space-y-5">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">核心直觉与三问精讲</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              问题一 · gap 到底代表什么
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              <strong>gap 既是分组跨度，也是跳跃步长。</strong>数组长度为 6、<code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">gap = 3</code> 时，下标 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">[0, 3]</code> 是第 1 组、<code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">[1, 4]</code> 是第 2 组、<code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">[2, 5]</code> 是第 3 组——原数组被拆成 3 条互不干扰的“交错子序列”，各自独立做插入排序。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              问题二 · 为什么折半并终抵 gap = 1
            </div>
            <div className="space-y-2 text-[15px] leading-relaxed text-[#4A443F]">
              <p>
                <strong>前期大 gap 粗调：</strong>若小元素 2 躲在末尾，普通插入排序每次只能挪 1 步，要挪 n-1 次；<code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">gap = 3</code> 时它跨 1 步就跳到前半区，一次跳跃同时消灭多个远距离逆序对。
              </p>
              <p>
                <strong>逐轮折半细化：</strong><code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">3 → 2 → 1</code> 让子序列逐渐变长、颗粒度变细，宏观上越来越接近有序。
              </p>
              <p>
                <strong>终点 gap = 1 兜底：</strong>此时就是标准插入排序，绝大多数元素已紧挨最终位置，最后一趟几乎无需大规模搬移，一扫而过即可 100% 有序。
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm">
          <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">
            问题三 · 希尔排序 vs 直接插入排序
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-[15px] leading-relaxed text-[#4A443F]">
              <thead>
                <tr className="border-b-2 border-[#E6DFD3] text-left">
                  <th className="py-2 pr-4 font-bold text-[#2C2825]">对比维度</th>
                  <th className="py-2 pr-4 font-bold text-[#2C2825]">直接插入排序</th>
                  <th className="py-2 font-bold text-[#2C2825]">希尔排序</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.item} className="border-b border-[#EFEAE1] align-top">
                    <td className="py-2.5 pr-4 font-bold text-amber-800">{row.item}</td>
                    <td className="py-2.5 pr-4">{row.insertion}</td>
                    <td className="py-2.5">{row.shell}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-lg font-bold text-[#2C2825]">
              <Code2 className="h-5 w-5 text-amber-700" />
              Python 核心实现与逐行注释
            </h3>
            <span className="rounded-md bg-[#F3EFE8] px-3 py-1 font-mono text-[15px] text-[#645D57]">
              不稳定排序 · 原地 O(1) 空间
            </span>
          </div>
          <pre className="overflow-x-auto rounded-xl bg-[#0F172A] p-4 font-mono text-[15px] leading-relaxed text-slate-200">
            <code>{ANNOTATED_PYTHON_CODE}</code>
          </pre>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Sparkles className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            交互式步进演示实验室
          </h2>
        </div>
        <ShellSortSimulator />
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <ArrowRight className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            四步手算演练速览
          </h2>
        </div>
        <p className="text-[15px] leading-relaxed text-[#57534E]">
          以默认数组 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">[8, 3, 9, 1, 5, 2]</code> 为准，按课堂代码的银行家舍入顺序 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">3 → 2 → 1</code> 逐轮核对快照。
        </p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          {HAND_SNAPSHOTS.map((snapshot) => (
            <div key={snapshot.label} className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
              <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">
                {snapshot.label}
              </div>
              <div className="mt-2 font-mono text-[15px] font-bold text-[#2C2825]">
                [{snapshot.arr.join(', ')}]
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
          <Lightbulb className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">为什么需要这两个指针？</h2>
        </div>
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
          <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">双指针协同口诀</div>
          <p className="text-[15px] leading-relaxed text-[#4A443F]">
            <strong>i 是“记路的外层侦察兵”</strong>：它必须留在原地记录外层遍历进度，不能跟着往左跑；
            所以必须派出分身 <strong>j</strong> 代替它，按 <strong>gap</strong> 跨步向左回溯、比较同组前驱、腾出空位。
            一句话：<strong>i 管前进、j 管回退填坑，temp 管暂存待插入值</strong>。
          </p>
        </div>
      </section>
    </article>
  );
};

export default ShellSortNote;
