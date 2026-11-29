import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Code2,
  Gauge,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Target,
} from 'lucide-react';

const CODE_LINES = [
  'def select_sort(slist):',
  '    for i in range(len(slist)):',
  '        minPoint = i',
  '        for j in range(i, len(slist)):',
  '            if slist[j] < slist[minPoint]:',
  '                minPoint = j',
  '        slist[i], slist[minPoint] = slist[minPoint], slist[i]',
  '    return slist',
];

const ANNOTATED_PYTHON_CODE = `def select_sort(slist):
    n = len(slist)

    # 1. 外层控制轮次：第 i 轮决定下标 i 应该放谁
    for i in range(n):
        # 2. 暂定待排序区首元素为最小值
        minPoint = i

        # 3. 内层扫描待排序区 [i, n)，寻找真正最小值下标
        for j in range(i, n):
            if slist[j] < slist[minPoint]:
                minPoint = j    # 发现更小值，只更新记录，不交换

        # 4. 一轮只交换一次：把最小值换到本轮坑位 i
        slist[i], slist[minPoint] = slist[minPoint], slist[i]

    return slist`;

interface SelectPreset {
  id: string;
  label: string;
  values: number[];
  labels?: string[];
}

const PRESETS: SelectPreset[] = [
  {
    id: 'default',
    label: '默认数组',
    values: [8, 3, 9, 1, 5, 2],
  },
  {
    id: 'stability',
    label: '稳定性反例',
    values: [5, 5, 2, 4],
    labels: ['5₁', '5₂', '2', '4'],
  },
];

interface SelectItem {
  id: string;
  value: number;
  label: string;
}

interface SelectStep {
  items: SelectItem[];
  line: number;
  i: number | null;
  j: number | null;
  minPoint: number | null;
  compareIdx: number;
  swapA: number;
  swapB: number;
  sortedEnd: number;
  comparisons: number;
  swaps: number;
  desc: string;
  done: boolean;
}

function makeItems(values: number[], labels?: string[]): SelectItem[] {
  return values.map((value, index) => ({
    id: `${index}-${value}-${labels?.[index] ?? 'value'}`,
    value,
    label: labels?.[index] ?? String(value),
  }));
}

function generateSteps(initialItems: SelectItem[]): SelectStep[] {
  const items = initialItems.map((item) => ({ ...item }));
  const length = items.length;
  const steps: SelectStep[] = [];
  let comparisons = 0;
  let swaps = 0;
  let sortedEnd = 0;

  const push = (partial: Partial<SelectStep> & { line: number; desc: string }) => {
    steps.push({
      items: items.map((item) => ({ ...item })),
      i: null,
      j: null,
      minPoint: null,
      compareIdx: -1,
      swapA: -1,
      swapB: -1,
      sortedEnd,
      comparisons,
      swaps,
      done: false,
      ...partial,
    });
  };

  push({
    line: 1,
    sortedEnd: 0,
    desc: `初始列表 slist = [${items.map((item) => item.label).join(', ')}]，共 ${length} 个元素。目标：每一轮从待排序区挑出最小的，和该区间的第一个位置交换。`,
  });

  for (let i = 0; i < length; i += 1) {
    sortedEnd = i;
    push({
      line: 2,
      i,
      sortedEnd,
      desc: `外层第 ${i + 1} 轮（i = ${i}）：左侧 [0, ${i - 1}] 已经排好，右侧 [${i}, ${length - 1}] 是待排序区。本轮目标：在待排序区找到最小值，把它换到下标 ${i}。`,
    });

    let minPoint = i;
    push({
      line: 3,
      i,
      minPoint,
      sortedEnd,
      desc: `minPoint = i = ${i}：扫描还没开始，先“暂定”待排序区首元素 slist[${i}] = ${items[i].label} 是最小值。为什么先假设：后面只要发现更小的再改记录即可，不需要一开始就排序。`,
    });

    push({
      line: 4,
      i,
      j: i,
      minPoint,
      sortedEnd,
      compareIdx: i,
      desc: `内层指针 j 从 ${i} 出发，目标是把待排序区扫一遍找最小值。j = ${i} 时是元素和它自己比，不可能更小，所以只是起点，不计入有效比较。`,
    });

    for (let j = i + 1; j < length; j += 1) {
      comparisons += 1;
      push({
        line: 5,
        i,
        j,
        minPoint,
        sortedEnd,
        compareIdx: j,
        desc: `扫描指针 j = ${j} 的判断：拿 slist[${j}] = ${items[j].label} 和当前最小值 slist[${minPoint}] = ${items[minPoint].label} 比一比，看它是不是更小的那个；只有更小才值得更新记录。`,
      });

      if (items[j].value < items[minPoint].value) {
        const previousMin = minPoint;
        minPoint = j;
        push({
          line: 6,
          i,
          j,
          minPoint,
          sortedEnd,
          compareIdx: j,
          desc: `判断成立：${items[j].label} < ${items[previousMin].label}，发现更小的值！动作：把最小值记录指针 minPoint 更新为 ${j}，继续往后找有没有更小的。`,
        });
      }
    }

    if (minPoint !== i) {
      const leftItem = items[i];
      const minItem = items[minPoint];
      [items[i], items[minPoint]] = [items[minPoint], items[i]];
      swaps += 1;
      sortedEnd = i + 1;
      push({
        line: 7,
        i,
        minPoint,
        sortedEnd,
        swapA: i,
        swapB: minPoint,
        desc: `扫描结束，动作：一次性交换 slist[${i}] (${leftItem.label}) 与 slist[${minPoint}] (${minItem.label})。为什么只交换一次：选择排序先记位置、最后才动手，最小值 ${minItem.label} 由此归位到下标 ${i}。`,
      });
    } else {
      sortedEnd = i + 1;
      push({
        line: 7,
        i,
        minPoint,
        sortedEnd,
        desc: `扫描结束，判断：minPoint = i = ${i}，说明 slist[${i}] 本来就是待排序区最小值；动作：不做交换，直接进入下一轮，避免多此一举。`,
      });
    }
  }

  push({
    line: 8,
    sortedEnd: length,
    done: true,
    desc: `排序完成！最终 slist = [${items.map((item) => item.label).join(', ')}]，共进行 ${comparisons} 次有效比较、${swaps} 次交换。回顾：每轮用 minPoint 记录最小值位置，扫完只交换一次，所以交换次数比冒泡排序少得多。`,
  });

  return steps;
}

const SelectSortLab: React.FC = () => {
  const [presetId, setPresetId] = useState(PRESETS[0].id);
  const [items, setItems] = useState<SelectItem[]>(() =>
    makeItems(PRESETS[0].values, PRESETS[0].labels)
  );
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const steps = useMemo(() => generateSteps(items), [items]);
  const s = steps[currentStep] ?? steps[0];

  const applyPreset = useCallback((preset: SelectPreset) => {
    setIsPlaying(false);
    setPresetId(preset.id);
    setItems(makeItems(preset.values, preset.labels));
    setCurrentStep(0);
  }, []);

  const nextStep = useCallback(() => {
    setIsPlaying(false);
    setCurrentStep((prev) => Math.min(prev + 1, steps.length - 1));
  }, [steps.length]);

  const prevStep = useCallback(() => {
    setIsPlaying(false);
    setCurrentStep((prev) => Math.max(prev - 1, 0));
  }, []);

  const resetStep = useCallback(() => {
    setIsPlaying(false);
    setCurrentStep(0);
  }, []);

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
    }, 800);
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

  const stability = useMemo(() => {
    if (presetId !== 'stability') return null;
    const first = s.items.findIndex((item) => item.label === '5₁');
    const second = s.items.findIndex((item) => item.label === '5₂');
    if (first < 0 || second < 0) return null;
    return { first, second, broken: first > second };
  }, [presetId, s.items]);

  const sortedRangeLabel = s.sortedEnd === 0 ? '无' : `0 ~ ${s.sortedEnd - 1}`;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-base font-bold text-[#2C2825]">简单选择排序打擂台实验室</h3>
            <p className="text-sm leading-relaxed text-[#78716C]">
              完全对应课堂 Python 代码 · 每轮先打擂台找 minPoint，最后只交换一次
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                  presetId === preset.id
                    ? 'bg-[#2C2825] text-[#FAF8F5]'
                    : 'border border-[#D8D0C5] bg-white text-[#57534E] hover:bg-[#F3EFE8]'
                }`}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-[#F8F7F4] px-3 py-2">
          <span className="text-sm font-semibold text-[#57534E]">当前数组</span>
          <code className="font-mono text-sm text-[#2C2825]">
            [{s.items.map((item) => item.label).join(', ')}]
          </code>
          <span className="ml-auto rounded-md bg-white px-2 py-0.5 font-mono text-sm text-[#8C837A]">
            length = {s.items.length}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-4 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEAE1] pb-3">
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-md bg-emerald-50 px-2.5 py-1 font-mono text-sm font-semibold text-emerald-800">
                已排序 {sortedRangeLabel}
              </span>
              <span className="rounded-md bg-amber-50 px-2.5 py-1 font-mono text-sm font-semibold text-amber-800">
                i = {s.i === null ? '—' : s.i}
              </span>
              <span className="rounded-md bg-blue-50 px-2.5 py-1 font-mono text-sm font-semibold text-blue-800">
                j = {s.j === null ? '—' : s.j}
              </span>
              <span className="rounded-md bg-rose-50 px-2.5 py-1 font-mono text-sm font-semibold text-rose-700">
                minPoint = {s.minPoint === null ? '—' : s.minPoint}
              </span>
              <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-sm font-semibold text-[#57534E]">
                比较 {s.comparisons} · 交换 {s.swaps}
              </span>
              <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-sm font-semibold text-[#57534E]">
                步骤 {currentStep} / {steps.length - 1}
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
                title="重置到第 0 步"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                重置
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-amber-100 px-2 py-0.5 font-mono text-sm font-bold text-amber-800">i</span>
                  <span className="text-[15px] font-bold text-amber-900">待确定位置</span>
                </div>
                <p className="mt-1 text-[15px] leading-relaxed text-amber-900/90">标记本轮要放最小值的坑位，也是待排序区左边界。</p>
              </div>
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-blue-100 px-2 py-0.5 font-mono text-sm font-bold text-blue-800">j</span>
                  <span className="text-[15px] font-bold text-blue-900">向后扫描游标</span>
                </div>
                <p className="mt-1 text-[15px] leading-relaxed text-blue-900/90">从 i 扫到末尾，逐个比对，寻找更小的候选值。</p>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-rose-100 px-2 py-0.5 font-mono text-sm font-bold text-rose-800">minPoint</span>
                  <span className="text-[15px] font-bold text-rose-900">最小值记录指针</span>
                </div>
                <p className="mt-1 text-[15px] leading-relaxed text-rose-900/90">始终指向本轮扫描到的最小元素，扫描结束才触发一次交换。</p>
              </div>
            </div>
          </div>

          <div className="flex min-h-[64px] items-center rounded-lg border-l-4 border-amber-500 bg-[#F8F7F4] px-4 py-3 text-[15px] leading-relaxed text-[#2C2825]">
            {s.desc}
          </div>

          <div className="flex min-h-[270px] flex-wrap items-end justify-center gap-4 rounded-xl bg-[#F8F7F4] px-4 py-6">
            {s.items.map((item, idx) => {
              const isSorted = idx < s.sortedEnd;
              const isI = idx === s.i;
              const isJ = idx === s.j;
              const isMin = idx === s.minPoint;
              const isCompare = idx === s.compareIdx;
              const isSwap = idx === s.swapA || idx === s.swapB;

              const surfaceClass = isMin
                ? 'border-rose-500 bg-rose-500 text-white shadow-rose-500/30'
                : isSorted
                  ? 'border-emerald-500 bg-emerald-400 text-white shadow-emerald-500/25'
                  : isI
                    ? 'border-amber-500 bg-amber-100 text-amber-900 shadow-amber-500/20'
                    : isJ
                      ? 'border-blue-500 bg-blue-100 text-blue-900 shadow-blue-500/20'
                      : 'border-[#D8D0C5] bg-white text-[#2C2825] shadow-black/5';

              const emphasisClass = isMin
                ? isI
                  ? 'ring-4 ring-amber-300 ring-offset-2 ring-offset-[#F8F7F4]'
                  : 'ring-4 ring-rose-200 ring-offset-2 ring-offset-[#F8F7F4]'
                : isI
                  ? 'ring-4 ring-amber-300 ring-offset-2 ring-offset-[#F8F7F4]'
                  : isJ
                    ? 'ring-4 ring-blue-300 ring-offset-2 ring-offset-[#F8F7F4]'
                    : isCompare
                      ? 'ring-2 ring-slate-300 ring-offset-2 ring-offset-[#F8F7F4]'
                      : '';

              return (
                <div key={item.id} className="flex flex-col items-center gap-1.5">
                  <div className="flex min-h-[24px] flex-wrap items-center justify-center gap-1">
                    {isI && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-sm font-bold text-amber-800">
                        i
                      </span>
                    )}
                    {isJ && (
                      <span className="rounded bg-blue-100 px-1.5 py-0.5 font-mono text-sm font-bold text-blue-800">
                        j
                      </span>
                    )}
                    {isMin && (
                      <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-sm font-bold text-rose-700">
                        min
                      </span>
                    )}
                  </div>

                  <div
                    className={`flex h-16 w-16 items-center justify-center rounded-xl border-2 font-mono text-xl font-bold shadow-md transition-all duration-300 sm:h-[68px] sm:w-[68px] ${surfaceClass} ${emphasisClass} ${
                      isSwap ? '-translate-y-1.5 scale-105' : ''
                    }`}
                  >
                    {item.label}
                  </div>

                  <div className="font-mono text-sm text-slate-500">[{idx}]</div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[15px] text-[#57534E]">
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-3 w-3 rounded-[3px] bg-emerald-400" />
              已排序区 0 ~ i-1
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-3 w-3 rounded-[3px] bg-amber-300" />
              当前基准位 i
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-3 w-3 rounded-[3px] bg-blue-300" />
              扫描指针 j
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-3 w-3 rounded-[3px] bg-rose-500" />
              minPoint 当前最小
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[15px] font-bold text-[#2C2825]">
              <Code2 className="h-4 w-4 text-amber-700" />
              课堂 Python 代码实时高亮追踪
            </div>
            <span className="rounded bg-[#F3EFE8] px-2 py-0.5 font-mono text-sm text-[#57534E]">
              O(n²) · 不稳定
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl bg-[#0F172A] py-3.5 font-mono text-[15px] leading-relaxed text-slate-200">
            {CODE_LINES.map((line, idx) => {
              const lineNum = idx + 1;
              const isActive = lineNum === s.line;
              return (
                <div
                  key={lineNum}
                  className={`flex gap-3 border-l-[3px] px-4 py-0.5 whitespace-pre transition-colors ${
                    isActive ? 'border-sky-400 bg-sky-500/25 text-white' : 'border-transparent'
                  }`}
                >
                  <span className="w-5 shrink-0 select-none text-right text-slate-500">{lineNum}</span>
                  <span>{line}</span>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl bg-[#F8F7F4] p-3 text-[15px] leading-relaxed text-[#57534E]">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#2C2825]">
              <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
              观察要点
            </div>
            课堂代码的 <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">for j in range(i, len(slist))</code>{' '}
            会先执行一次 <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">j = i</code> 的自比较；
            实验室把它单独标出但不计入有效比较，因此有效比较次数恒为 <strong>n(n−1)/2</strong>。
            交换只发生在每轮扫描结束之后。
          </div>

          {presetId === 'stability' && stability && (
            <div
              className={`rounded-xl border p-3 text-[15px] leading-relaxed ${
                stability.broken
                  ? 'border-rose-200 bg-rose-50/70 text-rose-900'
                  : 'border-emerald-200 bg-emerald-50/60 text-emerald-900'
              }`}
            >
              <div className="mb-1 flex items-center gap-1.5 font-semibold">
                <ArrowLeftRight className="h-3.5 w-3.5" />
                稳定性追踪
              </div>
              <p>
                当前 5₁ 在下标 {stability.first}，5₂ 在下标 {stability.second}。
                {stability.broken
                  ? ' 5₁ 已跑到 5₂ 后面，相等元素的相对顺序被交换破坏。'
                  : ' 5₁ 仍在 5₂ 前面。'}
              </p>
              <p className="mt-1">
                首轮交换后 5₁ 会暂时越过 5₂；选择排序的交换不保证稳定性，经典最终反例是{' '}
                <code className="rounded bg-white/70 px-1 py-0.5 font-mono">[5, 5, 2]</code>。
              </p>
            </div>
          )}

          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-[15px] leading-relaxed text-amber-900">
            <div className="mb-1 flex items-center gap-1.5 font-semibold">
              <Gauge className="h-3.5 w-3.5" />
              交换代价优势
            </div>
            每轮最多只交换 1 次，总交换次数不超过 n−1 次；对元素体积大、复制成本高的场景更友好。
          </div>
        </div>
      </div>
    </div>
  );
};

export const SelectSortNote: React.FC = () => {
  return (
    <article className="space-y-10">
      <header className="border-b border-[#E8E2D9] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">
            CH.06 · 排序算法
          </span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">
            数据结构与算法
          </span>
          <span className="text-[#8C837A]">交互式笔记 · 约 7 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          简单选择排序（Simple Selection Sort）
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#645D57]">
          把待排序区当成一座<strong>擂台</strong>：每一轮先找出<strong>最小值的下标 minPoint</strong>，扫描结束后再与待排序区首元素
          <strong>一次性交换</strong>。这种<strong>“先找后换”</strong>的策略让<strong>每轮最多只交换 1 次</strong>，但也埋下了
          <strong>不稳定排序</strong>的隐患。
        </p>
      </header>

      <section className="space-y-6">
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
          <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
            <Target className="h-4 w-4" />
            01 · 核心思想：打擂台找最小，最后一次性交换
          </div>
          <p className="text-[15px] leading-relaxed text-[#4A443F]">
            将序列分为<strong>左侧已排序区</strong>与<strong>右侧待排序区</strong>。每一轮在待排序区中<strong>打擂台</strong>，
            用 <strong>minPoint</strong> 记录<strong>最小值的下标</strong>；遍历结束后，再把{' '}
            <code className="rounded bg-[#EFEAE1] px-1 font-mono text-sm">slist[minPoint]</code> 与待排序区首元素{' '}
            <code className="rounded bg-[#EFEAE1] px-1 font-mono text-sm">slist[i]</code>{' '}
            <strong>一次性交换</strong>。这样，左侧已排序区<strong>每轮稳定增加 1 个元素</strong>。
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-2.5">
              <div className="text-sm font-bold text-amber-800">① 立擂主</div>
              <p className="mt-1 text-sm leading-relaxed text-amber-900">
                <code className="font-mono">minPoint = i</code>，先假设待排序区首元素最小。
              </p>
            </div>
            <div className="rounded-xl border border-blue-200 bg-blue-50/60 px-3 py-2.5">
              <div className="text-sm font-bold text-blue-800">② 全扫描</div>
              <p className="mt-1 text-sm leading-relaxed text-blue-900">
                <code className="font-mono">j</code> 从 <code className="font-mono">i</code> 扫到末尾，遇到更小值就更新{' '}
                <code className="font-mono">minPoint</code>。
              </p>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/60 px-3 py-2.5">
              <div className="text-sm font-bold text-rose-800">③ 一交换</div>
              <p className="mt-1 text-sm leading-relaxed text-rose-900">
                扫描结束才交换 <code className="font-mono">slist[i]</code> 与{' '}
                <code className="font-mono">slist[minPoint]</code>。
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <ArrowLeftRight className="h-4 w-4" />
              02 · 与冒泡排序的核心区别
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              冒泡排序每次比较只要遇到逆序就<strong>立即交换</strong>，一轮可能交换很多次；而简单选择排序
              <strong>每轮最多只交换 1 次</strong>，总交换次数不超过 <strong>n−1 次</strong>。因此它非常适合
              <strong>元素体积大、交换代价高</strong>的场景：比较虽然不少，但真正搬动元素的次数很少。
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-[#F8F7F4] px-3 py-2 text-sm leading-relaxed text-[#57534E]">
                <strong className="text-[#2C2825]">冒泡排序</strong>
                <br />
                逆序就换，交换频繁
              </div>
              <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm leading-relaxed text-emerald-900">
                <strong>选择排序</strong>
                <br />
                先找最小，每轮一换
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Gauge className="h-4 w-4" />
              03 · 复杂度与不稳定性揭秘
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              无论初始序列是否有序，<strong>有效比较次数恒为 n(n−1)/2</strong>，时间复杂度恒为{' '}
              <strong>O(n²)</strong>，空间复杂度为 <strong>O(1)</strong>。它属于
              <strong>不稳定排序</strong>：例如序列{' '}
              <code className="rounded bg-[#EFEAE1] px-1 font-mono text-sm">[5a, 5b, 2]</code>{' '}
              首轮将 <strong>5a</strong> 与 <strong>2</strong> 交换后，<strong>5a 跑到了 5b 后面</strong>。
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="rounded-lg bg-[#F8F7F4] px-2.5 py-2 text-center">
                <div className="text-sm font-semibold text-[#8C837A]">比较</div>
                <div className="font-mono text-base font-bold text-[#2C2825]">n(n−1)/2</div>
              </div>
              <div className="rounded-lg bg-rose-50 px-2.5 py-2 text-center">
                <div className="text-sm font-semibold text-rose-700">时间</div>
                <div className="font-mono text-base font-bold text-rose-900">O(n²)</div>
              </div>
              <div className="rounded-lg bg-blue-50 px-2.5 py-2 text-center">
                <div className="text-sm font-semibold text-blue-700">空间</div>
                <div className="font-mono text-base font-bold text-blue-900">O(1)</div>
              </div>
            </div>
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50/60 px-3 py-2.5 text-[15px] leading-relaxed text-rose-900">
              <strong>不稳定示例：</strong>{' '}
              <code className="rounded bg-white/70 px-1 font-mono text-sm">[5a, 5b, 2]</code> → 首轮交换{' '}
              <code className="rounded bg-white/70 px-1 font-mono text-sm">5a</code> 与{' '}
              <code className="rounded bg-white/70 px-1 font-mono text-sm">2</code> →{' '}
              <code className="rounded bg-white/70 px-1 font-mono text-sm">[2, 5b, 5a]</code>，相等元素的相对顺序被破坏。
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#2C2825]">简单选择排序原理插画</h2>
            <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-sm text-[#645D57]">
              i 立擂 → j 扫描 → minPoint 锁定 → 跨位置交换
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl bg-[#FAF8F5] p-3">
            <svg
              viewBox="0 0 900 480"
              className="mx-auto w-full max-w-[900px] min-w-[760px]"
              role="img"
              aria-label="简单选择排序中 i、j、minPoint 指针与跨位置交换示意图"
            >
              <defs>
                <marker
                  id="select-red-arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#DC2626" />
                </marker>
              </defs>

              <rect x="0" y="0" width="900" height="480" rx="16" fill="#FAF8F5" />

              <text x="30" y="32" fill="#2C2825" fontSize="16" fontWeight="700">
                简单选择排序：打擂台找最小，扫描结束再交换
              </text>
              <text x="30" y="54" fill="#78716C" fontSize="12">
                第 1 轮 i = 0：j 扫描待排序区，minPoint 跟随当前最小值移动。
              </text>

              <text x="30" y="90" fill="#1E40AF" fontSize="13" fontWeight="700">
                扫描阶段 · 待排序区 [0, 5]
              </text>

              <rect x="138" y="102" width="62" height="22" rx="11" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="1.2" />
              <text x="169" y="117" textAnchor="middle" fill="#B45309" fontSize="12" fontWeight="700">
                i = 0
              </text>
              <line x1="169" y1="124" x2="169" y2="130" stroke="#F59E0B" strokeWidth="1.5" />

              <rect x="453" y="102" width="62" height="22" rx="11" fill="#DBEAFE" stroke="#3B82F6" strokeWidth="1.2" />
              <text x="484" y="117" textAnchor="middle" fill="#1D4ED8" fontSize="12" fontWeight="700">
                j = 3
              </text>
              <line x1="484" y1="124" x2="484" y2="130" stroke="#3B82F6" strokeWidth="1.5" />

              {[8, 3, 9, 1, 5, 2].map((value, idx) => {
                const x = 130 + idx * 105;
                const isI = idx === 0;
                const isMin = idx === 3;
                return (
                  <g key={`scan-${idx}`}>
                    <rect
                      x={x}
                      y="130"
                      width="78"
                      height="56"
                      rx="11"
                      fill={isMin ? '#FEE2E2' : isI ? '#FEF3C7' : '#FFFFFF'}
                      stroke={isMin ? '#DC2626' : isI ? '#F59E0B' : '#D8D0C5'}
                      strokeWidth={isMin || isI ? 2.4 : 1.5}
                    />
                    <text
                      x={x + 39}
                      y="164"
                      textAnchor="middle"
                      fill={isMin ? '#991B1B' : isI ? '#92400E' : '#2C2825'}
                      fontSize="18"
                      fontWeight="700"
                      fontFamily="Consolas, monospace"
                    >
                      {value}
                    </text>
                    <text x={x + 39} y="200" textAnchor="middle" fill="#94A3B8" fontSize="11">
                      [{idx}]
                    </text>
                  </g>
                );
              })}

              <path d="M 484 208 L 478 202 L 490 202 Z" fill="#DC2626" />
              <rect x="440" y="210" width="88" height="22" rx="11" fill="#FEE2E2" stroke="#DC2626" strokeWidth="1.2" />
              <text x="484" y="225" textAnchor="middle" fill="#B91C1C" fontSize="12" fontWeight="700">
                minPoint = 3
              </text>

              <text x="30" y="278" fill="#047857" fontSize="13" fontWeight="700">
                扫描结束 · 一次性交换 slist[0] 与 slist[3]
              </text>

              <path
                d="M 523 186 C 720 210, 620 320, 169 330"
                fill="none"
                stroke="#DC2626"
                strokeWidth="2.5"
                strokeDasharray="7 5"
                markerEnd="url(#select-red-arrow)"
              />
              <text x="690" y="210" textAnchor="middle" fill="#B91C1C" fontSize="12" fontWeight="700">
                跨位置交换
              </text>

              {[1, 3, 9, 8, 5, 2].map((value, idx) => {
                const x = 130 + idx * 105;
                const isSorted = idx === 0;
                return (
                  <g key={`after-${idx}`}>
                    <rect
                      x={x}
                      y="326"
                      width="78"
                      height="56"
                      rx="11"
                      fill={isSorted ? '#D1FAE5' : '#FFFFFF'}
                      stroke={isSorted ? '#34D399' : '#D8D0C5'}
                      strokeWidth={isSorted ? 2.4 : 1.5}
                    />
                    <text
                      x={x + 39}
                      y="360"
                      textAnchor="middle"
                      fill={isSorted ? '#065F46' : '#2C2825'}
                      fontSize="18"
                      fontWeight="700"
                      fontFamily="Consolas, monospace"
                    >
                      {value}
                    </text>
                    <text x={x + 39} y="396" textAnchor="middle" fill="#94A3B8" fontSize="11">
                      [{idx}]
                    </text>
                  </g>
                );
              })}

              <line x1="130" y1="404" x2="208" y2="404" stroke="#059669" strokeWidth="2" />
              <line x1="130" y1="398" x2="130" y2="410" stroke="#059669" strokeWidth="2" />
              <line x1="208" y1="398" x2="208" y2="410" stroke="#059669" strokeWidth="2" />
              <text x="169" y="424" textAnchor="middle" fill="#047857" fontSize="12" fontWeight="600">
                已排序区
              </text>

              <line x1="235" y1="404" x2="733" y2="404" stroke="#2563EB" strokeWidth="2" />
              <line x1="235" y1="398" x2="235" y2="410" stroke="#2563EB" strokeWidth="2" />
              <line x1="733" y1="398" x2="733" y2="410" stroke="#2563EB" strokeWidth="2" />
              <text x="484" y="424" textAnchor="middle" fill="#1D4ED8" fontSize="12" fontWeight="600">
                待排序区
              </text>

              <rect x="130" y="444" width="14" height="14" rx="4" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="1.2" />
              <text x="152" y="456" fill="#57534E" fontSize="12">
                当前基准位 i
              </text>
              <rect x="300" y="444" width="14" height="14" rx="4" fill="#DBEAFE" stroke="#3B82F6" strokeWidth="1.2" />
              <text x="322" y="456" fill="#57534E" fontSize="12">
                扫描指针 j
              </text>
              <rect x="470" y="444" width="14" height="14" rx="4" fill="#FEE2E2" stroke="#DC2626" strokeWidth="1.2" />
              <text x="492" y="456" fill="#57534E" fontSize="12">
                minPoint 当前最小
              </text>
              <rect x="660" y="444" width="14" height="14" rx="4" fill="#D1FAE5" stroke="#34D399" strokeWidth="1.2" />
              <text x="682" y="456" fill="#57534E" fontSize="12">
                已排序区
              </text>
            </svg>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-lg font-bold text-[#2C2825]">
              <Code2 className="h-5 w-5 text-amber-700" />
              Python 核心实现与逐行注释
            </h3>
            <span className="rounded-md bg-[#F3EFE8] px-3 py-1 font-mono text-[15px] text-[#645D57]">
              不稳定排序 · 交换次数最少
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
        <SelectSortLab />
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Lightbulb className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">为什么需要这几个指针？</h2>
        </div>
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
          <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">双指针协同口诀</div>
          <p className="text-[15px] leading-relaxed text-[#4A443F]">
            <strong>i 是“占坑位的队长”</strong>：站在本轮该归位的位置不动；<strong>j 是“打擂台的侦察兵”</strong>：一路向后扫描找更小值；
            <strong>minPoint 是“记分牌”</strong>：随时记下当前最小值下标。一句话：<strong>i 守坑、j 找人、minPoint 记名，扫完再换一次</strong>。
          </p>
        </div>
      </section>
    </article>
  );
};
