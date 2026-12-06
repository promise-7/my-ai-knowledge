import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Grid3x3,
  Layers,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';

const CARD = 'rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6';
const KICKER = 'text-sm font-bold tracking-wider text-amber-800 uppercase';
const BODY = 'text-[15px] leading-relaxed text-[#4A443F]';

function PyramidSvg() {
  const layers = [
    { y: 58, w: 260, fill: '#FAF1E6', stroke: '#E3C6A4', name: 'CPU 寄存器', spec: '几十个 · <1 ns · 最贵', text: '#7A4A25' },
    { y: 138, w: 380, fill: '#F4F7F3', stroke: '#B8D0C1', name: 'Cache（L1/L2/L3）', spec: 'KB ~ 几十 MB · 1~20 ns', text: '#2F5D45' },
    { y: 218, w: 500, fill: '#F3EFE8', stroke: '#D8D0C5', name: '主存 DRAM', spec: 'GB 级 · 50~100 ns', text: '#4A443F' },
    { y: 298, w: 620, fill: '#EDE7DC', stroke: '#C9BFB1', name: '外存 SSD / HDD', spec: 'TB 级 · 微秒~毫秒', text: '#57534E' },
  ];
  return (
    <svg viewBox="0 0 900 470" className="w-full" role="img" aria-label="存储层次金字塔">
      <text x="40" y="34" fontSize="15" fontWeight="700" fill="#2C2825">存储层次金字塔：越往上越快、越贵、越小</text>
      <text x="660" y="34" fontSize="13" fill="#8A7D6B">← 成本升高 / 速度升高</text>

      {layers.map((l, i) => {
        const x = 120 + (680 - l.w) / 2;
        return (
          <g key={l.name}>
            <rect x={x} y={l.y} width={l.w} height={62} rx="12" fill={l.fill} stroke={l.stroke} strokeWidth="1.8" />
            <text x={x + 20} y={l.y + 26} fontSize="15" fontWeight="700" fill={l.text}>
              {l.name}
            </text>
            <text x={x + 20} y={l.y + 48} fontSize="12" fill="#6B6258">
              {l.spec}
            </text>
            <text x={x + l.w - 20} y={l.y + 36} textAnchor="end" fontSize="13" fontWeight="700" fill={l.text}>
              L{i}
            </text>
          </g>
        );
      })}

      <path d="M 760 90 L 760 330" fill="none" stroke="#B8AFA4" strokeWidth="2" markerEnd="url(#pyrArrow)" />
      <defs>
        <marker id="pyrArrow" markerWidth="10" markerHeight="10" refX="5" refY="8" orient="auto">
          <path d="M0,0 L10,0 L5,9 z" fill="#B8AFA4" />
        </marker>
      </defs>
      <text x="772" y="150" fontSize="12" fill="#8A7D6B">容量增大</text>
      <text x="772" y="174" fontSize="12" fill="#8A7D6B">速度变慢</text>
      <text x="772" y="198" fontSize="12" fill="#8A7D6B">单位价格降低</text>

      <path d="M 60 100 L 60 320" fill="none" stroke="#C4925A" strokeWidth="2" markerEnd="url(#pyrArrowUp)" />
      <defs>
        <marker id="pyrArrowUp" markerWidth="10" markerHeight="10" refX="5" refY="2" orient="auto">
          <path d="M0,10 L10,10 L5,1 z" fill="#C4925A" />
        </marker>
      </defs>
      <text x="20" y="220" fontSize="12" fill="#A65E35" transform="rotate(-90 20 220)">
        局部性把热点逐层上移
      </text>

      <rect x="120" y="384" width="680" height="54" rx="10" fill="#FDFBF7" stroke="#E6DFD3" />
      <text x="140" y="408" fontSize="12" fill="#4A443F">时间局部性：刚访问的数据很可能马上再访问（循环变量、栈顶）</text>
      <text x="140" y="428" fontSize="12" fill="#4A443F">空间局部性：刚访问地址的邻居很可能马上被访问（数组、连续指令）</text>
    </svg>
  );
}

const SRAM_ROWS = [
  { name: 'SRAM（静态 RAM）', cell: '6 个晶体管触发器', speed: '纳秒级，很快', use: 'Cache、寄存器堆', refresh: '无需刷新', cost: '面积大、贵' },
  { name: 'DRAM（动态 RAM）', cell: '1 个电容 + 1 个晶体管', speed: '几十纳秒，较慢', use: '主存', refresh: '需定期刷新（电荷会漏）', cost: '密度高、便宜' },
];

type Mode = 'direct' | '2way';

interface WayState {
  tag: number;
  valid: boolean;
  block: number;
  lastUsed: number;
}

interface SetState {
  ways: WayState[];
}

interface LogEntry {
  step: number;
  block: number;
  index: number;
  tag: number;
  result: '命中' | '缺失';
  detail: string;
}

interface Snapshot {
  sets: SetState[];
  hits: number;
  misses: number;
  log: LogEntry[];
  accessedSet: number | null;
  accessedWay: number | null;
  status: 'init' | '命中' | '缺失';
}

function buildSnapshots(mode: Mode, sequence: number[]): Snapshot[] {
  const setCount = mode === 'direct' ? 8 : 4;
  const waysPerSet = mode === 'direct' ? 1 : 2;
  let sets: SetState[] = Array.from({ length: setCount }, () => ({
    ways: Array.from({ length: waysPerSet }, () => ({ tag: -1, valid: false, block: -1, lastUsed: 0 })),
  }));
  let hits = 0;
  let misses = 0;
  let clock = 0;
  const log: LogEntry[] = [];
  const snapshots: Snapshot[] = [
    {
      sets: sets.map((s) => ({ ways: s.ways.map((w) => ({ ...w })) })),
      hits,
      misses,
      log: [],
      accessedSet: null,
      accessedWay: null,
      status: 'init',
    },
  ];

  for (const block of sequence) {
    clock += 1;
    const index = mode === 'direct' ? block % 8 : block % 4;
    const tag = mode === 'direct' ? Math.floor(block / 8) : Math.floor(block / 4);
    const target = sets[index];
    let hitWay = -1;
    target.ways.forEach((w, wi) => {
      if (w.valid && w.tag === tag) hitWay = wi;
    });

    if (hitWay >= 0) {
      hits += 1;
      target.ways[hitWay].lastUsed = clock;
      log.push({
        step: clock,
        block,
        index,
        tag,
        result: '命中',
        detail: `Tag ${tag} 在第 ${index} 组第 ${hitWay + 1} 路比对成功，直接读取，不访问主存。`,
      });
    } else {
      misses += 1;
      let victim = target.ways.findIndex((w) => !w.valid);
      let detail = '';
      if (victim < 0) {
        victim = 0;
        target.ways.forEach((w, wi) => {
          if (w.lastUsed < target.ways[victim].lastUsed) victim = wi;
        });
        detail =
          mode === 'direct'
            ? `第 ${index} 行已被 Tag ${target.ways[victim].tag} 占用，直接映射只能覆盖替换。`
            : `两路都有效，按 LRU 淘汰最久未用的第 ${victim + 1} 路（Tag ${target.ways[victim].tag}）。`;
      } else {
        detail = `第 ${index} 组第 ${victim + 1} 路为空（有效位 0），直接装入。`;
      }
      target.ways[victim] = { tag, valid: true, block, lastUsed: clock };
      log.push({ step: clock, block, index, tag, result: '缺失', detail });
    }

    sets = sets.map((s) => ({ ways: s.ways.map((w) => ({ ...w })) }));
    snapshots.push({
      sets: sets.map((s) => ({ ways: s.ways.map((w) => ({ ...w })) })),
      hits,
      misses,
      log: [...log],
      accessedSet: index,
      accessedWay: hitWay >= 0 ? hitWay : target.ways.findIndex((w) => w.tag === tag && w.valid),
      status: hitWay >= 0 ? '命中' : '缺失',
    });
  }

  return snapshots;
}

const DEFAULT_SEQUENCE = [0, 8, 0, 16, 8, 24, 0, 8, 16, 8];

function CacheLab() {
  const [mode, setMode] = useState<Mode>('direct');
  const [sequence, setSequence] = useState<number[]>(DEFAULT_SEQUENCE);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [manual, setManual] = useState('8');
  const runRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  const snapshots = useMemo(() => buildSnapshots(mode, sequence), [mode, sequence]);
  const max = snapshots.length - 1;
  const snap = snapshots[Math.min(index, max)];
  const lastLog = snap.log.length ? snap.log[snap.log.length - 1] : null;
  const accesses = snap.hits + snap.misses;
  const hitRate = accesses ? (snap.hits / accesses) * 100 : 0;

  const stop = useCallback(() => {
    runRef.current += 1;
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setPlaying(false);
  }, []);

  const reset = useCallback(() => {
    stop();
    setSequence(DEFAULT_SEQUENCE);
    setIndex(0);
  }, [stop]);

  const switchMode = (next: Mode) => {
    stop();
    setMode(next);
    setSequence(DEFAULT_SEQUENCE);
    setIndex(0);
  };

  const prev = () => {
    stop();
    setIndex((i) => Math.max(0, i - 1));
  };
  const next = () => setIndex((i) => Math.min(max, i + 1));

  const play = useCallback(() => {
    if (playing) {
      stop();
      return;
    }
    if (index >= max) setIndex(0);
    setPlaying(true);
  }, [playing, stop, index, max]);

  useEffect(() => {
    if (!playing) return;
    const runId = ++runRef.current;
    timerRef.current = window.setInterval(() => {
      if (runRef.current !== runId) return;
      setIndex((i) => {
        if (i >= max) {
          if (timerRef.current !== null) window.clearInterval(timerRef.current);
          timerRef.current = null;
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, 1400);
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      timerRef.current = null;
    };
  }, [playing, max]);

  const addAccess = () => {
    const v = Math.max(0, Math.min(31, Math.floor(Number(manual))));
    if (Number.isNaN(v)) return;
    stop();
    setSequence((seq) => [...seq, v]);
    setIndex(sequence.length + 1);
  };

  const currentBlock = snap.status === 'init' ? 0 : lastLog?.block ?? 0;
  const bin = currentBlock.toString(2).padStart(5, '0');
  const bits =
    mode === 'direct'
      ? [
          { label: 'Tag', value: bin.slice(0, 2), color: '#8A5A2B', bg: '#FFF8EE', width: '2 位' },
          { label: 'Index', value: bin.slice(2, 5), color: '#2F5D45', bg: '#F1F6F2', width: '3 位' },
          { label: 'Offset', value: '00', color: '#57534E', bg: '#F3EFE8', width: '2 位' },
        ]
      : [
          { label: 'Tag', value: bin.slice(0, 3), color: '#8A5A2B', bg: '#FFF8EE', width: '3 位' },
          { label: 'Index', value: bin.slice(3, 5), color: '#2F5D45', bg: '#F1F6F2', width: '2 位' },
          { label: 'Offset', value: '00', color: '#57534E', bg: '#F3EFE8', width: '2 位' },
        ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-xl border border-[#D8D0C5] bg-[#F3EFE8] p-1">
          {(['direct', '2way'] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => switchMode(m)}
              className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                mode === m ? 'bg-white text-[#2C2825] shadow-sm' : 'text-[#6B6258] hover:text-[#2C2825]'
              }`}
            >
              {m === 'direct' ? '直接映射（8 行 × 1 路）' : '2 路组相联（4 组 × 2 路）'}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={prev}
            disabled={index === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-2 text-sm font-semibold text-[#4A443F] transition enabled:hover:bg-[#F3EFE8] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" /> 上一步
          </button>
          <button
            type="button"
            onClick={next}
            disabled={index === max}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-2 text-sm font-semibold text-[#4A443F] transition enabled:hover:bg-[#F3EFE8] disabled:cursor-not-allowed disabled:opacity-40"
          >
            下一步 <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={play}
            className="inline-flex items-center gap-1 rounded-lg bg-[#6B8E78] px-3 py-2 text-sm font-semibold text-white transition hover:bg-[#5F816C]"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {playing ? '暂停' : '自动播放'}
          </button>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-2 text-sm font-semibold text-[#4A443F] transition hover:bg-[#F3EFE8]"
          >
            <RotateCcw className="h-4 w-4" /> 重置
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-[#E8E1D6] bg-white p-4">
          <div className="text-sm font-bold tracking-wider text-[#6B6258] uppercase">当前访问块号</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-bold text-[#2C2825]">
              {snap.status === 'init' ? '—' : currentBlock}
            </span>
            <span className="text-sm text-[#78716C]">块（每块 4 字，块内偏移 2 位）</span>
          </div>
          <div className="mt-2 font-mono text-sm text-[#57534E]">地址 5 位块号 + 2 位偏移 = 7 位</div>
          <div className="mt-3 flex gap-2">
            {bits.map((b) => (
              <div key={b.label} className="rounded-lg border border-[#E6DFD3] px-2.5 py-2 text-center" style={{ backgroundColor: b.bg }}>
                <div className="text-sm font-bold" style={{ color: b.color }}>{b.label}</div>
                <div className="font-mono text-base font-bold" style={{ color: b.color }}>{snap.status === 'init' ? '—' : b.value || '—'}</div>
                <div className="text-xs text-[#8C837A]">{b.width}</div>
              </div>
            ))}
          </div>
          {snap.status !== 'init' && lastLog && (
            <div className="mt-3 space-y-1 border-t border-[#EFEAE1] pt-2 text-sm text-[#57534E]">
              <div>块号 {currentBlock} → 组号 {lastLog.index}，Tag = {lastLog.tag}</div>
              <div>Tag 比对：查第 {lastLog.index} 组的 Tag 是否等于 {lastLog.tag}</div>
            </div>
          )}
        </div>

        <div
          className={`rounded-xl border p-4 ${
            snap.status === '命中'
              ? 'border-[#B8D0C1] bg-[#F1F6F2]'
              : snap.status === '缺失'
                ? 'border-[#E3C6A4] bg-[#FFF8EE]'
                : 'border-[#E8E1D6] bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="text-sm font-bold tracking-wider text-[#6B6258] uppercase">本次结果</div>
            <span
              className={`rounded-full px-3 py-1 text-sm font-bold text-white ${
                snap.status === '命中' ? 'bg-[#6B8E78]' : snap.status === '缺失' ? 'bg-[#C4925A]' : 'bg-[#B8AFA4]'
              }`}
            >
              {snap.status === 'init' ? '等待访问' : snap.status}
            </span>
          </div>
          <p className="mt-2 text-[15px] leading-relaxed text-[#4A443F]">
            {snap.status === 'init'
              ? '点击“下一步”开始单步访问，或点击下方“访问”按钮追加一个新的块地址。'
              : lastLog?.detail}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#E6DFD3] pt-3 text-center">
            <div>
              <div className="text-sm text-[#8C837A]">命中</div>
              <div className="font-mono text-lg font-bold text-[#2F5D45]">{snap.hits}</div>
            </div>
            <div>
              <div className="text-sm text-[#8C837A]">缺失</div>
              <div className="font-mono text-lg font-bold text-[#8A5A2B]">{snap.misses}</div>
            </div>
            <div>
              <div className="text-sm text-[#8C837A]">命中率</div>
              <div className="font-mono text-lg font-bold text-[#2C2825]">{hitRate.toFixed(1)}%</div>
            </div>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#EDE7DC]">
            <div className="h-full rounded-full bg-[#7FA38D] transition-all duration-300" style={{ width: `${hitRate}%` }} />
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E8E1D6] bg-[#FAF8F5] p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold tracking-wider text-[#6B6258] uppercase">Cache 行状态</span>
          <span className="text-sm text-[#8C837A]">
            第 {Math.min(index, snapshots.length - 1)} / {max} 次访问 · 有效位 V / Tag / 数据块
          </span>
        </div>
        <div className="space-y-2 overflow-x-auto">
          {snap.sets.map((set, si) => (
            <div key={si} className="flex min-w-[560px] items-stretch gap-2">
              <div
                className={`flex w-16 shrink-0 items-center justify-center rounded-lg border text-sm font-bold ${
                  snap.accessedSet === si ? 'border-[#C4925A] bg-[#FFF8EE] text-[#8A5A2B]' : 'border-[#E6DFD3] bg-white text-[#6B6258]'
                }`}
              >
                组 {si}
              </div>
              {set.ways.map((way, wi) => {
                const active = snap.accessedSet === si && snap.accessedWay === wi;
                return (
                  <div
                    key={wi}
                    className={`flex flex-1 items-center justify-between rounded-lg border px-3 py-2 transition ${
                      active
                        ? 'border-[#C4925A] bg-[#FFF8EE] shadow-[0_0_0_3px_rgba(196,146,90,0.12)]'
                        : way.valid
                          ? 'border-[#DCE6DE] bg-white'
                          : 'border-dashed border-[#D8D0C5] bg-[#FDFBF7]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`inline-flex h-7 w-7 items-center justify-center rounded-md font-mono text-sm font-bold ${way.valid ? 'bg-[#6B8E78] text-white' : 'bg-[#E6DFD3] text-[#8C837A]'}`}>
                        {way.valid ? '1' : '0'}
                      </span>
                      <span className="font-mono text-sm font-semibold text-[#2C2825]">
                        Tag {way.valid ? way.tag : '—'}
                      </span>
                    </div>
                    <span className="text-sm text-[#78716C]">
                      {way.valid ? `块 ${way.block} · 最近使用 ${way.lastUsed}` : '空行（有效位 0）'}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-[#E8E1D6] bg-white p-4">
        <label className="flex-1">
          <span className="text-sm font-semibold text-[#57534E]">追加访问块号（0 ~ 31）</span>
          <input
            type="number"
            min={0}
            max={31}
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#D8D0C5] bg-[#FAF8F5] px-3 py-2 font-mono text-base text-[#2C2825] outline-none focus:border-[#6B8E78]"
          />
        </label>
        <button
          type="button"
          onClick={addAccess}
          className="rounded-lg border border-[#D8D0C5] bg-[#F3EFE8] px-4 py-2.5 text-sm font-semibold text-[#4A443F] transition hover:bg-[#EDE7DC]"
        >
          追加到访问序列
        </button>
        <div className="w-full text-sm text-[#8C837A]">
          当前序列：{sequence.join(' → ')}
        </div>
      </div>

      <div className="rounded-2xl border border-[#E8E1D6] bg-white p-4">
        <div className="mb-2 text-sm font-bold tracking-wider text-[#6B6258] uppercase">访问日志</div>
        <div className="max-h-48 space-y-1.5 overflow-y-auto">
          {snap.log.length === 0 && <p className="text-sm text-[#8C837A]">还没有访问记录。</p>}
          {snap.log
            .slice()
            .reverse()
            .map((l) => (
              <div key={l.step} className="flex items-start gap-2 rounded-lg bg-[#FAF8F5] px-3 py-2 text-sm">
                <span className="font-mono font-semibold text-[#8A6A45]">#{l.step}</span>
                <span className="text-[#57534E]">访问块 {l.block}（组 {l.index}, Tag {l.tag}）</span>
                <span className={`ml-auto shrink-0 font-semibold ${l.result === '命中' ? 'text-[#2F5D45]' : 'text-[#B45309]'}`}>
                  {l.result}
                </span>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}

export function CacheMappingNote() {
  return (
    <article className="space-y-10">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full border border-[#E6DFD3] bg-[#FAF8F5] px-3 py-1 text-sm font-semibold tracking-wide text-[#57534E]">
            CO.03 · 存储系统
          </span>
          <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-sm font-semibold tracking-wide text-amber-800">
            计算机组成原理
          </span>
          <span className="text-sm text-[#78716C]">阅读约 28 分钟</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          存储层次、主存扩容与 Cache 映射：地址位宽划分与 EAT 定量分析
        </h1>
        <p className="max-w-4xl text-[15px] leading-relaxed text-[#57534E]">
          本篇给出存储层次与局部性的严谨定义、位扩展与字扩展的芯片数量推导、
          <strong> Tag / Index / Offset 位宽公式</strong>、三种映射的硬件代价对比，
          并用两道数值例题完成 Cache 容量与平均访问时间 EAT 的计算。
        </p>
      </header>

      <section className="space-y-6">
        <div className="rounded-2xl border border-[#E3C6A4] bg-[#FFF8EE] p-5">
          <div className="flex items-center gap-2 text-sm font-bold tracking-wider text-[#8A5A2B] uppercase">
            <Lightbulb className="h-4 w-4" /> 直觉破冰（仅此一段类比）
          </div>
          <p className="mt-2 text-[15px] leading-relaxed text-[#7A4A25]">
            存储层次可以用“工作台—工具柜—仓库”来理解：手边工作台最小但零延迟，工具柜近而容量适中，
            仓库远而容量巨大。CPU 访问数据时优先查最近的一层，只有缺失才逐级下探——
            其工程依据是程序的<strong>时间局部性与空间局部性</strong>。以下全部使用标准术语。
          </p>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Cpu className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>模块 1 · 核心概念与严谨定义</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>
              <strong>存储系统（Memory Hierarchy）</strong>指由寄存器、Cache、主存、辅存按速度与容量分级、
              并由硬件与操作系统协同管理的多级存储体系。其设计目标是：
              以接近最慢层的单位成本，获得接近最快层的平均访问速度。
            </p>
            <ul className="ml-1 list-disc space-y-2 pl-5">
              <li>
                <strong>时间局部性：</strong>某存储单元被访问后，在近期内很可能被再次访问。
                硬件来源是循环体与栈帧的反复使用。
              </li>
              <li>
                <strong>空间局部性：</strong>某单元被访问后，其相邻单元很可能随后被访问。
                硬件来源是指令的顺序存放与数组的连续布局。
              </li>
            </ul>
            <p>
              空间局部性正是<strong>按块（Block / Line）搬运</strong>的依据：
              Cache 与主存之间以块为最小交换单位，一次缺失搬运整块，
              使后续对同块内其他字的访问转化为命中。
            </p>

            <h3 className="pt-2 font-serif-book text-xl font-bold text-[#2C2825]">主存扩容：位扩展与字扩展</h3>
            <p>
              用低位宽、小容量的存储芯片构成实际主存，有两种基本方式：
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">方式</th>
                    <th className="py-2.5 pr-4 font-semibold">解决的问题</th>
                    <th className="py-2.5 pr-4 font-semibold">连线特征</th>
                    <th className="py-2.5 font-semibold">片数</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">位扩展</td>
                    <td className="py-3 pr-4">字数够、字长不够</td>
                    <td className="py-3 pr-4">地址线、片选、读写信号全部并联；数据线分高低位拼接</td>
                    <td className="py-3 font-mono text-sm">字长 / 片字长</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">字扩展</td>
                    <td className="py-3 pr-4">字长够、字数不够</td>
                    <td className="py-3 pr-4">数据线并联；高位地址经译码器产生片选 CS</td>
                    <td className="py-3 font-mono text-sm">总字数 / 片字数</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">字位同时扩展</td>
                    <td className="py-3 pr-4">字数与字长都不够</td>
                    <td className="py-3 pr-4">先位扩展成组，再对组做字扩展</td>
                    <td className="py-3 font-mono text-sm">(总字数/片字数) × (字长/片字长)</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] px-4 py-3">
              <strong>示例：</strong>用 256K×8 位芯片构成 1M×32 位主存。
              位方向需 32/8 = 4 片并联，字方向需 1M/256K = 4 组，共 16 片；
              主存地址共 log₂(1M) = 20 位，其中低 18 位送入芯片，高 2 位经 2:4 译码器产生片选。
            </p>

            <h3 className="pt-2 font-serif-book text-xl font-bold text-[#2C2825]">Cache 行的硬件结构</h3>
            <p>
              一行（Line）由四部分组成：<strong>有效位 V</strong>（该行是否已装入数据）、
              <strong>标记 Tag</strong>（用于与地址高位比对）、<strong>数据块 Data</strong>（整块副本）、
              以及写回法所需的<strong>脏位 D</strong>（该行是否被写过、需要写回主存）。
              组相联还需每路的<strong>替换位</strong>（如 LRU 计数）。
            </p>

            <h3 className="pt-2 font-serif-book text-xl font-bold text-[#2C2825]">三种映射方式的硬件语义</h3>
            <ol className="ml-1 list-decimal space-y-2 pl-5">
              <li>
                <strong>直接映射：</strong>主存块号对 Cache 行数取模，每块只能落到唯一一行。
                地址划分只有 Tag / Index / Offset 三段。比较时只需<strong>一个比较器</strong>，
                但不同 Tag 映射到同一行时会互相覆盖，产生<strong>冲突缺失</strong>。
              </li>
              <li>
                <strong>全相联映射：</strong>任意主存块可装入任意行，
                需将该行 Tag 与<strong>所有行的标记并行比较</strong>（等价于行数个比较器），
                命中率最高但硬件代价最大，通常只用于小容量 TLB。
              </li>
              <li>
                <strong>组相联映射：</strong>先按组号定位，组内全相联。
                n 路组相联需要 <strong>n 个比较器</strong>，在命中率与成本之间折中，
                是现代 CPU 的通用选择。
              </li>
            </ol>
          </div>

          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#E8E2D9] bg-white p-5">
            <div className="min-w-[700px]">
              <PyramidSvg />
            </div>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Calculator className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>模块 2 · 核心公式与数学推导</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>
              地址位宽划分的全部公式都来自“按块搬运”这一条约定：低 b 位在块内定位，
              中间 s 位选择组，剩下 t 位才是标记。
            </p>
            <div className="rounded-xl border border-[#E3C6A4] bg-[#FFF8EE] px-4 py-3 font-mono text-[15px] leading-relaxed text-[#7A4A25]">
              m = t + s + b　（主存地址位数 = 标记 + 索引 + 块内偏移）
              <br />
              b = log₂(块大小 / 编址单位)　　s = log₂(组数)
              <br />
              组数 Q = Cache 数据容量 / (块大小 × 路数)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">量</th>
                    <th className="py-2.5 pr-4 font-semibold">表达式</th>
                    <th className="py-2.5 font-semibold">变量含义</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">主存地址位数</td>
                    <td className="py-3 pr-4 font-mono text-sm">m = log₂(N / 编址单位)</td>
                    <td className="py-3">N 为主存总容量；按字节编址时编址单位 = 1 B</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">块内偏移</td>
                    <td className="py-3 pr-4 font-mono text-sm">b = log₂(块大小 / 编址单位)</td>
                    <td className="py-3">块大小通常等于一次突发传输的数据量</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">索引位数</td>
                    <td className="py-3 pr-4 font-mono text-sm">s = log₂(组数 Q)</td>
                    <td className="py-3">直接映射时 Q 即行数；全相联时 s = 0</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">标记位数</td>
                    <td className="py-3 pr-4 font-mono text-sm">t = m − s − b</td>
                    <td className="py-3">标记越多，可区分的主存块越多</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">Cache 总位数</td>
                    <td className="py-3 pr-4 font-mono text-sm">行数 × (块位数 + t + 1 + d)</td>
                    <td className="py-3">d 为脏位（写回法取 1，写直达取 0）</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">所需芯片数</td>
                    <td className="py-3 pr-4 font-mono text-sm">(字数/片字数) × (字长/片字长)</td>
                    <td className="py-3">两项乘积即字位同时扩展的总片数</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">命中率</td>
                    <td className="py-3 pr-4 font-mono text-sm">H = N_hit / (N_hit + N_miss)</td>
                    <td className="py-3">缺失率 M = 1 − H</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">并行 EAT</td>
                    <td className="py-3 pr-4 font-mono text-sm">EAT = H·T_c + (1−H)·T_m</td>
                    <td className="py-3">Cache 与主存同时启动，命中则中止主存访问</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">串行 EAT</td>
                    <td className="py-3 pr-4 font-mono text-sm">EAT = T_c + (1−H)·T_m</td>
                    <td className="py-3">先查 Cache，缺失后再发起主存访问</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">两级 Cache</td>
                    <td className="py-3 pr-4 font-mono text-sm">T_L1 + M₁·(T_L2 + M₂·T_m)</td>
                    <td className="py-3">M₁、M₂ 分别为两级缺失率</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>
              <strong>推导要点：</strong>并行 EAT 的物理含义是“命中时只花 T_c，缺失时花 T_m 且 T_c 被覆盖”，
              因此权重直接取 H 与 1−H；串行 EAT 则必然先付出 T_c，缺失时再叠加上 T_m。
              两种模型结果不同，答题时必须按题目描述的硬件行为选择。
            </p>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>模块 3 · 易混概念深度对比</h2>
          </div>
          <div className={`space-y-5 ${BODY}`}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">维度</th>
                    <th className="py-2.5 pr-4 font-semibold">直接映射</th>
                    <th className="py-2.5 pr-4 font-semibold">全相联映射</th>
                    <th className="py-2.5 font-semibold">组相联映射</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">映射函数</td>
                    <td className="py-3 pr-4">行号 = 块号 mod 行数</td>
                    <td className="py-3 pr-4">块号 → 任意行</td>
                    <td className="py-3">组号 = 块号 mod 组数，组内任意</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">地址划分</td>
                    <td className="py-3 pr-4 font-mono text-sm">Tag | Index | Offset</td>
                    <td className="py-3 pr-4 font-mono text-sm">Tag | Offset</td>
                    <td className="py-3 font-mono text-sm">Tag | Index | Offset</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">比较器数量</td>
                    <td className="py-3 pr-4">1 个</td>
                    <td className="py-3 pr-4">行数个（全并行）</td>
                    <td className="py-3">路数个</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">冲突缺失</td>
                    <td className="py-3 pr-4">最严重，无替换策略</td>
                    <td className="py-3 pr-4">不存在冲突缺失</td>
                    <td className="py-3">随路数增加而减小</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">替换策略</td>
                    <td className="py-3 pr-4">无（硬件直接覆盖）</td>
                    <td className="py-3 pr-4">必须实现 LRU / FIFO / 随机</td>
                    <td className="py-3">组内需实现替换策略</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">查找延迟</td>
                    <td className="py-3 pr-4">最低（只需一次比对）</td>
                    <td className="py-3 pr-4">最高（多路并行比对 + 选择）</td>
                    <td className="py-3">中等</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">典型用途</td>
                    <td className="py-3 pr-4">早期小容量 Cache、TLB</td>
                    <td className="py-3 pr-4">小容量全相联 TLB</td>
                    <td className="py-3">L1/L2/L3 数据与指令 Cache</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">维度</th>
                    <th className="py-2.5 pr-4 font-semibold">写直达（Write-Through）</th>
                    <th className="py-2.5 font-semibold">写回（Write-Back）</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">写命中动作</td>
                    <td className="py-3 pr-4">同时写 Cache 与主存</td>
                    <td className="py-3">只写 Cache，置脏位 D = 1</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">写缺失</td>
                    <td className="py-3 pr-4">不写分配（No-Write-Allocate），直接写主存</td>
                    <td className="py-3">写分配（Write-Allocate），先调块再写</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">主存一致性</td>
                    <td className="py-3 pr-4">强，主存始终是最新值</td>
                    <td className="py-3">弱，需在替换时写回脏行</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">开销特征</td>
                    <td className="py-3 pr-4">写操作频繁访问总线，带宽压力大</td>
                    <td className="py-3">写操作快，替换时产生额外写回流量</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">特性</th>
                    <th className="py-2.5 pr-4 font-semibold">SRAM</th>
                    <th className="py-2.5 font-semibold">DRAM</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  {SRAM_ROWS.map((r, i) => (
                    <tr key={r.name} className={i === 0 ? 'border-b border-[#EFEAE1]' : ''}>
                      <td className="py-3 pr-4 font-semibold">{r.name}</td>
                      <td className="py-3 pr-4">{r.cell}；{r.speed}；{r.refresh}</td>
                      <td className="py-3">{r.use}；{r.cost}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] px-4 py-3">
              <strong>易混点：</strong>“Cache 容量”通常指<strong>数据容量</strong>，
              不含 Tag、有效位与脏位；题目若问“Cache 总位数”则必须逐行加上这些开销位。
              另外，组相联的“路数”与“组数”不可混用：行数 = 组数 × 路数。
            </p>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>模块 4 · 典型计算例题与分步解析</h2>
          </div>
          <div className={`space-y-6 ${BODY}`}>
            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 1：地址划分与 Cache 总位数</h3>
              <p className="mt-2">
                某机按字节编址，主存地址 <strong>32 位</strong>；Cache 数据容量 <strong>32 KB</strong>，
                块大小 <strong>64 B</strong>，采用<strong>4 路组相联</strong>与写回法。
                求 Tag / Index / Offset 位宽与 Cache 总位数。
              </p>
              <div className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                b = log₂(64 B / 1 B) = 6
                <br />
                行数 = 32 KB / 64 B = 512 行　→　组数 Q = 512 / 4 = 128
                <br />
                s = log₂128 = 7
                <br />
                t = 32 − 7 − 6 = 19
                <br />
                每行开销 = 19（Tag）+ 1（V）+ 1（D）= 21 bit
                <br />
                每行数据 = 64 × 8 = 512 bit
                <br />
                总位数 = 512 × (512 + 21) = 512 × 533 = 272 896 bit ≈ 33.3 KB
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                易错点：组数由“行数 ÷ 路数”得到，不是直接用容量除以块大小；
                写回法必须为每行额外计入 1 位脏位，否则总位数会少算 512 bit。
              </p>
            </div>

            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 2：平均访问时间 EAT 与加速比</h3>
              <p className="mt-2">
                Cache 存取时间 <strong>2 ns</strong>，主存存取时间 <strong>80 ns</strong>，命中率 <strong>95%</strong>。
                (1) 若采用并行访问，求 EAT；(2) 若先查 Cache、缺失再访存，求 EAT；
                (3) 相对“每次都直接访问主存”的加速比。
              </p>
              <div className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                (1) EAT = 0.95 × 2 + 0.05 × 80 = 1.9 + 4.0 = 5.9 ns
                <br />
                (2) EAT = 2 + 0.05 × 80 = 2 + 4.0 = 6.0 ns
                <br />
                (3) S = 80 / 5.9 ≈ 13.6（并行）；80 / 6.0 ≈ 13.3（串行）
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                易错点：并行模型的缺失项用 T_m 而非 T_c + T_m，因为命中时主存访问被中止；
                串行模型则必须先付 T_c。两种模型的差值正好是 M × T_c。
              </p>
            </div>

            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 3：命中率对 EAT 的敏感性</h3>
              <p className="mt-2">
                同上参数，若命中率从 95% 提升到 98%，并行 EAT 下降多少？命中率每提升 1 个百分点，
                EAT 减少多少？
              </p>
              <div className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                EAT(98%) = 0.98 × 2 + 0.02 × 80 = 1.96 + 1.6 = 3.56 ns
                <br />
                绝对下降 = 5.9 − 3.56 = 2.34 ns，相对下降 = 2.34 / 5.9 ≈ 39.7%
                <br />
                每 1 个百分点 ≈ (80 − 2) × 1% = 0.78 ns
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                易错点：EAT 对缺失率是线性的，斜率等于 T_m − T_c；
                这就是“提高命中率比单纯提高主频更有效”的定量依据。
              </p>
            </div>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Layers className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>速查：存储层次与映射对照</h2>
          </div>
          <div className={`space-y-3 ${BODY}`}>
            <p>
              <strong>层次由快到慢：</strong>寄存器 → L1 Cache → L2 Cache → L3 Cache → 主存 DRAM → SSD → HDD。
              每一层都是下一层部分内容的副本，容量逐级放大、单位成本逐级下降。
            </p>
            <p>
              <strong>缺失的三类来源：</strong> compulsory（首次访问，必然缺失）、
              capacity（容量不足，块被整体挤出）、conflict（映射冲突，行被同组其他块覆盖）。
              增大块大小可减少 compulsory 与部分 capacity 缺失，但过大会增加缺失代价与冲突概率。
            </p>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Grid3x3 className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>实验室：直接映射 vs 2 路组相联的命中与替换</h2>
          </div>
          <div className={`mb-5 ${BODY}`}>
            <p>
              同一访问序列在两种映射下会产生不同的命中率。切换模式后单步执行，
              观察 Tag 比对、有效位变化与替换决策；橙色高亮表示本次被访问的组与路。
            </p>
          </div>
          <CacheLab />
        </div>
      </section>
    </article>
  );
}

export default CacheMappingNote;
