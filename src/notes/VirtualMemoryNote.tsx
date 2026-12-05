import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Cpu,
  HardDrive,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';

type Algo = 'OPT' | 'FIFO' | 'LRU' | 'CLOCK';

interface Step {
  index: number;
  page: number;
  frames: Array<number | null>;
  hit: boolean;
  fault: boolean;
  evicted: number | null;
  reason: string;
  pointer: number;
  refBits: number[];
  replacedSlot: number | null;
}

interface PageTone {
  bg: string;
  border: string;
  text: string;
}

const DEFAULT_SEQ = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2];
const BELADY_SEQ = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5];

const SEQUENCES = [
  { id: 'classic', label: '经典序列', seq: DEFAULT_SEQ },
  { id: 'belady', label: 'Belady 示例', seq: BELADY_SEQ },
];

const ALGOS: { id: Algo; label: string; desc: string }[] = [
  { id: 'OPT', label: 'OPT 最佳置换', desc: '淘汰未来最长时间内不再访问的页面。它是理论下界，无法在真实系统中提前预知未来，常用于评估其他算法。' },
  { id: 'FIFO', label: 'FIFO 先进先出', desc: '淘汰最早进入内存的页面。实现最简单，但可能出现 Belady 异常：增加物理帧反而缺页更多。' },
  { id: 'LRU', label: 'LRU 最近最久未使用', desc: '淘汰最近最久没有被访问的页面，贴近局部性原理，效果通常接近 OPT，但精确实现需要额外维护访问历史。' },
  { id: 'CLOCK', label: 'Clock 时钟置换', desc: '用访问位 R 近似 LRU：指针环形扫描，遇到 R=1 就清 0 给第二次机会，遇到 R=0 就淘汰并装入新页。' },
];

const PALETTE: PageTone[] = [
  { bg: '#EFF5F1', border: '#8FB59D', text: '#2F5A43' },
  { bg: '#FAF1E6', border: '#D3A46F', text: '#7A4A1C' },
  { bg: '#EEF2FA', border: '#9AAED4', text: '#3B527E' },
  { bg: '#F8EFEF', border: '#D3A3A3', text: '#7A3B3B' },
  { bg: '#F4F0E6', border: '#C9B98A', text: '#6B5A22' },
  { bg: '#EDF4F4', border: '#8FB9B9', text: '#2F5E5E' },
  { bg: '#F3EEF8', border: '#B7A3D3', text: '#553B7A' },
  { bg: '#FBF0E9', border: '#DDA98C', text: '#7A4A32' },
];

function pageTone(page: number | null): PageTone {
  if (page === null) return { bg: '#FAF8F5', border: '#E8E2D9', text: '#8C837A' };
  return PALETTE[Math.abs(page) % PALETTE.length];
}

function simulate(seq: number[], frameCount: number, algo: Algo): Step[] {
  const frames: Array<number | null> = Array(frameCount).fill(null);
  const refBits: number[] = Array(frameCount).fill(0);
  const fifoQueue: number[] = [];
  const lastUsed: number[] = Array(frameCount).fill(-1);
  let pointer = 0;
  const steps: Step[] = [];

  for (let i = 0; i < seq.length; i++) {
    const page = seq[i];
    const pos = frames.findIndex((x) => x === page);

    if (pos !== -1) {
      refBits[pos] = 1;
      lastUsed[pos] = i;
      steps.push({
        index: i,
        page,
        frames: [...frames],
        hit: true,
        fault: false,
        evicted: null,
        reason: `访问页面 ${page}：已经在帧 ${pos + 1} 中，命中（Hit）${algo === 'CLOCK' ? '，访问位 R 置为 1。' : '。'}`,
        pointer,
        refBits: [...refBits],
        replacedSlot: null,
      });
      continue;
    }

    const empty = frames.findIndex((x) => x === null);
    if (empty !== -1) {
      frames[empty] = page;
      refBits[empty] = 1;
      lastUsed[empty] = i;
      if (algo === 'FIFO') fifoQueue.push(empty);
      steps.push({
        index: i,
        page,
        frames: [...frames],
        hit: false,
        fault: true,
        evicted: null,
        reason: `访问页面 ${page}：不在内存，发生缺页。帧 ${empty + 1} 当前空闲，直接装入${algo === 'CLOCK' ? '并把 R 置为 1' : ''}。`,
        pointer,
        refBits: [...refBits],
        replacedSlot: empty,
      });
      continue;
    }

    let victimSlot = 0;
    let evicted: number | null = null;
    let reason = '';

    if (algo === 'OPT') {
      let farthest = -1;
      for (let s = 0; s < frameCount; s++) {
        const p = frames[s]!;
        let nextUse = Infinity;
        for (let j = i + 1; j < seq.length; j++) {
          if (seq[j] === p) {
            nextUse = j;
            break;
          }
        }
        if (nextUse > farthest) {
          farthest = nextUse;
          victimSlot = s;
        }
      }
      evicted = frames[victimSlot]!;
      reason = `访问页面 ${page}：缺页且物理帧已满。OPT 淘汰未来最晚再次访问（或不再访问）的页面 ${evicted}（帧 ${victimSlot + 1}）。`;
    } else if (algo === 'FIFO') {
      victimSlot = fifoQueue.shift()!;
      fifoQueue.push(victimSlot);
      evicted = frames[victimSlot]!;
      reason = `访问页面 ${page}：缺页且物理帧已满。FIFO 淘汰最早进入内存的页面 ${evicted}（帧 ${victimSlot + 1}）。`;
    } else if (algo === 'LRU') {
      let lru = 0;
      for (let s = 1; s < frameCount; s++) {
        if (lastUsed[s] < lastUsed[lru]) lru = s;
      }
      victimSlot = lru;
      evicted = frames[victimSlot]!;
      reason = `访问页面 ${page}：缺页且物理帧已满。LRU 淘汰最近最久未使用的页面 ${evicted}（帧 ${victimSlot + 1}）。`;
    } else {
      const cleared: number[] = [];
      let guard = 0;
      while (guard <= frameCount * 2) {
        if (refBits[pointer] === 0) {
          victimSlot = pointer;
          evicted = frames[victimSlot]!;
          break;
        }
        cleared.push(pointer + 1);
        refBits[pointer] = 0;
        pointer = (pointer + 1) % frameCount;
        guard++;
      }
      if (evicted === null) {
        victimSlot = pointer;
        evicted = frames[victimSlot]!;
      }
      const clearedText = cleared.length > 0
        ? `扫描途中把帧 ${cleared.join('、')} 的 R 清 0 给第二次机会；`
        : '指针当前帧 R=0，无需清零；';
      reason = `访问页面 ${page}：缺页且物理帧已满。Clock ${clearedText}在帧 ${victimSlot + 1} 淘汰页面 ${evicted}，新页装入并置 R=1，指针移到下一帧。`;
      pointer = (victimSlot + 1) % frameCount;
    }

    frames[victimSlot] = page;
    refBits[victimSlot] = 1;
    lastUsed[victimSlot] = i;

    steps.push({
      index: i,
      page,
      frames: [...frames],
      hit: false,
      fault: true,
      evicted,
      reason,
      pointer,
      refBits: [...refBits],
      replacedSlot: victimSlot,
    });
  }

  return steps;
}

function summarize(steps: Step[]) {
  const faults = steps.filter((s) => s.fault).length;
  return {
    faults,
    rate: steps.length > 0 ? ((faults / steps.length) * 100).toFixed(1) : '0.0',
  };
}

const SectionLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">{children}</div>
);

const FormulaLine: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="mt-3 rounded-xl border border-[#EFEAE1] bg-white px-4 py-3 font-mono text-[15px] leading-relaxed text-[#2C2825]">
    {children}
  </div>
);

const AddressTranslationDiagram: React.FC = () => (
  <svg viewBox="0 0 980 500" className="w-full" role="img" aria-label="虚拟内存地址变换硬件路线图">
    <defs>
      <marker id="vmArrow" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
        <path d="M0,0 L10,5 L0,10 z" fill="#8C837A" />
      </marker>
      <marker id="vmArrowGreen" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
        <path d="M0,0 L10,5 L0,10 z" fill="#6B8E78" />
      </marker>
      <marker id="vmArrowBlue" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
        <path d="M0,0 L10,5 L0,10 z" fill="#8B9FC7" />
      </marker>
      <marker id="vmArrowAmber" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
        <path d="M0,0 L10,5 L0,10 z" fill="#C47A45" />
      </marker>
    </defs>

    <rect x="0" y="0" width="980" height="500" rx="18" fill="#FDFBF7" stroke="#E8E2D9" />
    <text x="490" y="32" textAnchor="middle" fontSize="16" fontWeight="700" fill="#2C2825">
      逻辑地址 → TLB / 页表 → 物理地址
    </text>

    <rect x="24" y="210" width="132" height="82" rx="14" fill="#FAF1E6" stroke="#E3C6A4" strokeWidth="1.5" />
    <text x="90" y="244" textAnchor="middle" fontSize="16" fontWeight="700" fill="#2C2825">CPU / MMU</text>
    <text x="90" y="268" textAnchor="middle" fontSize="12" fill="#7A5A38">发出逻辑地址</text>

    <text x="300" y="190" textAnchor="middle" fontSize="13" fontWeight="600" fill="#645D57">逻辑地址 Logical Address</text>
    <rect x="190" y="205" width="70" height="52" rx="8" fill="#EFF5F1" stroke="#B8D0C1" />
    <rect x="260" y="205" width="150" height="52" rx="8" fill="#EEF2FA" stroke="#C7D3E6" />
    <text x="225" y="237" textAnchor="middle" fontSize="15" fontWeight="700" fill="#2F5A43">页号 P</text>
    <text x="335" y="237" textAnchor="middle" fontSize="15" fontWeight="700" fill="#3B527E">页内偏移 W</text>

    <line x1="156" y1="245" x2="186" y2="245" stroke="#8C837A" strokeWidth="2" markerEnd="url(#vmArrow)" />
    <text x="171" y="232" textAnchor="middle" fontSize="11" fill="#78716C">逻辑地址</text>

    <rect x="470" y="72" width="230" height="90" rx="14" fill="#EFF5F1" stroke="#8FB59D" strokeWidth="1.5" />
    <text x="585" y="104" textAnchor="middle" fontSize="16" fontWeight="700" fill="#2F5A43">TLB 快表</text>
    <text x="585" y="128" textAnchor="middle" fontSize="13" fill="#4F7A63">页号 P → 物理块号 f</text>
    <text x="585" y="150" textAnchor="middle" fontSize="12" fill="#6B8E78">相联存储器，命中最快</text>

    <path d="M 225 205 C 225 118, 330 108, 468 112" fill="none" stroke="#6B8E78" strokeWidth="2" markerEnd="url(#vmArrowGreen)" />
    <text x="330" y="96" textAnchor="middle" fontSize="12" fontWeight="600" fill="#4F7A63">① 先按 P 查 TLB</text>

    <path d="M 700 116 C 760 116, 790 160, 828 202" fill="none" stroke="#6B8E78" strokeWidth="2.2" markerEnd="url(#vmArrowGreen)" />
    <text x="792" y="138" textAnchor="middle" fontSize="12" fontWeight="600" fill="#4F7A63">命中：直接得到 f</text>

    <rect x="470" y="292" width="240" height="118" rx="14" fill="#EEF2FA" stroke="#C7D3E6" strokeWidth="1.5" />
    <text x="590" y="324" textAnchor="middle" fontSize="16" fontWeight="700" fill="#3B527E">页表 Page Table</text>
    <text x="590" y="348" textAnchor="middle" fontSize="13" fill="#4E648F">页号 P → 块号 f + 有效位</text>
    <text x="590" y="372" textAnchor="middle" fontSize="12" fill="#6C7FA6">有效位 = 1：页面在内存</text>
    <text x="590" y="392" textAnchor="middle" fontSize="12" fill="#A65E35">有效位 = 0：触发缺页中断</text>

    <path d="M 225 257 C 225 330, 360 348, 468 348" fill="none" stroke="#8B9FC7" strokeWidth="2" markerEnd="url(#vmArrowBlue)" strokeDasharray="5 4" />
    <text x="345" y="316" textAnchor="middle" fontSize="12" fontWeight="600" fill="#3B527E">② TLB 未命中：查页表</text>

    <path d="M 710 330 C 752 330, 782 286, 816 254" fill="none" stroke="#6B8E78" strokeWidth="2.2" markerEnd="url(#vmArrowGreen)" />
    <text x="772" y="302" textAnchor="middle" fontSize="12" fontWeight="600" fill="#4F7A63">有效位 = 1</text>

    <text x="860" y="190" textAnchor="middle" fontSize="13" fontWeight="600" fill="#645D57">物理地址 Physical Address</text>
    <rect x="775" y="205" width="70" height="52" rx="8" fill="#FAF1E6" stroke="#E3C6A4" />
    <rect x="845" y="205" width="120" height="52" rx="8" fill="#EEF2FA" stroke="#C7D3E6" />
    <text x="810" y="237" textAnchor="middle" fontSize="15" fontWeight="700" fill="#7A5A38">块号 f</text>
    <text x="905" y="237" textAnchor="middle" fontSize="15" fontWeight="700" fill="#3B527E">偏移 W</text>

    <rect x="790" y="72" width="170" height="78" rx="14" fill="#FAF1E6" stroke="#E3C6A4" strokeWidth="1.5" />
    <text x="875" y="104" textAnchor="middle" fontSize="16" fontWeight="700" fill="#7A5A38">物理内存</text>
    <text x="875" y="128" textAnchor="middle" fontSize="12" fill="#8A6A48">按块号 f 访问</text>
    <line x1="865" y1="205" x2="865" y2="154" stroke="#8C837A" strokeWidth="2" markerEnd="url(#vmArrow)" />
    <text x="884" y="178" textAnchor="start" fontSize="11" fill="#78716C">访存</text>

    <rect x="760" y="374" width="200" height="82" rx="14" fill="#F8EFEF" stroke="#DCC3C3" strokeWidth="1.5" />
    <text x="860" y="406" textAnchor="middle" fontSize="16" fontWeight="700" fill="#7A3B3B">磁盘 / Swap</text>
    <text x="860" y="430" textAnchor="middle" fontSize="12" fill="#9A5A5A">缺页时读入页面</text>
    <path d="M 710 380 C 734 398, 742 404, 756 410" fill="none" stroke="#C47A45" strokeWidth="2" markerEnd="url(#vmArrowAmber)" />
    <text x="704" y="440" textAnchor="end" fontSize="12" fontWeight="600" fill="#A65E35">有效位 = 0：缺页中断</text>

    <text x="490" y="484" textAnchor="middle" fontSize="13" fill="#78716C">
      TLB 命中 ≈ 1 次访存；TLB 缺失 ≈ 2 次访存；缺页还要磁盘 I/O，是三者中代价最高的路径。
    </text>
  </svg>
);

const ClockRing: React.FC<{ frames: Array<number | null>; refBits: number[]; pointer: number }> = ({ frames, refBits, pointer }) => {
  const n = frames.length;
  const cx = 170;
  const cy = 170;
  const radius = 108;
  return (
    <svg viewBox="0 0 340 380" className="w-full max-w-[340px]" role="img" aria-label="Clock 时钟置换环形指针">
      <defs>
        <marker id="clockArrow" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
          <path d="M0,0 L10,5 L0,10 z" fill="#C47A45" />
        </marker>
      </defs>
      <circle cx={cx} cy={cy} r={132} fill="#FDFBF7" stroke="#E8E2D9" />
      <circle cx={cx} cy={cy} r={radius} fill="none" stroke="#E8E2D9" strokeDasharray="4 6" />
      {frames.map((page, idx) => {
        const angle = (idx / n) * Math.PI * 2 - Math.PI / 2;
        const x = cx + radius * Math.cos(angle);
        const y = cy + radius * Math.sin(angle);
        const tone = pageTone(page);
        const isPointer = idx === pointer;
        return (
          <g key={idx}>
            <circle
              cx={x}
              cy={y}
              r="30"
              fill={tone.bg}
              stroke={isPointer ? '#C47A45' : tone.border}
              strokeWidth={isPointer ? 3 : 1.5}
            />
            <text x={x} y={y - 2} textAnchor="middle" fontSize="17" fontWeight="700" fill={tone.text}>
              {page ?? '空'}
            </text>
            <text x={x} y={y + 16} textAnchor="middle" fontSize="12" fill={tone.text}>
              R={refBits[idx] ?? 0}
            </text>
            <text x={x} y={y + 48} textAnchor="middle" fontSize="11" fill="#78716C">
              帧 {idx + 1}
            </text>
          </g>
        );
      })}
      <circle cx={cx} cy={cy} r="6" fill="#C47A45" />
      <line
        x1={cx}
        y1={cy}
        x2={cx + 70 * Math.cos((pointer / n) * Math.PI * 2 - Math.PI / 2)}
        y2={cy + 70 * Math.sin((pointer / n) * Math.PI * 2 - Math.PI / 2)}
        stroke="#C47A45"
        strokeWidth="2.5"
        markerEnd="url(#clockArrow)"
      />
      <text x="170" y="366" textAnchor="middle" fontSize="12" fill="#A65E35" fontWeight="600">
        琥珀色箭头 = Clock 指针当前位置
      </text>
    </svg>
  );
};

const StatTile: React.FC<{ label: string; value: string; note?: string }> = ({ label, value, note }) => (
  <div className="rounded-xl border border-[#EFEAE1] bg-[#FAF8F5] p-4">
    <div className="text-sm font-semibold text-[#78716C]">{label}</div>
    <div className="mt-2 font-mono text-2xl font-bold text-[#2C2825]">{value}</div>
    {note ? <div className="mt-1 text-sm text-[#8C837A]">{note}</div> : null}
  </div>
);

const PageReplacementLab: React.FC = () => {
  const [algo, setAlgo] = useState<Algo>('FIFO');
  const [frameCount, setFrameCount] = useState(3);
  const [seqId, setSeqId] = useState('classic');
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const timerRef = useRef<number | null>(null);

  const seq = SEQUENCES.find((s) => s.id === seqId)?.seq ?? DEFAULT_SEQ;
  const steps = useMemo(() => simulate(seq, frameCount, algo), [seq, frameCount, algo]);
  const maxStep = Math.max(0, steps.length - 1);
  const safeIndex = Math.min(stepIndex, maxStep);
  const step = steps[safeIndex] ?? steps[0];

  const fullThree = useMemo(() => summarize(simulate(seq, 3, algo)), [seq, algo]);
  const fullFour = useMemo(() => summarize(simulate(seq, 4, algo)), [seq, algo]);

  const accesses = Math.min(safeIndex + 1, seq.length);
  const faults = steps.slice(0, accesses).filter((s) => s.fault).length;
  const hits = accesses - faults;
  const faultRate = accesses > 0 ? ((faults / accesses) * 100).toFixed(1) : '0.0';
  const hitRate = accesses > 0 ? ((hits / accesses) * 100).toFixed(1) : '0.0';

  const stop = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setPlaying(false);
  }, []);

  const reset = useCallback(() => {
    stop();
    setStepIndex(0);
  }, [stop]);

  const next = useCallback(() => {
    setStepIndex((i) => Math.min(i + 1, maxStep));
  }, [maxStep]);

  const prev = useCallback(() => {
    setStepIndex((i) => Math.max(0, i - 1));
  }, []);

  const play = useCallback(() => {
    if (playing) {
      stop();
      return;
    }
    if (safeIndex >= maxStep) setStepIndex(0);
    setPlaying(true);
  }, [playing, stop, safeIndex, maxStep]);

  useEffect(() => {
    if (!playing) return;
    timerRef.current = window.setInterval(() => {
      setStepIndex((i) => {
        if (i >= maxStep) {
          if (timerRef.current !== null) {
            window.clearInterval(timerRef.current);
            timerRef.current = null;
          }
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, 900);
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [playing, maxStep]);

  useEffect(() => {
    setStepIndex(0);
    stop();
  }, [algo, frameCount, seqId, stop]);

  const beladyNote = algo === 'FIFO'
    ? fullFour.faults > fullThree.faults
      ? '出现 Belady 异常：增加物理帧后缺页次数反而更多。'
      : '本次 4 帧缺页不多于 3 帧；可切换到“Belady 示例”序列观察异常。'
    : 'Belady 异常主要出现在 FIFO；OPT / LRU / Clock 通常不会因为增加帧数而变差。';

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5">
        <div className="flex items-center gap-2 text-[#2C2825]">
          <SlidersHorizontal className="h-5 w-5 text-amber-700" />
          <span className="text-[15px] font-bold">实验设置</span>
        </div>

        <div className="mt-4">
          <div className="text-sm font-semibold text-[#78716C]">置换算法</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {ALGOS.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setAlgo(a.id)}
                className={`rounded-full px-4 py-2 text-[15px] font-medium transition ${
                  algo === a.id
                    ? 'bg-[#2C2825] text-[#FAF8F5]'
                    : 'border border-[#E6DFD3] bg-white text-[#645D57] hover:border-[#D5CCC0] hover:text-[#2C2825]'
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <div className="text-sm font-semibold text-[#78716C]">物理内存块数</div>
            <div className="mt-2 flex gap-2">
              {[3, 4].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setFrameCount(n)}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                    frameCount === n
                      ? 'bg-amber-600 text-white'
                      : 'border border-[#D8D0C5] bg-white text-[#645D57] hover:bg-[#FAF8F5]'
                  }`}
                >
                  {n} 帧
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="text-sm font-semibold text-[#78716C]">访问序列</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {SEQUENCES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSeqId(s.id)}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                    seqId === s.id
                      ? 'bg-[#2C2825] text-[#FAF8F5]'
                      : 'border border-[#D8D0C5] bg-white text-[#645D57] hover:bg-[#FAF8F5]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-4 text-[15px] leading-relaxed text-[#57534E]">
          {ALGOS.find((a) => a.id === algo)?.desc}
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-[#E6DFD3] bg-[#FAF8F5] px-3 py-1.5 text-sm font-semibold text-[#57534E]">
              第 {safeIndex + 1} / {steps.length} 次访问
            </span>
            <span className="inline-flex items-center rounded-full border border-[#E6DFD3] bg-white px-3 py-1.5 text-sm font-semibold text-[#2C2825]">
              访问页面 {step.page}
            </span>
            {step.hit ? (
              <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-bold text-emerald-800">
                命中 Hit
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm font-bold text-amber-800">
                缺页 Page Fault
              </span>
            )}
            {step.fault && step.evicted !== null ? (
              <span className="inline-flex items-center rounded-full border border-[#E6DFD3] bg-[#FDFBF7] px-3 py-1.5 text-sm font-semibold text-[#A65E35]">
                淘汰页面 {step.evicted}
              </span>
            ) : null}
          </div>

          <div className={`mt-4 grid gap-3 ${frameCount === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
            {step.frames.map((page, idx) => {
              const tone = pageTone(page);
              const justLoaded = step.fault && step.replacedSlot === idx;
              const hitFrame = step.hit && page === step.page;
              return (
                <div
                  key={idx}
                  className={`rounded-2xl border-2 p-4 text-center transition ${
                    justLoaded || hitFrame ? 'shadow-md' : ''
                  }`}
                  style={{
                    backgroundColor: tone.bg,
                    borderColor: justLoaded ? '#C47A45' : hitFrame ? '#6B8E78' : tone.border,
                  }}
                >
                  <div className="text-sm font-semibold text-[#78716C]">帧 {idx + 1}</div>
                  <div className="mt-2 text-3xl font-bold" style={{ color: tone.text }}>
                    {page ?? '—'}
                  </div>
                  <div className="mt-1 text-sm" style={{ color: tone.text }}>
                    {page === null ? '空闲' : `页面 ${page}`}
                  </div>
                  <div className="mt-2 flex min-h-[28px] items-center justify-center">
                    {justLoaded ? (
                      <span className="rounded-full bg-amber-100 px-2.5 py-1 text-sm font-bold text-amber-800">
                        {step.evicted !== null ? `刚淘汰 ${step.evicted}` : '刚装入'}
                      </span>
                    ) : hitFrame ? (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-sm font-bold text-emerald-800">
                        命中帧
                      </span>
                    ) : null}
                  </div>
                  {algo === 'CLOCK' ? (
                    <div className="mt-1 text-sm font-semibold" style={{ color: tone.text }}>
                      R = {step.refBits[idx] ?? 0}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          {algo === 'CLOCK' ? (
            <div className="mt-5 rounded-xl border border-[#EFEAE1] bg-[#FAF8F5] p-4">
              <div className="text-sm font-bold text-[#2C2825]">Clock 环形指针与 R 位</div>
              <div className="mt-2 flex justify-center">
                <ClockRing frames={step.frames} refBits={step.refBits} pointer={step.pointer} />
              </div>
            </div>
          ) : null}

          <div className="mt-5">
            <div className="text-sm font-semibold text-[#78716C]">访问序列（点击任意位置可跳转）</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {seq.map((page, idx) => {
                const s = steps[idx];
                const isCurrent = idx === safeIndex;
                const visited = idx <= safeIndex;
                const tone = pageTone(page);
                return (
                  <button
                    key={`${page}-${idx}`}
                    type="button"
                    onClick={() => {
                      stop();
                      setStepIndex(idx);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${
                      isCurrent ? 'ring-2 ring-[#2C2825] ring-offset-1' : ''
                    }`}
                    style={{
                      backgroundColor: isCurrent ? '#2C2825' : visited ? (s.hit ? '#EFF5F1' : '#FAF1E6') : '#FFFFFF',
                      borderColor: isCurrent ? '#2C2825' : visited ? (s.hit ? '#8FB59D' : '#D3A46F') : tone.border,
                      color: isCurrent ? '#FAF8F5' : tone.text,
                    }}
                  >
                    <span>{page}</span>
                    {visited ? (
                      <span className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${s.hit ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                        {s.hit ? 'H' : 'F'}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-[#E6DFD3] bg-[#0F172A] p-5">
            <div className="text-sm font-bold tracking-wider text-[#D6C7A1] uppercase">当前访问说明</div>
            <p className="mt-3 text-[15px] leading-relaxed text-slate-100">{step.reason}</p>
            {algo === 'CLOCK' ? (
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                指针当前指向帧 {step.pointer + 1}；R 位：{step.refBits.map((b, i) => `帧${i + 1}=${b}`).join('，')}。
              </p>
            ) : null}
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">本次访问速览</div>
            <div className="mt-3 space-y-2 text-[15px] leading-relaxed text-[#57534E]">
              <div>结果：{step.hit ? '命中（页面已在内存）' : '缺页（需要调入页面）'}</div>
              <div>淘汰页面：{step.evicted ?? '无（有空闲帧或命中）'}</div>
              <div>当前帧数：{frameCount} 帧 · 算法：{algo}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={prev}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DFD3] bg-white px-4 py-2 text-sm font-medium text-[#3F3A36] hover:bg-[#FAF8F5]"
        >
          <ChevronLeft className="h-4 w-4" />
          上一步 t-1
        </button>
        <button
          type="button"
          onClick={play}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#2C2825] px-4 py-2 text-sm font-medium text-[#FAF8F5] hover:bg-[#3d3835]"
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          {playing ? '暂停' : '自动播放'}
        </button>
        <button
          type="button"
          onClick={next}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DFD3] bg-white px-4 py-2 text-sm font-medium text-[#3F3A36] hover:bg-[#FAF8F5]"
        >
          下一步 t+1
          <ChevronRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DFD3] bg-white px-4 py-2 text-sm font-medium text-[#3F3A36] hover:bg-[#FAF8F5]"
        >
          <RotateCcw className="h-4 w-4" />
          重置
        </button>
        <span className="ml-auto text-sm text-[#78716C]">
          步数：{safeIndex}/{maxStep} · 当前访问：页面 {step.page}
        </span>
      </div>

      <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5">
        <div className="flex items-center gap-2">
          <ArrowRight className="h-5 w-5 text-amber-700" />
          <h3 className="text-[15px] font-bold text-[#2C2825]">实时统计</h3>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <StatTile label="累计访问次数" value={`${accesses}`} note={`/ ${seq.length}`} />
          <StatTile label="缺页次数" value={`${faults}`} note="Page Fault" />
          <StatTile label="缺页率" value={`${faultRate}%`} note="实时累计" />
          <StatTile label="命中率" value={`${hitRate}%`} note={`命中 ${hits} 次`} />
        </div>

        <div className="mt-4 rounded-xl border border-[#EFEAE1] bg-[#FAF8F5] p-4">
          <div className="text-sm font-bold text-[#2C2825]">完整序列对比（当前算法：{algo}）</div>
          <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">
            3 帧：{fullThree.faults} 次缺页（{fullThree.rate}%）；4 帧：{fullFour.faults} 次缺页（{fullFour.rate}%）。
            {beladyNote}
          </p>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#78716C]">
          注：缺页率 = 缺页次数 / 访问次数；命中率 = 1 - 缺页率。增加物理帧通常会降低缺页率，但 FIFO 可能违反这一直觉。
        </p>
      </div>
    </div>
  );
};

export const VirtualMemoryNote: React.FC = () => {
  const faultSteps = [
    { title: '触发缺页异常', desc: 'MMU 查页表发现有效位为 0，产生缺页中断（trap），CPU 保存当前指令现场。' },
    { title: '定位目标页面', desc: '操作系统检查地址合法性，并在磁盘或交换区中定位该页面。' },
    { title: '选择牺牲页面', desc: '若没有空闲帧，按 OPT / FIFO / LRU / Clock 选择一页；脏页需要先写回磁盘。' },
    { title: '从磁盘调入页面', desc: '把目标页面读入空闲帧；进程进入阻塞态，期间可调度其他进程。' },
    { title: '更新页表与 TLB', desc: '修改页表项，置有效位为 1，并更新或失效对应的 TLB 表项。' },
    { title: '重新执行指令', desc: '恢复现场，重新执行触发缺页的那条指令，此时地址变换可以正常完成。' },
  ];

  return (
    <article className="mx-auto max-w-6xl space-y-10 px-4 py-6">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full border border-[#E6DFD3] bg-[#FAF8F5] px-3 py-1 text-sm font-semibold tracking-wide text-[#57534E]">
            OS.03 · 内存管理
          </span>
          <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-sm font-semibold tracking-wide text-amber-800">
            操作系统
          </span>
          <span className="text-sm text-[#78716C]">阅读约 14 分钟</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          虚拟内存管理：TLB 快表地址变换与页面置换实验室
        </h1>
        <p className="max-w-4xl text-[15px] leading-relaxed text-[#57534E]">
          虚拟内存让进程以为自己拥有连续的大地址空间，真正决定性能的是 TLB 命中率、页表有效位与页面置换策略。
          本篇把地址变换硬件路线与 OPT / FIFO / LRU / Clock 的单步推演放在同一页。
        </p>
      </header>

      <section className="space-y-5">
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <SectionLabel>局部性原理与虚拟内存</SectionLabel>
          <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
            程序不会均匀访问整个地址空间，而是集中访问一小段“工作集”。这正是虚拟内存能把磁盘当作内存扩展的底气：
            只把当前需要的页面留在物理内存，其余页面放到磁盘，缺页时再按需调入。
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#EFEAE1] bg-white p-4">
              <div className="text-sm font-bold text-[#2C2825]">时间局部性</div>
              <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">
                刚被访问的指令或数据，短时间内很可能再次被访问。例如循环体、计数器、热点函数。
              </p>
            </div>
            <div className="rounded-xl border border-[#EFEAE1] bg-white p-4">
              <div className="text-sm font-bold text-[#2C2825]">空间局部性</div>
              <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">
                刚被访问的地址附近很可能紧接着被访问。例如数组遍历、结构体字段、顺序执行的指令。
              </p>
            </div>
          </div>
          <p className="mt-4 text-[15px] leading-relaxed text-[#57534E]">
            虚拟内存的核心是<strong>请求分页</strong>：进程运行时只装入部分页面，访问到不在内存的页面就触发缺页，
            由操作系统按页面置换算法调入。这样既提高了内存利用率，也让进程地址空间可以远大于物理内存。
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <SectionLabel>逻辑地址拆分：页号 P + 页内偏移 W</SectionLabel>
            <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
              分页把逻辑地址空间切成固定大小的页，也把物理内存切成同样大小的块。逻辑地址的低 k 位是页内偏移 W，
              高位是页号 P；页大小为 2<sup>k</sup> 字节。
            </p>
            <FormulaLine>逻辑地址 = [ 页号 P | 页内偏移 W ]</FormulaLine>
            <FormulaLine>物理地址 = [ 物理块号 f | 页内偏移 W ]</FormulaLine>
            <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
              例：页大小 4 KB，逻辑地址 0x1A2B → 页号 P = 1，偏移 W = 0xA2B。地址变换只替换页号，偏移 W 原样保留。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <SectionLabel>TLB 命中与缺失流程</SectionLabel>
            <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
              TLB（快表）是页表项的高速相联缓存。CPU 先按页号 P 查 TLB：命中就直接得到物理块号 f；
              缺失才去内存查页表，若有效位为 1，再把该页表项填入 TLB。
            </p>
            <div className="mt-3 space-y-2 text-[15px] leading-relaxed text-[#57534E]">
              <div><strong>命中：</strong>1 次访存即可完成地址变换。</div>
              <div><strong>缺失：</strong>多 1 次访存查页表；TLB 缺失不等于缺页。</div>
              <div><strong>缺页：</strong>页表有效位为 0，需要磁盘 I/O，代价最高。</div>
            </div>
            <FormulaLine>EAT = t<sub>TLB</sub> + (2 - h) × t<sub>mem</sub></FormulaLine>
            <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
              其中 h 为 TLB 命中率。命中率越高，平均访存时间越接近一次内存访问。
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="flex items-center gap-2">
            <Cpu className="h-5 w-5 text-amber-700" />
            <SectionLabel>地址变换硬件图解</SectionLabel>
          </div>
          <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
            CPU 发出逻辑地址后先拆成 P 与 W：优先查 TLB，命中直接得到块号 f；未命中再查内存页表。
            页表有效位为 0 时触发缺页中断，从磁盘调入页面后更新页表，最后拼成物理地址 [f | W]。
          </p>
          <div className="mt-4 overflow-x-auto">
            <div className="min-w-[880px]">
              <AddressTranslationDiagram />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="flex items-center gap-2">
            <HardDrive className="h-5 w-5 text-amber-700" />
            <SectionLabel>缺页中断处理机制</SectionLabel>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {faultSteps.map((s, idx) => (
              <div key={s.title} className="flex gap-3 rounded-xl border border-[#EFEAE1] bg-white p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-sm font-bold text-amber-800">
                  {idx + 1}
                </span>
                <div>
                  <div className="text-sm font-bold text-[#2C2825]">{s.title}</div>
                  <p className="mt-1 text-[15px] leading-relaxed text-[#57534E]">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[15px] leading-relaxed text-[#57534E]">
            关键区别：TLB 缺失只是“查表变慢”；缺页中断是“页面根本不在内存”，需要磁盘 I/O，
            因此页面置换算法的目标就是把缺页率压到最低。
          </p>
        </div>
      </section>

      <section className="space-y-5 border-t border-[#E8E2D9] pt-8">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">页面置换算法单步对比实验室</h2>
        </div>
        <p className="text-[15px] leading-relaxed text-[#57534E]">
          固定访问串，切换算法与 3 / 4 帧，单步观察每一帧的装入、命中与淘汰；Clock 模式额外显示环形指针和 R 位扫描清零。
          切换到“Belady 示例”序列并把算法选为 FIFO，可以直观看到增加物理帧反而缺页更多的反直觉现象。
        </p>
        <PageReplacementLab />
      </section>
    </article>
  );
};

export default VirtualMemoryNote;
