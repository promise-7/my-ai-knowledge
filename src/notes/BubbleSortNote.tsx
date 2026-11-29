import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  Flag,
  Gauge,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Target,
} from 'lucide-react';

const CODE_LINES = [
  'def bubble_sort(blist):',
  '    endPoint = length = len(blist)',
  '    for i in range(length):',
  '        flag = True',
  '        for j in range(1, endPoint):',
  '            if blist[j - 1] > blist[j]:',
  '                blist[j - 1], blist[j] = blist[j], blist[j - 1]',
  '                endPoint = j',
  '                flag = False',
  '        if flag:',
  '            break',
  '    return blist',
];

const ANNOTATED_PYTHON_CODE = `def bubble_sort(blist):
    length = len(blist)
    # 1. 优化二：记录本轮最后一次交换的位置，下一轮只扫到这里
    endPoint = length

    # 2. 外层控制轮次，最多 n 轮
    for i in range(length):
        # 3. 优化一：提前终止标记，先乐观假设本轮无交换
        flag = True

        # 4. 内层相邻比较，只扫描未排序区 [1, endPoint)
        for j in range(1, endPoint):
            # 5. 逆序则交换，把较大元素往右“冒泡”
            if blist[j - 1] > blist[j]:
                blist[j - 1], blist[j] = blist[j], blist[j - 1]
                endPoint = j      # 更新最后交换位置
                flag = False      # 本轮发生交换，不能提前结束

        # 6. 若整轮无交换，说明已有序，提前 break
        if flag:
            break

    return blist`;

const PRESETS = [
  { id: 'classroom', label: '课堂预设', arr: [6, 5, 8, 9, 10, 24, 36] },
  { id: 'reverse', label: '逆序数组', arr: [36, 24, 10, 9, 8, 6, 5] },
];

interface BubbleStep {
  arr: number[];
  line: number;
  i: number | null;
  j: number | null;
  endPoint: number;
  flag: boolean | null;
  compareA: number;
  compareB: number;
  swapped: boolean;
  sortedFrom: number;
  desc: string;
  done: boolean;
}

function generateSteps(initialArr: number[]): BubbleStep[] {
  const arr = [...initialArr];
  const length = arr.length;
  const steps: BubbleStep[] = [];
  let endPoint = length;

  const push = (partial: Partial<BubbleStep> & { line: number; desc: string }) => {
    steps.push({
      arr: [...arr],
      i: null,
      j: null,
      endPoint,
      flag: null,
      compareA: -1,
      compareB: -1,
      swapped: false,
      sortedFrom: endPoint,
      done: false,
      ...partial,
    });
  };

  push({
    line: 2,
    sortedFrom: length,
    desc: `初始化：endPoint = len(blist) = ${length}，先假设整个数组都是未排序区。目标：每轮把当前未排序区里最大的元素“冒”到最右端。`,
  });

  for (let i = 0; i < length; i += 1) {
    const passStart = endPoint;
    const scanEnd = endPoint;
    push({
      line: 3,
      i,
      sortedFrom: passStart,
      desc: `外层第 ${i + 1} 轮（i = ${i}）：本轮只在 [0, ${scanEnd}) 内两两比较；右边 [${scanEnd}, ${length - 1}] 已经归位，不再动它。`,
    });

    let flag = true;
    push({
      line: 4,
      i,
      flag,
      sortedFrom: passStart,
      desc: 'flag = True：先乐观假设本轮不发生交换；若整轮真的没有交换，就说明已经有序，可以提前收工。',
    });

    for (let j = 1; j < scanEnd; j += 1) {
      push({
        line: 5,
        i,
        j,
        flag,
        compareA: j - 1,
        compareB: j,
        sortedFrom: passStart,
        desc: `内层扫描 j = ${j}：目标是把大的往右推。比较相邻两人 blist[${j - 1}] = ${arr[j - 1]} 与 blist[${j}] = ${arr[j]}，看左边是否比右边大。`,
      });

      if (arr[j - 1] > arr[j]) {
        push({
          line: 6,
          i,
          j,
          flag,
          compareA: j - 1,
          compareB: j,
          sortedFrom: passStart,
          desc: `判断：${arr[j - 1]} > ${arr[j]}，左边更大属于逆序；动作：交换两人，让较大的那个向右冒一格。`,
        });

        [arr[j - 1], arr[j]] = [arr[j], arr[j - 1]];
        push({
          line: 7,
          i,
          j,
          flag,
          compareA: j - 1,
          compareB: j,
          swapped: true,
          sortedFrom: passStart,
          desc: `交换 blist[${j - 1}] 与 blist[${j}]：较大值 ${arr[j]} 向右挪到 [${j}]，较小值 ${arr[j - 1]} 左移，这一对暂时顺序正确。`,
        });

        endPoint = j;
        push({
          line: 8,
          i,
          j,
          flag,
          compareA: j - 1,
          compareB: j,
          swapped: true,
          endPoint,
          sortedFrom: passStart,
          desc: `记录本轮最后一次交换位置 endPoint = j = ${j}（注意：Python 的 range(1, endPoint) 在进入本轮循环时已锁定范围，此处更新的 endPoint 将作为下一轮外层循环的新边界）。${j} 之后本轮没再交换，说明那一段已经排好，下一轮扫描到 ${j} 就可以收住。`,
        });

        flag = false;
        push({
          line: 9,
          i,
          j,
          flag,
          compareA: j - 1,
          compareB: j,
          swapped: true,
          sortedFrom: passStart,
          desc: 'flag = False：本轮确实发生过交换，说明还没完全有序，不能提前结束，得继续下一轮。',
        });
      } else {
        push({
          line: 6,
          i,
          j,
          flag,
          compareA: j - 1,
          compareB: j,
          sortedFrom: passStart,
          desc: `判断：${arr[j - 1]} ≤ ${arr[j]}，左边不大、顺序本来就是对的；动作：不交换，直接看下一对相邻元素。`,
        });
      }
    }

    push({
      line: 10,
      i,
      flag,
      sortedFrom: endPoint,
      desc: `第 ${i + 1} 轮结束，检查 flag = ${flag ? 'True' : 'False'}：它记录了本轮到底有没有交换，用来决定能否提前结束。`,
    });

    if (flag) {
      push({
        line: 11,
        i,
        flag,
        sortedFrom: 0,
        desc: 'flag 仍为 True：整轮一次交换都没有，说明每对相邻元素都已有序；动作：执行 break 提前结束，剩下的轮次全部省掉。',
      });
      break;
    }
  }

  push({
    line: 12,
    sortedFrom: 0,
    done: true,
    desc: `排序完成！最终 blist = [${arr.join(', ')}]。回顾：每轮把最大值冒到右端，flag 负责发现“已经有序”并提前刹车，endPoint 负责缩小下一轮的扫描范围。`,
  });

  return steps;
}

const BubbleSortLab: React.FC = () => {
  const [initialArr, setInitialArr] = useState<number[]>(PRESETS[0].arr);
  const [presetId, setPresetId] = useState('classroom');
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const steps = useMemo(() => generateSteps(initialArr), [initialArr]);
  const s = steps[currentStep] ?? steps[0];

  const applyArray = useCallback((arr: number[], id: string) => {
    setIsPlaying(false);
    setInitialArr(arr);
    setPresetId(id);
    setCurrentStep(0);
  }, []);

  const randomArray = () => {
    const arr = Array.from({ length: 7 }, () => Math.floor(Math.random() * 90) + 10);
    applyArray(arr, 'random');
  };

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

  const togglePlay = () => {
    setIsPlaying((prev) => {
      if (prev) return false;
      if (currentStep >= steps.length - 1) {
        setCurrentStep(0);
      }
      return true;
    });
  };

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
    }, 900);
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

  const maxVal = Math.max(...s.arr, 1);
  const flagLabel = s.flag === null ? '—' : s.flag ? 'True' : 'False';
  const flagClass =
    s.flag === null
      ? 'bg-[#F3EFE8] text-[#78716C]'
      : s.flag
        ? 'bg-emerald-50 text-emerald-800'
        : 'bg-rose-50 text-rose-700';

  return (
    <div className="space-y-4">
      {/* 顶部控制栏 */}
      <div className="rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-base font-bold text-[#2C2825]">双优化冒泡排序单步实验室</h3>
            <p className="text-[15px] leading-relaxed text-[#78716C]">
              完全对应课堂 Python 代码 · flag 提前终止 + endPoint 边界收窄
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {PRESETS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => applyArray(item.arr, item.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                  presetId === item.id
                    ? 'bg-[#2C2825] text-[#FAF8F5]'
                    : 'border border-[#D8D0C5] bg-white text-[#57534E] hover:bg-[#F3EFE8]'
                }`}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={randomArray}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                presetId === 'random'
                  ? 'bg-[#2C2825] text-[#FAF8F5]'
                  : 'border border-[#D8D0C5] bg-white text-[#57534E] hover:bg-[#F3EFE8]'
              }`}
            >
              <Shuffle className="h-3.5 w-3.5" />
              随机数组
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-[#F8F7F4] px-3 py-2">
          <span className="text-sm font-semibold text-[#57534E]">当前数组</span>
          <code className="font-mono text-sm text-[#2C2825]">[{s.arr.join(', ')}]</code>
          <span className="ml-auto rounded-md bg-white px-2 py-0.5 font-mono text-sm text-[#8C837A]">
            length = {s.arr.length}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 左：状态、柱状图与步骤说明 */}
        <div className="flex flex-col gap-4 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEAE1] pb-3">
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-md bg-blue-50 px-2.5 py-1 font-mono text-sm font-semibold text-blue-800">
                i = {s.i === null ? '—' : s.i}
              </span>
              <span className="rounded-md bg-amber-50 px-2.5 py-1 font-mono text-sm font-semibold text-amber-800">
                j = {s.j === null ? '—' : s.j}
              </span>
              <span className="rounded-md bg-emerald-50 px-2.5 py-1 font-mono text-sm font-semibold text-emerald-800">
                下一轮终点：endPoint = {s.endPoint}
              </span>
              <span className="text-[15px] font-medium text-[#78716C]">
                （本轮 range 已锁定，更新仅下一轮生效）
              </span>
              <span className={`rounded-md px-2.5 py-1 font-mono text-sm font-semibold ${flagClass}`}>
                flag = {flagLabel}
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

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-blue-100 px-2 py-0.5 font-mono text-sm font-bold text-blue-800">i</span>
                  <span className="text-[15px] font-bold text-blue-900">外层趟数计数器</span>
                </div>
                <p className="mt-1 text-[15px] leading-relaxed text-blue-900/90">
                  记录已完成的冒泡轮数，标记数组末尾已沉底归位的有序区长度。
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-amber-100 px-2 py-0.5 font-mono text-sm font-bold text-amber-800">j</span>
                  <span className="text-[15px] font-bold text-amber-900">内层相邻比较游标</span>
                </div>
                <p className="mt-1 text-[15px] leading-relaxed text-amber-900/90">
                  从头部向右扫描至 <code className="rounded bg-white/70 px-1 font-mono">endPoint</code>，两两比较{' '}
                  <code className="rounded bg-white/70 px-1 font-mono">arr[j-1]</code> 与{' '}
                  <code className="rounded bg-white/70 px-1 font-mono">arr[j]</code>，把较大值推向右侧。
                </p>
              </div>
            </div>
          </div>

          <div className="flex min-h-[64px] items-center rounded-lg border-l-4 border-amber-500 bg-[#F8F7F4] px-4 py-3 text-[15px] leading-relaxed text-[#2C2825]">
            {s.desc}
          </div>

          {/* 柱状图舞台 */}
          <div className="flex min-h-[240px] items-end justify-center gap-2 overflow-x-auto rounded-xl bg-[#F8F7F4] px-3 py-6">
            {s.arr.map((val, idx) => {
              const isConfirmed = idx >= s.sortedFrom;
              const isCandidate = !isConfirmed && idx >= s.endPoint;
              const isCompare = idx === s.compareA || idx === s.compareB;
              const isSwapped = s.swapped && isCompare;
              const barHeight = 40 + (val / maxVal) * 110;

              const barClass = isSwapped
                ? 'border-rose-500 bg-rose-400 text-white'
                : isCompare
                  ? 'border-amber-500 bg-amber-400 text-amber-950'
                  : isConfirmed
                    ? 'border-emerald-500 bg-emerald-400 text-white'
                    : isCandidate
                      ? 'border-dashed border-emerald-300 bg-emerald-100 text-emerald-800'
                      : 'border-blue-300 bg-blue-200 text-blue-900';

              return (
                <React.Fragment key={idx}>
                  {idx === s.endPoint && s.endPoint < s.arr.length && (
                    <div className="flex h-[170px] flex-col items-center self-end" aria-hidden>
                      <div className="mb-1 whitespace-nowrap rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-[15px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
                        endPoint={s.endPoint}（下一轮止于 [{s.endPoint - 1}]）
                      </div>
                      <div className="w-0 flex-1 border-l-2 border-dashed border-emerald-600" />
                    </div>
                  )}

                  <div className="flex flex-col items-center gap-1.5">
                    <div className="flex min-h-[22px] items-center gap-1">
                      {idx === s.compareA && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-sm font-bold text-amber-800">
                          j-1
                        </span>
                      )}
                      {idx === s.compareB && (
                        <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-sm font-bold text-rose-700">
                          j
                        </span>
                      )}
                    </div>

                    <div
                      style={{ height: `${barHeight}px` }}
                      className={`flex w-11 items-start justify-center rounded-t-lg border-2 pt-1 font-mono text-sm font-bold shadow-sm transition-all duration-300 sm:w-14 ${barClass} ${
                        isCompare ? '-translate-y-1 ring-2 ring-amber-300/70' : ''
                      }`}
                    >
                      {val}
                    </div>

                    <div className="font-mono text-sm text-slate-500">[{idx}]</div>
                  </div>
                </React.Fragment>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[15px] text-[#57534E]">
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-3 w-3 rounded-[3px] bg-blue-200" />
              未排序
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-3 w-3 rounded-[3px] bg-amber-400" />
              当前比较
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-3 w-3 rounded-[3px] bg-rose-400" />
              发生交换
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-3 w-3 rounded-[3px] bg-emerald-400" />
              已确认有序
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-3 w-0 border-l-2 border-dashed border-emerald-600" />
              endPoint 边界
            </span>
          </div>
        </div>

        {/* 右：Python 代码实时高亮 */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[15px] font-bold text-[#2C2825]">
              <Code2 className="h-4 w-4 text-amber-700" />
              课堂 Python 代码实时高亮追踪
            </div>
            <span className="rounded bg-[#F3EFE8] px-2 py-0.5 font-mono text-sm text-[#57534E]">
              O(n²) / O(n)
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
            默认数组第 1 轮只在 j = 1 发生一次交换，endPoint 立即从 7 收缩到 1；第 2 轮 flag 保持
            True，直接 break。切换逆序数组，可以看到 endPoint 每轮只向左移动一格的传统行为。
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-[15px] leading-relaxed text-emerald-900">
            <div className="mb-1 flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="h-3.5 w-3.5" />
              双优化效果
            </div>
            flag 负责“整轮无交换就收工”，endPoint 负责“右侧已排好就跳过”。两者叠加后，最好情况只需
            O(n) 次比较。
          </div>
        </div>
      </div>
    </div>
  );
};

export const BubbleSortNote: React.FC = () => {
  return (
    <article className="space-y-10">
      <header className="border-b border-[#E8E2D9] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">
            CH.05 · 排序算法
          </span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">
            数据结构与算法
          </span>
          <span className="text-[#8C837A]">交互式笔记 · 约 8 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          冒泡排序（Bubble Sort · 双优化版）
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#645D57]">
          通过相邻元素两两比较并逆序交换，每一轮都把当前无序区中的最大元素像气泡一样“浮”到末尾。
          课堂代码用 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono text-sm">flag</code>{' '}
          与 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono text-sm">endPoint</code>{' '}
          两个细节，把最好情况从 O(n²) 优化到 O(n)。
        </p>
      </header>

      <section className="space-y-6">
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
          <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
            <ArrowLeftRight className="h-4 w-4" />
            01 · 核心思想：相邻比较，逆序交换
          </div>
          <p className="text-[15px] leading-relaxed text-[#4A443F]">
            通过<strong>相邻元素两两比较并逆序交换</strong>，每一轮都将当前无序区中的最大元素像气泡一样
            “浮”到末尾。第 <strong>i</strong> 轮结束后，数组末尾的 <strong>i + 1</strong> 个元素已经
            归位，下一轮只需要关注更短的前缀区间。
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Flag className="h-4 w-4" />
              02 · 优化一：flag 提前终止标志
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              每轮开始设 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-sm">flag = True</code>，
              只要发生交换就置为 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-sm">False</code>；
              若整轮遍历完 <strong>flag 仍为 True</strong>，说明序列<strong>已经完全有序</strong>，直接{' '}
              <code className="rounded bg-[#EFEAE1] px-1 font-mono text-sm">break</code> 提前结束，
              使最好时间复杂度达到 <strong>O(n)</strong>。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Target className="h-4 w-4" />
              03 · 优化二：endPoint 边界快速收窄
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              用 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-sm">endPoint = j</code>{' '}
              记录本轮<strong>最后一次发生交换的位置</strong>，下一轮只需扫描到{' '}
              <code className="rounded bg-[#EFEAE1] px-1 font-mono text-sm">endPoint</code> 即可。
              因为 <strong>endPoint 之后的元素本轮未发生任何交换</strong>，说明已经彻底排好序，
              比传统每轮只减 1 更高效。
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
          <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
            <Gauge className="h-4 w-4" />
            04 · 复杂度与稳定性
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-[#F8F7F4] px-3 py-2.5">
              <div className="text-sm font-semibold text-[#8C837A]">平均 / 最坏</div>
              <div className="mt-0.5 font-mono text-lg font-bold text-[#2C2825]">O(n²)</div>
            </div>
            <div className="rounded-xl bg-emerald-50 px-3 py-2.5">
              <div className="text-sm font-semibold text-emerald-700">最好</div>
              <div className="mt-0.5 font-mono text-lg font-bold text-emerald-900">O(n)</div>
            </div>
            <div className="rounded-xl bg-[#F8F7F4] px-3 py-2.5">
              <div className="text-sm font-semibold text-[#8C837A]">空间</div>
              <div className="mt-0.5 font-mono text-lg font-bold text-[#2C2825]">O(1)</div>
            </div>
            <div className="rounded-xl bg-blue-50 px-3 py-2.5">
              <div className="text-sm font-semibold text-blue-700">稳定性</div>
              <div className="mt-0.5 text-lg font-bold text-blue-900">稳定排序</div>
            </div>
          </div>
          <p className="mt-3 text-[15px] leading-relaxed text-[#4A443F]">
            冒泡排序只在<strong>严格逆序</strong>时交换，相等元素不会互换位置，因此属于
            <strong>稳定排序</strong>；排序过程只使用常数级额外变量，空间复杂度为{' '}
            <strong>O(1)</strong>。
          </p>
        </div>

        {/* SVG 原理插画 */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#2C2825]">双优化冒泡排序原理插画</h2>
            <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-sm text-[#645D57]">
              相邻比较 → 逆序交换 → endPoint 收缩
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl bg-[#FAF8F5] p-3">
            <svg
              viewBox="0 0 900 380"
              className="mx-auto w-full max-w-[900px] min-w-[760px]"
              role="img"
              aria-label="冒泡排序相邻比较交换与 endPoint 边界收缩示意图"
            >
              <defs>
                <marker
                  id="bubble-arrow-green"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#059669" />
                </marker>
              </defs>

              <rect x="0" y="0" width="900" height="380" rx="16" fill="#FAF8F5" />

              <text x="30" y="34" fill="#2C2825" fontSize="15" fontWeight="700">
                双优化冒泡排序：相邻比较 + endPoint 边界收窄
              </text>
              <text x="30" y="56" fill="#78716C" fontSize="12">
                每一轮把无序区最大值像气泡一样浮到末尾；flag 检测整轮无交换时提前终止。
              </text>

              <text x="30" y="96" fill="#1E40AF" fontSize="12.5" fontWeight="700">
                第 1 轮 · 相邻两两比较
              </text>

              <rect x="205" y="68" width="90" height="22" rx="11" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="1.2" />
              <text x="250" y="83" textAnchor="middle" fill="#B45309" fontSize="11.5" fontWeight="700">
                6 &gt; 5，交换
              </text>

              {[6, 5, 8, 9, 10, 24, 36].map((val, idx) => {
                const x = 175 + idx * 80;
                const highlight = idx < 2;
                return (
                  <g key={`before-${idx}`}>
                    <rect
                      x={x}
                      y="112"
                      width="70"
                      height="52"
                      rx="10"
                      fill={highlight ? '#FEF3C7' : '#FFFFFF'}
                      stroke={highlight ? '#F59E0B' : '#D8D0C5'}
                      strokeWidth={highlight ? 2.4 : 1.5}
                    />
                    <text
                      x={x + 35}
                      y="145"
                      textAnchor="middle"
                      fill={highlight ? '#92400E' : '#2C2825'}
                      fontSize="16"
                      fontWeight="700"
                      fontFamily="Consolas, monospace"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {[330, 410, 490, 570, 650].map((x) => (
                <text key={`cmp-${x}`} x={x} y="145" textAnchor="middle" fill="#A8A29A" fontSize="12">
                  ⇄
                </text>
              ))}

              <text x="450" y="186" textAnchor="middle" fill="#78716C" fontSize="12">
                相邻比较 → 逆序则交换，较大值持续向右移动
              </text>

              <text x="30" y="216" fill="#047857" fontSize="12.5" fontWeight="700">
                第 1 轮结束 · endPoint 一次性大幅收窄
              </text>

              <rect x="200" y="222" width="100" height="20" rx="10" fill="#D1FAE5" stroke="#34D399" strokeWidth="1.2" />
              <text x="250" y="236" textAnchor="middle" fill="#047857" fontSize="11.5" fontWeight="700">
                endPoint = 1
              </text>

              {[5, 6, 8, 9, 10, 24, 36].map((val, idx) => {
                const x = 175 + idx * 80;
                const sorted = idx >= 1;
                return (
                  <g key={`after-${idx}`}>
                    <rect
                      x={x}
                      y="252"
                      width="70"
                      height="52"
                      rx="10"
                      fill={sorted ? '#D1FAE5' : '#FFFFFF'}
                      stroke={sorted ? '#34D399' : '#D8D0C5'}
                      strokeWidth={sorted ? 2 : 1.5}
                    />
                    <text
                      x={x + 35}
                      y="285"
                      textAnchor="middle"
                      fill={sorted ? '#065F46' : '#2C2825'}
                      fontSize="16"
                      fontWeight="700"
                      fontFamily="Consolas, monospace"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              <line
                x1="250"
                y1="234"
                x2="250"
                y2="306"
                stroke="#059669"
                strokeWidth="2.5"
                strokeDasharray="6 5"
              />

              <text x="500" y="244" textAnchor="middle" fill="#047857" fontSize="11.5">
                已确认有序区（下一轮不再扫描）
              </text>

              <line
                x1="725"
                y1="326"
                x2="265"
                y2="326"
                stroke="#059669"
                strokeWidth="2"
                strokeDasharray="7 5"
                markerEnd="url(#bubble-arrow-green)"
              />
              <text x="495" y="348" textAnchor="middle" fill="#047857" fontSize="12" fontWeight="600">
                endPoint 从 7 → 1，一次性跳过右侧 5 个已排序元素
              </text>

              <rect x="30" y="310" width="200" height="52" rx="12" fill="#FEF3C7" stroke="#FCD34D" strokeWidth="1.2" />
              <text x="42" y="330" fill="#92400E" fontSize="12" fontWeight="700">
                flag = False
              </text>
              <text x="42" y="349" fill="#B45309" fontSize="11.5">
                下一轮无交换 → flag = True → break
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
              稳定排序 · 双优化 O(n)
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
        <BubbleSortLab />
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Lightbulb className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">为什么需要这两个指针？</h2>
        </div>
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
          <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">双指针协同口诀</div>
          <p className="text-[15px] leading-relaxed text-[#4A443F]">
            <strong>i 管“轮次与边界”</strong>：它记录已经冒泡沉底的轮数，告诉我们右侧有序区扩到哪里；
            <strong>j 管“相邻比较”</strong>：它在本轮未排序区里一路向右，两两比对、逆序就换。
            一句话：<strong>i 决定扫多远，j 负责把大泡泡一步步推到右边</strong>。
          </p>
        </div>
      </section>
    </article>
  );
};
