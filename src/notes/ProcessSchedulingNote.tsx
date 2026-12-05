import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';

type Algo = 'FCFS' | 'SJF' | 'SRTF' | 'RR';

interface ProcDef {
  id: string;
  name: string;
  arrival: number;
  service: number;
  color: string;
}

interface SimStep {
  t: number;
  running: string | null;
  ready: string[];
  done: string[];
  remaining: Record<string, number>;
  note: string;
  gantt: GanttSeg[];
}

interface GanttSeg {
  pid: string | null;
  start: number;
  end: number;
}

interface ProcResult {
  id: string;
  name: string;
  arrival: number;
  service: number;
  finish: number | null;
  turnaround: number | null;
  weighted: number | null;
  waiting: number | null;
}

const DEFAULTS: ProcDef[] = [
  { id: 'P1', name: 'P1', arrival: 0, service: 4, color: '#7FA38D' },
  { id: 'P2', name: 'P2', arrival: 1, service: 3, color: '#C4925A' },
  { id: 'P3', name: 'P3', arrival: 2, service: 1, color: '#8B9FC7' },
  { id: 'P4', name: 'P4', arrival: 3, service: 2, color: '#B07C7C' },
];

const ALGOS: { id: Algo; label: string; desc: string }[] = [
  { id: 'FCFS', label: 'FCFS 先来先服务', desc: '按到达顺序排队，非抢占。公平直观，但短作业可能被长作业阻塞（护航效应）。' },
  { id: 'SJF', label: 'SJF 短作业优先（非抢占）', desc: '从就绪队列选择服务时间最短者运行。平均等待通常更小，但长作业可能饥饿。' },
  { id: 'SRTF', label: 'SRTF 最短剩余时间优先（抢占）', desc: 'SJF 的抢占版：新到达进程若剩余时间更短可抢占 CPU。平均等待更优，但切换开销与饥饿风险更大。' },
  { id: 'RR', label: 'RR 时间片轮转（可调 q）', desc: '每个进程轮流运行一个时间片 q。响应快、较公平；q 太大退化为 FCFS，q 太小上下文切换增多。' },
];

function cloneRemaining(procs: ProcDef[]): Record<string, number> {
  const m: Record<string, number> = {};
  for (const p of procs) m[p.id] = p.service;
  return m;
}

function pushGantt(gantt: GanttSeg[], pid: string | null, t: number) {
  const last = gantt[gantt.length - 1];
  if (last && last.pid === pid && last.end === t) last.end = t + 1;
  else gantt.push({ pid, start: t, end: t + 1 });
}

function simulate(procsInput: ProcDef[], algo: Algo, quantum: number): { steps: SimStep[]; gantt: GanttSeg[]; results: ProcResult[] } {
  const procs = [...procsInput].sort((a, b) => a.arrival - b.arrival || a.id.localeCompare(b.id));
  const remaining = cloneRemaining(procs);
  const done: string[] = [];
  const ready: string[] = [];
  const arrivedSeen = new Set<string>();
  const steps: SimStep[] = [];
  const gantt: GanttSeg[] = [];
  let t = 0;
  let running: string | null = null;
  let rrSliceUsed = 0;
  const q = Math.max(1, quantum);
  const maxT = Math.max(60, procs.reduce((s, p) => s + p.service, 0) + Math.max(0, ...procs.map((p) => p.arrival)) + 20);

  const enqueueArrivals = (time: number) => {
    const newly = procs
      .filter((p) => p.arrival === time && !arrivedSeen.has(p.id))
      .sort((a, b) => a.arrival - b.arrival || a.id.localeCompare(b.id));
    for (const p of newly) {
      arrivedSeen.add(p.id);
      if (remaining[p.id] > 0 && !ready.includes(p.id) && running !== p.id) ready.push(p.id);
    }
    return newly.map((p) => p.id);
  };

  const snapshot = (note: string) => {
    steps.push({ t, running, ready: [...ready], done: [...done], remaining: { ...remaining }, note, gantt: gantt.map((g) => ({ ...g })) });
  };

  enqueueArrivals(0);
  snapshot('t=0：初始时刻，检查到达进程并建立就绪队列。');

  while (done.length < procs.length && t < maxT) {
    if (!running && ready.length === 0) {
      const nextArrival = procs.filter((p) => !arrivedSeen.has(p.id)).sort((a, b) => a.arrival - b.arrival)[0];
      if (!nextArrival) break;
      if (t < nextArrival.arrival) {
        pushGantt(gantt, null, t);
        t += 1;
        const na = enqueueArrivals(t);
        snapshot(`t=${t}：CPU 空闲，等待进程到达。${na.length ? ` 新到达：${na.join(', ')}。` : ''}`);
        continue;
      }
    }

    if (algo === 'FCFS') {
      if (!running || remaining[running] === 0) running = ready.length > 0 ? ready.shift()! : null;
    } else if (algo === 'SJF') {
      if (!running || remaining[running] === 0) {
        if (ready.length > 0) {
          let best = 0;
          for (let i = 1; i < ready.length; i++) {
            const a = procs.find((p) => p.id === ready[i])!;
            const b = procs.find((p) => p.id === ready[best])!;
            if (a.service < b.service || (a.service === b.service && (a.arrival < b.arrival || (a.arrival === b.arrival && a.id < b.id)))) best = i;
          }
          running = ready.splice(best, 1)[0];
        } else running = null;
      }
    } else if (algo === 'SRTF') {
      const candidates = [...ready];
      if (running && remaining[running] > 0) candidates.push(running);
      if (candidates.length === 0) running = null;
      else {
        candidates.sort((x, y) => {
          const rx = remaining[x], ry = remaining[y];
          const px = procs.find((p) => p.id === x)!;
          const py = procs.find((p) => p.id === y)!;
          return rx - ry || px.arrival - py.arrival || x.localeCompare(y);
        });
        const chosen = candidates[0];
        if (running && chosen !== running) {
          if (!ready.includes(running) && remaining[running] > 0) ready.push(running);
          const idx = ready.indexOf(chosen);
          if (idx >= 0) ready.splice(idx, 1);
          running = chosen;
        } else if (!running) {
          const idx = ready.indexOf(chosen);
          if (idx >= 0) ready.splice(idx, 1);
          running = chosen;
        }
      }
    } else if (algo === 'RR') {
      if (!running && ready.length > 0) { running = ready.shift()!; rrSliceUsed = 0; }
      if (running && rrSliceUsed >= q) {
        if (remaining[running] > 0) ready.push(running);
        running = ready.length > 0 ? ready.shift()! : null;
        rrSliceUsed = 0;
      }
    }

    if (!running) {
      pushGantt(gantt, null, t);
      t += 1;
      const na = enqueueArrivals(t);
      snapshot(`t=${t}：CPU 空闲。${na.length ? ` 新到达：${na.join(', ')}。` : ''}`);
      continue;
    }

    remaining[running] -= 1;
    if (algo === 'RR') rrSliceUsed += 1;
    pushGantt(gantt, running, t);
    const ran = running;
    t += 1;
    const na = enqueueArrivals(t);

    let note = `t=${t}：CPU 运行 ${ran}（剩余 ${remaining[ran]}）。`;
    if (na.length > 0) note += ` 新到达：${na.join(', ')}。`;

    if (remaining[ran] === 0) {
      done.push(ran);
      note += ` ${ran} 完成。`;
      running = null;
      rrSliceUsed = 0;
    } else if (algo === 'RR' && rrSliceUsed >= q) {
      ready.push(ran);
      note += ` 时间片 q 用尽，${ran} 回到就绪队列尾部。`;
      running = null;
      rrSliceUsed = 0;
    } else {
      running = ran;
    }

    snapshot(note);
  }

  const finishMap: Record<string, number> = {};
  for (const seg of gantt) if (seg.pid) finishMap[seg.pid] = Math.max(finishMap[seg.pid] ?? 0, seg.end);
  const results: ProcResult[] = procs.map((p) => {
    const finish = finishMap[p.id] ?? null;
    const turnaround = finish !== null ? finish - p.arrival : null;
    const waiting = turnaround !== null ? turnaround - p.service : null;
    const weighted = turnaround !== null ? Number((turnaround / p.service).toFixed(2)) : null;
    return { id: p.id, name: p.name, arrival: p.arrival, service: p.service, finish, turnaround, weighted, waiting };
  });

  const merged: GanttSeg[] = [];
  for (const seg of gantt) {
    const last = merged[merged.length - 1];
    if (last && last.pid === seg.pid && last.end === seg.start) last.end = seg.end;
    else merged.push({ ...seg });
  }
  while (merged.length > 0 && merged[merged.length - 1].pid === null) merged.pop();

  if (steps.length > 0) {
    const last = steps[steps.length - 1];
    steps[steps.length - 1] = { ...last, gantt: merged.map((g) => ({ ...g })) };
  }

  return { steps, gantt: merged, results };
}

function avg(nums: Array<number | null>): string {
  const valid = nums.filter((n): n is number => n !== null);
  if (valid.length === 0) return '-';
  return (valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(2);
}

const StateDiagram: React.FC = () => (
  <svg viewBox="0 0 860 360" className="w-full" role="img" aria-label="进程五状态转换图">
    <defs>
      <marker id="osArrow" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
        <path d="M0,0 L10,5 L0,10 z" fill="#8C837A" />
      </marker>
      <marker id="osArrowG" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
        <path d="M0,0 L10,5 L0,10 z" fill="#6B8E78" />
      </marker>
      <marker id="osArrowA" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
        <path d="M0,0 L10,5 L0,10 z" fill="#C47A45" />
      </marker>
    </defs>
    <rect x="0" y="0" width="860" height="360" rx="18" fill="#FDFBF7" stroke="#E8E2D9" />
    <text x="430" y="30" textAnchor="middle" fontSize="16" fontWeight="700" fill="#2C2825">进程五状态转换模型</text>

    {[
      { x: 70, y: 150, w: 110, h: 56, label: '创建', sub: 'New', fill: '#F3EFE8', stroke: '#D8D0C5' },
      { x: 250, y: 150, w: 120, h: 56, label: '就绪', sub: 'Ready', fill: '#EFF5F1', stroke: '#B8D0C1' },
      { x: 470, y: 150, w: 120, h: 56, label: '运行', sub: 'Running', fill: '#FAF1E6', stroke: '#E3C6A4' },
      { x: 360, y: 270, w: 120, h: 56, label: '阻塞', sub: 'Blocked', fill: '#EEF2FA', stroke: '#C7D3E6' },
      { x: 680, y: 150, w: 110, h: 56, label: '终止', sub: 'Exit', fill: '#F8EFEF', stroke: '#DCC3C3' },
    ].map((n) => (
      <g key={n.label}>
        <rect x={n.x} y={n.y} width={n.w} height={n.h} rx="12" fill={n.fill} stroke={n.stroke} strokeWidth="1.5" />
        <text x={n.x + n.w / 2} y={n.y + 24} textAnchor="middle" fontSize="15" fontWeight="700" fill="#2C2825">{n.label}</text>
        <text x={n.x + n.w / 2} y={n.y + 42} textAnchor="middle" fontSize="12" fill="#78716C">{n.sub}</text>
      </g>
    ))}

    <path d="M 180 178 L 250 178" fill="none" stroke="#8C837A" strokeWidth="2" markerEnd="url(#osArrow)" />
    <text x="215" y="168" textAnchor="middle" fontSize="12" fill="#645D57">许可/提交</text>

    <path d="M 370 168 L 470 168" fill="none" stroke="#6B8E78" strokeWidth="2.2" markerEnd="url(#osArrowG)" />
    <text x="420" y="158" textAnchor="middle" fontSize="12" fill="#4F7A63" fontWeight="600">调度器选中</text>

    <path d="M 470 192 L 370 192" fill="none" stroke="#C47A45" strokeWidth="2.2" markerEnd="url(#osArrowA)" />
    <text x="420" y="214" textAnchor="middle" fontSize="12" fill="#A65E35" fontWeight="600">时间片到/被抢占</text>

    <path d="M 500 206 L 450 270" fill="none" stroke="#8C837A" strokeWidth="2" markerEnd="url(#osArrow)" />
    <text x="500" y="248" fontSize="12" fill="#645D57">等待 I/O / 事件</text>

    <path d="M 390 270 L 340 206" fill="none" stroke="#6B8E78" strokeWidth="2" markerEnd="url(#osArrowG)" />
    <text x="320" y="248" textAnchor="end" fontSize="12" fill="#4F7A63">I/O 完成 / 事件发生</text>

    <path d="M 590 178 L 680 178" fill="none" stroke="#8C837A" strokeWidth="2" markerEnd="url(#osArrow)" />
    <text x="635" y="168" textAnchor="middle" fontSize="12" fill="#645D57">执行结束/异常退出</text>

    <text x="430" y="332" textAnchor="middle" fontSize="12" fill="#78716C">关键点：只有“就绪”才有资格被调度；“阻塞”是等待事件，不占 CPU；时间片到会让运行态回到就绪态。</text>
  </svg>
);

const FormulaCard: React.FC<{ title: string; formula: string; note: string }> = ({ title, formula, note }) => (
  <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
    <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">{title}</div>
    <div className="mt-3 rounded-xl border border-[#EFEAE1] bg-white px-4 py-3 font-mono text-[15px] text-[#2C2825]">{formula}</div>
    <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">{note}</p>
  </div>
);

const GanttChart: React.FC<{ segments: GanttSeg[]; procs: ProcDef[]; currentT: number; maxT: number }> = ({ segments, procs, currentT, maxT }) => {
  const total = Math.max(1, maxT);
  const width = Math.max(760, total * 48 + 90);
  const height = 150;
  const left = 54;
  const top = 44;
  const barH = 40;
  const unit = 48;
  const colorOf = (pid: string | null) => (pid ? procs.find((p) => p.id === pid)?.color ?? '#D8D0C5' : '#F3EFE8');
  const labelOf = (pid: string | null) => (pid ? pid : '空闲');
  const ticks = Array.from({ length: total + 1 }, (_, i) => i);
  const visible = segments.filter((s) => s.start < currentT).map((s) => ({ ...s, end: Math.min(s.end, currentT) }));
  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" style={{ minWidth: width }} role="img" aria-label="CPU 调度甘特图">
        <rect x="0" y="0" width={width} height={height} rx="12" fill="#FFFFFF" />
        <text x="14" y={top + 26} fontSize="12" fill="#78716C">CPU</text>
        {ticks.map((tk) => (
          <g key={tk}>
            <line x1={left + tk * unit} y1={top - 8} x2={left + tk * unit} y2={top + barH + 12} stroke="#E8E2D9" strokeWidth="1" />
            <text x={left + tk * unit} y={top + barH + 30} textAnchor="middle" fontSize="12" fill="#78716C">{tk}</text>
          </g>
        ))}
        {visible.map((s, idx) => {
          const w = Math.max(0, (s.end - s.start) * unit);
          return (
            <g key={`${s.pid}-${s.start}-${idx}`}>
              <rect x={left + s.start * unit} y={top} width={w} height={barH} rx="6" fill={colorOf(s.pid)} stroke="#E6DFD3" />
              {w >= 28 && <text x={left + s.start * unit + w / 2} y={top + 25} textAnchor="middle" fontSize="13" fontWeight="700" fill={s.pid ? '#fff' : '#8C837A'}>{labelOf(s.pid)}</text>}
            </g>
          );
        })}
        <line x1={left + currentT * unit} y1={top - 12} x2={left + currentT * unit} y2={top + barH + 12} stroke="#C47A45" strokeWidth="2" />
        <text x={left + currentT * unit} y={top - 16} textAnchor="middle" fontSize="12" fill="#C47A45" fontWeight="700">t={currentT}</text>
      </svg>
    </div>
  );
};

const SchedulingLab: React.FC = () => {
  const [procs, setProcs] = useState<ProcDef[]>(DEFAULTS.map((p) => ({ ...p })));
  const [algo, setAlgo] = useState<Algo>('FCFS');
  const [quantum, setQuantum] = useState(2);
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const timerRef = useRef<number | null>(null);

  const sim = useMemo(() => simulate(procs, algo, quantum), [procs, algo, quantum]);
  const maxStep = Math.max(0, sim.steps.length - 1);
  const safeIndex = Math.min(stepIndex, maxStep);
  const step = sim.steps[safeIndex] ?? sim.steps[0];
  const currentT = step?.t ?? 0;
  const ganttMax = Math.max(10, ...sim.gantt.map((s) => s.end), currentT);

  const stop = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setPlaying(false);
  }, []);

  const reset = useCallback(() => { stop(); setStepIndex(0); }, [stop]);

  const next = useCallback(() => {
    setStepIndex((i) => {
      const nextIdx = Math.min(i + 1, maxStep);
      if (nextIdx === i) stop();
      return nextIdx;
    });
  }, [maxStep, stop]);

  const prev = useCallback(() => setStepIndex((i) => Math.max(0, i - 1)), []);

  const play = useCallback(() => {
    if (playing) { stop(); return; }
    if (safeIndex >= maxStep) setStepIndex(0);
    setPlaying(true);
  }, [playing, stop, safeIndex, maxStep]);

  useEffect(() => {
    if (!playing) return;
    timerRef.current = window.setInterval(() => {
      setStepIndex((i) => {
        if (i >= maxStep) {
          if (timerRef.current !== null) { window.clearInterval(timerRef.current); timerRef.current = null; }
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, 900);
    return () => { if (timerRef.current !== null) { window.clearInterval(timerRef.current); timerRef.current = null; } };
  }, [playing, maxStep]);

  useEffect(() => { setStepIndex(0); stop(); }, [algo, quantum, procs, stop]);

  const updateProc = (id: string, field: 'arrival' | 'service', value: number) => {
    setProcs((prev) => prev.map((p) => p.id === id ? { ...p, [field]: Math.max(field === 'arrival' ? 0 : 1, Math.min(20, Math.floor(value || 0))) } : p));
  };

  const colorOf = (id: string | null) => (id ? procs.find((p) => p.id === id)?.color ?? '#D8D0C5' : '#E8E2D9');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {ALGOS.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => setAlgo(a.id)}
            className={`rounded-full px-4 py-2 text-[15px] font-medium transition ${algo === a.id ? 'bg-[#2C2825] text-[#FAF8F5]' : 'border border-[#E6DFD3] bg-white text-[#645D57] hover:border-[#D5CCC0] hover:text-[#2C2825]'}`}
          >
            {a.label}
          </button>
        ))}
      </div>
      <p className="text-[15px] leading-relaxed text-[#57534E]">{ALGOS.find((a) => a.id === algo)?.desc}</p>

      <div className="grid gap-5 lg:grid-cols-[420px_minmax(0,1fr)]">
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[#2C2825]">
              <SlidersHorizontal className="h-5 w-5 text-amber-700" />
              <span className="text-[15px] font-bold">进程数据（可微调）</span>
            </div>
            <button type="button" onClick={() => setProcs(DEFAULTS.map((p) => ({ ...p })))} className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1.5 text-sm font-medium text-[#645D57] hover:bg-[#FAF8F5]">恢复默认</button>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[360px] text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#E8E2D9] text-[#78716C]">
                  <th className="py-2 pr-2 font-semibold">进程</th>
                  <th className="py-2 pr-2 font-semibold">到达时间</th>
                  <th className="py-2 pr-2 font-semibold">服务时间</th>
                  <th className="py-2 font-semibold">颜色</th>
                </tr>
              </thead>
              <tbody>
                {procs.map((p) => (
                  <tr key={p.id} className="border-b border-[#F0EBE2]">
                    <td className="py-2 pr-2 font-semibold text-[#2C2825]">{p.name}</td>
                    <td className="py-2 pr-2">
                      <input type="number" min={0} max={20} value={p.arrival} onChange={(e) => updateProc(p.id, 'arrival', Number(e.target.value))} className="w-20 rounded-lg border border-[#D8D0C5] bg-[#FAF8F5] px-2 py-1.5 text-[15px] text-[#2C2825]" />
                    </td>
                    <td className="py-2 pr-2">
                      <input type="number" min={1} max={20} value={p.service} onChange={(e) => updateProc(p.id, 'service', Number(e.target.value))} className="w-20 rounded-lg border border-[#D8D0C5] bg-[#FAF8F5] px-2 py-1.5 text-[15px] text-[#2C2825]" />
                    </td>
                    <td className="py-2"><span className="inline-block h-4 w-4 rounded-full" style={{ backgroundColor: p.color }} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {algo === 'RR' && (
            <div className="mt-4 rounded-xl border border-[#EFEAE1] bg-[#FAF8F5] p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[15px] font-semibold text-[#2C2825]">时间片 q</span>
                <span className="font-mono text-[15px] font-bold text-amber-800">q = {quantum}</span>
              </div>
              <div className="mt-3 flex gap-2">
                {[1, 2, 3].map((qv) => (
                  <button key={qv} type="button" onClick={() => setQuantum(qv)} className={`rounded-full px-4 py-2 text-sm font-semibold ${quantum === qv ? 'bg-amber-600 text-white' : 'border border-[#D8D0C5] bg-white text-[#645D57] hover:bg-[#FAF8F5]'}`}>q = {qv}</button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5">
          <div className="flex items-center gap-2 text-[#2C2825]">
            <Clock3 className="h-5 w-5 text-amber-700" />
            <span className="text-[15px] font-bold">实时状态（t = {currentT}）</span>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[#EFEAE1] bg-[#FAF8F5] p-4">
              <div className="text-sm font-semibold text-[#78716C]">CPU 正在运行</div>
              <div className="mt-3 min-h-[44px]">
                {step?.running ? (
                  <span className="inline-flex items-center rounded-full px-4 py-2 text-[15px] font-bold text-white" style={{ backgroundColor: colorOf(step.running) }}>{step.running}</span>
                ) : (
                  <span className="inline-flex items-center rounded-full border border-[#E6DFD3] bg-white px-4 py-2 text-[15px] font-medium text-[#8C837A]">空闲</span>
                )}
              </div>
            </div>
            <div className="rounded-xl border border-[#EFEAE1] bg-[#FAF8F5] p-4">
              <div className="text-sm font-semibold text-[#78716C]">就绪队列 Ready Queue</div>
              <div className="mt-3 flex min-h-[44px] flex-wrap gap-2">
                {(step?.ready.length ?? 0) === 0 ? (
                  <span className="text-[15px] text-[#8C837A]">（空）</span>
                ) : step?.ready.map((id, idx) => (
                  <span key={`${id}-${idx}`} className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[15px] font-semibold" style={{ borderColor: colorOf(id), color: '#2C2825', backgroundColor: '#fff' }}>
                    <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colorOf(id) }} />
                    {id}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-[#EFEAE1] bg-[#FAF8F5] p-4">
            <div className="text-sm font-semibold text-[#78716C]">剩余服务时间</div>
            <div className="mt-3 flex flex-wrap gap-2">
              {procs.map((p) => {
                const rem = step?.remaining[p.id] ?? p.service;
                const done = (step?.done ?? []).includes(p.id);
                return (
                  <span key={p.id} className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium ${done ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-[#E6DFD3] bg-white text-[#57534E]'}`}>
                    <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                    {p.name}: {rem}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-[#E6DFD3] bg-[#0F172A] p-4">
            <div className="text-sm font-bold tracking-wider text-[#D6C7A1] uppercase">当前时刻说明</div>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-100">{step?.note ?? '—'}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={prev} className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DFD3] bg-white px-4 py-2 text-sm font-medium text-[#3F3A36] hover:bg-[#FAF8F5]"><ChevronLeft className="h-4 w-4" />上一步 t-1</button>
        <button type="button" onClick={play} className="inline-flex items-center gap-1.5 rounded-full bg-[#2C2825] px-4 py-2 text-sm font-medium text-[#FAF8F5] hover:bg-[#3d3835]">{playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{playing ? '暂停' : '自动播放'}</button>
        <button type="button" onClick={next} className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DFD3] bg-white px-4 py-2 text-sm font-medium text-[#3F3A36] hover:bg-[#FAF8F5]">下一步 t+1 <ChevronRight className="h-4 w-4" /></button>
        <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DFD3] bg-white px-4 py-2 text-sm font-medium text-[#3F3A36] hover:bg-[#FAF8F5]"><RotateCcw className="h-4 w-4" />重置</button>
        <span className="ml-auto text-sm text-[#78716C]">步数：{safeIndex}/{maxStep} · 当前时钟 t={currentT}</span>
      </div>

      <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
        <div className="mb-3 flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-amber-700" />
          <h3 className="text-[15px] font-bold text-[#2C2825]">动态甘特图（Gantt Chart）</h3>
        </div>
        <GanttChart segments={sim.gantt} procs={procs} currentT={currentT} maxT={ganttMax} />
      </div>

      <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5">
        <div className="mb-3 flex items-center gap-2">
          <ArrowRight className="h-5 w-5 text-amber-700" />
          <h3 className="text-[15px] font-bold text-[#2C2825]">统计结果（按当前算法完整推演）</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[15px]">
            <thead>
              <tr className="border-b border-[#E8E2D9] text-[#78716C]">
                <th className="py-2 pr-3 font-semibold">进程</th>
                <th className="py-2 pr-3 font-semibold">到达时间</th>
                <th className="py-2 pr-3 font-semibold">服务时间</th>
                <th className="py-2 pr-3 font-semibold">完成时间</th>
                <th className="py-2 pr-3 font-semibold">周转时间</th>
                <th className="py-2 pr-3 font-semibold">带权周转时间</th>
                <th className="py-2 font-semibold">等待时间</th>
              </tr>
            </thead>
            <tbody>
              {sim.results.map((r) => (
                <tr key={r.id} className="border-b border-[#F0EBE2] text-[#4A443F]">
                  <td className="py-2 pr-3 font-semibold text-[#2C2825]">{r.name}</td>
                  <td className="py-2 pr-3">{r.arrival}</td>
                  <td className="py-2 pr-3">{r.service}</td>
                  <td className="py-2 pr-3">{r.finish ?? '-'}</td>
                  <td className="py-2 pr-3">{r.turnaround ?? '-'}</td>
                  <td className="py-2 pr-3">{r.weighted ?? '-'}</td>
                  <td className="py-2">{r.waiting ?? '-'}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-[#E8E2D9] font-semibold text-[#2C2825]">
                <td className="py-2 pr-3" colSpan={4}>平均值</td>
                <td className="py-2 pr-3">{avg(sim.results.map((r) => r.turnaround))}</td>
                <td className="py-2 pr-3">{avg(sim.results.map((r) => r.weighted))}</td>
                <td className="py-2">{avg(sim.results.map((r) => r.waiting))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#78716C]">注：周转时间 = 完成时间 - 到达时间；带权周转时间 = 周转时间 / 服务时间；等待时间 = 周转时间 - 服务时间。</p>
      </div>
    </div>
  );
};

export const ProcessSchedulingNote: React.FC = () => {
  return (
    <article className="mx-auto max-w-6xl space-y-10 px-4 py-6">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full border border-[#E6DFD3] bg-[#FAF8F5] px-3 py-1 text-sm font-semibold tracking-wide text-[#57534E]">OS.02 · 进程管理</span>
          <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-sm font-semibold tracking-wide text-amber-800">操作系统</span>
          <span className="text-sm text-[#78716C]">阅读约 12 分钟</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">CPU 进程调度：五大经典算法与甘特图计算实验室</h1>
        <p className="max-w-4xl text-[15px] leading-relaxed text-[#57534E]">
          CPU 调度决定“就绪队列里谁先上 CPU、跑多久、何时被抢占”。掌握进程状态转换、调度指标和
          FCFS / SJF / SRTF / RR 的手算规则，是操作系统期末计算题的核心。
        </p>
      </header>

      <section className="space-y-5">
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">进程五状态转换模型</div>
          <p className="mb-4 text-[15px] leading-relaxed text-[#57534E]">
            进程从<strong>创建</strong>进入<strong>就绪</strong>队列，等待调度器选中后进入<strong>运行</strong>。
            运行中若等待 I/O 会进入<strong>阻塞</strong>；I/O 完成后回到就绪。时间片用尽或被抢占会从运行回到就绪。
            执行结束后进入<strong>终止</strong>。
          </p>
          <div className="overflow-x-auto"><div className="min-w-[760px]"><StateDiagram /></div></div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <FormulaCard title="周转时间" formula="周转时间 = 完成时间 - 到达时间" note="衡量一个进程从到达到完成经历的总时间，包含等待、运行、可能的排队时间。" />
          <FormulaCard title="带权周转时间" formula="带权周转时间 = 周转时间 / 服务时间" note="消除服务时间长短的影响：值越接近 1 越理想，说明等待占比越小。" />
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">四类经典算法对比（含饥饿风险）</div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#E8E2D9] text-[#78716C]">
                  <th className="py-2 pr-3 font-semibold">算法</th>
                  <th className="py-2 pr-3 font-semibold">核心规则</th>
                  <th className="py-2 pr-3 font-semibold">优点</th>
                  <th className="py-2 pr-3 font-semibold">缺点 / 饥饿</th>
                </tr>
              </thead>
              <tbody className="text-[#4A443F]">
                <tr className="border-b border-[#F0EBE2] align-top">
                  <td className="py-3 pr-3 font-semibold text-[#2C2825]">FCFS</td>
                  <td className="py-3 pr-3">按到达先后，非抢占</td>
                  <td className="py-3 pr-3">实现简单、公平直观</td>
                  <td className="py-3 pr-3">短作业可能被长作业阻塞（护航效应）；对短作业不友好</td>
                </tr>
                <tr className="border-b border-[#F0EBE2] align-top">
                  <td className="py-3 pr-3 font-semibold text-[#2C2825]">SJF（非抢占）</td>
                  <td className="py-3 pr-3">就绪队列中服务时间最短者先运行</td>
                  <td className="py-3 pr-3">平均等待/周转时间通常更小</td>
                  <td className="py-3 pr-3">长作业可能饥饿；需要预知服务时间</td>
                </tr>
                <tr className="border-b border-[#F0EBE2] align-top">
                  <td className="py-3 pr-3 font-semibold text-[#2C2825]">SRTF（抢占）</td>
                  <td className="py-3 pr-3">剩余时间最短者优先，可抢占</td>
                  <td className="py-3 pr-3">平均等待时间更优（抢占版 SJF）</td>
                  <td className="py-3 pr-3">抢占/切换开销更大；长作业饥饿风险更明显</td>
                </tr>
                <tr className="align-top">
                  <td className="py-3 pr-3 font-semibold text-[#2C2825]">RR 时间片轮转</td>
                  <td className="py-3 pr-3">每个进程轮流运行一个时间片 q</td>
                  <td className="py-3 pr-3">响应快、公平，适合分时系统</td>
                  <td className="py-3 pr-3">q 太大退化为 FCFS；q 太小上下文切换多；一般不“饥饿”但周转受 q 影响</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="space-y-5 border-t border-[#E8E2D9] pt-8">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">进程调度单步模拟器与动态甘特图</h2>
        </div>
        <p className="text-[15px] leading-relaxed text-[#57534E]">
          调整进程到达/服务时间，切换算法后单步推进时钟，观察就绪队列、CPU 运行槽位与甘特图如何同步变化。
        </p>
        <SchedulingLab />
      </section>
    </article>
  );
};

export default ProcessSchedulingNote;
