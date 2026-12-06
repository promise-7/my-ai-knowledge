import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Layers, Pause, Play, RotateCcw, Cpu, Grid3x3 } from 'lucide-react';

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
          <span className="text-sm text-[#78716C]">阅读约 22 分钟</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          存储层次金字塔：主存译码与 Cache 三大映射模拟器
        </h1>
        <p className="max-w-4xl text-[15px] leading-relaxed text-[#57534E]">
          为什么 CPU 那么快，却总要等内存？答案是<strong>存储层次 + 局部性原理</strong>。
          这一篇把金字塔、芯片扩容、地址切分和 Cache 映射全部拆开，并给你一台可单步观察命中与替换的模拟器。
        </p>
      </header>

      <section className="space-y-6">
        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Layers className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>存储金字塔：用便宜的大仓库，撑起昂贵的小快柜</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>
              想象你是一个厨师。手边<strong>案板</strong>只放当前要切的几样菜（寄存器），
              身后<strong>保鲜柜</strong>放今天要用的食材（Cache），
              再远一点是<strong>冷库</strong>（主存），最外面是<strong>供应商仓库</strong>（外存）。
              案板最小但伸手就够；冷库很大但来回要时间；供应商仓库更大，但得开车去拉。
            </p>
            <p>
              计算机面临同样的矛盾：<strong>越快越贵，越慢越便宜</strong>。解决办法不是把所有存储器都做成最快，
              而是做成<strong>层次结构</strong>：把最常用的数据复制到上层，让 CPU 大多数时候只碰快的那一层。
              这套办法能成立，靠的是程序的<strong>局部性原理</strong>：
            </p>
            <ul className="ml-1 list-disc space-y-2 pl-5">
              <li>
                <strong>时间局部性：</strong>刚访问过的数据，很可能马上再次访问。比如循环里的变量 i。
              </li>
              <li>
                <strong>空间局部性：</strong>刚访问过的地址附近，很可能马上被访问。比如遍历数组 a[0]、a[1]、a[2]。
              </li>
            </ul>
            <p>
              于是整台机器形成 <strong>寄存器 → Cache → 主存 → 外存</strong> 的金字塔。
              平均访问时间 = 命中率 × 快层时间 + 缺失率 × 慢层时间。
              只要命中率足够高，整体表现就接近快层。
            </p>
          </div>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#E8E2D9] bg-white p-5">
            <div className="min-w-[720px]">
              <PyramidSvg />
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                  <th className="py-2.5 pr-4 font-semibold">类型</th>
                  <th className="py-2.5 pr-4 font-semibold">存储单元</th>
                  <th className="py-2.5 pr-4 font-semibold">速度</th>
                  <th className="py-2.5 pr-4 font-semibold">典型用途</th>
                  <th className="py-2.5 pr-4 font-semibold">刷新</th>
                  <th className="py-2.5 font-semibold">成本</th>
                </tr>
              </thead>
              <tbody>
                {SRAM_ROWS.map((r) => (
                  <tr key={r.name} className="border-b border-[#EFEAE1] last:border-0">
                    <td className="py-3 pr-4 font-semibold text-[#2C2825]">{r.name}</td>
                    <td className="py-3 pr-4 text-[#57534E]">{r.cell}</td>
                    <td className="py-3 pr-4 text-[#57534E]">{r.speed}</td>
                    <td className="py-3 pr-4 text-[#57534E]">{r.use}</td>
                    <td className="py-3 pr-4 text-[#57534E]">{r.refresh}</td>
                    <td className="py-3 text-[#57534E]">{r.cost}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={`mt-3 ${BODY}`}>
            <strong>一句话：</strong>SRAM 用触发器存 0/1，快但占地；DRAM 用电容存电荷，密但会漏，所以必须周期性刷新。
            Cache 用 SRAM，主存用 DRAM。
          </p>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Cpu className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>主存芯片：地址线定容量，数据线定字长</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>
              一块存储芯片就像一个带编号的抽屉柜：<strong>地址线</strong>决定有多少个抽屉（容量），
              <strong>数据线</strong>决定每个抽屉一次能放多少位（字长）。
              如果一个芯片有 A 根地址线、D 根数据线，它的容量就是 <strong>2^A × D 位</strong>。
            </p>
            <p>
              例如 <strong>2K × 8 位</strong> 芯片：2K = 2¹¹，所以需要 <strong>11 根地址线</strong>；
              8 位字长，所以需要 <strong>8 根数据线</strong>；总容量 2¹¹ × 8 = 16K 位 = 2 KB。
            </p>
            <p>
              <strong>手把手扩容：</strong>要用 2K×8 位芯片拼出 <strong>8K×32 位</strong> 的存储器，需要多少片？
            </p>
            <ul className="ml-1 list-disc space-y-2 pl-5">
              <li>
                <strong>位扩展：</strong>字长从 8 位到 32 位，需要 32 ÷ 8 = <strong>4 片并联</strong>，
                它们共享地址线，各自贡献 8 位，拼成一个 2K×32 位的“大芯片”。
              </li>
              <li>
                <strong>字扩展：</strong>容量从 2K 到 8K，需要 8K ÷ 2K = <strong>4 组</strong>，
                用高位地址译码选择哪一组工作。
              </li>
              <li>
                <strong>总片数：</strong>4 × 4 = <strong>16 片</strong>。地址线共 13 根（2¹³ = 8K），
                其中低 11 根接片内地址，高 2 根送译码器选组。
              </li>
            </ul>
            <p>
              这就是“<strong>位扩展 + 字扩展</strong>”的套路：先横向拼字长，再纵向拼容量。
              做题时先算总容量比，再分别算两个维度，最后相乘。
            </p>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Grid3x3 className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>地址切分：Tag | Index | Offset 到底怎么来的</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>
              Cache 比主存小得多，所以多个主存块会争用同一个 Cache 行。硬件必须回答两个问题：
              <strong>“这个地址该放到哪一行？”</strong>和<strong>“这一行现在装的是不是我要的块？”</strong>。
              于是把物理地址切成三段：
            </p>
            <ul className="ml-1 list-disc space-y-2 pl-5">
              <li>
                <strong>Offset（块内偏移）：</strong>定位块内的第几个字节/字。块大小 64 B 就是 6 位。
              </li>
              <li>
                <strong>Index（组索引）：</strong>决定去哪一个组找。组数 256 就是 8 位。
              </li>
              <li>
                <strong>Tag（标签）：</strong>剩下所有高位，用来和行内存的 Tag 比对，确认是不是同一块。
              </li>
            </ul>
            <p>
              <strong>手算例题：</strong>某机 32 位地址，Cache 数据区 64 KB，块大小 64 B，4 路组相联。
            </p>
            <div className="rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
              块数 = 64 KB ÷ 64 B = 1024 块<br />
              组数 = 1024 ÷ 4 路 = 256 组 → Index = log₂256 = 8 位<br />
              Offset = log₂64 = 6 位<br />
              Tag = 32 − 8 − 6 = 18 位<br />
              地址格式：Tag 18 | Index 8 | Offset 6
            </div>
            <p>
              验证：地址 0x0000_0340 的 offset = 低 6 位 = 0，index = 接下来 8 位 = 0x0D（13），
              tag = 剩余高位 = 0。硬件先拿 index=13 找到第 13 组，再用 tag 与该组 4 路的 Tag 逐一比较，
              任意一路相等且有效位为 1，就是<strong>命中</strong>；否则<strong>缺失</strong>，需要从主存调入并可能替换。
            </p>
            <p>
              直接映射可以看成“每组只有 1 路”的特例；全相联则是“只有 1 组、所有行都可放”的另一个极端。
              组相联正好在硬件成本和命中率之间折中。
            </p>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Grid3x3 className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>实验室：直接映射 vs 2 路组相联，单步看命中与 LRU 替换</h2>
          </div>
          <div className={`mb-5 ${BODY}`}>
            <p>
              下面固定使用 <strong>32 个主存块（块号 0~31）</strong>、每块 4 个字（Offset 2 位）。
              直接映射有 8 行，地址切成 <strong>Tag 2 | Index 3 | Offset 2</strong>；
              2 路组相联有 4 组 × 2 路，地址切成 <strong>Tag 3 | Index 2 | Offset 2</strong>。
              默认访问序列专门制造冲突，切换两种模式对比命中率。
            </p>
          </div>
          <CacheLab />
        </div>
      </section>
    </article>
  );
}

export default CacheMappingNote;
