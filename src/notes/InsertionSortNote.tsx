import React, { useCallback, useEffect, useState } from 'react';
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

type SortMode = 'shift' | 'insert';

const SHIFT_CODE_LINES = [
  'def insertion_sort_shift(slist):',
  '    for i in range(1, len(slist)):',
  '        key = slist[i]',
  '        j = i - 1',
  '        while j >= 0 and slist[j] > key:',
  '            slist[j + 1] = slist[j]',
  '            j -= 1',
  '        slist[j + 1] = key',
  '    return slist',
];

const INSERT_CODE_LINES = [
  'def insertion_sort_insert(slist):',
  '    for i in range(1, len(slist)):',
  '        for j in range(i):',
  '            if slist[i] < slist[j]:',
  '                slist.insert(j, slist.pop(i))',
  '                break',
  '    return slist',
];

const ANNOTATED_PYTHON_CODE = `# 法二：经典移位法（推荐，原地移动，无需列表切片开销）
def insertion_sort_shift(slist):
    # 默认下标 0 已构成长度为 1 的有序区，从下标 1 开始逐个插入
    for i in range(1, len(slist)):
        key = slist[i]        # 1. 取出当前待插入元素放入 key 暂存槽
        j = i - 1             # 2. j 从已排序区最右端开始向左比较

        # 3. 只要左侧元素大于 key，就将其向右挪动 1 格
        while j >= 0 and slist[j] > key:
            slist[j + 1] = slist[j]
            j -= 1            # 比较指针 j 继续左移

        # 4. 循环结束，j + 1 即为 key 最终落位的空位
        slist[j + 1] = key
    return slist


# 法一：Python 列表 insert / pop 插入法（写法简洁，语义直观）
def insertion_sort_insert(slist):
    for i in range(1, len(slist)):
        # 在已排序区 [0, i) 中从左往右寻找第一个比 slist[i] 大的位置
        for j in range(i):
            if slist[i] < slist[j]:
                # 先 pop(i) 弹出，再 insert(j, ...) 插入，中间元素自动右移
                slist.insert(j, slist.pop(i))
                break
    return slist`;

interface SortStep {
  arr: number[];
  line: number;
  sortedEnd: number; // [0 .. sortedEnd] 为已排序区
  i: number | null;
  j: number | null;
  keyVal: number | null; // 移位法：暂存槽中的 key；插入法：null
  holeIdx: number; // 移位法：当前空位 (j + 1)；插入法：-1
  compareIdx: number; // 当前比较的下标 j
  targetIdx: number; // 插入法：待插入元素 i；移位法：-1
  movedIdx: number; // 刚刚发生移动/落位高亮的下标
  desc: string;
  done: boolean;
}

function generateShiftSteps(initialArr: number[]): SortStep[] {
  const arr = [...initialArr];
  const n = arr.length;
  const recorded: SortStep[] = [];

  const pushState = (
    line: number,
    sortedEnd: number,
    i: number | null,
    j: number | null,
    keyVal: number | null,
    holeIdx: number,
    compareIdx: number,
    movedIdx: number,
    desc: string,
    done = false
  ) => {
    recorded.push({
      arr: [...arr],
      line,
      sortedEnd,
      i,
      j,
      keyVal,
      holeIdx,
      compareIdx,
      targetIdx: -1,
      movedIdx,
      desc,
      done,
    });
  };

  pushState(
    1,
    0,
    null,
    null,
    null,
    -1,
    -1,
    -1,
    `初始列表 slist = [${arr.join(', ')}]。目标：把右边的元素逐个插到左边。下标 [0]（${arr[0]}）单独看已经有序，作为起点。`
  );

  for (let i = 1; i < n; i++) {
    const key = arr[i];
    pushState(
      2,
      i - 1,
      i,
      null,
      null,
      -1,
      -1,
      -1,
      `外层循环 i = ${i}：目标是把 slist[${i}] = ${key} 安插进左侧已排序区 [0..${i - 1}]；先记住这个“待插入元素”，再往左找它的位置。`
    );

    let j = i - 1;
    pushState(
      3,
      i - 1,
      i,
      j,
      key,
      i,
      -1,
      -1,
      `动作：执行 key = slist[${i}] (${key})，把它放进暂存槽；原位置 [${i}] 腾出空位，比较指针 j 从 ${j} 开始向左找“比 key 大、该右移”的元素。`
    );

    while (j >= 0 && arr[j] > key) {
      pushState(
        5,
        i - 1,
        i,
        j,
        key,
        j + 1,
        j,
        -1,
        `判断：目标是为 key(${key}) 找位置。slist[${j}] = ${arr[j]} > key，这个元素比待插入的大，挡在前面；动作：把它右移 1 格给 key 让路。`
      );
      arr[j + 1] = arr[j];
      const movedTo = j + 1;
      j -= 1;
      pushState(
        6,
        i - 1,
        i,
        j,
        key,
        j + 1,
        -1,
        movedTo,
        `动作：把 ${arr[movedTo]} 右移填进空位 [${movedTo}]，比较指针 j 左移到 ${j}；新空位是 j + 1 = ${j + 1}，继续拿更左边的元素和 key 比较。`
      );
    }

    if (j >= 0) {
      pushState(
        5,
        i - 1,
        i,
        j,
        key,
        j + 1,
        j,
        -1,
        `判断：slist[${j}] = ${arr[j]} ≤ key(${key})，左边的元素已经不大于待插入值，说明空位 j + 1 = ${j + 1} 就是合适位置；动作：停止左移，准备落位。`
      );
    } else {
      pushState(
        5,
        i - 1,
        i,
        j,
        key,
        0,
        -1,
        -1,
        `判断：j = -1 已经越过左边界，说明已排序区所有元素都比 key(${key}) 大；动作：把 key 插到最前端下标 [0]。`
      );
    }

    arr[j + 1] = key;
    pushState(
      8,
      i,
      i,
      j,
      null,
      -1,
      -1,
      j + 1,
      `动作：执行 slist[${j + 1}] = key(${key})，元素落位；它左边都不大于它、右边都大于它，已排序区扩大至 [0..${i}]。`
    );
  }

  pushState(
    9,
    n - 1,
    null,
    null,
    null,
    -1,
    -1,
    -1,
    `排序完成！最终有序列表：[${arr.join(', ')}]。回顾：每一轮都拿一个元素向左找位置，较大的先右移让路，找到空位就落位。`,
    true
  );

  return recorded;
}

function generateInsertSteps(initialArr: number[]): SortStep[] {
  const arr = [...initialArr];
  const n = arr.length;
  const recorded: SortStep[] = [];

  const pushState = (
    line: number,
    sortedEnd: number,
    i: number | null,
    j: number | null,
    compareIdx: number,
    targetIdx: number,
    movedIdx: number,
    desc: string,
    done = false
  ) => {
    recorded.push({
      arr: [...arr],
      line,
      sortedEnd,
      i,
      j,
      keyVal: null,
      holeIdx: -1,
      compareIdx,
      targetIdx,
      movedIdx,
      desc,
      done,
    });
  };

  pushState(
    1,
    0,
    null,
    null,
    -1,
    -1,
    -1,
    `初始列表 slist = [${arr.join(', ')}]。目标：逐个把右侧元素插进左边有序段；下标 [0]（${arr[0]}）作为初始已排序区。`
  );

  for (let i = 1; i < n; i++) {
    pushState(
      2,
      i - 1,
      i,
      null,
      -1,
      i,
      -1,
      `外层循环 i = ${i}：目标是为 slist[${i}] (${arr[i]}) 在已排序区 [0..${i - 1}] 找插入点；方法是从左往右问“它比我大吗”。`
    );

    let inserted = false;
    for (let j = 0; j < i; j++) {
      pushState(
        4,
        i - 1,
        i,
        j,
        j,
        i,
        -1,
        `从左向右扫描 j = ${j}：判断 slist[${i}] (${arr[i]}) < slist[${j}] (${arr[j]})？若成立，说明第一个比它大的元素出现了，这里就是插入点。`
      );

      if (arr[i] < arr[j]) {
        const val = arr[i];
        arr.splice(i, 1);
        arr.splice(j, 0, val);
        pushState(
          5,
          i,
          i,
          j,
          -1,
          -1,
          j,
          `成立！动作：执行 slist.insert(${j}, slist.pop(${i}))，把 ${val} 从下标 ${i} 取出插到 [${j}]；夹在中间的 [${j}..${i - 1}] 自动右移，给新元素腾出位置。`
        );
        inserted = true;
        break;
      }
    }

    if (!inserted) {
      pushState(
        2,
        i,
        i,
        null,
        -1,
        -1,
        i,
        `判断：slist[${i}] (${arr[i]}) 不比已排序区任何元素小，说明它本来就最大；动作：留在原位，已排序区扩大至 [0..${i}]。`
      );
    }
  }

  pushState(
    7,
    n - 1,
    null,
    null,
    -1,
    -1,
    -1,
    `排序完成！最终有序列表：[${arr.join(', ')}]。回顾：扫描指针 j 负责找第一个更大的元素，找到就插在它前面，找不到就留在队尾。`,
    true
  );

  return recorded;
}

const DEFAULT_ARRAY = [6, 5, 8, 9, 10, 24, 36];

export const InsertionSortSimulator: React.FC = () => {
  const [mode, setMode] = useState<SortMode>('shift');
  const [arrayInput, setArrayInput] = useState(DEFAULT_ARRAY.join(', '));
  const [baseArray, setBaseArray] = useState<number[]>(DEFAULT_ARRAY);
  const [inputError, setInputError] = useState<string | null>(null);
  const [steps, setSteps] = useState<SortStep[]>(() => generateShiftSteps(DEFAULT_ARRAY));
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const s = steps[currentStep] ?? steps[0];
  const codeLines = mode === 'shift' ? SHIFT_CODE_LINES : INSERT_CODE_LINES;

  const rebuildSteps = useCallback((arr: number[], targetMode: SortMode) => {
    setIsPlaying(false);
    setSteps(targetMode === 'shift' ? generateShiftSteps(arr) : generateInsertSteps(arr));
    setCurrentStep(0);
  }, []);

  const handleModeChange = (nextMode: SortMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    rebuildSteps(baseArray, nextMode);
  };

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
    setBaseArray(nums);
    rebuildSteps(nums, mode);
  };

  const randomArray = () => {
    const len = 7;
    const arr = Array.from({ length: len }, () => Math.floor(Math.random() * 40) + 1);
    const formatted = arr.join(', ');
    setArrayInput(formatted);
    applyCustomArray(formatted);
  };

  return (
    <div className="space-y-4">
      {/* 顶部控制栏与模式切换 */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-bold text-[#2C2825]">直接插入排序交互式动画演示</h3>
            <p className="text-sm text-[#78716C]">
              默认作业数组 [6, 5, 8, 9, 10, 24, 36] · 支持法二（经典移位法）与法一（insert/pop 插入法）切换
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
                placeholder="如: 6, 5, 8, 9, 10, 24, 36"
                title="输入逗号分隔的数字"
                className="w-52 rounded-lg border border-[#D8D0C5] bg-white px-3 py-1.5 font-mono text-sm text-[#2C2825] outline-none transition focus:border-amber-600 focus:ring-2 focus:ring-amber-600/15"
              />
              <button
                type="button"
                onClick={() => applyCustomArray()}
                className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-[#F3EFE8]"
              >
                <Check className="h-3.5 w-3.5" />
                应用数组
              </button>
              <button
                type="button"
                onClick={randomArray}
                className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-[#F3EFE8]"
              >
                <Shuffle className="h-3.5 w-3.5" />
                随机生成
              </button>
            </div>
            {inputError && <span className="text-sm text-rose-600">{inputError}</span>}
          </div>
        </div>

        {/* 算法模式切换 Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-t border-[#EFEAE1] pt-3">
          <span className="text-[15px] font-semibold text-[#78716C]">实现方式：</span>
          <button
            type="button"
            onClick={() => handleModeChange('shift')}
            className={`rounded-full px-3.5 py-1 text-sm font-semibold transition ${
              mode === 'shift'
                ? 'bg-[#2C2825] text-[#FAF8F5] shadow-2xs'
                : 'border border-[#D8D0C5] bg-white text-[#57534E] hover:bg-[#F3EFE8]'
            }`}
          >
            法二：经典移位法（key 暂存槽 + while 逐个后移）
          </button>
          <button
            type="button"
            onClick={() => handleModeChange('insert')}
            className={`rounded-full px-3.5 py-1 text-sm font-semibold transition ${
              mode === 'insert'
                ? 'bg-[#2C2825] text-[#FAF8F5] shadow-2xs'
                : 'border border-[#D8D0C5] bg-white text-[#57534E] hover:bg-[#F3EFE8]'
            }`}
          >
            法一：列表 insert/pop 插入法
          </button>
        </div>
      </div>

      {/* 主体两栏 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 左侧可视化区域 */}
        <div className="flex flex-col gap-4 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-7">
          {/* 状态栏与播放控制 */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEAE1] pb-3">
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-md bg-emerald-50 px-2.5 py-1 font-mono text-sm font-semibold text-emerald-800">
                已排序: [0..{s.sortedEnd}]
              </span>
              <span className="rounded-md bg-amber-50 px-2.5 py-1 font-mono text-sm font-semibold text-amber-800">
                i = {s.i === null ? '-' : s.i}
              </span>
              <span className="rounded-md bg-blue-50 px-2.5 py-1 font-mono text-sm font-semibold text-blue-800">
                j = {s.j === null ? '-' : s.j}
              </span>
              <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-sm font-semibold text-[#57534E]">
                步骤: {currentStep} / {steps.length - 1}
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
          </div>

          {/* 步骤解释框 */}
          <div className="flex min-h-[54px] items-center rounded-lg border-l-4 border-emerald-600 bg-[#F8F7F4] px-3.5 py-2.5 text-[15px] leading-relaxed text-[#2C2825]">
            {s.desc}
          </div>

          {/* 法二专属：key 暂存槽 */}
          {mode === 'shift' && (
            <div className="flex items-center justify-between gap-4 rounded-xl border border-dashed border-amber-400 bg-amber-50/75 px-4 py-3">
              <div>
                <div className="text-[15px] font-bold text-amber-800">
                  key 暂存槽（当前待插入元素）
                </div>
                <div className="mt-0.5 text-[15px] leading-relaxed text-amber-700/90">
                  执行 key = slist[i] 时元素暂存此处，原位置腾出空位，等待左侧较大元素右移
                </div>
              </div>
              <div
                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl font-mono transition-all ${
                  s.keyVal !== null
                    ? 'border-2 border-amber-500 bg-amber-500 text-xl font-bold text-white shadow-sm'
                    : 'border-2 border-dashed border-[#CBD5E1] bg-white text-sm font-medium text-[#94A3B8]'
                }`}
              >
                {s.keyVal !== null ? s.keyVal : '空'}
              </div>
            </div>
          )}

          {/* 数组可视化舞台 */}
          <div className="flex min-h-[210px] flex-wrap items-end justify-center gap-3 rounded-xl bg-[#F8F7F4] px-3 py-6">
            {s.arr.map((val, idx) => {
              const isSorted = s.done || idx <= s.sortedEnd;
              const isHole = s.holeIdx === idx;
              const isCompare = s.compareIdx === idx;
              const isTarget = s.targetIdx === idx;
              const isMoved = s.movedIdx === idx;

              let bgColor = '#64748b'; // 未排序区默认石板灰
              if (isSorted) {
                bgColor = '#059669'; // 已排序区绿色
              }
              if (isTarget) {
                bgColor = '#d97706'; // 插入法待插入元素琥珀色
              }

              return (
                <div key={idx} className="flex flex-col items-center gap-1.5">
                  <div className="flex min-h-[22px] items-center gap-1">
                    {s.i === idx && (
                      <span className="rounded bg-blue-100 px-1.5 py-0.5 font-mono text-sm font-bold text-blue-700">
                        i
                      </span>
                    )}
                    {s.j === idx && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-sm font-bold text-amber-800">
                        j
                      </span>
                    )}
                    {isHole && (
                      <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-sm font-bold text-rose-700">
                        j+1 空位
                      </span>
                    )}
                  </div>

                  <div
                    style={{
                      backgroundColor: isHole ? '#ffffff' : bgColor,
                    }}
                    className={`flex h-14 w-14 items-center justify-center rounded-xl font-mono transition-all duration-200 sm:h-[60px] sm:w-[60px] ${
                      isHole
                        ? 'border-2 border-dashed border-rose-500 text-sm font-semibold text-slate-400 shadow-none'
                        : 'text-xl font-bold text-white shadow-md'
                    } ${
                      isCompare
                        ? '-translate-y-2 scale-105 ring-3 ring-amber-400 shadow-amber-500/35'
                        : ''
                    } ${isMoved ? 'scale-105 ring-3 ring-emerald-400' : ''}`}
                  >
                    {isHole ? '空位' : val}
                  </div>

                  <div className="font-mono text-sm text-slate-500">[{idx}]</div>
                  <div className="text-sm text-slate-500">
                    {isSorted ? '已排序' : isTarget ? '待插入' : '未排序'}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 图例说明 */}
          <div className="flex flex-wrap items-center gap-4 text-sm text-[#57534E]">
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-3 w-3 rounded-[3px] bg-emerald-600" />
              已排序区
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-3 w-3 rounded-[3px] bg-amber-600" />
              {mode === 'shift' ? '待插入 key / 比较元素 j' : '待插入元素 slist[i]'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-3 w-3 rounded-[3px] bg-slate-500" />
              未排序区
            </span>
            {mode === 'shift' && (
              <span className="inline-flex items-center gap-1.5">
                <i className="inline-block h-3 w-3 rounded-[3px] border border-dashed border-rose-500 bg-white" />
                腾出的空位 j+1
              </span>
            )}
          </div>
        </div>

        {/* 右侧 Python 代码实时高亮追踪 */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center gap-2 text-[15px] font-bold text-[#2C2825]">
            <Code2 className="h-4 w-4 text-amber-700" />
            {mode === 'shift' ? '法二：经典移位法 Python 实时追踪' : '法一：insert/pop 插入法 Python 实时追踪'}
          </div>

          <div className="overflow-x-auto rounded-xl bg-[#0F172A] py-3.5 font-mono text-[15px] leading-relaxed text-slate-200">
            {codeLines.map((line, idx) => {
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

          <div className="rounded-xl bg-[#F8F7F4] p-3 text-[15px] leading-relaxed text-[#57534E]">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#2C2825]">
              <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
              观察要点
            </div>
            支持键盘 <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">←</code> /{' '}
            <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">→</code>{' '}
            方向键单步控制。注意观察在近似有序的序列（如默认数组后半段的{' '}
            <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">8, 9, 10, 24, 36</code>）上，
            <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">while</code>{' '}
            循环只需比较 1 次便立刻结束，这正是希尔排序最后{' '}
            <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">gap = 1</code>{' '}
            高效的原因。
          </div>
        </div>
      </div>
    </div>
  );
};

export const InsertionSortNote: React.FC = () => {
  return (
    <article className="space-y-10">
      {/* 笔记头部信息 */}
      <header className="border-b border-[#E8E2D9] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">
            CH.02 · 排序算法
          </span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">
            数据结构与算法
          </span>
          <span className="text-[#8C837A]">交互式笔记 · 约 6 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          直接插入排序 (Insertion Sort)
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#645D57]">
          就像整理手中的扑克牌：每次从右侧未排序区摸起一张新牌{' '}
          <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono text-sm">key</code>，
          在左侧已经排好序的牌堆中从后往前比较并腾出空位，直到找到恰当位置插入其中。
        </p>
      </header>

      {/* 上半部分：核心思想与带注释的 Python 代码讲解 */}
      <section className="space-y-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              01 · 核心思想：扑克牌理牌
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              将数组分为“左侧已排序区”与“右侧未排序区”。初始时第 0 个元素自成有序区，随后每轮取出第 i 个元素插入到左侧合适位置，使有序区长度加 1。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              02 · 法一 vs 法二对比
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              法一利用 Python 列表自带的 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-sm">pop/insert</code> 从左扫描插入，代码简短；法二通过 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-sm">key</code> 暂存与从右向左逐个后移，在部分有序时能提前终止比较。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              03 · 稳定性与复杂度
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              平均与最坏时间复杂度为 O(n²)，但在数组<strong>基本有序</strong>时接近 O(n)。因为严格满足 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-sm">slist[j] &gt; key</code> 才右移，相等元素相对位置不变，属于<strong>稳定排序</strong>。
            </p>
          </div>
        </div>

        {/* 带注释的 Python 代码讲解 */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#2C2825]">
              <Code2 className="h-5 w-5 text-amber-700" />
              作业 Python 双实现与逐行注释
            </h2>
            <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-sm text-[#645D57]">
              稳定排序 · 原地 O(1) 空间
            </span>
          </div>
          <pre className="overflow-x-auto rounded-xl bg-[#0F172A] p-4 font-mono text-[15px] leading-relaxed text-slate-200">
            <code>{ANNOTATED_PYTHON_CODE}</code>
          </pre>
        </div>
      </section>

      {/* 下半部分：内嵌互动演示组件 */}
      <section className="space-y-4">
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-lg font-bold text-[#2C2825]">
              <Code2 className="h-5 w-5 text-amber-700" />
              Python 核心实现与逐行注释
            </h3>
            <span className="rounded-md bg-[#F3EFE8] px-3 py-1 font-mono text-[15px] text-[#645D57]">
              稳定排序 · 原地 O(1) 空间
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
        <InsertionSortSimulator />
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Lightbulb className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">为什么需要这两个指针？</h2>
        </div>
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
          <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">双指针协同口诀</div>
          <p className="text-[15px] leading-relaxed text-[#4A443F]">
            <strong>i 是“摸新牌的边界手”</strong>：它稳稳站在未排序区前沿，记住本轮要插入谁；
            <strong>j 是“腾空位的扫描手”</strong>：它代替 i 向左回退，把比 key 大的元素右挪。
            一句话：<strong>i 负责向右推进进度，j 负责向左回溯找坑，key 暂存等待落位</strong>。
          </p>
        </div>
      </section>
    </article>
  );
};
