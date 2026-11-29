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

const ANNOTATED_PYTHON_CODE = `# 快速排序（挖坑填数法）：partition 分区 + quick_sort 递归主函数
# 1. 递归终止条件：区间长度 <= 1 时天然有序，直接返回
def quick_sort(qlist, start, end):
    if start >= end:
        return

    # 2. 取出基准值 pivot，挖出第一个空坑（start 位置）
    pivot = qlist[start]
    left, right = start, end

    while left < right:
        # 3. 右哨兵从右往左找比 pivot 小的数，填入左侧空坑
        while left < right and qlist[right] >= pivot:
            right -= 1
        qlist[left] = qlist[right]   # 小数填左坑，right 处形成新空坑

        # 4. 左哨兵从左往右找比 pivot 大的数，填入右侧空坑
        while left < right and qlist[left] < pivot:
            left += 1
        qlist[right] = qlist[left]   # 大数填右坑，left 处形成新空坑

    # 5. 左右碰头，基准值填入最终空坑，并分治递归左右子区间
    qlist[left] = pivot              # pivot 归位
    mid = left
    quick_sort(qlist, start, mid - 1)  # 递归左子区间
    quick_sort(qlist, mid + 1, end)    # 递归右子区间`;

interface CallFrame {
  depth: number;
  start: number;
  end: number;
}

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
  desc: StepDesc;
  done: boolean;
  scope: string;
  callStack: CallFrame[];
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

type ExplainTone = 'goal' | 'judge' | 'action' | 'found' | 'note';
type ExplainPart = { label: string; text: React.ReactNode; tone?: ExplainTone };
type StepDesc = string | ExplainPart[];

const TONE_CLASS: Record<ExplainTone, string> = {
  goal: 'text-amber-800',
  judge: 'text-blue-700',
  action: 'text-emerald-700',
  found: 'text-rose-700',
  note: 'text-[#57534E]',
};

const StepExplain: React.FC<{ desc: StepDesc }> = ({ desc }) => {
  if (typeof desc === 'string') return <span>{desc}</span>;
  return (
    <span className="block space-y-1">
      {desc.map((part, idx) => (
        <span key={idx} className="block">
          <strong className={TONE_CLASS[part.tone ?? 'goal']}>{part.label}</strong>
          {part.text}
        </span>
      ))}
    </span>
  );
};

function buildHoleSteps(initial: number[]): BuildResult {
  const arr = [...initial];
  const locked = new Array<boolean>(arr.length).fill(false);
  const steps: QuickStep[] = [];
  let comparisons = 0;
  let maxDepth = 1;
  const callStack: CallFrame[] = [];

  const push = (frame: Frame, line: number, desc: StepDesc, extra: Partial<QuickStep> = {}) => {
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
      callStack: callStack.map((f) => ({ ...f })),
      ...extra,
    });
  };

  const sort = (start: number, end: number, depth: number, scope: string) => {
    callStack.push({ depth, start, end });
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
      `[${scope}] 边界检查：当前区间 start = ${start}、end = ${end}，${start >= end ? '区间长度 ≤ 1，只剩 0 或 1 个元素，天然有序，不用再分区' : '区间至少 2 个元素，可以开始分区'}。`
    );
    if (start >= end) {
      push(baseFrame, 3, `[${scope}] 递归触底：区间长度 ≤ 1，直接返回；这是递归出口，防止无限调用。`);
      callStack.pop();
      return;
    }

    maxDepth = Math.max(maxDepth, depth);
    const pivot = arr[start];
    const frame: Frame = { ...baseFrame, pivot };
    push(frame, 4, [
      {
        label: '挖坑初始化：',
        tone: 'goal',
        text: (
          <>
            先把基准值 <strong className="text-amber-900">pivot = {pivot}</strong> 取出暂存，下标{' '}
            <strong className="text-blue-700">left = {start}</strong> 处腾出一个
            <strong className="text-rose-700">空坑</strong>。
          </>
        ),
      },
      {
        label: '接下来：',
        tone: 'action',
        text: (
          <>
            右哨兵 <strong className="text-rose-700">right</strong> 从右往左出发，专门负责找一个
            <strong className="text-blue-700">比 pivot 小的数</strong>来填这个坑。
          </>
        ),
      },
    ]);

    let left = start;
    let right = end;
    let hole = start;
    const active = (): Frame => ({ ...frame, left, right, hole });
    push(active(), 5, [
      {
        label: '双指针就位：',
        tone: 'goal',
        text: (
          <>
            left = {start}（蓝色，从左向右找大数），right = {end}（红色，从右向左找小数）；当前空坑在下标{' '}
            <strong className="text-rose-700">{hole}</strong>。
          </>
        ),
      },
      {
        label: '分工：',
        tone: 'found',
        text: '谁先找到符合条件的数，谁就把它挖出来填进对方的坑，坑位像接力棒一样左右交替转移。',
      },
    ]);

    while (left < right) {
      push(active(), 6, `left(${left}) < right(${right})，两个哨兵还没碰头，开始本轮“右找小、左找大”的交替填坑。`);

      while (left < right) {
        comparisons += 1;
        const value = arr[right];
        const stays = value >= pivot;
        const fromRightBefore = right;
        push(
          active(),
          7,
          stays
            ? [
                {
                  label: '目标：',
                  tone: 'goal',
                  text: `为左侧下标 ${left} 处的空坑寻找比 pivot(${pivot}) 小的数。`,
                },
                {
                  label: '判断：',
                  tone: 'judge',
                  text: (
                    <>
                      当前 <code className="rounded bg-white/70 px-1 font-mono">qlist[right] = {value} ≥ pivot({pivot})</code>
                      ，属于大数阵营，本来就该留在右边，不符合填坑条件。
                    </>
                  ),
                },
                {
                  label: '动作：',
                  tone: 'action',
                  text: (
                    <>
                      执行 <code className="rounded bg-white/70 px-1 font-mono">right -= 1</code>（下标 {fromRightBefore} →{' '}
                      {fromRightBefore - 1}），继续向左搜寻。
                    </>
                  ),
                },
              ]
            : [
                {
                  label: '目标：',
                  tone: 'goal',
                  text: `为左侧下标 ${left} 处的空坑寻找比 pivot(${pivot}) 小的数。`,
                },
                {
                  label: '判断：',
                  tone: 'judge',
                  text: (
                    <>
                      当前 <code className="rounded bg-white/70 px-1 font-mono">qlist[right] = {value} &lt; pivot({pivot})</code>
                      ，找到目标，停止左移，准备填坑。
                    </>
                  ),
                },
                {
                  label: '动作：',
                  tone: 'action',
                  text: '把找到的小数挖出来，填入左侧空坑（下一步执行赋值）。',
                },
              ],
          { candidate: right, scanSide: 'right' }
        );
        if (stays) {
          right -= 1;
        } else {
          break;
        }
      }

      const fillLeft = left;
      const fromRight = right;
      const sameLeft = fillLeft === fromRight;
      const rightValue = arr[fromRight];
      arr[fillLeft] = arr[fromRight];
      hole = fromRight;
      push(
        active(),
        9,
        sameLeft
          ? [
              {
                label: '左右碰头：',
                tone: 'found',
                text: `right 一路左移后与 left 在下标 ${fillLeft} 相遇，本轮没有数需要跨坑搬运。`,
              },
              {
                label: '空坑位置：',
                tone: 'note',
                text: `坑位仍留在下标 ${fillLeft}，等待最后一步把 pivot 填进来。`,
              },
            ]
          : [
              {
                label: '发现目标：',
                tone: 'found',
                text: (
                  <>
                    qlist[right] = <strong>{rightValue}</strong> &lt; pivot({pivot})，找到了该去左边的小数！
                  </>
                ),
              },
              {
                label: '填坑动作：',
                tone: 'action',
                text: (
                  <>
                    执行 <code className="rounded bg-white/70 px-1 font-mono">qlist[left] = qlist[right]</code>，把{' '}
                    <strong>{rightValue}</strong> 挖出来填进左侧 left = {fillLeft} 空坑。
                  </>
                ),
              },
              {
                label: '新坑位置：',
                tone: 'found',
                text: (
                  <>
                    原本 right = {fromRight} 的位置变成了<strong className="text-rose-700">新的空坑</strong>；接下来轮到左哨兵 left
                    从左往右找<strong className="text-blue-700">比 pivot 大的数</strong>来填新坑。
                  </>
                ),
              },
            ],
        { movedIdx: fillLeft }
      );

      while (left < right) {
        comparisons += 1;
        const value = arr[left];
        const moves = value < pivot;
        const fromLeftBefore = left;
        push(
          active(),
          10,
          moves
            ? [
                {
                  label: '目标：',
                  tone: 'goal',
                  text: `为右侧下标 ${right} 处的空坑寻找比 pivot(${pivot}) 大的数。`,
                },
                {
                  label: '判断：',
                  tone: 'judge',
                  text: (
                    <>
                      当前 <code className="rounded bg-white/70 px-1 font-mono">qlist[left] = {value} &lt; pivot({pivot})</code>
                      ，属于小数阵营，本来就该留在左边，不符合填坑条件。
                    </>
                  ),
                },
                {
                  label: '动作：',
                  tone: 'action',
                  text: (
                    <>
                      执行 <code className="rounded bg-white/70 px-1 font-mono">left += 1</code>（下标 {fromLeftBefore} →{' '}
                      {fromLeftBefore + 1}），继续向右搜寻。
                    </>
                  ),
                },
              ]
            : [
                {
                  label: '目标：',
                  tone: 'goal',
                  text: `为右侧下标 ${right} 处的空坑寻找比 pivot(${pivot}) 大的数。`,
                },
                {
                  label: '判断：',
                  tone: 'judge',
                  text: (
                    <>
                      当前 <code className="rounded bg-white/70 px-1 font-mono">qlist[left] = {value} ≥ pivot({pivot})</code>
                      ，找到目标，停止右移，准备填坑。
                    </>
                  ),
                },
                {
                  label: '动作：',
                  tone: 'action',
                  text: '把找到的大数挖出来，填入右侧空坑（下一步执行赋值）。',
                },
              ],
          { candidate: left, scanSide: 'left' }
        );
        if (moves) {
          left += 1;
        } else {
          break;
        }
      }

      const fillRight = right;
      const fromLeft = left;
      const sameRight = fillRight === fromLeft;
      const leftValue = arr[fromLeft];
      arr[fillRight] = arr[fromLeft];
      hole = fromLeft;
      push(
        active(),
        12,
        sameRight
          ? [
              {
                label: '左右碰头：',
                tone: 'found',
                text: `left 一路右移后与 right 在下标 ${fillRight} 相遇，本轮没有数需要跨坑搬运。`,
              },
              {
                label: '空坑位置：',
                tone: 'found',
                text: `坑位仍留在下标 ${fillRight}，等待最后一步把 pivot 填进来。`,
              },
            ]
          : [
              {
                label: '发现目标：',
                tone: 'found',
                text: (
                  <>
                    qlist[left] = <strong>{leftValue}</strong> ≥ pivot({pivot})，找到了该去右边的大数！
                  </>
                ),
              },
              {
                label: '填坑动作：',
                tone: 'action',
                text: (
                  <>
                    执行 <code className="rounded bg-white/70 px-1 font-mono">qlist[right] = qlist[left]</code>，把{' '}
                    <strong>{leftValue}</strong> 挖出来填进右侧 right = {fillRight} 空坑。
                  </>
                ),
              },
              {
                label: '新坑位置：',
                tone: 'found',
                text: (
                  <>
                    原本 left = {fromLeft} 的位置变成了<strong className="text-rose-700">新的空坑</strong>；轮到右哨兵 right
                    从右往左继续找小数来填它。
                  </>
                ),
              },
            ],
        { movedIdx: fillRight }
      );
    }

    arr[left] = pivot;
    locked[left] = true;
    hole = -1;
    const settled = { hole: -1, pivot: null as number | null };
    push(
      active(),
      13,
      [
        {
          label: '基准归位：',
          tone: 'found',
          text: `左右哨兵在下标 ${left} 处正式碰头，所有比 pivot 小的数都已归位到左边，比 pivot 大的都在右边。`,
        },
        {
          label: '最后填坑：',
          tone: 'action',
          text: `将暂存的 pivot = ${pivot} 填入下标 ${left} 这个最后的空坑，本轮分区彻底完成！`,
        },
        {
          label: '归位结果：',
          tone: 'found',
          text: `pivot 在最终位置永久锁定；左子区间 [${start}, ${left - 1}] 继续排小数，右子区间 [${left + 1}, ${end}] 继续排大数。`,
        },
      ],
      { movedIdx: left, ...settled }
    );
    push(active(), 14, `本轮 [${start}, ${end}] 分区完成，pivot=${pivot} 已归位到下标 ${left}。即将调用 quick_sort(qlist, start=${start}, end=${left - 1}) 进入左子区间递归。`, settled);
    sort(start, left - 1, depth + 1, `左子区间 [${start}, ${left - 1}]`);
    push(active(), 15, `左子区间处理完毕。即将调用 quick_sort(qlist, start=${left + 1}, end=${end}) 进入右子区间递归。`, settled);
    sort(left + 1, end, depth + 1, `右子区间 [${left + 1}, ${end}]`);
    callStack.pop();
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
    desc: `排序完成！qlist = [${arr.join(', ')}]，共比较 ${comparisons} 次，最大分区递归深度 ${maxDepth} 层。每个区间都经历了“挖坑 → 找数 → 填坑 → 基准归位”的循环。`,
    done: true,
    scope: '全部完成',
    callStack: [],
  });

  return { steps, stats: { comparisons, maxDepth, stepCount: steps.length } };
}

function buildComprehensionSteps(initial: number[]): BuildResult {
  const steps: QuickStep[] = [];
  let comparisons = 0;
  let maxDepth = 1;
  const callStack: CallFrame[] = [];

  const push = (
    arr: number[],
    locked: boolean[],
    frame: Frame,
    line: number,
    desc: StepDesc,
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
      callStack: callStack.map((f) => ({ ...f })),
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
    callStack.push({ depth, start, end });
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
      `[${scope}] 边界检查：当前区间 start = ${start}、end = ${end}，${start >= end ? '长度 ≤ 1，天然有序，直接返回' : '长度 ≥ 2，开始切片分治'}。`
    );
    if (start >= end) {
      push(qlist, lockedIn, baseFrame, 5, `[${scope}] 递归触底：区间长度 ≤ 1，返回 qlist = [${qlist.join(', ')}]。`);
      callStack.pop();
      return [...qlist];
    }

    maxDepth = Math.max(maxDepth, depth);
    const pivot = qlist[start];
    const frame: Frame = { ...baseFrame, pivot };
    push(qlist, lockedIn, frame, 6, [
      { label: '定基准：', tone: 'goal', text: `pivot = qlist[start] = qlist[${start}] = ${pivot}，拿它当本轮的分界线。` },
      {
        label: '目标：',
        tone: 'action',
        text: '把剩余元素分成两拨：比 pivot 小的放左边，大于等于 pivot 的放右边，pivot 的位置随后就固定了。',
      },
    ]);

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
        [
          { label: '目标：', tone: 'goal', text: `为 left 切片收集比 pivot(${pivot}) 小的元素。` },
          {
            label: '判断：',
            tone: 'judge',
            text: `x = qlist[${i}] = ${value}，${keep ? '<' : '≥'} pivot(${pivot})，${keep ? '符合左边条件' : '不符合左边条件'}。`,
          },
          {
            label: '动作：',
            tone: 'action',
            text: keep
              ? `放进 left 切片，当前 left = [${leftVals.join(', ')}]。`
              : '留给 right 切片，left 切片保持不变。',
          },
        ],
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
        [
          { label: '目标：', tone: 'goal', text: `为 right 切片收集大于等于 pivot(${pivot}) 的元素。` },
          {
            label: '判断：',
            tone: 'judge',
            text: `x = qlist[${i}] = ${value}，${keep ? '≥' : '<'} pivot(${pivot})，${keep ? '符合右边条件' : '不符合右边条件'}。`,
          },
          {
            label: '动作：',
            tone: 'action',
            text: keep
              ? `放进 right 切片，当前 right = [${rightVals.join(', ')}]。`
              : '已经进过 left 切片，right 切片保持不变。',
          },
        ],
        { candidate: i, scanSide: 'right', leftVals: [...leftVals], rightVals: [...rightVals] }
      );
    }

    push(
      qlist,
      lockedIn,
      frame,
      9,
      [
        {
          label: '切片就绪：',
          tone: 'found',
          text: `left = [${leftVals.join(', ')}]，pivot = ${pivot}，right = [${rightVals.join(', ')}]。`,
        },
        {
          label: '为什么要这样分：',
          tone: 'note',
          text: '左边全比 pivot 小、右边全比 pivot 大，pivot 的最终位置已经确定；只要把两段各自排好再拼回来即可。',
        },
      ],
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
    push(qlist, lockedIn, frame, 9, `left 切片已排好：[${sortedLeft.join(', ')}]；接着用同样方法递归 right 切片。`, {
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
      [
        {
          label: '拼接动作：',
          tone: 'action',
          text: `qlist[${start}:${end + 1}] = [${sortedLeft.join(', ')}] + [${pivot}] + [${sortedRight.join(', ')}]。`,
        },
        {
          label: '归位结果：',
          tone: 'found',
          text: `pivot 落在下标 ${pivotIndex} 并锁定：左边都更小、右边都更大，本层分治完成。`,
        },
      ],
      { leftVals: sortedLeft, rightVals: sortedRight, movedIdx: pivotIndex }
    );
    push(merged, mergedLocked, frame, 10, `本层返回 qlist = [${merged.join(', ')}]。`, {
      leftVals: sortedLeft,
      rightVals: sortedRight,
    });
    callStack.pop();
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
  push(root, rootLocked, rootFrame, 2, '未传 end 参数，先进入 if end is None 分支，把扫描终点算出来。');
  push(root, rootLocked, rootFrame, 3, `end = len(qlist) - 1 = ${root.length - 1}，此后本轮只在 [0, ${root.length - 1}] 区间内分治。`);
  const result = recurse(root, 0, root.length - 1, 1, '根调用', rootLocked);
  push(
    result,
    new Array<boolean>(result.length).fill(true),
    rootFrame,
    10,
    `排序完成！qlist = [${result.join(', ')}]，共比较 ${comparisons} 次，最大递归深度 ${maxDepth} 层。每一层都先用 pivot 分成两拨，再对两拨递归重复。`,
    { done: true, callStack: [] }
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

          <div className="rounded-xl border border-[#E6DFD3] bg-[#FBF8F2] px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-1.5 text-[15px] leading-relaxed text-[#57534E]">
              <span className="font-bold text-[#5F6F65]">调用栈：</span>
              {s.callStack.length === 0 ? (
                <span className="font-medium text-[#78716C]">当前无活动递归（已完成）</span>
              ) : (
                s.callStack.map((frame, idx) => {
                  const active = idx === s.callStack.length - 1;
                  return (
                    <React.Fragment key={`${frame.depth}-${frame.start}-${frame.end}-${idx}`}>
                      {idx > 0 && <span className="text-[#A89F94]">➔</span>}
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono font-semibold ${
                          active
                            ? 'bg-[#EAF3EC] text-[#3F5F4A] ring-1 ring-[#B8D0C1]'
                            : 'bg-[#F3EFE8] text-[#6B645C]'
                        }`}
                      >
                        第{frame.depth}层 [{frame.start}, {frame.end}]
                      </span>
                    </React.Fragment>
                  );
                })
              )}
            </div>
            <div className="mt-1.5 text-[15px] leading-relaxed text-[#645D57]">
              <span className="font-semibold text-[#5F6F65]">当前施工区：</span>
              <span className="font-mono font-semibold text-[#3F3A36]">start = {s.start}, end = {s.end}</span>
              {s.callStack.length > 0 && (
                <span className="ml-2 text-[#78716C]">（只处理该围栏内元素，围栏外暂时冻结）</span>
              )}
            </div>
          </div>

          <div className="flex min-h-[76px] items-start rounded-lg border-l-4 border-blue-600 bg-[#F8F7F4] px-3.5 py-3 text-[15px] leading-relaxed text-[#2C2825]">
            <StepExplain desc={s.desc} />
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

          <div className="flex min-h-[230px] flex-wrap items-end justify-center gap-3 overflow-x-auto rounded-xl bg-[#F8F7F4] px-3 py-5">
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
              const isStart = idx === s.start;
              const isEnd = idx === s.end;
              const boundaryLabel = isStart && isEnd ? 'start=end' : isStart ? 'start' : isEnd ? 'end' : null;
              const dimmed = outOfRange && !isLocked;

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
                    : outOfRange
                      ? 'border border-[#DDD6CB] text-xl font-bold text-[#8C837A] shadow-none'
                      : 'border border-[#D8D0C5] text-xl font-bold text-[#2C2825] shadow-sm';

              return (
                <div
                  key={idx}
                  className={`flex flex-col items-center gap-1.5 transition-all duration-200 ${dimmed ? 'opacity-40' : ''}`}
                >
                  <div className="flex min-h-[22px] items-center gap-1">
                    {boundaryLabel && (
                      <span className="rounded bg-[#E7EFE9] px-1.5 py-0.5 font-mono text-[15px] font-bold text-[#4F6F5A]">
                        {boundaryLabel}
                      </span>
                    )}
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
                    } ${isMoved ? 'ring-3 ring-emerald-500' : ''} ${!outOfRange && !isLocked ? 'ring-1 ring-[#EAE2D7]' : ''}`}
                  >
                    {isHole ? '空位' : value}
                  </div>

                  <div className="font-mono text-[15px] text-[#8C837A]">[{idx}]</div>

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

          <div className="overflow-x-auto rounded-xl bg-[#0F172A] py-3.5 font-mono text-[15px] leading-relaxed text-slate-200">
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
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-lg font-bold text-[#2C2825]">
              <Code2 className="h-5 w-5 text-amber-700" />
              Python 核心实现与逐行注释
            </h3>
            <span className="rounded-md bg-[#F3EFE8] px-3 py-1 font-mono text-[15px] text-[#645D57]">
              不稳定排序 · 平均 O(n log n) · 原地挖坑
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
