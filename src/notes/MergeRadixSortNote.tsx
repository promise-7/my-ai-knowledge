import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  GitMerge,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';

type LabMode = 'merge' | 'radix';

const MERGE_INITIAL = [38, 27, 43, 3, 9, 82, 10];
const RADIX_INITIAL = [369, 367, 167, 239, 237, 138, 230, 139];
const RADIX_DIGITS = ['个位', '十位', '百位'] as const;
const BUCKET_IDS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

interface MergeStep {
  arr: number[];
  aux: Array<number | null>;
  low: number;
  mid: number;
  high: number;
  i: number | null;
  j: number | null;
  k: number | null;
  leftRange: [number, number] | null;
  rightRange: [number, number] | null;
  compare: [number, number] | null;
  placedAux: number | null;
  writeBackIndex: number | null;
  passLabel: string;
  desc: string;
  done: boolean;
}

interface RadixStep {
  values: number[];
  buckets: number[][];
  phase: 'distribute' | 'collect' | 'done';
  digitIndex: 0 | 1 | 2;
  digitLabel: string;
  activeIndex: number | null;
  activeValue: number | null;
  activeDigit: number | null;
  activeBucket: number | null;
  collectBucket: number | null;
  pass: number;
  desc: string;
  done: boolean;
}

function cloneBuckets(buckets: number[][]): number[][] {
  return buckets.map((b) => [...b]);
}

function snapshotMerge(
  arr: number[],
  aux: Array<number | null>,
  state: Omit<MergeStep, 'arr' | 'aux'>,
): MergeStep {
  return {
    arr: [...arr],
    aux: [...aux],
    ...state,
  };
}

function generateMergeSteps(input: number[]): MergeStep[] {
  const arr = [...input];
  const n = arr.length;
  const steps: MergeStep[] = [];
  let pass = 0;

  const push = (state: Omit<MergeStep, 'arr' | 'aux'>) => {
    steps.push(snapshotMerge(arr, Array(n).fill(null), state));
  };

  push({
    low: 0,
    mid: Math.floor((n - 1) / 2),
    high: n - 1,
    i: null,
    j: null,
    k: null,
    leftRange: [0, n - 1],
    rightRange: null,
    compare: null,
    placedAux: null,
    writeBackIndex: null,
    passLabel: '初始',
    desc: `初始序列为 [${arr.join(', ')}]。二路归并排序采用**分治思想**：先递归拆分，再两两合并有序子表。`,
    done: false,
  });

  function merge(low: number, mid: number, high: number) {
    pass += 1;
    const passLabel = `第 ${pass} 次合并`;
    const aux: Array<number | null> = Array(n).fill(null);
    let i = low;
    let j = mid + 1;
    let k = 0;

    steps.push(
      snapshotMerge(arr, aux, {
        low,
        mid,
        high,
        i,
        j,
        k: null,
        leftRange: [low, mid],
        rightRange: [mid + 1, high],
        compare: null,
        placedAux: null,
        writeBackIndex: null,
        passLabel,
        desc: `${passLabel}：准备合并左子表 R[${low}..${mid}] = [${arr.slice(low, mid + 1).join(', ')}] 与右子表 R[${mid + 1}..${high}] = [${arr.slice(mid + 1, high + 1).join(', ')}]，i 指向左表首元素，j 指向右表首元素。`,
        done: false,
      }),
    );

    while (i <= mid && j <= high) {
      const leftVal = arr[i];
      const rightVal = arr[j];
      steps.push(
        snapshotMerge(arr, aux, {
          low,
          mid,
          high,
          i,
          j,
          k,
          leftRange: [low, mid],
          rightRange: [mid + 1, high],
          compare: [i, j],
          placedAux: null,
          writeBackIndex: null,
          passLabel,
          desc: `${passLabel}：比较 R[i]=${leftVal} 与 R[j]=${rightVal}。由于要保持**稳定性**，当左值小于等于右值时优先取左值。`,
          done: false,
        }),
      );

      if (leftVal <= rightVal) {
        aux[k] = leftVal;
        steps.push(
          snapshotMerge(arr, aux, {
            low,
            mid,
            high,
            i: i + 1,
            j,
            k: k + 1,
            leftRange: [low, mid],
            rightRange: [mid + 1, high],
            compare: null,
            placedAux: k,
            writeBackIndex: null,
            passLabel,
            desc: `${passLabel}：${leftVal} <= ${rightVal}，将左表元素 ${leftVal} 写入辅助数组 R1[${k}]，然后 i 后移。`,
            done: false,
          }),
        );
        i += 1;
      } else {
        aux[k] = rightVal;
        steps.push(
          snapshotMerge(arr, aux, {
            low,
            mid,
            high,
            i,
            j: j + 1,
            k: k + 1,
            leftRange: [low, mid],
            rightRange: [mid + 1, high],
            compare: null,
            placedAux: k,
            writeBackIndex: null,
            passLabel,
            desc: `${passLabel}：${leftVal} > ${rightVal}，将右表元素 ${rightVal} 写入辅助数组 R1[${k}]，然后 j 后移。`,
            done: false,
          }),
        );
        j += 1;
      }
      k += 1;
    }

    while (i <= mid) {
      aux[k] = arr[i];
      steps.push(
        snapshotMerge(arr, aux, {
          low,
          mid,
          high,
          i: i + 1,
          j,
          k: k + 1,
          leftRange: [low, mid],
          rightRange: [mid + 1, high],
          compare: null,
          placedAux: k,
          writeBackIndex: null,
          passLabel,
          desc: `${passLabel}：右子表已耗尽，把左子表剩余元素 ${arr[i]} 直接复制到 R1[${k}]。`,
          done: false,
        }),
      );
      i += 1;
      k += 1;
    }

    while (j <= high) {
      aux[k] = arr[j];
      steps.push(
        snapshotMerge(arr, aux, {
          low,
          mid,
          high,
          i,
          j: j + 1,
          k: k + 1,
          leftRange: [low, mid],
          rightRange: [mid + 1, high],
          compare: null,
          placedAux: k,
          writeBackIndex: null,
          passLabel,
          desc: `${passLabel}：左子表已耗尽，把右子表剩余元素 ${arr[j]} 直接复制到 R1[${k}]。`,
          done: false,
        }),
      );
      j += 1;
      k += 1;
    }

    for (let t = 0; t < k; t++) {
      arr[low + t] = aux[t] as number;
      steps.push(
        snapshotMerge(arr, aux, {
          low,
          mid,
          high,
          i: null,
          j: null,
          k: t,
          leftRange: [low, mid],
          rightRange: [mid + 1, high],
          compare: null,
          placedAux: t,
          writeBackIndex: low + t,
          passLabel,
          desc: `${passLabel}：将 R1[${t}] = ${aux[t]} 回写到原数组 R[${low + t}]。`,
          done: false,
        }),
      );
    }

    steps.push(
      snapshotMerge(arr, Array(n).fill(null), {
        low,
        mid,
        high,
        i: null,
        j: null,
        k: null,
        leftRange: [low, high],
        rightRange: null,
        compare: null,
        placedAux: null,
        writeBackIndex: null,
        passLabel,
        desc: `${passLabel} 完成：区间 R[${low}..${high}] 已有序，当前数组为 [${arr.join(', ')}]。`,
        done: false,
      }),
    );
  }

  function mergeSort(low: number, high: number) {
    if (low >= high) return;
    const mid = Math.floor((low + high) / 2);
    mergeSort(low, mid);
    mergeSort(mid + 1, high);
    merge(low, mid, high);
  }

  mergeSort(0, n - 1);

  steps.push(
    snapshotMerge(arr, Array(n).fill(null), {
      low: 0,
      mid: Math.floor((n - 1) / 2),
      high: n - 1,
      i: null,
      j: null,
      k: null,
      leftRange: [0, n - 1],
      rightRange: null,
      compare: null,
      placedAux: null,
      writeBackIndex: null,
      passLabel: '完成',
      desc: `排序完成！二路归并排序共进行了 ${Math.ceil(Math.log2(n))} 趟规模扩展意义下的归并层次，最终结果为 [${arr.join(', ')}]。`,
      done: true,
    }),
  );

  return steps;
}

function getDigit(value: number, digitIndex: 0 | 1 | 2): number {
  if (digitIndex === 0) return value % 10;
  if (digitIndex === 1) return Math.floor(value / 10) % 10;
  return Math.floor(value / 100) % 10;
}

function generateRadixSteps(input: number[]): RadixStep[] {
  const values = [...input];
  const steps: RadixStep[] = [];

  steps.push({
    values: [...values],
    buckets: BUCKET_IDS.map(() => []),
    phase: 'distribute',
    digitIndex: 0,
    digitLabel: RADIX_DIGITS[0],
    activeIndex: null,
    activeValue: null,
    activeDigit: null,
    activeBucket: null,
    collectBucket: null,
    pass: 1,
    desc: `初始序列为 [${values.join(', ')}]。基数排序（LSD）从**最低位**开始，依次按个位、十位、百位进行“分配 + 收集”。`,
    done: false,
  });

  for (let pass = 0; pass < 3; pass++) {
    const digitIndex = pass as 0 | 1 | 2;
    const digitLabel = RADIX_DIGITS[digitIndex];
    const buckets: number[][] = BUCKET_IDS.map(() => []);

    for (let i = 0; i < values.length; i++) {
      const value = values[i];
      const digit = getDigit(value, digitIndex);
      buckets[digit].push(value);
      steps.push({
        values: [...values],
        buckets: cloneBuckets(buckets),
        phase: 'distribute',
        digitIndex,
        digitLabel,
        activeIndex: i,
        activeValue: value,
        activeDigit: digit,
        activeBucket: digit,
        collectBucket: null,
        pass: pass + 1,
        desc: `第 ${pass + 1} 趟（按${digitLabel}）分配：元素 ${value} 的${digitLabel}是 ${digit}，放入桶 Q${digit} 的队尾。`,
        done: false,
      });
    }

    const collected: number[] = [];
    for (let b = 0; b <= 9; b++) {
      if (buckets[b].length === 0) continue;
      collected.push(...buckets[b]);
      steps.push({
        values: [...collected, ...values.slice(collected.length)],
        buckets: cloneBuckets(buckets),
        phase: 'collect',
        digitIndex,
        digitLabel,
        activeIndex: null,
        activeValue: null,
        activeDigit: null,
        activeBucket: null,
        collectBucket: b,
        pass: pass + 1,
        desc: `第 ${pass + 1} 趟（按${digitLabel}）收集：从 Q${b} 取出 [${buckets[b].join(', ')}]，按先进先出顺序接到新序列尾部。`,
        done: false,
      });
    }

    values.splice(0, values.length, ...collected);
    steps.push({
      values: [...values],
      buckets: BUCKET_IDS.map(() => []),
      phase: 'collect',
      digitIndex,
      digitLabel,
      activeIndex: null,
      activeValue: null,
      activeDigit: null,
      activeBucket: null,
      collectBucket: null,
      pass: pass + 1,
      desc: `第 ${pass + 1} 趟结束：按${digitLabel}完成分配与收集，当前序列为 [${values.join(', ')}]。`,
      done: false,
    });
  }

  steps.push({
    values: [...values],
    buckets: BUCKET_IDS.map(() => []),
    phase: 'done',
    digitIndex: 2,
    digitLabel: RADIX_DIGITS[2],
    activeIndex: null,
    activeValue: null,
    activeDigit: null,
    activeBucket: null,
    collectBucket: null,
    pass: 3,
    desc: `排序完成！经过 **3 趟**分配与收集，最终有序序列为 [${values.join(', ')}]。基数排序**不比较关键字大小**，依靠桶的顺序保持稳定性。`,
    done: true,
  });

  return steps;
}

function RadixValue({ value, activeDigitIndex, highlight }: { value: number; activeDigitIndex: 0 | 1 | 2; highlight: boolean }) {
  const chars = String(value).padStart(3, '0').split('');
  return (
    <span className={`inline-flex items-center font-mono text-sm font-bold ${highlight ? 'text-amber-900' : 'text-[#2C2825]'}`}>
      {chars.map((ch, idx) => {
        const isActive = (idx === 0 && activeDigitIndex === 2) || (idx === 1 && activeDigitIndex === 1) || (idx === 2 && activeDigitIndex === 0);
        return (
          <span
            key={idx}
            className={`rounded px-0.5 ${isActive ? 'bg-amber-300 text-amber-950' : ''}`}
          >
            {ch}
          </span>
        );
      })}
    </span>
  );
}

function MergeLab() {
  const steps = useMemo(() => generateMergeSteps(MERGE_INITIAL), []);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const timerRef = useRef<number | null>(null);

  const step = steps[idx];

  const stop = useCallback(() => {
    setPlaying(false);
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const next = useCallback(() => {
    setIdx((v) => Math.min(v + 1, steps.length - 1));
  }, [steps.length]);

  const prev = useCallback(() => {
    setIdx((v) => Math.max(v - 1, 0));
  }, []);

  const reset = useCallback(() => {
    stop();
    setIdx(0);
  }, [stop]);

  useEffect(() => {
    if (!playing) return;
    timerRef.current = window.setInterval(() => {
      setIdx((v) => {
        if (v >= steps.length - 1) {
          window.setTimeout(() => setPlaying(false), 0);
          return v;
        }
        return v + 1;
      });
    }, 1400);
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
  }, [playing, steps.length]);

  useEffect(() => {
    if (idx >= steps.length - 1 && playing) setPlaying(false);
  }, [idx, playing, steps.length]);

  const inLeft = (i: number) => step.leftRange ? i >= step.leftRange[0] && i <= step.leftRange[1] : false;
  const inRight = (i: number) => step.rightRange ? i >= step.rightRange[0] && i <= step.rightRange[1] : false;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#E6DFD3] bg-[#FDFBF7] p-4">
        <div className="mb-2 flex flex-wrap items-center gap-2 text-sm text-[#57534E]">
          <span className="rounded-md bg-white px-2.5 py-1 font-semibold border border-[#E8E2D9]">边界：low={step.low}, mid={step.mid}, high={step.high}</span>
          <span className="rounded-md bg-blue-50 px-2.5 py-1 font-semibold text-blue-800">i={step.i ?? '-'}</span>
          <span className="rounded-md bg-rose-50 px-2.5 py-1 font-semibold text-rose-800">j={step.j ?? '-'}</span>
          <span className="rounded-md bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">k={step.k ?? '-'}</span>
          <span className="rounded-md bg-white px-2.5 py-1 font-semibold border border-[#E8E2D9]">{step.passLabel}</span>
        </div>
        <p className="text-[15px] leading-relaxed text-[#4A443F]">{step.desc}</p>
      </div>

      <div className="rounded-2xl border border-[#E6DFD3] bg-white p-5">
        <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">原数组 R（高亮当前归并区间）</div>
        <div className="flex flex-wrap gap-2">
          {step.arr.map((v, i) => {
            const isI = step.i === i;
            const isJ = step.j === i;
            const isWrite = step.writeBackIndex === i;
            const compared = step.compare?.includes(i);
            let cls = 'border-[#E8E2D9] bg-[#FDFBF7] text-[#2C2825]';
            if (inLeft(i)) cls = 'border-blue-200 bg-blue-50 text-blue-900';
            if (inRight(i)) cls = 'border-rose-200 bg-rose-50 text-rose-900';
            if (compared) cls = 'border-amber-400 bg-amber-100 text-amber-950 ring-2 ring-amber-300';
            if (isWrite) cls = 'border-emerald-400 bg-emerald-100 text-emerald-950 ring-2 ring-emerald-300';
            return (
              <div key={i} className="flex flex-col items-center gap-1">
                <div className={`flex h-12 w-12 items-center justify-center rounded-xl border font-mono text-base font-bold ${cls}`}>
                  {v}
                </div>
                <div className="text-sm text-[#78716C]">{i}</div>
                <div className="h-5 text-sm font-semibold">
                  {isI && <span className="text-blue-700">i</span>}
                  {isJ && <span className="text-rose-700">j</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-[#E6DFD3] bg-white p-5">
        <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">辅助数组 R1（合并结果暂存）</div>
        <div className="flex flex-wrap gap-2">
          {step.aux.map((v, i) => {
            const active = step.placedAux === i;
            return (
              <div key={i} className="flex flex-col items-center gap-1">
                <div className={`flex h-12 w-12 items-center justify-center rounded-xl border font-mono text-base font-bold ${active ? 'border-amber-400 bg-amber-100 text-amber-950 ring-2 ring-amber-300' : v === null ? 'border-dashed border-[#D8D0C5] bg-[#FAF8F5] text-[#A8A096]' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}>
                  {v === null ? '-' : v}
                </div>
                <div className="text-sm text-[#78716C]">{i}</div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={prev} disabled={idx === 0} className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-2 text-sm font-semibold text-[#3F3A36] disabled:opacity-40"><ChevronLeft className="h-4 w-4" />上一步</button>
        <button type="button" onClick={() => setPlaying((p) => !p)} className="inline-flex items-center gap-1 rounded-lg bg-amber-700 px-3 py-2 text-sm font-semibold text-white hover:bg-amber-800">{playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{playing ? '暂停' : '自动播放'}</button>
        <button type="button" onClick={next} disabled={idx >= steps.length - 1} className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-2 text-sm font-semibold text-[#3F3A36] disabled:opacity-40">下一步<ChevronRight className="h-4 w-4" /></button>
        <button type="button" onClick={reset} className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-[#FDFBF7] px-3 py-2 text-sm font-semibold text-[#57534E]"><RotateCcw className="h-4 w-4" />重置</button>
        <span className="text-sm text-[#78716C]">步骤 {idx + 1} / {steps.length}</span>
      </div>
    </div>
  );
}function RadixLab() {
  const steps = useMemo(() => generateRadixSteps(RADIX_INITIAL), []);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const timerRef = useRef<number | null>(null);
  const step = steps[idx];

  const stop = useCallback(() => {
    setPlaying(false);
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const next = useCallback(() => setIdx((v) => Math.min(v + 1, steps.length - 1)), [steps.length]);
  const prev = useCallback(() => setIdx((v) => Math.max(v - 1, 0)), []);
  const reset = useCallback(() => { stop(); setIdx(0); }, [stop]);

  useEffect(() => {
    if (!playing) return;
    timerRef.current = window.setInterval(() => {
      setIdx((v) => {
        if (v >= steps.length - 1) {
          window.setTimeout(() => setPlaying(false), 0);
          return v;
        }
        return v + 1;
      });
    }, 1200);
    return () => { if (timerRef.current !== null) window.clearInterval(timerRef.current); };
  }, [playing, steps.length]);

  useEffect(() => {
    if (idx >= steps.length - 1 && playing) setPlaying(false);
  }, [idx, playing, steps.length]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#E6DFD3] bg-[#FDFBF7] p-4">
        <div className="mb-2 flex flex-wrap items-center gap-2 text-sm text-[#57534E]">
          <span className="rounded-md bg-white px-2.5 py-1 font-semibold border border-[#E8E2D9]">第 {step.pass} 趟</span>
          <span className="rounded-md bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">当前关键位：{step.digitLabel}</span>
          <span className="rounded-md bg-white px-2.5 py-1 font-semibold border border-[#E8E2D9]">{step.phase === 'distribute' ? '分配阶段' : step.phase === 'collect' ? '收集阶段' : '完成'}</span>
        </div>
        <p className="text-[15px] leading-relaxed text-[#4A443F]">{step.desc}</p>
      </div>

      <div className="rounded-2xl border border-[#E6DFD3] bg-white p-5">
        <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">当前序列（高亮正在处理的关键位）</div>
        <div className="flex flex-wrap gap-2">
          {step.values.map((v, i) => {
            const active = step.activeIndex === i;
            return (
              <div key={`${v}-${i}`} className={`rounded-xl border px-3 py-2 ${active ? 'border-amber-400 bg-amber-50 ring-2 ring-amber-300' : 'border-[#E8E2D9] bg-[#FDFBF7]'}`}>
                <RadixValue value={v} activeDigitIndex={step.digitIndex} highlight={active} />
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-[#E6DFD3] bg-white p-5">
        <div className="mb-3 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase"><Layers className="h-4 w-4" />桶队列 Q0 ~ Q9（先进先出）</div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {BUCKET_IDS.map((b) => {
            const activeBucket = step.activeBucket === b;
            const collectBucket = step.collectBucket === b;
            return (
              <div key={b} className={`rounded-xl border p-3 min-h-[88px] ${collectBucket ? 'border-emerald-400 bg-emerald-50' : activeBucket ? 'border-amber-400 bg-amber-50' : 'border-[#E8E2D9] bg-[#FDFBF7]'}`}>
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-mono text-sm font-bold text-[#57534E]">Q{b}</span>
                  {collectBucket && <span className="text-sm font-semibold text-emerald-700">收集</span>}
                  {activeBucket && <span className="text-sm font-semibold text-amber-700">入桶</span>}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {step.buckets[b].length === 0 ? (
                    <span className="text-sm text-[#A8A096]">空</span>
                  ) : (
                    step.buckets[b].map((v, vi) => (
                      <span key={`${b}-${v}-${vi}`} className="rounded-md border border-[#E6DFD3] bg-white px-2 py-0.5 font-mono text-sm font-semibold text-[#2C2825]">
                        {v}
                      </span>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">分配时按关键位进入对应桶尾；收集时按 <strong>Q0 → Q9</strong> 顺序依次出队，保证排序<strong>稳定</strong>。</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={prev} disabled={idx === 0} className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-2 text-sm font-semibold text-[#3F3A36] disabled:opacity-40"><ChevronLeft className="h-4 w-4" />上一步</button>
        <button type="button" onClick={() => setPlaying((p) => !p)} className="inline-flex items-center gap-1 rounded-lg bg-amber-700 px-3 py-2 text-sm font-semibold text-white hover:bg-amber-800">{playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{playing ? '暂停' : '自动播放'}</button>
        <button type="button" onClick={next} disabled={idx >= steps.length - 1} className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-2 text-sm font-semibold text-[#3F3A36] disabled:opacity-40">下一步<ChevronRight className="h-4 w-4" /></button>
        <button type="button" onClick={reset} className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-[#FDFBF7] px-3 py-2 text-sm font-semibold text-[#57534E]"><RotateCcw className="h-4 w-4" />重置</button>
        <span className="text-sm text-[#78716C]">步骤 {idx + 1} / {steps.length}</span>
      </div>
    </div>
  );
}

export const MergeRadixSortNote: React.FC = () => {
  const [mode, setMode] = useState<LabMode>('merge');

  return (
    <article className="space-y-10">
      <header className="border-b border-[#E8E2D9] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">CH.10 · 排序算法</span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">数据结构与算法</span>
          <span className="text-[#8C837A]">交互式笔记 · 约 12 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">归并排序与基数排序（分治合并与桶分配）</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[#645D57]">
          一个靠<strong>分治 + 合并</strong>把有序子表稳稳拼起来，一个靠<strong>分配 + 收集</strong>完全避开关键字比较。两者都以<strong>稳定性</strong>著称，但代价分别是辅助数组与桶空间。
        </p>
      </header>

      <section className="space-y-5">
        <div className="flex items-center gap-2">
          <GitMerge className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">核心概念精讲</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">二路归并排序（2-Way Merge Sort）</div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              基于<strong>分治思想</strong>，将两个相邻有序子表 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">R[low..mid]</code> 与 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">R[mid+1..high]</code> 通过双指针比较合并到辅助数组 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">R1</code> 中。
            </p>
            <p className="mt-2 text-[15px] leading-relaxed text-[#4A443F]">
              共需 <strong>⌈log₂n⌉ 趟</strong>归并，时间复杂度恒为 <strong>O(n log₂ n)</strong>，辅助空间 <strong>O(n)</strong>。它是时间复杂度 O(n log n) 级别中<strong>唯一稳定的排序算法</strong>，非常适合链表排序与外部排序。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">基数排序（Radix Sort · LSD 最低位优先）</div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              <strong>不基于关键字比较</strong>！借助“<strong>分配（按当前位放入 0~9 链队桶）+ 收集（从 Q0 到 Q9 依次首尾相连）</strong>”完成多趟排序。
            </p>
            <p className="mt-2 text-[15px] leading-relaxed text-[#4A443F]">
              若关键字有 <strong>d</strong> 位、基数为 <strong>r</strong>，时间复杂度为 <strong>O(d(n + r))</strong>，空间 <strong>O(r)</strong>，并且<strong>稳定</strong>。本实验采用 LSD，从个位到百位逐趟处理。
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm">
          <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">关键对比</div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-[15px] leading-relaxed text-[#4A443F]">
              <thead>
                <tr className="border-b-2 border-[#E6DFD3] text-left">
                  <th className="py-2 pr-4 font-bold text-[#2C2825]">维度</th>
                  <th className="py-2 pr-4 font-bold text-[#2C2825]">二路归并排序</th>
                  <th className="py-2 font-bold text-[#2C2825]">基数排序（LSD）</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-[#EFEAE1] align-top">
                  <td className="py-2.5 pr-4 font-bold text-amber-800">核心思想</td>
                  <td className="py-2.5 pr-4"><strong>分治 + 合并</strong>，比较两个有序子表头部元素</td>
                  <td className="py-2.5"><strong>分配 + 收集</strong>，按关键位入桶，不比较关键字整体大小</td>
                </tr>
                <tr className="border-b border-[#EFEAE1] align-top">
                  <td className="py-2.5 pr-4 font-bold text-amber-800">时间复杂度</td>
                  <td className="py-2.5 pr-4"><strong>O(n log₂ n)</strong>，最好/平均/最坏一致</td>
                  <td className="py-2.5"><strong>O(d(n + r))</strong>，与位数 d、基数 r 相关</td>
                </tr>
                <tr className="border-b border-[#EFEAE1] align-top">
                  <td className="py-2.5 pr-4 font-bold text-amber-800">空间复杂度</td>
                  <td className="py-2.5 pr-4"><strong>O(n)</strong> 辅助数组 R1</td>
                  <td className="py-2.5"><strong>O(r)</strong> 桶空间（另需存放 n 个元素）</td>
                </tr>
                <tr className="align-top">
                  <td className="py-2.5 pr-4 font-bold text-amber-800">稳定性 / 适用场景</td>
                  <td className="py-2.5 pr-4"><strong>稳定</strong>；适合链表排序、外部排序</td>
                  <td className="py-2.5"><strong>稳定</strong>；适合位数有限的整数、字符串关键字</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Sparkles className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">双算法切换交互实验室</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-3">
          <button
            type="button"
            onClick={() => setMode('merge')}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${mode === 'merge' ? 'bg-[#2C2825] text-[#FAF8F5]' : 'border border-[#D8D0C5] bg-white text-[#57534E] hover:bg-[#F3EFE8]'}`}
          >
            模式 A：二路归并排序
          </button>
          <button
            type="button"
            onClick={() => setMode('radix')}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${mode === 'radix' ? 'bg-[#2C2825] text-[#FAF8F5]' : 'border border-[#D8D0C5] bg-white text-[#57534E] hover:bg-[#F3EFE8]'}`}
          >
            模式 B：基数排序（LSD）
          </button>
          <span className="ml-auto text-sm text-[#78716C]">
            {mode === 'merge' ? '观察双指针比较与 R1 回写' : '观察个位/十位/百位分配与收集'}
          </span>
        </div>

        <div className="rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm">
          {mode === 'merge' ? <MergeLab /> : <RadixLab />}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <ArrowDown className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">理解要点</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">归并为什么稳定</div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              合并时若左表元素 <strong>&lt;=</strong> 右表元素，就先取左表。这条规则保证了相同关键字的元素在合并前后相对顺序不变，因此二路归并排序是<strong>稳定排序</strong>。
            </p>
          </div>
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">基数排序为什么不比较</div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              基数排序不直接比较两个数谁大谁小，而是把关键字拆成“位”，利用桶的编号天然表示该位的大小顺序。每一趟的<strong>稳定收集</strong>把低位结果保留下来，最终得到整体有序。
            </p>
          </div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5">
          <div className="flex items-start gap-3">
            <ArrowRight className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <p className="text-[15px] leading-relaxed text-[#57534E]">
              <strong>一句话记忆：</strong>归并排序是“比着合并”，时间稳定在 <strong>O(n log₂ n)</strong>；基数排序是“按位入桶”，时间为 <strong>O(d(n+r))</strong>，都<strong>稳定</strong>。
            </p>
          </div>
        </div>
      </section>
    </article>
  );
};

export default MergeRadixSortNote;
