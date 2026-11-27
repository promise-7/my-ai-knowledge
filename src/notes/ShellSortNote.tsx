import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Check,
  Lightbulb,
  Code2,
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

const GROUP_COLORS = [
  '#2563eb', // 蓝
  '#e11d48', // 红
  '#059669', // 绿
  '#7c3aed', // 紫
  '#d97706', // 橙
  '#0891b2', // 青
];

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
  desc: string;
  done: boolean;
}

// 严格按照 Python round() 的银行家舍入逻辑生成执行快照
function pyRoundHalf(n: number): number {
  const half = n / 2;
  const floor = Math.floor(half);
  const diff = half - floor;
  if (Math.abs(diff - 0.5) < 1e-9) {
    return floor % 2 === 0 ? floor : floor + 1;
  }
  return Math.round(half);
}

function generateSteps(initialArr: number[]): SortStep[] {
  const arr = [...initialArr];
  const length = arr.length;
  const recorded: SortStep[] = [];

  const pushState = (
    line: number,
    gap: number | null,
    i: number | null,
    j: number | null,
    temp: number | null,
    holeIdx: number,
    compareIdx: number,
    movedIdx: number,
    desc: string,
    done = false
  ) => {
    recorded.push({
      arr: [...arr],
      line,
      gap,
      i,
      j,
      temp,
      holeIdx,
      compareIdx,
      movedIdx,
      desc,
      done,
    });
  };

  pushState(
    1,
    null,
    null,
    null,
    null,
    -1,
    -1,
    -1,
    `初始列表 slist = [${arr.join(', ')}]，共 ${length} 个元素。`
  );

  let gap = pyRoundHalf(length);
  pushState(
    3,
    gap,
    null,
    null,
    null,
    -1,
    -1,
    -1,
    `计算初始步长 gap = round(${length} / 2) = ${gap}，相距 ${gap} 的元素分为同一组。`
  );

  while (gap > 0) {
    pushState(
      4,
      gap,
      null,
      null,
      null,
      -1,
      -1,
      -1,
      `进入 while 循环：当前 gap = ${gap} > 0，开始本轮分组插入排序。`
    );

    for (let i = gap; i < length; i++) {
      const temp = arr[i];
      let j = i;
      pushState(
        6,
        gap,
        i,
        j,
        temp,
        i,
        -1,
        -1,
        `扫描下标 i = ${i}：取出 slist[${i}] = ${temp} 放入 temp 暂存槽，原位置腾出空位 j = ${j}。`
      );

      while (j >= gap && arr[j - gap] > temp) {
        pushState(
          8,
          gap,
          i,
          j,
          temp,
          j,
          j - gap,
          -1,
          `同组向前比较：前面元素 slist[${j - gap}] (${arr[j - gap]}) > temp (${temp})，满足后移条件！`
        );
        arr[j] = arr[j - gap];
        const prevJ = j;
        j -= gap;
        pushState(
          9,
          gap,
          i,
          j,
          temp,
          j,
          -1,
          prevJ,
          `把较大的 ${arr[prevJ]} 向后移动 ${gap} 步填到下标 ${prevJ}，空位指针 j 前移为 ${j}。`
        );
      }

      if (j >= gap) {
        pushState(
          8,
          gap,
          i,
          j,
          temp,
          j,
          j - gap,
          -1,
          `同组向前比较：slist[${j - gap}] (${arr[j - gap]}) <= temp (${temp})，停止前移，找到插入位置！`
        );
      }

      arr[j] = temp;
      pushState(
        11,
        gap,
        i,
        j,
        null,
        -1,
        -1,
        j,
        `将 temp (${temp}) 填入最终空位 slist[${j}]，当前元素组内归位。`
      );
    }

    const nextGap = pyRoundHalf(gap);
    pushState(
      12,
      nextGap,
      null,
      null,
      null,
      -1,
      -1,
      -1,
      `本轮 gap = ${gap} 排序完成！缩小步长：gap = round(${gap} / 2) = ${nextGap}。`
    );
    gap = nextGap;
  }

  pushState(
    13,
    0,
    null,
    null,
    null,
    -1,
    -1,
    -1,
    `gap = 0，外层循环结束！排序完成，最终结果：[${arr.join(', ')}]。`,
    true
  );

  return recorded;
}

export const ShellSortSimulator: React.FC = () => {
  const [arrayInput, setArrayInput] = useState('8, 3, 9, 1, 5, 2');
  const [inputError, setInputError] = useState<string | null>(null);
  const [steps, setSteps] = useState<SortStep[]>(() => generateSteps([8, 3, 9, 1, 5, 2]));
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const s = steps[currentStep] ?? steps[0];

  const stopPlay = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const nextStep = useCallback(() => {
    setCurrentStep((prev) => {
      if (prev < steps.length - 1) {
        return prev + 1;
      }
      setIsPlaying(false);
      return prev;
    });
  }, [steps.length]);

  const prevStep = useCallback(() => {
    stopPlay();
    setCurrentStep((prev) => (prev > 0 ? prev - 1 : 0));
  }, [stopPlay]);

  const resetStep = useCallback(() => {
    stopPlay();
    setCurrentStep(0);
  }, [stopPlay]);

  const togglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      if (prev) return false;
      if (currentStep >= steps.length - 1) {
        setCurrentStep(0);
      }
      return true;
    });
  }, [currentStep, steps.length]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setCurrentStep((prev) => {
        if (prev < steps.length - 1) {
          return prev + 1;
        }
        setIsPlaying(false);
        return prev;
      });
    }, 950);
    return () => window.clearInterval(timer);
  }, [isPlaying, steps.length]);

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

  const groupCount = useMemo(() => {
    if (s.gap && s.gap > 0 && !s.done) {
      return Math.min(s.gap, s.arr.length);
    }
    return 0;
  }, [s.gap, s.done, s.arr.length]);

  return (
    <div className="space-y-4">
      {/* 顶部控制栏 */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-bold text-[#2C2825]">希尔排序交互式动画演示</h3>
          <p className="text-xs text-[#78716C]">
            完全对应课堂 Python 代码 · 相同颜色代表当前步长 gap 下的同一分组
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
              className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-1.5 text-xs font-semibold text-[#3F3A36] transition hover:bg-[#F3EFE8]"
            >
              <Check className="h-3.5 w-3.5" />
              应用数组
            </button>
            <button
              type="button"
              onClick={randomArray}
              className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-1.5 text-xs font-semibold text-[#3F3A36] transition hover:bg-[#F3EFE8]"
            >
              <Shuffle className="h-3.5 w-3.5" />
              随机生成
            </button>
          </div>
          {inputError && <span className="text-xs text-rose-600">{inputError}</span>}
        </div>
      </div>

      {/* 主体两栏 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 左侧可视化区域 */}
        <div className="flex flex-col gap-4 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-7">
          {/* 状态栏与播放控制 */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEAE1] pb-3">
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-md bg-blue-50 px-2.5 py-1 font-mono text-xs font-semibold text-blue-800">
                gap = {s.gap === null ? '-' : s.gap}
              </span>
              <span className="rounded-md bg-amber-50 px-2.5 py-1 font-mono text-xs font-semibold text-amber-800">
                i = {s.i === null ? '-' : s.i}
              </span>
              <span className="rounded-md bg-amber-50 px-2.5 py-1 font-mono text-xs font-semibold text-amber-800">
                j = {s.j === null ? '-' : s.j}
              </span>
              <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-xs font-semibold text-[#57534E]">
                步骤: {currentStep} / {steps.length - 1}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={prevStep}
                disabled={currentStep === 0}
                className="inline-flex items-center gap-1 rounded-lg bg-[#F3EFE8] px-3 py-1.5 text-xs font-semibold text-[#3F3A36] transition hover:bg-[#E7E0D5] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                上一步
              </button>
              <button
                type="button"
                onClick={togglePlay}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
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
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-45"
              >
                下一步
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={resetStep}
                className="inline-flex items-center gap-1 rounded-lg bg-[#F3EFE8] px-2.5 py-1.5 text-xs font-semibold text-[#3F3A36] transition hover:bg-[#E7E0D5]"
                title="重置到第 0 步"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                重置
              </button>
            </div>
          </div>

          {/* 步骤解释框 */}
          <div className="flex min-h-[54px] items-center rounded-lg border-l-4 border-blue-600 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-[#2C2825]">
            {s.desc}
          </div>

          {/* temp 暂存槽 */}
          <div className="flex items-center justify-between gap-4 rounded-xl border border-dashed border-amber-400 bg-amber-50/70 px-4 py-3">
            <div>
              <div className="text-xs font-bold text-amber-800">
                temp 暂存槽（提出来的待插入元素）
              </div>
              <div className="mt-0.5 text-xs text-amber-700/90">
                执行 temp = slist[i] 时元素暂存此处，原位置腾出空位 j
              </div>
            </div>
            <div
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl font-mono transition-all ${
                s.temp !== null
                  ? 'border-2 border-amber-500 bg-amber-100 text-xl font-bold text-amber-900 shadow-sm'
                  : 'border-2 border-dashed border-[#CBD5E1] bg-white text-xs font-medium text-[#94A3B8]'
              }`}
            >
              {s.temp !== null ? s.temp : '空'}
            </div>
          </div>

          {/* 数组可视化舞台 */}
          <div className="flex min-h-[210px] flex-wrap items-end justify-center gap-3 rounded-xl bg-[#F8F7F4] px-3 py-6">
            {s.arr.map((val, idx) => {
              const groupId = s.gap && s.gap > 0 ? idx % s.gap : 0;
              const bgColor = s.done ? '#059669' : GROUP_COLORS[groupId % GROUP_COLORS.length];

              const isHole = s.holeIdx === idx;
              const isCompare = s.compareIdx === idx;
              const isMoved = s.movedIdx === idx;
              const groupText = s.gap && s.gap > 0 ? `第${groupId + 1}组` : '全体1组';

              return (
                <div key={idx} className="flex flex-col items-center gap-1.5">
                  <div className="flex min-h-[22px] items-center gap-1">
                    {s.i === idx && (
                      <span className="rounded bg-blue-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-blue-700">
                        i
                      </span>
                    )}
                    {s.j === idx && (
                      <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-rose-700">
                        空位 j
                      </span>
                    )}
                    {s.compareIdx === idx && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-amber-800">
                        比较 j-gap
                      </span>
                    )}
                  </div>

                  <div
                    style={{
                      backgroundColor: isHole ? '#ffffff' : bgColor,
                    }}
                    className={`flex h-14 w-14 items-center justify-center rounded-xl font-mono transition-all duration-200 sm:h-[60px] sm:w-[60px] ${
                      isHole
                        ? 'border-2 border-dashed border-rose-500 text-xs font-semibold text-slate-400 shadow-none'
                        : 'text-xl font-bold text-white shadow-md'
                    } ${
                      isCompare
                        ? '-translate-y-2 scale-105 ring-3 ring-amber-400 shadow-amber-500/35'
                        : ''
                    } ${isMoved ? 'scale-105 ring-3 ring-emerald-500' : ''}`}
                  >
                    {isHole ? '空位' : val}
                  </div>

                  <div className="font-mono text-xs text-slate-500">[{idx}]</div>
                  <div className="text-[11px] text-slate-500">{groupText}</div>
                </div>
              );
            })}
          </div>

          {/* 分组图例 */}
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#57534E]">
            {groupCount > 0 ? (
              <>
                <strong className="text-[#2C2825]">
                  当前分组颜色图例（共 {groupCount} 组）：
                </strong>
                {Array.from({ length: groupCount }).map((_, g) => (
                  <span key={g} className="inline-flex items-center gap-1.5">
                    <i
                      className="inline-block h-3 w-3 rounded-[3px]"
                      style={{ backgroundColor: GROUP_COLORS[g % GROUP_COLORS.length] }}
                    />
                    第 {g + 1} 组
                  </span>
                ))}
              </>
            ) : s.done ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                <i className="inline-block h-3 w-3 rounded-[3px] bg-emerald-600" />
                全部元素已排好序
              </span>
            ) : (
              <span>准备就绪，点击“下一步”查看分组染色</span>
            )}
          </div>
        </div>

        {/* 右侧 Python 代码实时高亮追踪 */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#2C2825]">
            <Code2 className="h-4 w-4 text-amber-700" />
            课堂 Python 代码实时高亮追踪
          </div>

          <div className="overflow-x-auto rounded-xl bg-[#0F172A] py-3.5 font-mono text-[13px] leading-relaxed text-slate-200">
            {CODE_LINES.map((line, idx) => {
              const lineNum = idx + 1;
              const isActive = lineNum === s.line;
              return (
                <div
                  key={lineNum}
                  className={`flex gap-3 border-l-[3px] px-4 py-0.5 whitespace-pre transition-colors ${
                    isActive
                      ? 'border-sky-400 bg-sky-500/25 text-white'
                      : 'border-transparent'
                  }`}
                >
                  <span className="w-5 shrink-0 select-none text-right text-slate-500">
                    {lineNum}
                  </span>
                  <span>{line}</span>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl bg-[#F8F7F4] p-3 text-xs leading-relaxed text-[#57534E]">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#2C2825]">
              <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
              操作提示
            </div>
            支持键盘 <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">←</code> /{' '}
            <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">→</code>{' '}
            方向键单步控制。观察同一颜色卡片如何在组内完成“大跨步”前移，以及最后{' '}
            <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">gap = 1</code>{' '}
            时为何只需极少移动。
          </div>
        </div>
      </div>
    </div>
  );
};

export const ShellSortNote: React.FC = () => {
  return (
    <article className="space-y-10">
      {/* 笔记头部信息 */}
      <header className="border-b border-[#E8E2D9] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">
            Ch.01 · 排序算法
          </span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">
            数据结构
          </span>
          <span className="text-[#8C837A]">交互式笔记 · 约 8 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          希尔排序 (Shell Sort)
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#645D57]">
          把“远距离大跨步”引入插入排序：先通过较大的步长 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono text-sm">gap</code>{' '}
          将数组拆分为若干子序列分别进行插入排序，让较小元素迅速跨越到前方；再逐步缩小步长至{' '}
          <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono text-sm">gap = 1</code>，在数组几乎有序的状态下完成最终微调。
        </p>
      </header>

      {/* 上半部分：核心思想与带注释的 Python 代码讲解 */}
      <section className="space-y-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-xs font-bold tracking-wider text-amber-800 uppercase">
              01 · 为什么需要希尔排序
            </div>
            <p className="text-sm leading-relaxed text-[#4A443F]">
              普通插入排序每次只能把元素向前移动 1 步。如果最小的元素在数组最末尾，它需要挪动 n-1 次才能到达开头，最坏时间复杂度为 O(n²)。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-xs font-bold tracking-wider text-amber-800 uppercase">
              02 · 步长分组与大跨步
            </div>
            <p className="text-sm leading-relaxed text-[#4A443F]">
              希尔排序按步长 gap（初始取 n/2）把下标相距 gap 的元素划为同一组。组内做插入排序时，元素一次可以向前跨越 gap 步，迅速消除“远距离逆序”。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-xs font-bold tracking-wider text-amber-800 uppercase">
              03 · 最后一轮 gap = 1
            </div>
            <p className="text-sm leading-relaxed text-[#4A443F]">
              当 gap 缩小到 1 时，整个数组已经“基本有序”。此时执行一次标准插入排序，绝大多数元素几乎无需移动即可落位，整体效率大幅提升。
            </p>
          </div>
        </div>

        {/* 带注释的 Python 代码讲解 */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#2C2825]">
              <Code2 className="h-5 w-5 text-amber-700" />
              Python 核心实现与逐行注释
            </h2>
            <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-xs text-[#645D57]">
              不稳定排序 · 原地 O(1) 空间
            </span>
          </div>
          <pre className="overflow-x-auto rounded-xl bg-[#0F172A] p-4 font-mono text-[13px] leading-relaxed text-slate-200">
            <code>{ANNOTATED_PYTHON_CODE}</code>
          </pre>
        </div>
      </section>

      {/* 下半部分：内嵌互动演示组件 */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Sparkles className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            交互式步进演示实验室
          </h2>
        </div>
        <ShellSortSimulator />
      </section>
    </article>
  );
};
