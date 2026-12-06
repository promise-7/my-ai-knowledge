import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Cpu,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Zap,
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
          <span className="text-sm text-[#78716C]">阅读约 28 分钟</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">进程调度核心原理：PCB 结构、上下文切换、五大调度算法与量化指标计算</h1>
        <p className="max-w-4xl text-[15px] leading-relaxed text-[#57534E]">
          本篇从<strong>PCB 字段布局</strong>与<strong>进程上下文切换开销</strong>入手，给出 FCFS / SJF / SRTF / RR / MLFQ
          的完整实现语义与<strong>带权周转时间</strong>手算推导，所有分析均附带量化指标对照。
        </p>
      </header>

      <section className="space-y-6">
        <div className="rounded-2xl border border-[#E3C6A4] bg-[#FFF8EE] p-5">
          <div className="flex items-center gap-2 text-sm font-bold tracking-wider text-[#8A5A2B] uppercase">
            <Lightbulb className="h-4 w-4" /> 直觉破冰（仅此一段类比）
          </div>
          <p className="mt-2 text-[15px] leading-relaxed text-[#7A4A25]">
            单核 CPU 每个时刻只能执行一条指令，但操作系统通过<strong>进程调度</strong>在多个进程间快速切换，
            营造"同时运行"的假象。核心问题只有三个：从就绪队列<strong>选谁</strong>（决策策略）、
            <strong>跑多久</strong>（时间片或非抢占）、<strong>何时换</strong>（触发条件）。
            以下全部使用标准术语与定量分析。
          </p>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Cpu className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">模块 1 · 核心概念与严谨定义</h2>
          </div>
          <div className="text-[15px] leading-relaxed text-[#4A443F]">
            <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">1.1 PCB（进程控制块）关键字段</h3>
            <p>
              每个进程对应一个 <strong>PCB（Process Control Block）</strong>，存储于内核空间，
              是操作系统管理进程的唯一数据结构。PCB 包含以下关键字段：
            </p>
            <ul className="ml-1 list-disc space-y-1.5 pl-5">
              <li><strong>PID</strong>：进程身份证号，系统唯一。</li>
              <li><strong>状态</strong>：创建 / 就绪 / 运行 / 阻塞 / 终止。</li>
              <li><strong>PC（程序计数器）</strong>：进程下一条指令的虚拟地址。</li>
              <li><strong>寄存器上下文</strong>：包括通用寄存器、栈指针 SP、状态寄存器 PSW。</li>
              <li><strong>内存管理信息</strong>：页表基址（PTBR）、页表长度（PTLR）等。</li>
              <li><strong>文件描述符表</strong>：当前进程打开的文件索引。</li>
              <li><strong>调度参数</strong>：优先级、已用 CPU 时间、等待时间。</li>
              <li><strong>账户信息</strong>：CPU 总时间、I/O 次数。</li>
              <li><strong>指针</strong>：同一就绪/阻塞队列中的链指针。</li>
            </ul>

            <h3 className="pt-4 font-serif-book text-xl font-bold text-[#2C2825]">1.2 进程上下文切换开销</h3>
            <p>
              从进程 A 切换到进程 B 时，操作系统（内核）执行以下步骤，全部在内核态完成：
            </p>
            <ol className="ml-1 list-decimal space-y-1.5 pl-5">
              <li><strong>保存 A 的上下文</strong>：将 A 的通用寄存器、PC、SP 等推入 A 的内核栈，或直接写回 A 的 PCB。</li>
              <li><strong>切换页表</strong>：修改 PTBR（页表基址寄存器），使后续地址翻译指向 B 的地址空间。此操作通常伴随 <strong>TLB 刷新</strong>（全部无效化或 ASID 标记无效化）。</li>
              <li><strong>加载 B 的上下文</strong>：从 B 的 PCB / 内核栈恢复寄存器，加载 PC。</li>
            </ol>
            <p>
              上下文切换的开销主要来自三个方面：
            </p>
            <ul className="ml-1 list-disc space-y-1.5 pl-5">
              <li><strong>寄存器保存/恢复</strong>：约几百到几千周期，取决于寄存器数量。</li>
              <li><strong>TLB 刷新与重新填充</strong>：若切换导致 TLB 全部失效，后续各条指令的地址翻译都要重新查页表（内存访问），TLB miss 的代价约为数十到数百周期。</li>
              <li><strong>L1/L2 缓存污染</strong>：新进程的数据不在缓存中，发生大量 cache miss。</li>
            </ul>
            <p className="rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] px-4 py-3">
              <strong>实测量级：</strong>Linux 内进程上下文切换的纯软件开销约 1–5 μs（2 GHz CPU 约 2000–10000 周期），其中 TLB 刷新占一半左右。线程切换（同一进程内）没有页表切换，约为进程切换的 30–50%。
            </p>

            <h3 className="pt-4 font-serif-book text-xl font-bold text-[#2C2825">1.3 进程五状态与合法转换</h3>
            <p>
              标准五状态：<strong>创建（New）→ 就绪（Ready）→ 运行（Running）→ 阻塞（Blocked）→ 终止（Exit）</strong>。
              合法转换及触发条件：
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2 pr-4 font-semibold">转换</th>
                    <th className="py-2 pr-4 font-semibold">触发者</th>
                    <th className="py-2 pr-4 font-semibold">原因</th>
                    <th className="py-2 font-semibold">注意</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">New → Ready</td><td className="py-2 pr-4">OS</td><td className="py-2 pr-4">资源分配完成，PCB 就绪</td><td className="py-2">准入（Admit）</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">Ready → Running</td><td className="py-2 pr-4">调度器</td><td className="py-2 pr-4">选中进程并分配 CPU</td><td className="py-2">Dispatch</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">Running → Ready</td><td className="py-2 pr-4">OS（抢占）</td><td className="py-2 pr-4">时间片用尽/高优进程就绪</td><td className="py-2">被动释放 CPU</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">Running → Blocked</td><td className="py-2 pr-4">进程自身</td><td className="py-2 pr-4">等待 I/O、锁、事件</td><td className="py-2">主动，不占 CPU</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">Blocked → Ready</td><td className="py-2 pr-4">OS（I/O 完成）</td><td className="py-2 pr-4">条件满足，被唤醒</td><td className="py-2">回就绪队列，不直接运行</td></tr>
                  <tr><td className="py-2 pr-4 font-semibold">Running → Exit</td><td className="py-2 pr-4">进程/OS</td><td className="py-2 pr-4">正常结束或异常</td><td className="py-2">回收资源</td></tr>
                </tbody>
              </table>
            </div>
            <p className="rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] px-4 py-3">
              <strong>核心规则：</strong>Blocked 不能直接→Running。阻塞进程的条件未完全满足（I/O 可能刚完成），必须回 Ready 重新竞争 CPU。同理，Ready 不能→Blocked（未拿到 CPU 无法发起 I/O）。
            </p>

            <div className="mt-4 rounded-2xl border border-[#E8E2D9] bg-white p-4">
              <StateDiagram />
            </div>

            <h3 className="pt-4 font-serif-book text-xl font-bold text-[#2C2825]">1.4 调度指标定义</h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2 pr-4 font-semibold">指标</th>
                    <th className="py-2 pr-4 font-semibold">定义</th>
                    <th className="py-2 font-semibold">公式</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">周转时间</td><td className="py-2 pr-4">从到达内存到完成的总时间</td><td className="py-2 font-mono text-sm">TAT = CT − AT</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">等待时间</td><td className="py-2 pr-4">在就绪队列中等待的总时间</td><td className="py-2 font-mono text-sm">WT = TAT − BT</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">带权周转时间</td><td className="py-2 pr-4">周转按服务时间归一化（≥1）</td><td className="py-2 font-mono text-sm">W = TAT ÷ BT</td></tr>
                  <tr><td className="py-2 pr-4 font-semibold">响应时间</td><td className="py-2 pr-4">从到达 CPU 到首次被调度</td><td className="py-2 font-mono text-sm">RT = first_run − AT</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Shield className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">模块 2 · 核心公式与数学推导</h2>
          </div>
          <div className="space-y-4 text-[15px] leading-relaxed text-[#4A443F]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2 pr-4 font-semibold">量</th>
                    <th className="py-2 pr-4 font-semibold">表达式</th>
                    <th className="py-2 font-semibold">说明</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">上下文切换总开销</td>
                    <td className="py-3 pr-4 font-mono text-sm">C_ctx = C_save + C_switch + C_load</td>
                    <td className="py-3">C_save 保存寄存器，C_switch 切换页表/刷 TLB，C_load 恢复寄存器</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">平均周转时间</td>
                    <td className="py-3 pr-4 font-mono text-sm">Avg_T = (1/n)·∑(CT_i − AT_i)</td>
                    <td className="py-3">n 为进程总数，CT_i 为完成时间，AT_i 为到达时间</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">平均带权周转</td>
                    <td className="py-3 pr-4 font-mono text-sm">Avg_W = (1/n)·∑(TAT_i ÷ BT_i)</td>
                    <td className="py-3">注意：<strong>不是</strong> (∑TAT_i) ÷ (∑BT_i)</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">RR 有效 CPU 利用率</td>
                    <td className="py-3 pr-4 font-mono text-sm">U_eff = q / (q + C_ctx)</td>
                    <td className="py-3">q 为时间片大小，C_ctx 为切换开销。q 越小利用率越低</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">SJF 最优性条件</td>
                    <td className="py-3 pr-4 font-mono text-sm">所有进程同时到达且非抢占 → Avg_T 最小</td>
                    <td className="py-3">若释放到达或抢占情形，SJF 不保证最小</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>
              <strong>推导要点：</strong>
              上下文切换开销 C_ctx 是调度算法的"隐形消耗"。RR 的时间片 q 不能过小，否则 U_eff 急剧下降；
              也不能过大（{'>'} 最长突发），否则退化为 FCFS，响应变差。
              MLFQ 的核心动机正是通过多级队列在响应和利用之间做自适应平衡。
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Zap className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">模块 3 · 易混概念深度对比</h2>
          </div>
          <div className="space-y-5 text-[15px] leading-relaxed text-[#4A443F]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2 pr-4 font-semibold">维度</th>
                    <th className="py-2 pr-4 font-semibold">FCFS</th>
                    <th className="py-2 pr-4 font-semibold">SJF（非抢占）</th>
                    <th className="py-2 pr-4 font-semibold">SRTF（抢占）</th>
                    <th className="py-2 pr-4 font-semibold">RR（时间片 q）</th>
                    <th className="py-2 font-semibold">MLFQ</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-2 pr-4 font-semibold">决策策略</td><td className="py-2 pr-4">到达顺序</td><td className="py-2 pr-4">服务时间（全局）</td><td className="py-2 pr-4">剩余时间（动态）</td><td className="py-2 pr-4">FIFO + 时间片</td><td className="py-2">多级队列 + 反馈</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-2 pr-4 font-semibold">抢占性</td><td className="py-2 pr-4">否</td><td className="py-2 pr-4">否</td><td className="py-2 pr-4">是</td><td className="py-2 pr-4">是（时钟中断）</td><td className="py-2">是</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-2 pr-4 font-semibold">需预知服务时间</td><td className="py-2 pr-4">否</td><td className="py-2 pr-4">是</td><td className="py-2 pr-4">是</td><td className="py-2 pr-4">否</td><td className="py-2">否</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-2 pr-4 font-semibold">平均周转</td><td className="py-2 pr-4">高</td><td className="py-2 pr-4">低（同时到达时最优）</td><td className="py-2 pr-4">更低（可抢占）</td><td className="py-2 pr-4">中等</td><td className="py-2">低~中等</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-2 pr-4 font-semibold">响应时间</td><td className="py-2 pr-4">差</td><td className="py-2 pr-4">中等</td><td className="py-2 pr-4">较好</td><td className="py-2 pr-4">最好</td><td className="py-2">好</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-2 pr-4 font-semibold">饥饿风险</td><td className="py-2 pr-4">无</td><td className="py-2 pr-4">有（长作业）</td><td className="py-2 pr-4">更大（持续短进程）</td><td className="py-2 pr-4">无</td><td className="py-2">低（老化时无）</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 font-semibold">典型场景</td><td className="py-2 pr-4">批处理</td><td className="py-2 pr-4">作业长度可估</td><td className="py-2 pr-4">实时/预测准</td><td className="py-2 pr-4">分时系统</td><td className="py-2">通用 OS</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2 pr-4 font-semibold">对比项</th>
                    <th className="py-2 pr-4 font-semibold">进程切换</th>
                    <th className="py-2 font-semibold">线程切换</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">切换页表</td><td className="py-2 pr-4">是（换 PTBR + 刷 TLB）</td><td className="py-2">否（共享同一地址空间）</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">保存/恢复</td><td className="py-2 pr-4">全部寄存器 + 内核栈</td><td className="py-2">少量寄存器 + 线程栈</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">调用方</td><td className="py-2 pr-4">内核（上下文切换）</td><td className="py-2">内核或用户级库</td></tr>
                  <tr><td className="py-2 pr-4 font-semibold">开销比例</td><td className="py-2 pr-4">1×（基线）</td><td className="py-2">~30–50%（同进程内核线程）</td></tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2 pr-4 font-semibold">对比项</th>
                    <th className="py-2 pr-4 font-semibold">程序（Program）</th>
                    <th className="py-2 pr-4 font-semibold">进程（Process）</th>
                    <th className="py-2 font-semibold">线程（Thread）</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">本质</td><td className="py-2 pr-4">静态指令+数据</td><td className="py-2 pr-4">运行实例</td><td className="py-2">执行流</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">资源</td><td className="py-2 pr-4">不拥有</td><td className="py-2 pr-4">独立资源</td><td className="py-2">共享进程资源</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">隔离性</td><td className="py-2 pr-4">N/A</td><td className="py-2 pr-4">强（独立空间）</td><td className="py-2">弱（共享地址空间）</td></tr>
                  <tr><td className="py-2 pr-4 font-semibold">调度单位</td><td className="py-2 pr-4">非调度对象</td><td className="py-2 pr-4">资源分配单位</td><td className="py-2">CPU 调度单位</td></tr>
                </tbody>
              </table>
            </div>

            <div className="rounded-2xl border border-[#E8E2D9] bg-white p-4">
              <KitchenSvg />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Shield className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">模块 4 · 典型计算例题与分步解析</h2>
          </div>
          <div className="space-y-6 text-[15px] leading-relaxed text-[#4A443F]">
            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 1：上下文切换开销对 RR 有效 CPU 利用率的影响</h3>
              <p className="mt-2">
                设 CPU 主频 2 GHz，一次上下文切换（保存+切换+恢复）消耗 <strong>5000</strong> 个时钟周期。
                时间片 q 分别取 <strong>1 ms</strong> 和 <strong>50 ms</strong>。求两种配置下的有效 CPU 利用率。
              </p>
              <div className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                周期时间 = 1 / (2×10⁹) = 0.5 ns<br />
                C_ctx = 5000 × 0.5 ns = 2.5 μs<br />
                当 q = 1 ms：U_eff = 1 ms / (1 ms + 2.5 μs) = 1000 / 1002.5 ≈ <strong>99.75%</strong><br />
                当 q = 50 ms：U_eff = 50 ms / (50 ms + 2.5 μs) = 50000 / 50002.5 ≈ <strong>99.995%</strong><br />
                q 从 50 ms 减至 1 ms，利用率仅下降 0.245 个百分点
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                可见现代 CPU 上下文切换开销相对极小，数十 μs 量级对 ms 级时间片影响可以忽略。
                但 q 过低（如 10 μs）时切换开销就会成为瓶颈。
              </p>
            </div>

            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 2：FCFS/SJF/SRTF/RR/MLFQ 甘特图与带权周转时间手算</h3>
              <p className="mt-2">
                三个进程 P1(AT=0, BT=7)、P2(AT=2, BT=4)、P3(AT=4, BT=1)，单核 CPU，不考虑切换开销。
                分别计算五种算法的甘特图、完成时间、周转、带权周转与平均值。
              </p>

              <h4 className="pt-3 font-serif-book text-lg font-bold text-[#2C2825]">解法：SJF（非抢占）</h4>
              <div className="mt-2 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                甘特图：P1 0→7（只有 P1 到达）→ 就绪队列：P2(4), P3(1)，选 P3 → 7→8 → 剩 P2 8→12<br />
                P1: CT=7, TAT=7−0=7, W=7/7=1.00<br />
                P2: CT=12, TAT=12−2=10, W=10/4=2.50<br />
                P3: CT=8, TAT=8−4=4, W=4/1=4.00<br />
                Avg_T = (7+10+4)/3 = 7.00<br />
                Avg_W = (1.00+2.50+4.00)/3 = 2.50
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                P3 虽然最短但最后到达，仍被 P1 堵到 t=7 才开始；短作业优先以就绪队列中的进程为限，不预知未来。
              </p>

              <h4 className="pt-3 font-serif-book text-lg font-bold text-[#2C2825]">解法：SRTF（抢占）</h4>
              <div className="mt-2 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                t=0: P1 开始，剩余 7<br />
                t=2: P2 到达，P1 剩余 5 vs P2 剩余 4 → P2 抢占<br />
                t=4: P3 到达，P2 剩余 2 vs P3 剩余 1 → P3 抢占<br />
                t=5: P3 完成，剩 P1(5), P2(2) → 选 P2(2)<br />
                t=7: P2 完成，剩 P1(5)<br />
                t=12: P1 完成<br />
                甘特图：P1 0→2 | P2 2→4 | P3 4→5 | P2 5→7 | P1 7→12<br />
                P1: CT=12, TAT=12, W=12/7≈1.71<br />
                P2: CT=7, TAT=5, W=5/4=1.25<br />
                P3: CT=5, TAT=1, W=1/1=1.00<br />
                Avg_T = (12+5+1)/3 = 6.00<br />
                Avg_W = (1.71+1.25+1.00)/3 ≈ 1.32
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                SRTF 在这组数据上平均周转最小（6.00），但 P1 被抢占两次，实际 TLB/cache 损失未计入。
              </p>

              <h4 className="pt-3 font-serif-book text-lg font-bold text-[#2C2825]">RR (q=2) 解法</h4>
              <div className="mt-2 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                甘特图：P1 0→2 | P2 2→4 | P1 4→6 | P3 6→7 | P2 7→9 | P1 9→12<br />
                P1: CT=12, TAT=12, W=12/7≈1.71<br />
                P2: CT=9, TAT=7, W=7/4=1.75<br />
                P3: CT=7, TAT=3, W=3/1=3.00<br />
                Avg_T = (12+7+3)/3 ≈ 7.33<br />
                Avg_W = (1.71+1.75+3.00)/3 ≈ 2.15<br />
                注意 P1 在 9→12 看似连续，但每 2 格仍时钟中断到期，因就绪队列为空而无需切换。
              </div>

              <h4 className="pt-3 font-serif-book text-lg font-bold text-[#2C2825]">MLFQ 三级 (q=2) 解法</h4>
              <div className="mt-2 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                L1 q=2, L2 q=4, L3 FCFS（不再降级）<br />
                新进程进 L1，用满时间片降一级<br />
                t=0: P1 进入 L1，跑 0→2，用满 q → 降 L2<br />
                t=2: P2 进入 L1，跑 2→4，用满 q → 降 L2<br />
                t=4: P3 进入 L1，跑 4→5 完成<br />
                t=5: L1 空，L2 有 P1, P2；P1 跑 5→9 用满 2q=4 → 降 L3<br />
                t=9: L2 有 P2，跑 9→11 完成<br />
                t=11: L3 有 P1，跑 11→12 完成<br />
                甘特图：P1 0→2 | P2 2→4 | P3 4→5 | P1 5→9 | P2 9→11 | P1 11→12<br />
                P1: CT=12, TAT=12, W≈1.71<br />
                P2: CT=11, TAT=9, W=9/4=2.25<br />
                P3: CT=5, TAT=1, W=1.00<br />
                Avg_T = (12+9+1)/3 ≈ 7.33<br />
                Avg_W = (1.71+2.25+1.00)/3 ≈ 1.65
              </div>

              <h4 className="pt-3 font-serif-book text-lg font-bold text-[#2C2825]">五算法指标汇总</h4>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse text-left text-[15px]">
                  <thead>
                    <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                      <th className="py-2 pr-4 font-semibold">算法</th>
                      <th className="py-2 pr-4 font-semibold">Avg_T</th>
                      <th className="py-2 pr-4 font-semibold">Avg_W</th>
                      <th className="py-2 font-semibold">Avg_WT</th>
                    </tr>
                  </thead>
                  <tbody className="text-[#4A443F]">
                    <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4">FCFS</td><td className="py-2 pr-4">8.00</td><td className="py-2 pr-4">3.75</td><td className="py-2">4.00</td></tr>
                    <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4">SJF</td><td className="py-2 pr-4">7.00</td><td className="py-2 pr-4">2.50</td><td className="py-2">3.00</td></tr>
                    <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4">SRTF</td><td className="py-2 pr-4">6.00</td><td className="py-2 pr-4">1.32</td><td className="py-2">2.00</td></tr>
                    <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4">RR q=2</td><td className="py-2 pr-4">7.33</td><td className="py-2 pr-4">2.15</td><td className="py-2">3.33</td></tr>
                    <tr><td className="py-2 pr-4">MLFQ q=2</td><td className="py-2 pr-4">7.33</td><td className="py-2 pr-4">1.65</td><td className="py-2">3.33</td></tr>
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                结论：本题数据下 SRTF 三项指标最优，但实际代价是 2 次额外切换；MLFQ 在无需预知服务时间的前提下达到仅次于 SRTF 的 Avg_W（1.65），体现了自适应分级的价值。
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Cpu className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">速查对比图：程序·进程·线程·PCB</h2>
          </div>
          <div className="mt-5 space-y-6">
            <div className="overflow-x-auto rounded-2xl border border-[#E8E2D9] bg-white p-4">
              <AlgoCompareGantt />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Zap className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">实验室：进程调度五算法单步模拟器</h2>
          </div>
          <div className="mb-5 text-[15px] leading-relaxed text-[#4A443F]">
            <p>
              调整进程到达/服务时间，切换 FCFS / SJF / SRTF / RR / MLFQ，单步推进时钟，观察就绪队列、运行槽位、剩余时间与甘特图的同步变化。
            </p>
          </div>
          <SchedulingLab />
        </div>
      </section>
    </article>
  );
};

export default ProcessSchedulingNote;
