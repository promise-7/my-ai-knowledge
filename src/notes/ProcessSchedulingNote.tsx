import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Cpu,
  GraduationCap,
  Layers,
  Lightbulb,
  ListOrdered,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Timer,
  Users,
} from 'lucide-react';

type Algo = 'FCFS' | 'SJF' | 'SRTF' | 'RR' | 'MLFQ';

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
  levels: Record<string, number>;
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

/** 上半部分手算例题使用的数据：P1(0,7) / P2(2,4) / P3(4,1) */
const PRACTICE: ProcDef[] = [
  { id: 'P1', name: 'P1', arrival: 0, service: 7, color: '#7FA38D' },
  { id: 'P2', name: 'P2', arrival: 2, service: 4, color: '#C4925A' },
  { id: 'P3', name: 'P3', arrival: 4, service: 1, color: '#8B9FC7' },
];

const ALGOS: { id: Algo; label: string; desc: string }[] = [
  { id: 'FCFS', label: 'FCFS 先来先服务', desc: '按到达顺序排队，非抢占。公平直观，但短作业可能被长作业阻塞（护航效应）。' },
  { id: 'SJF', label: 'SJF 短作业优先（非抢占）', desc: '从就绪队列选择服务时间最短者运行。平均等待通常更小，但长作业可能饥饿。' },
  { id: 'SRTF', label: 'SRTF 最短剩余时间优先（抢占）', desc: 'SJF 的抢占版：新到达进程若剩余时间更短可抢占 CPU。平均等待更优，但切换开销与饥饿风险更大。' },
  { id: 'RR', label: 'RR 时间片轮转（可调 q）', desc: '每个进程轮流运行一个时间片 q。响应快、较公平；q 太大退化为 FCFS，q 太小上下文切换增多。' },
  {
    id: 'MLFQ',
    label: 'MLFQ 多级反馈队列',
    desc: '三级队列：L1 时间片 q、L2 时间片 2q、L3 先来先服务。用满整个时间片就降一级，新进程从 L1 进入——短任务快速跑完，长任务逐级下沉。本实验室为简化版，不含周期性“老化提升”。',
  },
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
  const levels: Record<string, number> = {};
  const levelsOf = (id: string) => levels[id] ?? 0;
  const arrivedSeen = new Set<string>();
  const steps: SimStep[] = [];
  const gantt: GanttSeg[] = [];
  let t = 0;
  let running: string | null = null;
  let rrSliceUsed = 0;
  const q = Math.max(1, quantum);
  const mlfqQuantum = (level: number) => (level === 0 ? q : level === 1 ? q * 2 : Number.POSITIVE_INFINITY);
  const maxT = Math.max(60, procs.reduce((s, p) => s + p.service, 0) + Math.max(0, ...procs.map((p) => p.arrival)) + 20);

  // MLFQ 专用：ready 始终按“队列级别升序 + 同级先来先服务”排列
  const enqueueLevel = (id: string, level: number) => {
    levels[id] = level;
    if (ready.includes(id)) return;
    let idx = 0;
    while (idx < ready.length && levelsOf(ready[idx]) <= level) idx += 1;
    ready.splice(idx, 0, id);
  };

  const enqueueArrivals = (time: number) => {
    const newly = procs
      .filter((p) => p.arrival === time && !arrivedSeen.has(p.id))
      .sort((a, b) => a.arrival - b.arrival || a.id.localeCompare(b.id));
    for (const p of newly) {
      arrivedSeen.add(p.id);
      if (remaining[p.id] > 0 && !ready.includes(p.id) && running !== p.id) {
        if (algo === 'MLFQ') enqueueLevel(p.id, 0);
        else ready.push(p.id);
      }
    }
    return newly.map((p) => p.id);
  };

  const snapshot = (note: string) => {
    steps.push({
      t,
      running,
      ready: [...ready],
      done: [...done],
      remaining: { ...remaining },
      levels: { ...levels },
      note,
      gantt: gantt.map((g) => ({ ...g })),
    });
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
    } else if (algo === 'MLFQ') {
      // 更高优先级（级别数字更小）的进程到达时，可以抢占当前的低优先级进程
      if (running && ready.length > 0 && levelsOf(ready[0]) < levelsOf(running)) {
        enqueueLevel(running, levelsOf(running));
        running = ready.shift()!;
        rrSliceUsed = 0;
      }
      if (!running && ready.length > 0) {
        running = ready.shift()!;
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
    if (algo === 'RR' || algo === 'MLFQ') rrSliceUsed += 1;
    pushGantt(gantt, running, t);
    const ran = running;
    const ranLevel = levelsOf(ran);
    t += 1;
    const na = enqueueArrivals(t);

    let note = `t=${t}：CPU 运行 ${ran}（剩余 ${remaining[ran]}${algo === 'MLFQ' ? `，位于 L${ranLevel + 1}` : ''}）。`;
    if (na.length > 0) note += ` 新到达：${na.join(', ')}${algo === 'MLFQ' ? '（进入 L1）' : ''}。`;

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
    } else if (algo === 'MLFQ' && rrSliceUsed >= mlfqQuantum(ranLevel)) {
      const nextLevel = Math.min(2, ranLevel + 1);
      enqueueLevel(ran, nextLevel);
      note += ` 时间片用尽，${ran} 从 L${ranLevel + 1} 降到 L${nextLevel + 1}。`;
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

const KitchenSvg: React.FC = () => (
  <svg viewBox="0 0 900 430" className="w-full" role="img" aria-label="程序、进程、线程与 PCB 的关系示意图">
    <defs>
      <marker id="kitArrow" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
        <path d="M0,0 L10,5 L0,10 z" fill="#8C837A" />
      </marker>
      <marker id="kitArrowBoth" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto">
        <path d="M0,0 L9,4.5 L0,9 z" fill="#8B9FC7" />
      </marker>
    </defs>

    <rect x="0" y="0" width="900" height="430" rx="18" fill="#FDFBF7" stroke="#E8E2D9" />
    <text x="450" y="30" textAnchor="middle" fontSize="16" fontWeight="700" fill="#2C2825">
      菜谱 · 厨房 · 帮工：程序 / 进程 / 线程
    </text>

    {/* 程序：硬盘上的菜谱 */}
    <rect x="24" y="112" width="190" height="240" rx="14" fill="#F3EFE8" stroke="#D8D0C5" strokeWidth="1.5" />
    <text x="119" y="142" textAnchor="middle" fontSize="14" fontWeight="700" fill="#2C2825">程序 Program</text>
    <text x="119" y="162" textAnchor="middle" fontSize="12" fill="#78716C">硬盘上的 .exe / .py</text>
    <rect x="44" y="176" width="150" height="106" rx="8" fill="#FDFBF7" stroke="#E6DFD3" />
    {[0, 1, 2, 3, 4].map((i) => (
      <rect key={i} x={58} y={192 + i * 17} width={i === 4 ? 66 : 122} height="6" rx="3" fill="#D8D0C5" />
    ))}
    <text x="119" y="306" textAnchor="middle" fontSize="12" fill="#645D57">静态：不运行、不占 CPU</text>
    <text x="119" y="328" textAnchor="middle" fontSize="12" fill="#645D57">同一份菜谱</text>
    <text x="119" y="346" textAnchor="middle" fontSize="12" fill="#645D57">可以照着做很多次</text>

    <path d="M 214 218 L 262 218" fill="none" stroke="#8C837A" strokeWidth="2" markerEnd="url(#kitArrow)" />
    <text x="238" y="206" textAnchor="middle" fontSize="11" fill="#645D57">启动</text>

    {/* 进程：独立厨房 */}
    <rect x="262" y="76" width="400" height="292" rx="16" fill="#EFF5F1" stroke="#B8D0C1" strokeWidth="1.5" />
    <text x="462" y="102" textAnchor="middle" fontSize="14" fontWeight="700" fill="#2C2825">进程 Process #1024（一间独立厨房）</text>

    <rect x="286" y="114" width="352" height="124" rx="10" fill="#FDFBF7" stroke="#B8D0C1" strokeDasharray="5 4" />
    <text x="462" y="134" textAnchor="middle" fontSize="12" fill="#4F7A63">共享：代码段 · 数据段 · 打开的文件</text>

    {[
      { cx: 350, tid: 'T1', label: '切菜' },
      { cx: 462, tid: 'T2', label: '炒菜' },
      { cx: 574, tid: 'T3', label: '摆盘' },
    ].map((th) => (
      <g key={th.tid}>
        <circle cx={th.cx} cy="180" r="24" fill="#FAF1E6" stroke="#E3C6A4" strokeWidth="1.5" />
        <text x={th.cx} y="186" textAnchor="middle" fontSize="13" fontWeight="700" fill="#8A5A2B">{th.tid}</text>
        <text x={th.cx} y="224" textAnchor="middle" fontSize="12" fill="#645D57">{th.label}（线程）</text>
      </g>
    ))}

    <rect x="344" y="252" width="236" height="58" rx="10" fill="#FAF1E6" stroke="#E3C6A4" strokeWidth="1.5" />
    <text x="462" y="274" textAnchor="middle" fontSize="12" fontWeight="600" fill="#8A5A2B">CPU 灶台：同一时刻只一个线程</text>
    <text x="462" y="294" textAnchor="middle" fontSize="11" fill="#8A5A2B">线程切换 ≈ 换一个帮工上灶</text>
    <text x="462" y="344" textAnchor="middle" fontSize="12" fill="#4F7A63">内存、文件、设备等资源由进程统一持有</text>

    {/* PCB：病历卡 */}
    <path d="M 662 218 L 710 218" fill="none" stroke="#8B9FC7" strokeWidth="2" markerEnd="url(#kitArrowBoth)" markerStart="url(#kitArrowBoth)" />
    <text x="686" y="208" textAnchor="middle" fontSize="11" fill="#5E6C8A">管理</text>

    <rect x="710" y="112" width="166" height="206" rx="14" fill="#EEF2FA" stroke="#C7D3E6" strokeWidth="1.5" />
    <text x="793" y="142" textAnchor="middle" fontSize="14" fontWeight="700" fill="#2C2825">PCB 病历卡</text>
    <text x="793" y="160" textAnchor="middle" fontSize="11" fill="#78716C">Process Control Block</text>
    <line x1="726" y1="170" x2="860" y2="170" stroke="#C7D3E6" />
    {[
      'PID：1024',
      '状态：就绪',
      'PC：0x1A2B',
      '页表：0x7F30',
      '文件表：3 项',
      '优先级：2',
    ].map((line, i) => (
      <text key={line} x="726" y={190 + i * 20} fontSize="11" fill="#3F4A5C" fontFamily="monospace">{line}</text>
    ))}

    <text x="450" y="396" textAnchor="middle" fontSize="12" fill="#57534E">
      程序 = 静态菜谱；进程 = 一次做菜的厨房现场（资源分配单位）；线程 = 厨房里的帮工（CPU 调度单位）。
    </text>
    <text x="450" y="418" textAnchor="middle" fontSize="12" fill="#57534E">
      PCB 是操作系统手里的“住院病历卡”：切换时先保存旧进程现场，再恢复新进程现场。
    </text>
  </svg>
);

const StateDiagram: React.FC = () => (
  <svg viewBox="0 0 900 500" className="w-full" role="img" aria-label="进程五状态转换图">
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
      <marker id="osArrowR" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
        <path d="M0,0 L10,5 L0,10 z" fill="#B03A3A" />
      </marker>
    </defs>

    <rect x="0" y="0" width="900" height="500" rx="18" fill="#FDFBF7" stroke="#E8E2D9" />
    <text x="450" y="32" textAnchor="middle" fontSize="16" fontWeight="700" fill="#2C2825">进程五状态转换模型（含“禁止直达”考点）</text>

    {[
      { x: 40, y: 100, w: 120, h: 60, label: '创建', sub: 'New', fill: '#F3EFE8', stroke: '#D8D0C5' },
      { x: 235, y: 100, w: 130, h: 60, label: '就绪', sub: 'Ready', fill: '#EFF5F1', stroke: '#B8D0C1' },
      { x: 460, y: 100, w: 130, h: 60, label: '运行', sub: 'Running', fill: '#FAF1E6', stroke: '#E3C6A4' },
      { x: 710, y: 100, w: 120, h: 60, label: '终止', sub: 'Exit', fill: '#F8EFEF', stroke: '#DCC3C3' },
      { x: 340, y: 300, w: 140, h: 60, label: '阻塞', sub: 'Blocked', fill: '#EEF2FA', stroke: '#C7D3E6' },
    ].map((n) => (
      <g key={n.label}>
        <rect x={n.x} y={n.y} width={n.w} height={n.h} rx="12" fill={n.fill} stroke={n.stroke} strokeWidth="1.5" />
        <text x={n.x + n.w / 2} y={n.y + 26} textAnchor="middle" fontSize="15" fontWeight="700" fill="#2C2825">{n.label}</text>
        <text x={n.x + n.w / 2} y={n.y + 45} textAnchor="middle" fontSize="12" fill="#78716C">{n.sub}</text>
      </g>
    ))}

    {/* 创建 -> 就绪 */}
    <path d="M 160 130 L 235 130" fill="none" stroke="#8C837A" strokeWidth="2" markerEnd="url(#osArrow)" />
    <text x="197" y="119" textAnchor="middle" fontSize="12" fill="#645D57">资源就绪</text>

    {/* 就绪 -> 运行 */}
    <path d="M 365 122 L 460 122" fill="none" stroke="#6B8E78" strokeWidth="2.2" markerEnd="url(#osArrowG)" />
    <text x="412" y="111" textAnchor="middle" fontSize="12" fill="#4F7A63" fontWeight="600">调度器选中</text>

    {/* 运行 -> 就绪 */}
    <path d="M 460 150 L 365 150" fill="none" stroke="#C47A45" strokeWidth="2.2" markerEnd="url(#osArrowA)" />
    <text x="412" y="174" textAnchor="middle" fontSize="12" fill="#A65E35" fontWeight="600">时间片到 / 被抢占</text>

    {/* 运行 -> 阻塞 */}
    <path d="M 505 160 L 440 300" fill="none" stroke="#8C837A" strokeWidth="2" markerEnd="url(#osArrow)" />
    <text x="588" y="226" fontSize="12" fill="#645D57">主动等 I/O</text>
    <text x="588" y="243" fontSize="12" fill="#8C837A">（读盘 / 网络 / sleep / 等锁）</text>

    {/* 阻塞 -> 就绪（绕左侧回到就绪队列） */}
    <path d="M 340 330 L 150 330 L 150 190 L 300 190 L 300 160" fill="none" stroke="#6B8E78" strokeWidth="2.2" markerEnd="url(#osArrowG)" />
    <text x="162" y="270" fontSize="12" fill="#4F7A63" fontWeight="600">I/O 完成</text>
    <text x="162" y="287" fontSize="12" fill="#4F7A63">被唤醒 → 回就绪队列</text>

    {/* 运行 -> 终止 */}
    <path d="M 590 130 L 710 130" fill="none" stroke="#8C837A" strokeWidth="2" markerEnd="url(#osArrow)" />
    <text x="650" y="119" textAnchor="middle" fontSize="12" fill="#645D57">结束 / 异常</text>

    {/* 禁止：阻塞 -> 运行 */}
    <path d="M 470 300 L 555 160" fill="none" stroke="#B03A3A" strokeWidth="2" strokeDasharray="7 5" markerEnd="url(#osArrowR)" />
    <circle cx="513" cy="230" r="12" fill="#FFFFFF" stroke="#B03A3A" strokeWidth="2" />
    <text x="513" y="236" textAnchor="middle" fontSize="15" fontWeight="700" fill="#B03A3A">✕</text>
    <rect x="596" y="286" width="276" height="32" rx="8" fill="#FBEAEA" stroke="#E5B8B8" />
    <text x="734" y="307" textAnchor="middle" fontSize="12" fontWeight="700" fill="#A33A3A">阻塞不能直接跳到运行态</text>

    <text x="450" y="446" textAnchor="middle" fontSize="12" fill="#4F7A63">
      ✅ 合法路径：创建 → 就绪 → 运行 → 阻塞 → 就绪（循环）／运行 → 终止
    </text>
    <text x="450" y="470" textAnchor="middle" fontSize="12" fill="#A33A3A">
      ❌ 非法路径：阻塞 → 运行（必须回就绪队列重新竞争 CPU）；就绪 → 阻塞（没拿到 CPU，无法主动发起 I/O）
    </text>
  </svg>
);

const ALGO_COMPARE_ROWS: { label: string; segments: GanttSeg[] }[] = [
  {
    label: 'FCFS',
    segments: [
      { pid: 'P1', start: 0, end: 7 },
      { pid: 'P2', start: 7, end: 11 },
      { pid: 'P3', start: 11, end: 12 },
    ],
  },
  {
    label: 'SJF 非抢占',
    segments: [
      { pid: 'P1', start: 0, end: 7 },
      { pid: 'P3', start: 7, end: 8 },
      { pid: 'P2', start: 8, end: 12 },
    ],
  },
  {
    label: 'SRTF 抢占',
    segments: [
      { pid: 'P1', start: 0, end: 2 },
      { pid: 'P2', start: 2, end: 4 },
      { pid: 'P3', start: 4, end: 5 },
      { pid: 'P2', start: 5, end: 7 },
      { pid: 'P1', start: 7, end: 12 },
    ],
  },
  {
    label: 'RR q=2',
    segments: [
      { pid: 'P1', start: 0, end: 2 },
      { pid: 'P2', start: 2, end: 4 },
      { pid: 'P1', start: 4, end: 6 },
      { pid: 'P3', start: 6, end: 7 },
      { pid: 'P2', start: 7, end: 9 },
      { pid: 'P1', start: 9, end: 12 },
    ],
  },
  {
    label: 'MLFQ 三级',
    segments: [
      { pid: 'P1', start: 0, end: 2 },
      { pid: 'P2', start: 2, end: 4 },
      { pid: 'P3', start: 4, end: 5 },
      { pid: 'P1', start: 5, end: 9 },
      { pid: 'P2', start: 9, end: 11 },
      { pid: 'P1', start: 11, end: 12 },
    ],
  },
];

const AlgoCompareGantt: React.FC = () => {
  const total = 12;
  const unit = 38;
  const left = 116;
  const top = 62;
  const rowH = 58;
  const barH = 30;
  const width = left + total * unit + 28;
  const height = top + ALGO_COMPARE_ROWS.length * rowH + 36;
  const colorOf = (pid: string | null) => (pid === 'P1' ? '#7FA38D' : pid === 'P2' ? '#C4925A' : pid === 'P3' ? '#8B9FC7' : '#F3EFE8');
  const ticks = Array.from({ length: total + 1 }, (_, i) => i);

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" style={{ minWidth: width }} role="img" aria-label="五种调度算法的甘特图对比">
        <rect x="0" y="0" width={width} height={height} rx="14" fill="#FFFFFF" />
        {ticks.map((tk) => (
          <g key={tk}>
            <line x1={left + tk * unit} y1={top - 12} x2={left + tk * unit} y2={height - 30} stroke="#F0EBE2" strokeWidth="1" />
            <text x={left + tk * unit} y={top - 18} textAnchor="middle" fontSize="11" fill="#8C837A">{tk}</text>
          </g>
        ))}

        {ALGO_COMPARE_ROWS.map((row, ri) => {
          const y = top + ri * rowH;
          return (
            <g key={row.label}>
              <text x={left - 14} y={y + 20} textAnchor="end" fontSize="12" fontWeight="600" fill="#3F3A36">{row.label}</text>
              {row.segments.map((seg, si) => {
                const w = (seg.end - seg.start) * unit;
                return (
                  <g key={`${row.label}-${si}`}>
                    <rect x={left + seg.start * unit} y={y} width={w} height={barH} rx="5" fill={colorOf(seg.pid)} stroke="#E6DFD3" />
                    {w >= 30 && (
                      <text x={left + seg.start * unit + w / 2} y={y + 20} textAnchor="middle" fontSize="12" fontWeight="700" fill="#FFFFFF">{seg.pid}</text>
                    )}
                  </g>
                );
              })}
            </g>
          );
        })}

        <text x={left} y={height - 8} fontSize="11" fill="#8C837A">时间轴（1 格 = 1 个时间单位）· 同一组数据，不同算法得到完全不同的等待体验</text>
      </svg>
    </div>
  );
};

interface TraceRow {
  pid: string;
  arrival: number;
  service: number;
  finish: number;
  color: string;
}

function avgOf(nums: number[]): string {
  if (nums.length === 0) return '-';
  return (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2);
}

const TraceTable: React.FC<{ rows: TraceRow[]; caption?: string }> = ({ rows, caption }) => {
  const computed = rows.map((r) => {
    const turnaround = r.finish - r.arrival;
    const waiting = turnaround - r.service;
    const weighted = turnaround / r.service;
    return { ...r, turnaround, waiting, weighted };
  });

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-[15px]">
        <thead>
          <tr className="border-b border-[#E8E2D9] text-[#78716C]">
            <th className="py-2 pr-3 font-semibold">进程</th>
            <th className="py-2 pr-3 font-semibold">到达时间</th>
            <th className="py-2 pr-3 font-semibold">服务时间</th>
            <th className="py-2 pr-3 font-semibold">完成时间</th>
            <th className="py-2 pr-3 font-semibold">周转时间</th>
            <th className="py-2 pr-3 font-semibold">等待时间</th>
            <th className="py-2 font-semibold">带权周转</th>
          </tr>
        </thead>
        <tbody className="text-[#4A443F]">
          {computed.map((r) => (
            <tr key={r.pid} className="border-b border-[#F0EBE2]">
              <td className="py-2 pr-3 font-semibold text-[#2C2825]">
                <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: r.color }} />
                {r.pid}
              </td>
              <td className="py-2 pr-3">{r.arrival}</td>
              <td className="py-2 pr-3">{r.service}</td>
              <td className="py-2 pr-3 font-semibold">{r.finish}</td>
              <td className="py-2 pr-3">{r.turnaround}</td>
              <td className="py-2 pr-3">{r.waiting}</td>
              <td className="py-2">{r.weighted.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-[#E8E2D9] font-semibold text-[#2C2825]">
            <td className="py-2 pr-3" colSpan={4}>平均值</td>
            <td className="py-2 pr-3">{avgOf(computed.map((r) => r.turnaround))}</td>
            <td className="py-2 pr-3">{avgOf(computed.map((r) => r.waiting))}</td>
            <td className="py-2">{avgOf(computed.map((r) => r.weighted))}</td>
          </tr>
        </tfoot>
      </table>
      {caption && <p className="mt-2 text-sm leading-relaxed text-[#78716C]">{caption}</p>}
    </div>
  );
};

const TraceTableColumns: React.FC = () => (
  <p className="mt-2 text-sm leading-relaxed text-[#78716C]">
    读表方法：完成时间取甘特图里该进程<strong>最后一段的右端点</strong>；周转 = 完成 − 到达；等待 = 周转 − 服务；带权 = 周转 ÷ 服务。
  </p>
);

const Callout: React.FC<{ tone?: 'amber' | 'rose' | 'emerald' | 'sky'; title: React.ReactNode; children: React.ReactNode }> = ({ tone = 'amber', title, children }) => {
  const tones: Record<string, string> = {
    amber: 'border-amber-200 bg-amber-50/70 text-amber-900',
    rose: 'border-rose-200 bg-rose-50/70 text-rose-900',
    emerald: 'border-emerald-200 bg-emerald-50/70 text-emerald-900',
    sky: 'border-sky-200 bg-sky-50/70 text-sky-900',
  };
  return (
    <div className={`rounded-2xl border p-5 ${tones[tone]}`}>
      <div className="text-sm font-bold tracking-wider uppercase">{title}</div>
      <div className="mt-2 space-y-2 text-[15px] leading-relaxed">{children}</div>
    </div>
  );
};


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
      <p className="text-sm leading-relaxed text-[#78716C]">
        统一约定：同一时刻既有新进程到达、又有进程时间片用完时，<strong>先收新到达，再把用完时间片的进程放回队尾</strong>；
        剩余时间相同时按到达时间早、编号小者优先。考试若题目另有约定，以题目为准。
      </p>

      <div className="grid gap-5 lg:grid-cols-[420px_minmax(0,1fr)]">
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[#2C2825]">
              <SlidersHorizontal className="h-5 w-5 text-amber-700" />
              <span className="text-[15px] font-bold">进程数据（可微调）</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => { setProcs(PRACTICE.map((p) => ({ ...p }))); setQuantum(2); }}
                className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-800 hover:bg-amber-100"
              >
                载入手算例题
              </button>
              <button type="button" onClick={() => setProcs(DEFAULTS.map((p) => ({ ...p })))} className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1.5 text-sm font-medium text-[#645D57] hover:bg-[#FAF8F5]">恢复默认</button>
            </div>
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

          {(algo === 'RR' || algo === 'MLFQ') && (
            <div className="mt-4 rounded-xl border border-[#EFEAE1] bg-[#FAF8F5] p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[15px] font-semibold text-[#2C2825]">{algo === 'MLFQ' ? '基础时间片 q（L1）' : '时间片 q'}</span>
                <span className="font-mono text-[15px] font-bold text-amber-800">q = {quantum}</span>
              </div>
              <div className="mt-3 flex gap-2">
                {[1, 2, 3].map((qv) => (
                  <button key={qv} type="button" onClick={() => setQuantum(qv)} className={`rounded-full px-4 py-2 text-sm font-semibold ${quantum === qv ? 'bg-amber-600 text-white' : 'border border-[#D8D0C5] bg-white text-[#645D57] hover:bg-[#FAF8F5]'}`}>q = {qv}</button>
                ))}
              </div>
              {algo === 'MLFQ' && (
                <p className="mt-3 text-sm leading-relaxed text-[#78716C]">
                  当前配置：L1 时间片 {quantum}，L2 时间片 {quantum * 2}，L3 先来先服务（不再降级）。
                </p>
              )}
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
                  <span className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-[15px] font-bold text-white" style={{ backgroundColor: colorOf(step.running) }}>
                    {step.running}
                    {algo === 'MLFQ' && <span className="text-xs font-semibold text-white/85">L{(step.levels[step.running] ?? 0) + 1}</span>}
                  </span>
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
                    {algo === 'MLFQ' && (
                      <span className="rounded bg-[#EFEAE1] px-1.5 py-0.5 text-xs font-bold text-[#6B6258]">L{(step?.levels[id] ?? 0) + 1}</span>
                    )}
                  </span>
                ))}
              </div>
              {algo === 'MLFQ' && (
                <p className="mt-2 text-sm leading-relaxed text-[#78716C]">队列按 L1 → L2 → L3 顺序服务；同一级别内先来先服务。</p>
              )}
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
          <span className="text-sm text-[#78716C]">阅读约 30 分钟</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">CPU 进程调度：五大经典算法与甘特图计算实验室</h1>
        <p className="max-w-4xl text-[15px] leading-relaxed text-[#57534E]">
          一个 CPU 核心同一时刻只能执行一条指令，可你的电脑却能一边放歌、一边刷网页、一边下载文件。这背后靠的就是
          <strong>进程调度</strong>：操作系统给“谁先上 CPU、能跑多久、什么时候换人”定规矩。
          本页从菜谱与厨房讲起，把程序 / 进程 / 线程、五状态转换、四大经典算法与 MLFQ、
          以及期末必考的周转时间手算，全部拆成零基础也能跟下来的步骤；下半部分可以亲手单步推演。
        </p>
      </header>

      <section className="space-y-6">
        {/* ============ 0. 调度到底在干嘛 ============ */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">先把问题说人话：CPU 为什么要排队？</h2>
          </div>
          <div className="space-y-4 text-[15px] leading-relaxed text-[#4A443F]">
            <p>
              把 CPU 想成医院里<strong>唯一的一间诊室</strong>，把每个进程想成<strong>一位病人</strong>。
              病人可能几十上百位，诊室只有一间，医生一次只能看一位。于是必须有人安排：
              谁先进诊室、看几分钟、时间到了要不要换下一位、急诊病人要不要插队。这个“安排的人”就是
              <strong>调度器（Scheduler）</strong>，它手里的规则就是<strong>调度算法</strong>。
            </p>
            <p>
              病人做完检查、在候诊区等着叫号，这个候诊区就是<strong>就绪队列（Ready Queue）</strong>：
              里面的进程<strong>万事俱备，只差 CPU</strong>。医生正在看的那位，就是<strong>运行态</strong>。
              如果某位病人要先去拍片、等化验结果，他会被请出候诊区——这就是<strong>阻塞态</strong>：
              不是医生不给他看，而是<strong>条件还不满足，给他诊室也没用</strong>。
            </p>
            <p>
              所以“进程调度”实际上只回答三个问题。把这三个问题想明白，后面所有算法都只是不同的回答方式：
            </p>
          </div>

          <div className="mt-5 grid gap-3 md:grid-cols-3">
            {[
              { q: '① 选谁？', a: '从就绪队列里挑一个进程上 CPU。可以按到达先后、按作业长短、按优先级，或者轮流来。' },
              { q: '② 跑多久？', a: '一直跑到结束（非抢占），还是最多跑一个时间片就被换下（抢占）。' },
              { q: '③ 何时换？', a: '进程自己结束、主动等 I/O、时间片用完，还是有更高优先级的进程到达。' },
            ].map((item) => (
              <div key={item.q} className="rounded-xl border border-[#EFEAE1] bg-white p-4">
                <div className="text-[15px] font-bold text-[#2C2825]">{item.q}</div>
                <p className="mt-2 text-sm leading-relaxed text-[#57534E]">{item.a}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              <strong>关键直觉：</strong>调度没有“全能冠军”。想让短作业快点完成，长作业就可能被饿死；想绝对公平地轮流，
              周转时间就会变长；想减少切换开销，响应就会变慢。所有算法都是在
              <strong>公平、效率、响应速度、切换开销</strong>之间做取舍。考试问“哪个最好”，一定要先看它问的是
              <strong>平均等待时间、平均周转时间，还是响应时间</strong>。
            </p>
          </div>
        </div>

        {/* ============ 1. 程序 vs 进程 vs 线程 ============ */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <ChefHat className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">程序 vs 进程 vs 线程：菜谱、厨房与帮工</h2>
          </div>
          <div className="space-y-4 text-[15px] leading-relaxed text-[#4A443F]">
            <p>
              这三个词是操作系统第一章的“经典三连问”，很多人背了定义还是不会用。我们换成一个厨房场景，一次记牢：
              <strong>菜谱 → 厨房现场 → 帮工</strong>。
            </p>
            <p>
              <strong>程序（Program）= 菜谱。</strong>它是一份静态的、写在硬盘上的文件，比如
              <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono text-[14px]">chrome.exe</code> 或你写的
              <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono text-[14px]">hello.py</code>。
              菜谱放在书架上，不会自己开火、不会占灶台、也不会“进行到一半”。程序只是一堆指令和数据的集合，
              <strong>不运行就没有生命</strong>，操作系统根本不会调度它。同一份菜谱可以照着做无数次，所以
              <strong>同一个程序可以对应多个进程</strong>。
            </p>
            <p>
              <strong>进程（Process）= 一次真实的做菜现场。</strong>你双击程序，操作系统把菜谱“加载”进内存，
              给它分配独立的灶台、食材、锅碗（也就是<strong>独立的虚拟地址空间、页表、文件描述符表</strong>），
              再发一张工号牌（<strong>PID</strong>），这才诞生一个进程。进程是
              <strong>程序的一次执行实例</strong>，它有状态、有进度、会占资源。双击两次 Chrome，就是两间独立厨房：
              各有各的食材和锅，一个烧糊了通常不会把另一个的菜也毁掉。
            </p>
            <p>
              <strong>线程（Thread）= 同一间厨房里的多个帮工。</strong>一个进程可以雇好几个帮工：一个切菜、一个炒菜、
              一个摆盘。他们<strong>共享同一间厨房</strong>——同一份代码段、数据段、打开的文件和设备；但每个人有自己的
              <strong>手头进度</strong>（程序计数器 PC、寄存器现场）和<strong>自己的案板</strong>（线程栈）。
              CPU 真正切换执行的是“帮工”，所以教科书会说：
              <strong>进程是资源分配的基本单位，线程是 CPU 调度的基本单位。</strong>
            </p>
            <p>
              这也解释了三件常见的事：为什么浏览器一个标签页崩了，别的标签页通常还能活？因为现代浏览器把不同标签页放进不同进程，
              进程之间有地址空间隔离；为什么多线程改同一个变量要加锁？因为帮工们共享同一份食材（共享数据段），
              两个人同时往锅里倒盐就会乱套；为什么创建线程比创建进程便宜？因为开一间新厨房要重新备齐所有资源，
              而多雇一个帮工只需要给他一块案板。
            </p>
          </div>

          <div className="mt-5 rounded-2xl border border-[#E8E2D9] bg-white p-5">
            <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">一张图看懂：菜谱、厨房、帮工与病历卡</div>
            <div className="overflow-x-auto">
              <div className="min-w-[820px]">
                <KitchenSvg />
              </div>
            </div>
          </div>

          <div className="mt-5 rounded-2xl border border-[#EFEAE1] bg-white p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Users className="h-4 w-4" />
              PCB（进程控制块）：每个进程的“住院病历卡”
            </div>
            <div className="space-y-3 text-[15px] leading-relaxed text-[#4A443F]">
              <p>
                医院里每位病人都有病历卡：姓名、床号、诊断、用药、检查进度。医生换班时，看一眼病历卡就能接手。
                操作系统管理进程也一样：它为每个进程维护一张 <strong>PCB（Process Control Block，进程控制块）</strong>，
                里面记录了这个进程的<strong>全部身份与现场信息</strong>。
              </p>
              <p>
                当 CPU 要从进程 A 切换到进程 B 时，操作系统做的核心动作就是：
                <strong>把 A 当前的寄存器、PC 等现场写回 A 的 PCB（保存现场）→ 找到 B 的 PCB → 按 B 的 PCB 恢复现场（恢复现场）→ 跳回 B 上次停下的位置继续跑</strong>。
                所以“进程切换”本质上就是<strong>换一张病历卡</strong>。所谓就绪队列、阻塞队列，也不过是把 PCB 用链表串起来的队列。
              </p>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {[
                'PID：进程身份证号',
                '状态：创建 / 就绪 / 运行 / 阻塞 / 终止',
                'PC：下一条要执行的指令地址',
                '寄存器现场：切换后能原样接着跑',
                '内存指针 / 页表：自己的地址空间',
                '打开文件表：正在用哪些文件',
                '优先级 / 调度参数',
                '记账信息：用了多少 CPU、等了多久',
                '父子进程关系',
              ].map((item) => (
                <div key={item} className="rounded-lg border border-[#EFEAE1] bg-[#FAF8F5] px-3 py-2 text-sm text-[#57534E]">{item}</div>
              ))}
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#E8E2D9] text-[#78716C]">
                  <th className="py-2 pr-3 font-semibold">对比维度</th>
                  <th className="py-2 pr-3 font-semibold">程序 Program</th>
                  <th className="py-2 pr-3 font-semibold">进程 Process</th>
                  <th className="py-2 font-semibold">线程 Thread</th>
                </tr>
              </thead>
              <tbody className="text-[#4A443F]">
                {[
                  ['本质', '静态的指令 + 数据', '程序的一次运行实例', '进程内的一条执行流'],
                  ['在哪', '硬盘上的文件', '内存 + PCB', '共享进程的内存'],
                  ['资源', '不拥有资源', '独立地址空间、文件、设备', '共享进程资源，仅有独立栈和寄存器'],
                  ['切换开销', '不存在切换', '大：换页表、刷 TLB、换地址空间', '小：同一地址空间内换栈和寄存器'],
                  ['崩溃影响', '不会“崩”', '进程间相互隔离', '一个线程崩可能拖垮整个进程'],
                  ['数量关系', '1 份菜谱', '同一程序可起多个进程', '一个进程可含多个线程'],
                  ['调度单位', '不是调度对象', '资源分配的基本单位', 'CPU 调度的基本单位'],
                ].map((row) => (
                  <tr key={row[0]} className="border-b border-[#F0EBE2] align-top">
                    <td className="py-2 pr-3 font-semibold text-[#2C2825]">{row[0]}</td>
                    <td className="py-2 pr-3">{row[1]}</td>
                    <td className="py-2 pr-3">{row[2]}</td>
                    <td className="py-2">{row[3]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
            <div className="text-sm font-bold tracking-wider text-emerald-900 uppercase">一句话收好</div>
            <p className="mt-2 text-[15px] leading-relaxed text-[#3F5B4A]">
              <strong>程序是菜谱，进程是照着菜谱开火的一次厨房现场，线程是厨房里同时干活的帮工，PCB 是每个进程的病历卡。</strong>
              菜谱可以复制很多份，厨房各自独立，帮工共享同一间厨房；操作系统则是那个拿着病历卡、安排谁上灶的厨房总管。
            </p>
          </div>
        </div>

        {/* ============ 2. 五状态 ============ */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Cpu className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">进程五状态：从“挂号”到“出院”的完整一生</h2>
          </div>
          <div className="space-y-4 text-[15px] leading-relaxed text-[#4A443F]">
            <p>
              一个进程不是“要么在跑、要么没跑”这么简单。它在一生中会经过五个状态，每个状态都对应“它现在能干什么、在等什么”。
              把这五个状态想成病人从进医院到出院的流程，就不会再混淆。
            </p>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {[
              { name: '创建 New', tag: '正在挂号建病历', desc: '操作系统刚收到“要启动一个程序”的请求，正在为它建立 PCB、分配内存、准备页表。资源还没齐，所以还不能进入候诊区，也不会被调度。', color: '#D8D0C5' },
              { name: '就绪 Ready', tag: '在候诊区等叫号', desc: '资源已经齐了，只差 CPU。它排在就绪队列里，随时可以被调度器选中。注意：就绪 ≠ 正在运行，它可能已经等了很久。', color: '#8FB39E' },
              { name: '运行 Running', tag: '正在诊室 / 正在灶台', desc: '拿到了 CPU，正在执行指令。单核 CPU 在同一时刻最多只有一个进程处于运行态；多核才可能同时有多个。', color: '#D9A36B' },
              { name: '阻塞 Blocked', tag: '去拍片、等化验', desc: '运行中主动请求 I/O（读硬盘、等网络、等用户输入）、调用 sleep、或者等一把锁。条件不满足，即使把 CPU 给它也执行不下去，于是被移出就绪队列，不占 CPU。', color: '#8B9FC7' },
              { name: '终止 Exit', tag: '出院', desc: '进程正常结束（main 返回 / exit）或被强制杀死（kill / 异常）。操作系统回收它的内存、文件等资源，注销 PCB。', color: '#C08A8A' },
            ].map((s) => (
              <div key={s.name} className="rounded-xl border border-[#EFEAE1] bg-white p-4">
                <div className="flex items-center gap-2">
                  <span className="inline-block h-3 w-3 rounded-full" style={{ backgroundColor: s.color }} />
                  <span className="text-[15px] font-bold text-[#2C2825]">{s.name}</span>
                  <span className="rounded-full bg-[#F3EFE8] px-2 py-0.5 text-xs font-semibold text-[#78716C]">{s.tag}</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[#57534E]">{s.desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-2xl border border-[#E8E2D9] bg-white p-5">
            <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">五状态转换图：每条箭头都问“为什么”</div>
            <div className="overflow-x-auto">
              <div className="min-w-[820px]">
                <StateDiagram />
              </div>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#E8E2D9] text-[#78716C]">
                  <th className="py-2 pr-3 font-semibold">转换</th>
                  <th className="py-2 pr-3 font-semibold">谁发起</th>
                  <th className="py-2 pr-3 font-semibold">触发原因（白话）</th>
                  <th className="py-2 font-semibold">考试提醒</th>
                </tr>
              </thead>
              <tbody className="text-[#4A443F]">
                {[
                  ['创建 → 就绪', '操作系统', 'PCB 建好、内存等资源分配完成，进程被放入就绪队列，开始等 CPU。', '叫“准入（admit）”；资源没齐不能进就绪。'],
                  ['就绪 → 运行', '调度器', '调度算法从就绪队列里选中了它，把 CPU 交给它。', '只有就绪态才有资格被调度。'],
                  ['运行 → 就绪', '操作系统（被动）', '时间片用完，或被更高优先级的进程抢占，被迫让出 CPU。', '进程自己并不想下来，是被迫的；不释放资源。'],
                  ['运行 → 阻塞', '进程自己（主动）', '主动请求 I/O、等待网络数据、sleep、等锁、等子进程结束。', '“主动等”才会阻塞；这是自愿行为。'],
                  ['阻塞 → 就绪', '操作系统（被动）', 'I/O 完成、事件到达、锁被释放，进程被唤醒，回到就绪队列重新排队。', '醒来只是“有资格跑”，不是“立刻跑”。'],
                  ['运行 → 终止', '进程或操作系统', '正常结束、exit、被 kill、发生不可恢复异常。', '资源回收，PCB 注销。'],
                ].map((row) => (
                  <tr key={row[0]} className="border-b border-[#F0EBE2] align-top">
                    <td className="py-3 pr-3 font-semibold text-[#2C2825]">{row[0]}</td>
                    <td className="py-3 pr-3">{row[1]}</td>
                    <td className="py-3 pr-3">{row[2]}</td>
                    <td className="py-3">{row[3]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-5">
            <Callout tone="rose" title="重点：为什么“阻塞态”绝对不能直接跳到“运行态”？">
              <p>
                这是五状态图里最高频的判断题，也是理解状态机的关键。原因有三层，层层都要能说出来：
              </p>
              <ol className="ml-1 list-decimal space-y-2 pl-5">
                <li>
                  <strong>能力上：</strong>阻塞是因为条件不满足（数据还没从硬盘读回来、锁还被别人拿着）。此时把 CPU 塞给它，
                  它也执行不下去，只能干等——白白浪费 CPU。
                </li>
                <li>
                  <strong>权限上：</strong>被唤醒只代表“现在可以跑了”，不代表“现在必须由它跑”。CPU 可能正被别的进程使用，
                  而且可能有优先级更高的进程也在等。必须回到就绪队列，让调度器按规则重新选一次，才公平。
                </li>
                <li>
                  <strong>状态机规则上：</strong>五状态图里根本没有“阻塞 → 运行”这条边。阻塞的唯一合法出口是
                  <strong>阻塞 → 就绪</strong>；之后再由调度器决定是否“就绪 → 运行”。考试画图多画这一条，直接扣分。
                </li>
              </ol>
              <p>
                用医院类比：病人拍完片子，是回到<strong>候诊区</strong>等叫号，而不是直接推门冲进诊室。
                拍完片只说明“检查做完了”，不说明“医生现在正好空闲”。
              </p>
            </Callout>
          </div>

          <div className="mt-4">
            <Callout tone="amber" title="两个最容易混的方向 + 一个常见补充">
              <p>
                <strong>运行 → 就绪：</strong>被时间片或抢占打断，是<strong>被动</strong>的；进程仍然健康，只是暂时下岗。<br />
                <strong>运行 → 阻塞：</strong>进程自己主动去等 I/O 或事件，是<strong>自愿</strong>的；不占 CPU。<br />
                <strong>就绪 → 阻塞：</strong>不存在。就绪进程根本没拿到 CPU，没有执行指令，怎么可能“主动发起 I/O”？
              </p>
              <p>
                有些教材会补一条 <strong>阻塞 → 终止</strong>：进程在等待中被 kill 或等待超时，就直接结束。这不是“阻塞 → 运行”，
                不违反上面的规则；答题时以你所用教材的图为准，但“阻塞不能直达运行”永远成立。
              </p>
            </Callout>
          </div>
        </div>

        {/* ============ 3. 调度指标 ============ */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Clock3 className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">调度指标词典：到底在算什么？</h2>
          </div>
          <div className="space-y-4 text-[15px] leading-relaxed text-[#4A443F]">
            <p>
              比较算法之前，得先有一把统一的尺子。所有计算题都围绕三个<strong>时间点</strong>展开：
              <strong>什么时候到（到达时间）</strong>、<strong>需要跑多久（服务时间）</strong>、<strong>什么时候彻底做完（完成时间）</strong>。
              其余指标都是从这三个数推出来的。
            </p>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#E8E2D9] text-[#78716C]">
                  <th className="py-2 pr-3 font-semibold">指标</th>
                  <th className="py-2 pr-3 font-semibold">常用符号</th>
                  <th className="py-2 pr-3 font-semibold">一句话理解</th>
                  <th className="py-2 font-semibold">计算方式</th>
                </tr>
              </thead>
              <tbody className="text-[#4A443F]">
                {[
                  ['到达时间', 'AT / Arrival', '进程进入就绪队列、开始排队的那一刻。', '题目直接给'],
                  ['服务时间', 'BT / Burst', '真正需要 CPU 的总时长，不含等待、不含 I/O。', '题目直接给'],
                  ['完成时间', 'CT / Finish', '进程最后一次离开 CPU、彻底做完的时刻。', '从甘特图最后一段右端读'],
                  ['周转时间', 'TAT', '从进店到离店的总时长：等待 + 运行 + 可能的阻塞。', 'TAT = CT − AT'],
                  ['等待时间', 'WT', '在就绪队列里干等的总时长，不含自己真正跑的时间。', 'WT = TAT − BT'],
                  ['响应时间', 'RT', '从到达到第一次拿到 CPU 的时间，交互体验的核心。', 'RT = 首次运行时刻 − AT'],
                  ['带权周转时间', 'W-TAT', '把周转时间按服务时间归一化，消除作业长短差异。', 'W-TAT = TAT ÷ BT'],
                ].map((row) => (
                  <tr key={row[0]} className="border-b border-[#F0EBE2] align-top">
                    <td className="py-2 pr-3 font-semibold text-[#2C2825]">{row[0]}</td>
                    <td className="py-2 pr-3 font-mono text-sm">{row[1]}</td>
                    <td className="py-2 pr-3">{row[2]}</td>
                    <td className="py-2">{row[3]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <FormulaCard
              title="周转时间"
              formula="周转时间 = 完成时间 − 到达时间"
              note="衡量一个进程从到达到彻底完成经历的总时间，包含排队等待、真正运行、以及等待 I/O 的时间。它回答的是“这位顾客从进门到离店花了多久”。"
            />
            <FormulaCard
              title="等待时间"
              formula="等待时间 = 周转时间 − 服务时间"
              note="把“自己真正被服务的时间”从总时长里扣掉，剩下的就是纯排队干等。它回答的是“这位顾客为了吃上这顿饭，白等了多久”。"
            />
            <FormulaCard
              title="带权周转时间"
              formula="带权周转时间 = 周转时间 ÷ 服务时间"
              note="长作业天然周转长，直接比不公平；除以服务时间后，越接近 1 越理想。因为周转时间至少等于服务时间，所以带权周转不会小于 1。"
            />
            <FormulaCard
              title="响应时间"
              formula="响应时间 = 首次运行时刻 − 到达时间"
              note="交互系统最在乎“多久有反应”。时间片轮转让每个进程尽快先跑一下，牺牲一点周转时间，换取更短的响应时间。"
            />
          </div>

          <div className="mt-5">
            <Callout tone="emerald" title="三条必须形成条件反射的直觉">
              <p>
                <strong>① 周转 = 等待 + 服务（+ 阻塞）。</strong>周转时间是“总账”，等待时间只是其中“干等”的那部分。
                题目给 I/O 时间时，周转里还要包含阻塞等待，不能只算就绪队列的等待。
              </p>
              <p>
                <strong>② 带权周转无限接近 1 最好。</strong>1 表示进程一到就立刻跑、中间一秒没等；越大说明等待占比越高。
                它专门用来比较“长短作业混在一起”时谁被耽误得更惨。
              </p>
              <p>
                <strong>③ 平均带权周转 ≠ 总周转 ÷ 总服务。</strong>必须先对每个进程分别算带权周转，再做算术平均。
                后者是“加权平均”，数值不一样，是期末最常见的扣分点之一。
              </p>
            </Callout>
          </div>
        </div>

        {/* ============ 4. 五大算法 ============ */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <ListOrdered className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">五大经典算法：同一组数据，五种排队方式</h2>
          </div>
          <div className="space-y-4 text-[15px] leading-relaxed text-[#4A443F]">
            <p>
              下面所有算法都用同一组极简数据，这样你才能看出“差别到底来自哪里”。假设单核 CPU、没有 I/O、忽略切换开销，
              1 个时间单位就是甘特图上的 1 格：
            </p>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              { pid: 'P1', arrival: 0, service: 7, note: '长作业，最先到', color: '#7FA38D' },
              { pid: 'P2', arrival: 2, service: 4, note: '中等作业，中途到', color: '#C4925A' },
              { pid: 'P3', arrival: 4, service: 1, note: '短作业，最后到', color: '#8B9FC7' },
            ].map((p) => (
              <div key={p.pid} className="rounded-xl border border-[#EFEAE1] bg-white p-4">
                <div className="flex items-center gap-2">
                  <span className="inline-block h-3 w-3 rounded-full" style={{ backgroundColor: p.color }} />
                  <span className="text-[15px] font-bold text-[#2C2825]">{p.pid}</span>
                  <span className="text-sm text-[#78716C]">到达 {p.arrival}，服务 {p.service}</span>
                </div>
                <p className="mt-2 text-sm text-[#57534E]">{p.note}</p>
              </div>
            ))}
          </div>

          <p className="mt-4 text-[15px] leading-relaxed text-[#4A443F]">
            为什么选这组数据？因为它把矛盾放大了：<strong>P1 很长且最先到</strong>，<strong>P3 很短却最后到</strong>。
            FCFS 会让 P3 陪跑，SJF 会让 P3 插队，SRTF 会在 P3 到达时立刻换人，RR 会让 P1 反复被切。
            先看下面这张“全家福”甘特图，有个整体印象，再逐个拆解：
          </p>

          <div className="mt-4 rounded-2xl border border-[#E8E2D9] bg-white p-4">
            <AlgoCompareGantt />
            <p className="mt-2 text-sm leading-relaxed text-[#78716C]">
              注意：RR 中 P1 在 9→12 看似连续，是因为其他进程都完成了，只剩它一个可运行；实际上每 2 格时间片仍会到期，
              只是没有别人可换。甘特图为了简洁把同色相邻段合并了。
            </p>
          </div>
        </div>

        {/* FCFS */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-[#2C2825] px-3 py-1 text-sm font-bold text-[#FAF8F5]">FCFS</span>
            <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">先来先服务：像超市只开一个收银台</h3>
            <span className="text-sm text-[#78716C]">非抢占 · 按到达顺序</span>
          </div>
          <div className="mt-4 space-y-4 text-[15px] leading-relaxed text-[#4A443F]">
            <p>
              规则最简单：<strong>谁先到，谁先上；一旦上了 CPU，就一直跑到结束或主动阻塞，中途不换人。</strong>
              超市只有一个收银台，顾客按到达顺序排成一队，前面的人没结完，后面的人只能等——哪怕后面的人只买一瓶水。
            </p>
            <p>
              用手算数据走一遍。注意每一步只问“现在谁是队首”：
            </p>
            <ol className="ml-1 list-decimal space-y-2 pl-5">
              <li><strong>t=0：</strong>只有 P1 到达，P1 上 CPU，从 0 一直跑到 7。P2 在 2 到达、P3 在 4 到达，都只能进就绪队列干等。</li>
              <li><strong>t=7：</strong>P1 完成。就绪队列里有 P2（2 到）和 P3（4 到），按到达顺序选 P2，跑 7→11。</li>
              <li><strong>t=11：</strong>P2 完成，只剩 P3，跑 11→12。</li>
              <li><strong>t=12：</strong>全部完成。甘特图就是 <strong>P1 0→7 | P2 7→11 | P3 11→12</strong>。</li>
            </ol>
          </div>

          <div className="mt-4">
            <TraceTable
              rows={[
                { pid: 'P1', arrival: 0, service: 7, finish: 7, color: '#7FA38D' },
                { pid: 'P2', arrival: 2, service: 4, finish: 11, color: '#C4925A' },
                { pid: 'P3', arrival: 4, service: 1, finish: 12, color: '#8B9FC7' },
              ]}
            />
            <TraceTableColumns />
          </div>

          <div className="mt-4">
            <Callout tone="rose" title="护航效应（Convoy Effect）：一个长作业堵死一串短作业">
              <p>
                看 P3：它只需要 <strong>1</strong> 个时间单位，却在 4 到达后等到 11 才被服务，12 才完成，
                等待时间 <strong>7</strong>，带权周转 <strong>8.00</strong>——意味着它的一生有 7/8 都耗在等待上。
                如果 P1 不是 7 而是 100，后面所有短作业都会被它“护航”着一起堵死。
              </p>
              <p>
                所以 FCFS 的“公平”只是<strong>先来后到的程序公平</strong>，对短作业和交互式用户并不友好。
                它实现简单、不会饥饿，适合批处理；但不适合分时系统和实时性要求高的场景。
              </p>
            </Callout>
          </div>
        </div>

        {/* SJF */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-[#2C2825] px-3 py-1 text-sm font-bold text-[#FAF8F5]">SJF</span>
            <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">短作业优先（非抢占）：让只买一瓶水的人先结账</h3>
            <span className="text-sm text-[#78716C]">非抢占 · 需要预知服务时间</span>
          </div>
          <div className="mt-4 space-y-4 text-[15px] leading-relaxed text-[#4A443F]">
            <p>
              规则：<strong>每次 CPU 空出来时，从“当前已经到达”的就绪队列里，挑服务时间最短的进程运行；一旦运行，就不中途打断。</strong>
              注意两个关键词：<strong>当前已经到达</strong>、<strong>非抢占</strong>。它不是一上来就把所有进程按服务时间排好序，
              而是每到一个决策点，只看眼前候诊区里的人。
            </p>
            <p>
              这正是零基础最容易错的地方。走一遍：
            </p>
            <ol className="ml-1 list-decimal space-y-2 pl-5">
              <li>
                <strong>t=0：</strong>只有 P1 到达。虽然 P1 服务 7 很长，但就绪队列里只有它，只能让它上，跑 0→7。
                <strong>不能因为“P3 更短”就把还没到达的 P3 拉进来</strong>。
              </li>
              <li><strong>t=7：</strong>P1 完成。此时就绪队列是 P2（服务 4）和 P3（服务 1），选更短的 P3，跑 7→8。</li>
              <li><strong>t=8：</strong>P3 完成，只剩 P2，跑 8→12。</li>
              <li>甘特图：<strong>P1 0→7 | P3 7→8 | P2 8→12</strong>。</li>
            </ol>
          </div>

          <div className="mt-4">
            <TraceTable
              rows={[
                { pid: 'P1', arrival: 0, service: 7, finish: 7, color: '#7FA38D' },
                { pid: 'P2', arrival: 2, service: 4, finish: 12, color: '#C4925A' },
                { pid: 'P3', arrival: 4, service: 1, finish: 8, color: '#8B9FC7' },
              ]}
            />
            <TraceTableColumns />
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <Callout tone="emerald" title="为什么平均等待更小？">
              <p>
                平均等待从 FCFS 的 <strong>4.00</strong> 降到 <strong>3.00</strong>，平均周转从 <strong>8.00</strong> 降到 <strong>7.00</strong>。
                原因很直观：短作业先走，就不会出现“只买一瓶水的人排在一百件商品后面”的浪费。
                在“所有进程同时到达、服务时间已知、不可抢占”的模型下，SJF 能让平均等待时间达到最小。
              </p>
            </Callout>
            <Callout tone="rose" title="代价：长作业会饿死，而且服务时间从哪来？">
              <p>
                如果系统源源不断地来服务时间为 1 的短作业，P2（服务 4）就会永远排在后面，<strong>饥饿（starvation）</strong>。
                SJF 还要求提前知道每个进程要跑多久，可现实里没人能精确预知。实际系统只能用历史数据做
                <strong>指数平均预测</strong>，预测错了就会退化。
              </p>
            </Callout>
          </div>
        </div>

        {/* SRTF */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-[#2C2825] px-3 py-1 text-sm font-bold text-[#FAF8F5]">SRTF</span>
            <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">最短剩余时间优先（抢占）：随时比较，谁短谁上</h3>
            <span className="text-sm text-[#78716C]">抢占 · SJF 的动态版</span>
          </div>
          <div className="mt-4 space-y-4 text-[15px] leading-relaxed text-[#4A443F]">
            <p>
              SRTF（Shortest Remaining Time First）就是<strong>会抢跑的 SJF</strong>：
              每当有新进程到达，或者当前进程完成，操作系统就把“当前进程剩余时间”和“就绪队列里所有人的剩余时间”放在一起比，
              <strong>谁剩得最少谁上</strong>；如果新来的更短，当前进程立刻被换下。这里的比较对象是
              <strong>剩余时间</strong>，不是原始服务时间。
            </p>
            <p>
              这组数据刚好能演示两次抢占。把每个“事件时刻”看成一个决策点：
            </p>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#E8E2D9] text-[#78716C]">
                  <th className="py-2 pr-3 font-semibold">时刻</th>
                  <th className="py-2 pr-3 font-semibold">发生了什么</th>
                  <th className="py-2 pr-3 font-semibold">剩余时间比较</th>
                  <th className="py-2 font-semibold">决定</th>
                </tr>
              </thead>
              <tbody className="text-[#4A443F]">
                {[
                  ['t=0', 'P1 到达', '只有 P1，剩 7', '运行 P1'],
                  ['t=2', 'P2 到达', 'P1 剩 5，P2 剩 4 → P2 更短', 'P2 抢占，P1 回就绪队列'],
                  ['t=4', 'P3 到达', 'P2 剩 2，P3 剩 1 → P3 更短', 'P3 抢占，P2 回就绪队列'],
                  ['t=5', 'P3 完成', 'P1 剩 5，P2 剩 2 → P2 更短', '运行 P2'],
                  ['t=7', 'P2 完成', '只剩 P1 剩 5', '运行 P1'],
                  ['t=12', 'P1 完成', '全部完成', '结束'],
                ].map((row) => (
                  <tr key={row[0]} className="border-b border-[#F0EBE2] align-top">
                    <td className="py-2 pr-3 font-semibold text-[#2C2825]">{row[0]}</td>
                    <td className="py-2 pr-3">{row[1]}</td>
                    <td className="py-2 pr-3">{row[2]}</td>
                    <td className="py-2">{row[3]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-3 text-[15px] leading-relaxed text-[#4A443F]">
            甘特图：<strong>P1 0→2 | P2 2→4 | P3 4→5 | P2 5→7 | P1 7→12</strong>。
            注意 P1 和 P2 都被切成了两段，最后一段的右端点才是完成时间。
          </p>

          <div className="mt-4">
            <TraceTable
              rows={[
                { pid: 'P1', arrival: 0, service: 7, finish: 12, color: '#7FA38D' },
                { pid: 'P2', arrival: 2, service: 4, finish: 7, color: '#C4925A' },
                { pid: 'P3', arrival: 4, service: 1, finish: 5, color: '#8B9FC7' },
              ]}
            />
            <TraceTableColumns />
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <Callout tone="emerald" title="这组数据里的最优平均等待">
              <p>
                平均等待 <strong>2.00</strong>、平均周转 <strong>6.00</strong>、平均带权 <strong>1.32</strong>，
                三项都是五种算法里最好的。原因：P3 一到就立刻把 CPU 抢过来，1 格跑完，没让短作业多等。
              </p>
            </Callout>
            <Callout tone="rose" title="抢占的代价：切换开销 + 长作业饥饿">
              <p>
                每次抢占都要保存现场、切换页表、刷新 TLB、影响缓存，真实系统里这些开销不小。P1 被切了两次，
                如果新短作业持续到达，长作业可能被无限次打断。所以实际系统不会“见短就无脑抢”，
                而是给抢占加条件（优先级、时间片、老化）。
              </p>
            </Callout>
          </div>

          <div className="mt-4">
            <Callout tone="sky" title="SJF 与 SRTF 的关系：一句话区分">
              <p>
                <strong>SJF 非抢占：</strong>“谁先上，谁跑完；下一个等它结束再挑。”<br />
                <strong>SRTF 抢占：</strong>“每一秒都重新比一次，谁剩余最短谁上。”<br />
                如果所有进程同时到达，没有新进程中途插入，两者结果完全一样；一旦有短作业中途到达，SRTF 就会抢。
              </p>
            </Callout>
          </div>
        </div>

        {/* RR */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-[#2C2825] px-3 py-1 text-sm font-bold text-[#FAF8F5]">RR</span>
            <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">时间片轮转：每人上台 2 秒，然后换下一个</h3>
            <span className="text-sm text-[#78716C]">抢占 · 分时系统的主力</span>
            <Timer className="h-5 w-5 text-amber-700" />
          </div>
          <div className="mt-4 space-y-4 text-[15px] leading-relaxed text-[#4A443F]">
            <p>
              规则：进程按到达顺序排成<strong>一个 FIFO 就绪队列</strong>。队首进程上 CPU，最多跑一个<strong>时间片 q</strong>；
              时间片用完（时钟中断）就把它放到<strong>队尾</strong>，再取新的队首。进程如果提前完成或主动阻塞，也会让出 CPU。
              就像老师让每个学生轮流回答 2 分钟，时间到就换人，谁也别想一直霸占话筒。
            </p>
            <p>
              取 <strong>q = 2</strong>，把队列变化一步步写出来。这里有一个考试常考的细节：
              <strong>t=2 时 P2 新到达，P1 的时间片也刚好用完</strong>。本页约定：<strong>先收新到达，再把用完时间片的进程放队尾</strong>。
            </p>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#E8E2D9] text-[#78716C]">
                  <th className="py-2 pr-3 font-semibold">时间段</th>
                  <th className="py-2 pr-3 font-semibold">CPU 运行</th>
                  <th className="py-2 pr-3 font-semibold">本段结束后的就绪队列</th>
                  <th className="py-2 font-semibold">说明</th>
                </tr>
              </thead>
              <tbody className="text-[#4A443F]">
                {[
                  ['0 → 2', 'P1', 'P2, P1', 'P1 用满 q；t=2 时 P2 到达，先入队，P1 再排到队尾'],
                  ['2 → 4', 'P2', 'P1, P3, P2', 't=4 时 P3 到达；P2 用满 q，排到队尾'],
                  ['4 → 6', 'P1', 'P3, P2, P1', 'P1 用满 q，排到队尾'],
                  ['6 → 7', 'P3', 'P2, P1', 'P3 只需 1 格，提前完成，不占满 q'],
                  ['7 → 9', 'P2', 'P1', 'P2 完成'],
                  ['9 → 12', 'P1', '空', '只剩 P1；每 2 格仍到期，但无人可换，继续跑完'],
                ].map((row) => (
                  <tr key={row[0]} className="border-b border-[#F0EBE2] align-top">
                    <td className="py-2 pr-3 font-mono text-sm text-[#2C2825]">{row[0]}</td>
                    <td className="py-2 pr-3 font-semibold">{row[1]}</td>
                    <td className="py-2 pr-3">{row[2]}</td>
                    <td className="py-2">{row[3]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4">
            <TraceTable
              rows={[
                { pid: 'P1', arrival: 0, service: 7, finish: 12, color: '#7FA38D' },
                { pid: 'P2', arrival: 2, service: 4, finish: 9, color: '#C4925A' },
                { pid: 'P3', arrival: 4, service: 1, finish: 7, color: '#8B9FC7' },
              ]}
            />
            <TraceTableColumns />
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <Callout tone="amber" title="q 是 RR 的灵魂：太大退化成 FCFS，太小全是切换">
              <p>
                <strong>q 很大</strong>（比如大于最长作业）：每个进程都能一次跑完，RR 就变成了 FCFS，响应变差。<br />
                <strong>q 很小</strong>（比如 1 个指令）：切换极其频繁，CPU 大量时间花在保存/恢复现场上，真正干活的时间变少。<br />
                经验法则是让 q <strong>略大于大多数进程的 CPU 突发长度</strong>（常见说法是覆盖 80% 的突发），既保证响应，又不至于切换过密。
              </p>
            </Callout>
            <Callout tone="emerald" title="RR 用周转换响应：这笔买卖值不值？">
              <p>
                RR 的平均等待是 <strong>3.33</strong>，比 SJF/SRTF 都差，平均周转 <strong>7.33</strong> 也不亮眼；
                但它让 P2 在到达瞬间就得到响应（响应时间 0），P3 也只等了 2 格。
                对“打开网页要立刻有反应”的分时系统，这种<strong>响应优先</strong>的取舍非常值。
                而且 RR 不会饿死任何人：只要队列还在转，每个进程迟早轮得到。
              </p>
            </Callout>
          </div>
        </div>

        {/* MLFQ */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-[#2C2825] px-3 py-1 text-sm font-bold text-[#FAF8F5]">MLFQ</span>
            <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">多级反馈队列：现代操作系统的“综合王者”</h3>
            <span className="text-sm text-[#78716C]">抢占 · 不需要预知服务时间</span>
            <Layers className="h-5 w-5 text-amber-700" />
          </div>
          <div className="mt-4 space-y-4 text-[15px] leading-relaxed text-[#4A443F]">
            <p>
              SJF 很优但要知道作业多长，RR 很公平但平均周转一般。现实系统想要“短任务快、交互爽、长任务也不饿死”，
              于是把多个队列叠起来，让进程<strong>根据行为自动降级或升级</strong>——这就是
              <strong>多级反馈队列（Multi-Level Feedback Queue，MLFQ）</strong>。
            </p>
            <p>
              用医院分诊来理解：新病人先到<strong>快速诊室 L1</strong>（时间片短，先问几句）；如果需要做复杂检查，
              就转到<strong>普通诊室 L2</strong>（时间片长一些）；再复杂就转到<strong>专家门诊 L3</strong>（可以慢慢看）。
              短病人在 L1 很快解决，长病人逐级下沉但不会被赶走。调度器不需要提前知道谁是短病人，<strong>看行为就知道</strong>。
            </p>
            <p>本页采用一个简化但经典的三级规则（和下半部分模拟器一致）：</p>
            <ol className="ml-1 list-decimal space-y-2 pl-5">
              <li><strong>新进程一律进入 L1</strong>，L1 时间片为 q（本例 q=2），同级内部按 RR 轮转。</li>
              <li><strong>只有高优先级队列空了，才服务低优先级队列</strong>：L1 全空才看 L2，L2 全空才看 L3。</li>
              <li><strong>用满整个时间片还没完成 → 降一级</strong>：L1→L2，L2→L3；L3 是先来先服务，不再降级。</li>
              <li><strong>没等时间片用完就主动阻塞/让出 → 留在原级</strong>，奖励交互型进程（它很快就回来）。</li>
              <li><strong>真实系统还会周期性“老化提升”</strong>：每隔一段时间把所有进程提回 L1，防止长作业饿死。本页模拟器为简化版，暂不含这一条。</li>
            </ol>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#E8E2D9] text-[#78716C]">
                  <th className="py-2 pr-3 font-semibold">时刻</th>
                  <th className="py-2 pr-3 font-semibold">动作</th>
                  <th className="py-2 font-semibold">队列变化</th>
                </tr>
              </thead>
              <tbody className="text-[#4A443F]">
                {[
                  ['t=0', 'P1 进入 L1，跑 0→2，用满 q=2', 'P1 降到 L2'],
                  ['t=2', 'P2 进入 L1，跑 2→4，用满 q=2', 'P2 降到 L2；L2 排队 [P1, P2]'],
                  ['t=4', 'P3 进入 L1，跑 4→5 完成', 'L1 空'],
                  ['t=5', 'L1 空，轮到 L2；P1 跑 5→9，用满 2q=4', 'P1 降到 L3'],
                  ['t=9', 'P2 跑 9→11 完成', 'L2 空'],
                  ['t=11', 'L1、L2 都空，L3 的 P1 跑 11→12 完成', '全部完成'],
                ].map((row) => (
                  <tr key={row[0]} className="border-b border-[#F0EBE2] align-top">
                    <td className="py-2 pr-3 font-mono text-sm text-[#2C2825]">{row[0]}</td>
                    <td className="py-2 pr-3">{row[1]}</td>
                    <td className="py-2">{row[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-3 text-[15px] leading-relaxed text-[#4A443F]">
            甘特图：<strong>P1 0→2 | P2 2→4 | P3 4→5 | P1 5→9 | P2 9→11 | P1 11→12</strong>。
            短作业 P3 一到就在 L1 用 1 格跑完，没有陪长作业排队；长作业 P1 虽然被降级，但仍然在 L3 拿到了 CPU。
          </p>

          <div className="mt-4">
            <TraceTable
              rows={[
                { pid: 'P1', arrival: 0, service: 7, finish: 12, color: '#7FA38D' },
                { pid: 'P2', arrival: 2, service: 4, finish: 11, color: '#C4925A' },
                { pid: 'P3', arrival: 4, service: 1, finish: 5, color: '#8B9FC7' },
              ]}
            />
            <TraceTableColumns />
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <Callout tone="emerald" title="为什么说它是“综合王者”？">
              <p>
                对短作业：在 L1 用短时间片迅速跑完，效果接近 SJF；对交互作业：一有输入就回到高优先级，响应快；
                对长作业：降级但仍有 L3 兜底，不会像 SJF 那样直接饿死；对操作系统：<strong>不需要预知服务时间</strong>，
                只看“有没有用完时间片”这个行为，自适应。现代通用操作系统几乎都在用类似的多级 + 反馈思想。
              </p>
            </Callout>
            <Callout tone="rose" title="它的坑：参数多、可能被“套路”、没有老化仍会饿死">
              <p>
                MLFQ 要调队列数、每级时间片、降级条件、提升周期，参数没调好就退化成 RR 或 FCFS。
                程序还可能故意在时间片快用完时主动让出 I/O，保持高优先级“骗”CPU；真实系统要加记账和惩罚。
                如果完全没有老化提升，源源不断的短作业仍会让 L3 的长作业永远等下去。
              </p>
            </Callout>
          </div>

          <div className="mt-4">
            <Callout tone="sky" title="现实中的对应物：别把 MLFQ 当成唯一实现">
              <p>
                Linux 的 CFS 用“虚拟运行时间 vruntime + 红黑树”追求公平，不完全等于教科书 MLFQ；
                Windows 用优先级 + 时间片；macOS 的 Mach 也有多级队列。它们的具体实现不同，但共同思想一致：
                <strong>用分级和反馈，在响应、公平、吞吐之间找平衡</strong>。考试按教材的 MLFQ 规则算，别把 CFS 的细节混进去。
              </p>
            </Callout>
          </div>
        </div>

        {/* 算法总对比 */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">五算法总对比：没有最好，只有最适合</div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#E8E2D9] text-[#78716C]">
                  <th className="py-2 pr-3 font-semibold">算法</th>
                  <th className="py-2 pr-3 font-semibold">抢占？</th>
                  <th className="py-2 pr-3 font-semibold">需预知服务时间？</th>
                  <th className="py-2 pr-3 font-semibold">平均等待</th>
                  <th className="py-2 pr-3 font-semibold">响应</th>
                  <th className="py-2 pr-3 font-semibold">饥饿风险</th>
                  <th className="py-2 font-semibold">典型场景</th>
                </tr>
              </thead>
              <tbody className="text-[#4A443F]">
                {[
                  ['FCFS', '否', '否', '4.00', '差', '无', '批处理、简单队列'],
                  ['SJF', '否', '是（需预测）', '3.00', '中', '有（长作业）', '批处理、作业长度可估'],
                  ['SRTF', '是', '是（需预测）', '2.00', '较好', '有（更明显）', '追求平均等待最优'],
                  ['RR', '是', '否', '3.33', '最好', '无', '分时系统、交互终端'],
                  ['MLFQ', '是', '否', '3.33', '好', '低（有老化则无）', '通用操作系统'],
                ].map((row) => (
                  <tr key={row[0]} className="border-b border-[#F0EBE2] align-top">
                    <td className="py-3 pr-3 font-semibold text-[#2C2825]">{row[0]}</td>
                    <td className="py-3 pr-3">{row[1]}</td>
                    <td className="py-3 pr-3">{row[2]}</td>
                    <td className="py-3 pr-3 font-mono text-sm">{row[3]}</td>
                    <td className="py-3 pr-3">{row[4]}</td>
                    <td className="py-3 pr-3">{row[5]}</td>
                    <td className="py-3">{row[6]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#78716C]">
            表中平均等待来自前面同一组数据的完整推演，只用于横向感受趋势；换一组数据排名可能变化。<strong>带权周转</strong>顺带看一眼：
            FCFS 3.75、SJF 2.50、SRTF 1.32、RR 2.15、MLFQ 1.65——SRTF 最漂亮，但它切换最多、最依赖预测。
          </p>
        </div>
      </section>

      {/* ============ 5. 期末计算题 ============ */}
      <section className="space-y-5">
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">期末计算题保姆级拆解：从甘特图到三个指标</h2>
          </div>
          <div className="space-y-4 text-[15px] leading-relaxed text-[#4A443F]">
            <p>
              很多人不是不会算，而是一看到“带权周转时间”就慌。其实它只有三步算术，而且<strong>所有调度算法共用同一套公式</strong>：
              算法只决定甘特图长什么样，甘特图只决定“完成时间”这一个数。完成时间一读出来，剩下就是小学算术。
            </p>
          </div>

          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/60 p-5">
            <div className="text-sm font-bold tracking-wider text-amber-900 uppercase">万能四步法</div>
            <ol className="mt-2 ml-1 list-decimal space-y-2 pl-5 text-[15px] leading-relaxed text-[#4A443F]">
              <li><strong>抄表：</strong>把每个进程的到达时间、服务时间列成表，别急着算。</li>
              <li><strong>画图：</strong>按算法规则画出甘特图，标清每一段的起止时刻；CPU 空闲也要画出来。</li>
              <li><strong>读完成时间：</strong>找到每个进程<strong>最后一段的右端点</strong>，这就是完成时间。被切成几段都不要紧，只看最后一次。</li>
              <li><strong>套公式 + 分别平均：</strong>周转 = 完成 − 到达；等待 = 周转 − 服务；带权 = 周转 ÷ 服务；三项各自求平均。</li>
            </ol>
          </div>

          <div className="mt-5">
            <div className="mb-2 text-[15px] font-bold text-[#2C2825]">第 1 步：题目数据</div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#E8E2D9] text-[#78716C]">
                    <th className="py-2 pr-3 font-semibold">进程</th>
                    <th className="py-2 pr-3 font-semibold">到达时间</th>
                    <th className="py-2 pr-3 font-semibold">服务时间</th>
                    <th className="py-2 font-semibold">备注</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  {[
                    ['P1', '0', '7', '长作业，最先到'],
                    ['P2', '2', '4', '中途到达'],
                    ['P3', '4', '1', '短作业，最后到'],
                  ].map((row) => (
                    <tr key={row[0]} className="border-b border-[#F0EBE2]">
                      <td className="py-2 pr-3 font-semibold text-[#2C2825]">{row[0]}</td>
                      <td className="py-2 pr-3">{row[1]}</td>
                      <td className="py-2 pr-3">{row[2]}</td>
                      <td className="py-2">{row[3]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-5">
            <div className="mb-2 text-[15px] font-bold text-[#2C2825]">第 2 步：以 SRTF 为例画甘特图</div>
            <p className="mb-3 text-[15px] leading-relaxed text-[#4A443F]">
              这里故意选最复杂的 SRTF：它有抢占、有进程被切成两段。如果你能从这里读对完成时间，
              换 FCFS、SJF、RR 都只是更简单。
            </p>
            <div className="rounded-xl border border-[#E8E2D9] bg-white p-4">
              <div className="flex items-stretch gap-1 overflow-x-auto">
                {[
                  { pid: 'P1', start: 0, end: 2, color: '#7FA38D' },
                  { pid: 'P2', start: 2, end: 4, color: '#C4925A' },
                  { pid: 'P3', start: 4, end: 5, color: '#8B9FC7' },
                  { pid: 'P2', start: 5, end: 7, color: '#C4925A' },
                  { pid: 'P1', start: 7, end: 12, color: '#7FA38D' },
                ].map((s, i) => (
                  <div key={`${s.pid}-${i}`} className="shrink-0" style={{ width: `${(s.end - s.start) * 54}px` }}>
                    <div className="mb-1 text-center text-sm font-semibold text-[#57534E]">{s.start} → {s.end}</div>
                    <div className="flex h-11 items-center justify-center rounded-md text-[15px] font-bold text-white" style={{ backgroundColor: s.color }}>{s.pid}</div>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-sm">
                <span className="rounded-full border border-[#B8D0C1] bg-[#EFF5F1] px-3 py-1 font-semibold text-[#3F6B52]">P1 最后一段 7→12，完成 = 12</span>
                <span className="rounded-full border border-[#E3C6A4] bg-[#FAF1E6] px-3 py-1 font-semibold text-[#8A5A2B]">P2 最后一段 5→7，完成 = 7</span>
                <span className="rounded-full border border-[#C7D3E6] bg-[#EEF2FA] px-3 py-1 font-semibold text-[#4C5F82]">P3 最后一段 4→5，完成 = 5</span>
              </div>
            </div>
          </div>

          <div className="mt-5">
            <div className="mb-2 text-[15px] font-bold text-[#2C2825]">第 3 步：逐个进程套公式（把每一步写出来）</div>
            <div className="grid gap-3 md:grid-cols-3">
              {[
                { pid: 'P1', at: 0, bt: 7, ct: 12, color: '#7FA38D' },
                { pid: 'P2', at: 2, bt: 4, ct: 7, color: '#C4925A' },
                { pid: 'P3', at: 4, bt: 1, ct: 5, color: '#8B9FC7' },
              ].map((p) => {
                const tat = p.ct - p.at;
                const wt = tat - p.bt;
                const w = tat / p.bt;
                return (
                  <div key={p.pid} className="rounded-xl border border-[#EFEAE1] bg-white p-4">
                    <div className="flex items-center gap-2">
                      <span className="inline-block h-3 w-3 rounded-full" style={{ backgroundColor: p.color }} />
                      <span className="text-[15px] font-bold text-[#2C2825]">{p.pid}</span>
                    </div>
                    <div className="mt-3 space-y-1.5 font-mono text-sm leading-relaxed text-[#4A443F]">
                      <div>周转 = {p.ct} − {p.at} = <strong className="text-[#2C2825]">{tat}</strong></div>
                      <div>等待 = {tat} − {p.bt} = <strong className="text-[#2C2825]">{wt}</strong></div>
                      <div>带权 = {tat} ÷ {p.bt} ≈ <strong className="text-[#2C2825]">{w.toFixed(2)}</strong></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5">
            <div className="mb-2 text-[15px] font-bold text-[#2C2825]">第 4 步：分别求平均（不要混着算）</div>
            <div className="rounded-xl border border-[#E8E2D9] bg-white p-4 font-mono text-[15px] leading-loose text-[#2C2825]">
              <div>平均周转时间 = (12 + 5 + 1) ÷ 3 = <strong className="text-amber-800">6.00</strong></div>
              <div>平均等待时间 = (5 + 1 + 0) ÷ 3 = <strong className="text-amber-800">2.00</strong></div>
              <div>平均带权周转 = (1.71 + 1.25 + 1.00) ÷ 3 ≈ <strong className="text-amber-800">1.32</strong></div>
            </div>
          </div>

          <div className="mt-5">
            <div className="mb-2 text-[15px] font-bold text-[#2C2825]">第 5 步：用总账验算，防止低级错误</div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-[15px] leading-relaxed text-[#3F5B4A]">
              <p>
                <strong>Σ周转 = 12 + 5 + 1 = 18</strong>；
                <strong>Σ等待 + Σ服务 = (5 + 1 + 0) + (7 + 4 + 1) = 6 + 12 = 18</strong>。
                两边相等 ✓。这是因为每个进程都满足“周转 = 等待 + 服务”，求和后依然成立。
              </p>
              <p className="mt-2">
                再检查带权：每个带权都 ≥ 1（P1 1.71、P2 1.25、P3 1.00），说明没有把分母写错。
                如果出现 0.8 这种小于 1 的数，立刻回头检查公式。
              </p>
            </div>
          </div>

          <div className="mt-5">
            <Callout tone="emerald" title={<span className="inline-flex items-center gap-2"><CheckCircle2 className="h-4 w-4" />考场口诀：三句话，背下来就能动笔</span>}>
              <p>
                <strong>完成减到达，得到周转；周转减服务，得到等待；周转除服务，得到带权。</strong><br />
                三项指标各自求平均；带权要先逐个算，不能拿总周转除总服务。
              </p>
            </Callout>
          </div>

          <div className="mt-4">
            <Callout tone="rose" title={<span className="inline-flex items-center gap-2"><AlertTriangle className="h-4 w-4" />期末最容易丢分的 7 个坑</span>}>
              <ol className="ml-1 list-decimal space-y-2 pl-5">
                <li><strong>忘记减到达时间。</strong>到达不是 0 的进程，完成时间不能直接当周转时间。</li>
                <li><strong>带权周转的分母写成周转时间。</strong>分母永远是<strong>服务时间</strong>，不是等待时间，也不是完成时间。</li>
                <li><strong>平均带权用“总周转 ÷ 总服务”。</strong>本题 18 ÷ 12 = 1.50，但正确答案是 1.32；必须先逐项算带权再平均。</li>
                <li><strong>抢占式算法只在进程结束时才比较。</strong>SRTF 在<strong>每个新进程到达时</strong>都要重新比较剩余时间。</li>
                <li><strong>RR 的同一时刻顺序搞反。</strong>“新到达”和“时间片到期”撞在一起时，先按题目约定处理；本页约定先收新到达，再把旧进程放队尾。</li>
                <li><strong>把中间段的结束当成完成。</strong>被抢占的进程只看<strong>最后一段</strong>的右端点。</li>
                <li><strong>把 CPU 空闲时间算进某个进程。</strong>空闲段不属于任何进程，但会推后后面进程的完成时间，必须如实画出来。</li>
              </ol>
            </Callout>
          </div>

          <div className="mt-4 rounded-2xl border border-[#E8E2D9] bg-white p-5">
            <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">同一组数据的五算法成绩单（可直接对照复习）</div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#E8E2D9] text-[#78716C]">
                    <th className="py-2 pr-3 font-semibold">算法</th>
                    <th className="py-2 pr-3 font-semibold">平均周转</th>
                    <th className="py-2 pr-3 font-semibold">平均等待</th>
                    <th className="py-2 pr-3 font-semibold">平均带权周转</th>
                    <th className="py-2 font-semibold">一句话记忆</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  {[
                    ['FCFS', '8.00', '4.00', '3.75', '先来后到，长作业堵路'],
                    ['SJF', '7.00', '3.00', '2.50', '短作业插队，长作业挨饿'],
                    ['SRTF', '6.00', '2.00', '1.32', '见短就抢，平均最优但切换多'],
                    ['RR', '7.33', '3.33', '2.15', '轮流坐庄，响应最快'],
                    ['MLFQ', '7.33', '3.33', '1.65', '分级反馈，综合最稳'],
                  ].map((row) => (
                    <tr key={row[0]} className="border-b border-[#F0EBE2]">
                      <td className="py-2 pr-3 font-semibold text-[#2C2825]">{row[0]}</td>
                      <td className="py-2 pr-3 font-mono text-sm">{row[1]}</td>
                      <td className="py-2 pr-3 font-mono text-sm">{row[2]}</td>
                      <td className="py-2 pr-3 font-mono text-sm">{row[3]}</td>
                      <td className="py-2">{row[4]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#78716C]">
              再强调一次：这张表只对“P1(0,7)、P2(2,4)、P3(4,1)”这组数据成立。考试换了数据，名次可能翻转，
              但“先画甘特图、再读完成时间、最后套三个公式”的流程永远不变。
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-5 border-t border-[#E8E2D9] pt-8">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">进程调度单步模拟器与动态甘特图</h2>
        </div>
        <p className="text-[15px] leading-relaxed text-[#57534E]">
          调整进程到达 / 服务时间，切换 FCFS / SJF / SRTF / RR / MLFQ，单步推进时钟，
          观察就绪队列、CPU 运行槽位、剩余时间与甘特图如何同步变化。点击<strong>“载入手算例题”</strong>
          可以一键载入上半部分使用的 P1(0,7)、P2(2,4)、P3(4,1)，把纸面推演和动画一一对上。
        </p>
        <SchedulingLab />
      </section>
    </article>
  );
};

export default ProcessSchedulingNote;
