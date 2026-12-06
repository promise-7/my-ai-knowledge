import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Zap,
} from 'lucide-react';

type CpuMode = 'user' | 'kernel';

interface Step {
  line: number;
  mode: CpuMode;
  pc: string;
  psw: string;
  activeChain: number; // 0-based chain index to highlight, -1 none
  detail: string;
  code: string;
}

interface Scenario {
  id: string;
  name: string;
  short: string;
  trigger: string;
  nature: string;
  returnTarget: string;
  chain: string[];
  steps: Step[];
}

const SCENARIOS: Scenario[] = [
  {
    id: 'read',
    name: '场景 1：用户程序调用 read() 读文件',
    short: '系统调用（trap）',
    trigger: '用户程序主动执行 trap / ecall 指令请求内核服务',
    nature: '内中断中的“陷入（Trap）”，由软件主动触发，可预期',
    returnTarget: '返回到 trap 指令之后的下一条用户指令',
    chain: [
      '1. 用户态压参并执行 trap 指令',
      '2. 硬件保存现场并切换内核态',
      '3. 查系统调用/中断向量表跳转内核例程',
      '4. 内核执行 VFS/驱动 I/O 操作',
      '5. 恢复现场并返回用户态',
    ],
    steps: [
      {
        line: 0,
        mode: 'user',
        pc: '0x0040A8  (user_main: call read)',
        psw: 'UM=1, IE=1, PL=3  (用户态)',
        activeChain: 0,
        detail: 'CPU 在用户态执行应用代码。程序把 fd、buf、len 放入寄存器/栈，准备发起 read() 系统调用。',
        code: 'user: read(fd, buf, 128)  // 还在用户空间执行库函数封装',
      },
      {
        line: 1,
        mode: 'user',
        pc: '0x0040B4  (trap / ecall)',
        psw: 'UM=1, IE=1, PL=3  (即将陷入)',
        activeChain: 0,
        detail: '用户态执行 trap 指令，主动请求内核代为读文件。CPU 检测到“陷入”事件，开始进入中断响应流程。',
        code: 'trap #SYS_read            // 软件主动触发内中断（陷入）',
      },
      {
        line: 2,
        mode: 'kernel',
        pc: '0xFFFF8020  (entry_common)',
        psw: 'UM=0, IE=0, PL=0  (内核态)',
        activeChain: 1,
        detail: '硬件自动完成关键动作：把用户态 PC/PSW 压入内核栈，切换到内核栈与内核地址空间，并把 CPU 特权级改为内核态。',
        code: 'hw: push PC,PSW -> kernel_stack; PSW.UM=0; SP=kernel_sp',
      },
      {
        line: 3,
        mode: 'kernel',
        pc: '0xFFFF9100  (syscall_dispatch)',
        psw: 'UM=0, IE=1, PL=0  (内核态)',
        activeChain: 2,
        detail: '内核根据系统调用号查询系统调用表/向量表，跳转到 sys_read 服务例程入口，开始按内核规则处理请求。',
        code: 'handler = sys_call_table[SYS_read]; jump handler',
      },
      {
        line: 4,
        mode: 'kernel',
        pc: '0xFFFFA240  (sys_read -> driver)',
        psw: 'UM=0, IE=1, PL=0  (内核态)',
        activeChain: 3,
        detail: '内核执行文件系统与设备驱动逻辑：检查权限、定位 inode/数据块、发起磁盘 I/O，必要时让进程阻塞等待数据就绪。',
        code: 'vfs_read() -> fs_read() -> disk_driver_read()  // 内核代劳',
      },
      {
        line: 5,
        mode: 'user',
        pc: '0x0040B8  (user_main: after read)',
        psw: 'UM=1, IE=1, PL=3  (回到用户态)',
        activeChain: 4,
        detail: 'I/O 完成后内核恢复现场（弹出 PC/PSW/通用寄存器），执行 iret/sret 返回用户态。read() 返回值写入寄存器，程序继续运行。',
        code: 'iret/sret  -> user_mode;  return bytes_read to user program',
      },
    ],
  },
  {
    id: 'divzero',
    name: '场景 2：除零错误（内中断/异常）',
    short: '异常（fault）',
    trigger: 'CPU 执行除法指令时检测到除数为 0',
    nature: '内中断中的“异常”，由当前指令执行产生，同步发生',
    returnTarget: '通常不可正常返回原指令；内核处理后终止/信号处理',
    chain: [
      '1. 用户态执行除零指令',
      '2. 硬件保存现场并切换内核态',
      '3. 查异常向量表跳转异常处理例程',
      '4. 内核处理异常（发信号/终止进程）',
      '5. 调度其他进程返回用户态',
    ],
    steps: [
      {
        line: 0,
        mode: 'user',
        pc: '0x004112  (user_main: div x, 0)',
        psw: 'UM=1, IE=1, PL=3  (用户态)',
        activeChain: 0,
        detail: '用户程序正在普通用户态执行计算指令。此时 CPU 尚未发现问题，按指令流正常取指。',
        code: 'user: q = a / b;   // b 恰好为 0，风险埋伏',
      },
      {
        line: 1,
        mode: 'user',
        pc: '0x004112  (div 指令触发异常)',
        psw: 'UM=1, IE=1, PL=3  (检测到异常)',
        activeChain: 0,
        detail: '执行到除法指令时，CPU 硬件检测到除数为 0，产生“除零异常”。这不是外设通知，而是当前指令内部引发的内中断。',
        code: 'CPU: detect divide-by-zero  -> raise #DE exception',
      },
      {
        line: 2,
        mode: 'kernel',
        pc: '0xFFFF8020  (exception_entry)',
        psw: 'UM=0, IE=0, PL=0  (内核态)',
        activeChain: 1,
        detail: '硬件立刻保存现场：记录异常原因、保存 PC/PSW 到内核栈，切换到内核态。用户程序失去 CPU 控制权。',
        code: 'hw: save context; switch to kernel; mask/limit interrupts',
      },
      {
        line: 3,
        mode: 'kernel',
        pc: '0xFFFF9300  (divide_error_handler)',
        psw: 'UM=0, IE=1, PL=0  (内核态)',
        activeChain: 2,
        detail: '内核按异常向量号查异常向量表，跳转到除零异常处理程序。不同异常类型对应不同处理入口。',
        code: 'handler = exception_vector[#DE]; jump handler',
      },
      {
        line: 4,
        mode: 'kernel',
        pc: '0xFFFF9388  (signal/kill path)',
        psw: 'UM=0, IE=1, PL=0  (内核态)',
        activeChain: 3,
        detail: '内核处理异常：向进程发送 SIGFPE 或直接终止进程，回收资源并记录错误信息。该错误通常无法像系统调用那样“正常完成后返回”。',
        code: 'send SIGFPE / terminate process; log fault info',
      },
      {
        line: 5,
        mode: 'user',
        pc: '0x00A020  (next process user code)',
        psw: 'UM=1, IE=1, PL=3  (切换到其他进程)',
        activeChain: 4,
        detail: '异常进程被处理后，调度器选择另一个就绪进程。恢复它的现场并返回用户态运行，系统整体继续向前。',
        code: 'schedule(); restore next_proc context; iret/sret',
      },
    ],
  },
  {
    id: 'timer',
    name: '场景 3：时间片耗尽（时钟外中断）',
    short: '外中断（IRQ）',
    trigger: '时钟硬件产生中断信号，表示时间片到期',
    nature: '外中断，与当前执行指令无关，异步发生',
    returnTarget: '返回到被打断进程的下一条指令（未来某次再调度）',
    chain: [
      '1. 用户态程序正常运行中',
      '2. 时钟外中断到达并被响应',
      '3. 硬件保存现场并切换内核态',
      '4. 查中断向量表跳转时钟中断例程',
      '5. 内核更新调度信息并切换进程',
    ],
    steps: [
      {
        line: 0,
        mode: 'user',
        pc: '0x004230  (user_loop: add ...)',
        psw: 'UM=1, IE=1, PL=3  (用户态)',
        activeChain: 0,
        detail: '用户进程正在 CPU 上正常执行。时钟芯片在后台计时，与当前指令逻辑无关。',
        code: 'user: while (...) { compute(); }  // 正常运行',
      },
      {
        line: 1,
        mode: 'user',
        pc: '0x004234  (指令边界检测到 IRQ)',
        psw: 'UM=1, IE=1, IF=1  (收到时钟中断)',
        activeChain: 1,
        detail: '时钟设备发出外中断请求（IRQ）。CPU 在指令结束后的检查点发现中断信号，准备响应这个异步事件。',
        code: 'timer IRQ arrives  -> CPU checks interrupt line at boundary',
      },
      {
        line: 2,
        mode: 'kernel',
        pc: '0xFFFF8020  (interrupt_entry)',
        psw: 'UM=0, IE=0, PL=0  (内核态)',
        activeChain: 2,
        detail: '硬件保存被打断进程的 PC/PSW 等现场，切换到内核态和内核栈，防止用户程序继续占用 CPU。',
        code: 'hw: save PC/PSW; switch mode -> kernel; ack interrupt',
      },
      {
        line: 3,
        mode: 'kernel',
        pc: '0xFFFF9500  (timer_interrupt_handler)',
        psw: 'UM=0, IE=0, PL=0  (内核态)',
        activeChain: 3,
        detail: '内核通过中断向量表找到时钟中断处理程序入口，执行计时更新、时间片递减等工作。',
        code: 'handler = irq_vector[TIMER]; tick(); timeslice--;',
      },
      {
        line: 4,
        mode: 'kernel',
        pc: '0xFFFF9A10  (scheduler)',
        psw: 'UM=0, IE=1, PL=0  (内核态)',
        activeChain: 4,
        detail: '发现时间片耗尽后，内核把当前进程从运行态转为就绪态，调用调度器挑选下一个进程，恢复其现场并返回用户态。',
        code: 'current.ready(); next = schedule(); context_switch(next); iret',
      },
      {
        line: 5,
        mode: 'user',
        pc: '0x005010  (another process resumes)',
        psw: 'UM=1, IE=1, PL=3  (新进程用户态)',
        activeChain: 4,
        detail: 'CPU 现在运行另一个用户进程。被打断的进程并未消失，只是等待下一次被调度时从断点恢复。',
        code: 'resume next process in user mode; old process waits in ready queue',
      },
    ],
  },
];

function ModeBadge({ mode }: { mode: CpuMode }) {
  const isUser = mode === 'user';
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-bold ${
        isUser
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
          : 'border-amber-200 bg-amber-50 text-amber-800'
      }`}
    >
      <span className={`h-2.5 w-2.5 rounded-full ${isUser ? 'bg-emerald-500' : 'bg-amber-500'}`} />
      {isUser ? '用户态（目态）' : '内核态（管态）'}
    </span>
  );
}

const ConcurrencyParallelismSvg: React.FC = () => (
  <svg viewBox="0 0 860 260" className="w-full" role="img" aria-label="并发与并行对比图">
    <defs>
      <marker id="arrowOs" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
        <path d="M0,0 L8,4 L0,8 z" fill="#8C837A" />
      </marker>
    </defs>
    <rect x="0" y="0" width="860" height="260" rx="18" fill="#FDFBF7" stroke="#E8E2D9" />
    <text x="430" y="28" textAnchor="middle" fontSize="16" fontWeight="700" fill="#2C2825">并发（Concurrency）vs 并行（Parallelism）</text>

    <text x="210" y="56" textAnchor="middle" fontSize="14" fontWeight="700" fill="#5F6F65">并发：单核交替推进（宏观同时）</text>
    <rect x="60" y="72" width="320" height="138" rx="12" fill="#FFFFFF" stroke="#D8D0C5" />
    <line x1="90" y1="190" x2="355" y2="190" stroke="#B8AFA4" strokeWidth="1.5" markerEnd="url(#arrowOs)" />
    <text x="355" y="208" textAnchor="end" fontSize="12" fill="#78716C">时间 t</text>
    <text x="75" y="112" fontSize="12" fill="#57534E">CPU1</text>
    <line x1="110" y1="108" x2="345" y2="108" stroke="#EFEAE1" strokeWidth="18" strokeLinecap="round" />

    <rect x="115" y="99" width="45" height="18" rx="4" fill="#7FA38D" />
    <text x="137" y="112" textAnchor="middle" fontSize="12" fill="#fff">A</text>
    <rect x="160" y="99" width="45" height="18" rx="4" fill="#C4925A" />
    <text x="182" y="112" textAnchor="middle" fontSize="12" fill="#fff">B</text>
    <rect x="205" y="99" width="45" height="18" rx="4" fill="#7FA38D" />
    <text x="227" y="112" textAnchor="middle" fontSize="12" fill="#fff">A</text>
    <rect x="250" y="99" width="45" height="18" rx="4" fill="#C4925A" />
    <text x="272" y="112" textAnchor="middle" fontSize="12" fill="#fff">B</text>
    <rect x="295" y="99" width="45" height="18" rx="4" fill="#7FA38D" />
    <text x="317" y="112" textAnchor="middle" fontSize="12" fill="#fff">A</text>

    <text x="220" y="145" textAnchor="middle" fontSize="12" fill="#645D57">同一时间点只有一个任务在 CPU 上</text>
    <text x="220" y="164" textAnchor="middle" fontSize="12" fill="#645D57">快速切换造成“同时进行”的错觉</text>

    <text x="650" y="56" textAnchor="middle" fontSize="14" fontWeight="700" fill="#8A6A45">并行：多核真正同时执行（微观同时）</text>
    <rect x="480" y="72" width="320" height="138" rx="12" fill="#FFFFFF" stroke="#D8D0C5" />
    <line x1="510" y1="190" x2="775" y2="190" stroke="#B8AFA4" strokeWidth="1.5" markerEnd="url(#arrowOs)" />
    <text x="775" y="208" textAnchor="end" fontSize="12" fill="#78716C">时间 t</text>
    <text x="495" y="112" fontSize="12" fill="#57534E">CPU1</text>
    <text x="495" y="152" fontSize="12" fill="#57534E">CPU2</text>
    <line x1="530" y1="108" x2="765" y2="108" stroke="#EFEAE1" strokeWidth="18" strokeLinecap="round" />
    <line x1="530" y1="148" x2="765" y2="148" stroke="#EFEAE1" strokeWidth="18" strokeLinecap="round" />

    <rect x="535" y="99" width="225" height="18" rx="4" fill="#7FA38D" />
    <text x="647" y="112" textAnchor="middle" fontSize="12" fill="#fff">任务 A 持续执行</text>
    <rect x="535" y="139" width="225" height="18" rx="4" fill="#C4925A" />
    <text x="647" y="152" textAnchor="middle" fontSize="12" fill="#fff">任务 B 持续执行</text>

    <text x="640" y="175" textAnchor="middle" fontSize="12" fill="#645D57">同一时刻多个任务在不同核心上同时执行</text>

    <text x="430" y="238" textAnchor="middle" fontSize="12" fill="#78716C">并发关注“任务组织/切换”，并行关注“硬件同时算”。单核也能并发，但不能真正并行多个 CPU 任务。</text>
  </svg>
);

const OsLayeringSvg: React.FC = () => (
  <svg viewBox="0 0 920 420" className="w-full" role="img" aria-label="操作系统分层架构图：应用程序层、操作系统层、硬件层">
    <defs>
      <marker id="arrLayer" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
        <path d="M0,0 L10,5 L0,10 z" fill="#8C837A" />
      </marker>
    </defs>
    <rect x="0" y="0" width="920" height="420" rx="18" fill="#FAF8F5" stroke="#E8E2D9" />
    <text x="460" y="32" textAnchor="middle" fontSize="17" fontWeight="700" fill="#2C2825">分层架构：应用程序 → 操作系统 → 硬件</text>
    <text x="460" y="54" textAnchor="middle" fontSize="12" fill="#78716C">越往下越“贴近裸机”，也越需要特权；应用永远隔着操作系统摸硬件</text>

    {/* Application layer */}
    <rect x="120" y="72" width="680" height="70" rx="14" fill="#EFF5F1" stroke="#B8D0C1" strokeWidth="1.5" />
    <text x="140" y="100" fontSize="14" fontWeight="700" fill="#2F5D45">应用程序层（用户程序）</text>
    <text x="140" y="122" fontSize="12" fill="#4A5D52">浏览器 · 微信 · 游戏 · 编辑器 · 你写的 APP …… 只向下请求服务，不碰裸硬件</text>

    {/* OS layer */}
    <rect x="120" y="170" width="680" height="130" rx="14" fill="#FAF1E6" stroke="#E3C6A4" strokeWidth="1.5" />
    <text x="140" y="198" fontSize="14" fontWeight="700" fill="#7A4A25">操作系统层（超级大管家）</text>
    <rect x="140" y="214" width="200" height="74" rx="8" fill="#FFFFFF" stroke="#E3C6A4" />
    <text x="240" y="244" textAnchor="middle" fontSize="13" fontWeight="600" fill="#5C3D22">用户接口 / 外壳</text>
    <text x="240" y="266" textAnchor="middle" fontSize="12" fill="#7A5C3D">shell / 图形界面</text>
    <rect x="360" y="214" width="420" height="74" rx="8" fill="#FFFFFF" stroke="#E3C6A4" />
    <text x="570" y="240" textAnchor="middle" fontSize="13" fontWeight="600" fill="#5C3D22">内核 Kernel</text>
    <text x="570" y="262" textAnchor="middle" fontSize="12" fill="#7A5C3D">进程/线程管理 · 内存管理 · 文件系统</text>
    <text x="570" y="280" textAnchor="middle" fontSize="12" fill="#7A5C3D">设备驱动 · 中断处理 · 安全保护</text>

    {/* Hardware layer */}
    <rect x="120" y="330" width="680" height="64" rx="14" fill="#F3EFE8" stroke="#D8D0C5" strokeWidth="1.5" />
    <text x="140" y="358" fontSize="14" fontWeight="700" fill="#4A443F">硬件层</text>
    <text x="300" y="358" fontSize="12" fill="#57534E">CPU（多核 / 特权级 / 中断控制器）</text>
    <text x="300" y="378" fontSize="12" fill="#57534E">内存（MMU / 页表）</text>
    <text x="560" y="358" fontSize="12" fill="#57534E">硬盘 / SSD</text>
    <text x="560" y="378" fontSize="12" fill="#57534E">网卡 · 键盘 · 时钟 · 显卡</text>

    {/* arrows */}
    <path d="M460 142 L460 170" stroke="#8C837A" strokeWidth="2" markerEnd="url(#arrLayer)" />
    <path d="M430 300 L430 330" stroke="#8C837A" strokeWidth="2" markerEnd="url(#arrLayer)" />
    <text x="470" y="158" fontSize="12" fill="#5F6F65">发出请求 / 系统调用</text>
    <text x="450" y="318" fontSize="12" fill="#5F6F65">代为访问硬件</text>
    <text x="818" y="205" fontSize="12" fill="#5F6F65" textAnchor="end">结果返回</text>
  </svg>
);

const ArchitectureSvg: React.FC = () => (
  <svg viewBox="0 0 920 430" className="w-full" role="img" aria-label="用户态与内核态四层穿越路径图">
    <defs>
      <marker id="arrGreen" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
        <path d="M0,0 L10,5 L0,10 z" fill="#6B8E78" />
      </marker>
      <marker id="arrAmber" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
        <path d="M0,0 L10,5 L0,10 z" fill="#C47A45" />
      </marker>
    </defs>
    <rect x="0" y="0" width="920" height="430" rx="18" fill="#FAF8F5" stroke="#E8E2D9" />
    <text x="460" y="30" textAnchor="middle" fontSize="17" fontWeight="700" fill="#2C2825">用户态 ↔ 内核态：四层穿越路径</text>
    <text x="460" y="52" textAnchor="middle" fontSize="12" fill="#78716C">鼠尾草绿：向下陷入/请求内核；陶土琥珀：向上返回用户态</text>

    {/* User space */}
    <rect x="110" y="72" width="700" height="78" rx="14" fill="#EFF5F1" stroke="#B8D0C1" strokeWidth="1.5" />
    <text x="130" y="96" fontSize="14" fontWeight="700" fill="#2F5D45">用户空间（User Space / 目态）</text>
    <text x="130" y="118" fontSize="12" fill="#4A5D52">应用程序 · 库函数封装 · 普通指令（受限权限，不能直接操作硬件）</text>
    <rect x="600" y="86" width="190" height="50" rx="10" fill="#FFFFFF" stroke="#B8D0C1" />
    <text x="695" y="108" textAnchor="middle" fontSize="12" fill="#2F5D45">PC 指向用户代码</text>
    <text x="695" y="126" textAnchor="middle" fontSize="12" fill="#5F6F65">PSW: UM=1（用户态）</text>

    {/* Trap gate */}
    <rect x="290" y="170" width="340" height="52" rx="12" fill="#FFF8EE" stroke="#D9B88F" strokeWidth="1.5" />
    <text x="460" y="193" textAnchor="middle" fontSize="14" fontWeight="700" fill="#8A5A2B">系统调用接口 / 中断门（Trap / IDT）</text>
    <text x="460" y="212" textAnchor="middle" fontSize="12" fill="#7A633F">检查权限 · 保存现场 · 切换栈/特权级 · 查表跳转</text>

    {/* Kernel space */}
    <rect x="110" y="242" width="700" height="92" rx="14" fill="#FAF1E6" stroke="#E3C6A4" strokeWidth="1.5" />
    <text x="130" y="266" fontSize="14" fontWeight="700" fill="#7A4A25">内核空间（Kernel Space / 管态）</text>
    <rect x="130" y="280" width="150" height="40" rx="8" fill="#FFFFFF" stroke="#E3C6A4" />
    <text x="205" y="305" textAnchor="middle" fontSize="12" fill="#5C3D22">进程管理/调度</text>
    <rect x="295" y="280" width="150" height="40" rx="8" fill="#FFFFFF" stroke="#E3C6A4" />
    <text x="370" y="305" textAnchor="middle" fontSize="12" fill="#5C3D22">内存管理</text>
    <rect x="460" y="280" width="150" height="40" rx="8" fill="#FFFFFF" stroke="#E3C6A4" />
    <text x="535" y="305" textAnchor="middle" fontSize="12" fill="#5C3D22">文件系统/VFS</text>
    <rect x="625" y="280" width="150" height="40" rx="8" fill="#FFFFFF" stroke="#E3C6A4" />
    <text x="700" y="305" textAnchor="middle" fontSize="12" fill="#5C3D22">设备驱动/中断处理</text>

    {/* Hardware */}
    <rect x="110" y="354" width="700" height="56" rx="14" fill="#F3EFE8" stroke="#D8D0C5" strokeWidth="1.5" />
    <text x="130" y="378" fontSize="14" fontWeight="700" fill="#4A443F">硬件层（Hardware）</text>
    <text x="300" y="388" fontSize="12" fill="#57534E">CPU（特权级/中断控制器）</text>
    <text x="520" y="388" fontSize="12" fill="#57534E">内存（MMU/页表）</text>
    <text x="700" y="388" fontSize="12" fill="#57534E">磁盘/网卡/时钟设备</text>

    {/* Downward arrows */}
    <path d="M 390 150 C 390 160 390 160 390 170" fill="none" stroke="#6B8E78" strokeWidth="2.4" markerEnd="url(#arrGreen)" />
    <path d="M 390 222 C 390 232 390 232 390 242" fill="none" stroke="#6B8E78" strokeWidth="2.4" markerEnd="url(#arrGreen)" />
    <path d="M 390 334 C 390 344 390 344 390 354" fill="none" stroke="#6B8E78" strokeWidth="2.4" markerEnd="url(#arrGreen)" />
    <text x="320" y="164" fontSize="12" fill="#4F7A63" fontWeight="600">trap / syscall / 异常</text>
    <text x="282" y="236" fontSize="12" fill="#4F7A63" fontWeight="600">进入内核服务例程</text>
    <text x="304" y="348" fontSize="12" fill="#4F7A63" fontWeight="600">访问受控硬件</text>

    {/* Upward arrows */}
    <path d="M 560 354 C 560 344 560 344 560 334" fill="none" stroke="#C47A45" strokeWidth="2.4" markerEnd="url(#arrAmber)" />
    <path d="M 560 242 C 560 232 560 232 560 222" fill="none" stroke="#C47A45" strokeWidth="2.4" markerEnd="url(#arrAmber)" />
    <path d="M 560 170 C 560 160 560 160 560 150" fill="none" stroke="#C47A45" strokeWidth="2.4" markerEnd="url(#arrAmber)" />
    <text x="575" y="348" fontSize="12" fill="#A65E35" fontWeight="600">设备完成/返回结果</text>
    <text x="575" y="236" fontSize="12" fill="#A65E35" fontWeight="600">恢复现场准备返回</text>
    <text x="575" y="164" fontSize="12" fill="#A65E35" fontWeight="600">iret/sret 回用户态</text>

    {/* Legend */}
    <rect x="700" y="162" width="100" height="68" rx="10" fill="#FFFFFF" stroke="#E6DFD3" />
    <line x1="715" y1="182" x2="745" y2="182" stroke="#6B8E78" strokeWidth="2.4" markerEnd="url(#arrGreen)" />
    <text x="752" y="186" fontSize="12" fill="#4F7A63">向下陷入</text>
    <line x1="715" y1="206" x2="745" y2="206" stroke="#C47A45" strokeWidth="2.4" markerEnd="url(#arrAmber)" />
    <text x="752" y="210" fontSize="12" fill="#A65E35">向上返回</text>
  </svg>
);

const SyscallLab: React.FC = () => {
  const [scenarioId, setScenarioId] = useState(SCENARIOS[0].id);
  const scenario = useMemo(() => SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0], [scenarioId]);
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const timerRef = useRef<number | null>(null);

  const max = scenario.steps.length - 1;
  const step = scenario.steps[stepIndex];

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
    setStepIndex((i) => {
      if (i >= max) {
        stop();
        return i;
      }
      return i + 1;
    });
  }, [max, stop]);

  const prev = useCallback(() => {
    setStepIndex((i) => Math.max(0, i - 1));
  }, []);

  const play = useCallback(() => {
    if (playing) {
      stop();
      return;
    }
    if (stepIndex >= max) setStepIndex(0);
    setPlaying(true);
  }, [playing, stop, stepIndex, max]);

  useEffect(() => {
    if (!playing) return;
    timerRef.current = window.setInterval(() => {
      setStepIndex((i) => {
        if (i >= max) {
          if (timerRef.current !== null) {
            window.clearInterval(timerRef.current);
            timerRef.current = null;
          }
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, 1400);
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [playing, max]);

  useEffect(() => {
    reset();
  }, [scenarioId, reset]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {SCENARIOS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setScenarioId(s.id)}
            className={`rounded-full px-4 py-2 text-[15px] font-medium transition ${
              scenarioId === s.id
                ? 'bg-[#2C2825] text-[#FAF8F5]'
                : 'border border-[#E6DFD3] bg-white text-[#645D57] hover:border-[#D5CCC0] hover:text-[#2C2825]'
            }`}
          >
            {s.name}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-4">
          <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">触发源</div>
          <p className="mt-2 text-[15px] leading-relaxed text-[#4A443F]">{scenario.trigger}</p>
        </div>
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-4">
          <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">中断性质</div>
          <p className="mt-2 text-[15px] leading-relaxed text-[#4A443F]">{scenario.nature}</p>
        </div>
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-4">
          <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">返回目标</div>
          <p className="mt-2 text-[15px] leading-relaxed text-[#4A443F]">{scenario.returnTarget}</p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[#2C2825]">
              <Cpu className="h-5 w-5 text-amber-700" />
              <span className="text-[15px] font-bold">CPU 状态面板</span>
            </div>
            <ModeBadge mode={step.mode} />
          </div>

          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-[#EFEAE1] bg-[#FAF8F5] p-4">
              <div className="text-sm font-semibold text-[#78716C]">PC（程序计数器）</div>
              <div className="mt-2 font-mono text-[15px] leading-relaxed text-[#2C2825] break-words">{step.pc}</div>
            </div>
            <div className="rounded-xl border border-[#EFEAE1] bg-[#FAF8F5] p-4">
              <div className="text-sm font-semibold text-[#78716C]">PSW / 状态字</div>
              <div className="mt-2 font-mono text-[15px] leading-relaxed text-[#2C2825] break-words">{step.psw}</div>
            </div>
            <div className="rounded-xl border border-[#EFEAE1] bg-[#FAF8F5] p-4">
              <div className="text-sm font-semibold text-[#78716C]">当前步骤</div>
              <div className="mt-2 text-[15px] font-semibold text-[#2C2825]">
                {stepIndex + 1} / {scenario.steps.length}
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#EFEAE1]">
                <div
                  className={`h-full rounded-full transition-all ${step.mode === 'user' ? 'bg-emerald-500' : 'bg-amber-500'}`}
                  style={{ width: `${((stepIndex + 1) / scenario.steps.length) * 100}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5">
          <div className="flex items-center gap-2 text-[#2C2825]">
            <ArrowRight className="h-5 w-5 text-amber-700" />
            <span className="text-[15px] font-bold">执行链路（动态点亮）</span>
          </div>

          <div className="mt-4 space-y-3">
            {scenario.chain.map((item, idx) => {
              const active = idx === step.activeChain;
              const passed = idx < step.activeChain;
              return (
                <div
                  key={item}
                  className={`flex items-start gap-3 rounded-xl border px-4 py-3 transition ${
                    active
                      ? 'border-amber-300 bg-amber-50'
                      : passed
                        ? 'border-emerald-200 bg-emerald-50/50'
                        : 'border-[#EFEAE1] bg-[#FAF8F5]'
                  }`}
                >
                  <div
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                      active
                        ? 'bg-amber-500 text-white'
                        : passed
                          ? 'bg-emerald-500 text-white'
                          : 'bg-[#E8E2D9] text-[#78716C]'
                    }`}
                  >
                    {idx + 1}
                  </div>
                  <p className={`text-[15px] leading-relaxed ${active ? 'font-semibold text-[#2C2825]' : 'text-[#57534E]'}`}>
                    {item}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={prev} className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DFD3] bg-white px-4 py-2 text-sm font-medium text-[#3F3A36] hover:bg-[#FAF8F5]">
            <ChevronLeft className="h-4 w-4" /> 上一步
          </button>
          <button type="button" onClick={play} className="inline-flex items-center gap-1.5 rounded-full bg-[#2C2825] px-4 py-2 text-sm font-medium text-[#FAF8F5] hover:bg-[#3d3835]">
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {playing ? '暂停' : '自动播放'}
          </button>
          <button type="button" onClick={next} className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DFD3] bg-white px-4 py-2 text-sm font-medium text-[#3F3A36] hover:bg-[#FAF8F5]">
            下一步 <ChevronRight className="h-4 w-4" />
          </button>
          <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DFD3] bg-white px-4 py-2 text-sm font-medium text-[#3F3A36] hover:bg-[#FAF8F5]">
            <RotateCcw className="h-4 w-4" /> 重置
          </button>
          <span className="ml-auto text-sm text-[#78716C]">支持单步观察 PC/PSW 与态切换</span>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-[#EFEAE1] bg-white p-4">
            <div className="text-sm font-bold tracking-wider text-[#6B6258] uppercase">当前动作说明</div>
            <p className="mt-2 text-[15px] leading-relaxed text-[#4A443F]">{step.detail}</p>
          </div>
          <div className="rounded-xl border border-[#E6DFD3] bg-[#0F172A] p-4">
            <div className="text-sm font-bold tracking-wider text-[#D6C7A1] uppercase">同步代码/流程</div>
            <pre className="mt-2 overflow-x-auto whitespace-pre-wrap font-mono text-[15px] leading-relaxed text-slate-100">{step.code}</pre>
          </div>
        </div>
      </div>
    </div>
  );
};

export const OsMechanismNote: React.FC = () => {
  return (
    <article className="space-y-10">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full border border-[#E6DFD3] bg-[#FAF8F5] px-3 py-1 text-sm font-semibold tracking-wide text-[#57534E]">
            OS.01 · 概述与机制
          </span>
          <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-sm font-semibold tracking-wide text-amber-800">
            操作系统
          </span>
          <span className="text-sm text-[#78716C]">阅读约 28 分钟</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          操作系统内核机制：用户态 / 内核态切换、中断异常分类与系统调用传参
        </h1>
        <p className="max-w-4xl text-[15px] leading-relaxed text-[#57534E]">
          本篇从硬件视角给出内核态与用户态的<strong>PSW 模式位与栈指针切换</strong>细节、
          <strong>Trap / Fault / Abort</strong> 三类内中断的精确语义区分、
          外中断的完整响应流程、以及系统调用参数传递的规范约定。
        </p>
      </header>

      <section className="space-y-6">
        <div className="rounded-2xl border border-[#E3C6A4] bg-[#FFF8EE] p-5">
          <div className="flex items-center gap-2 text-sm font-bold tracking-wider text-[#8A5A2B] uppercase">
            <Lightbulb className="h-4 w-4" /> 直觉破冰（仅此一段类比）
          </div>
          <p className="mt-2 text-[15px] leading-relaxed text-[#7A4A25]">
            操作系统充当硬件资源管理壳层的角色：CPU 提供两种特权级（内核态与用户态），
            普通应用运行在受限的用户态，当应用需要分配内存、读写文件或创建进程时，
            通过<strong>陷入（Trap）</strong>指令请求内核代为完成。以下全部使用标准术语。
          </p>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Cpu className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">模块 1 · 核心概念与严谨定义</h2>
          </div>
          <div className="text-[15px] leading-relaxed text-[#4A443F]">
            <p>
              <strong>内核态（Kernel Mode / Supervisor Mode）</strong>与<strong>用户态（User Mode）</strong>
              是 CPU 提供的两种（或更多）硬件特权级。x86 使用 R0（内核）~ R3（用户）四级特权环，
              ARM 使用 PL0（用户）~ PL2（虚拟机监视器）；RISC-V 使用 M/S/U 三级。模式位存储于
              <strong>PSW（Program Status Word）</strong>或等效的<strong>状态寄存器（如 x86 RFLAGS / CR0.PE）</strong>中。
            </p>
            <ul className="ml-1 list-disc space-y-2 pl-5">
              <li><strong>用户态</strong>：禁止执行特权指令（如 LIDT、LGDT、IN/OUT、HLT）、禁止直接修改页表；
                只能访问用户空间虚拟地址（0x0~0x7FFF...等），任何对内核空间地址的访问立即触发<strong>段错误</strong>。</li>
              <li><strong>内核态</strong>：可执行全部指令、访问全部地址空间、修改页表与中断描述符表（IDT）。
                设备驱动与文件系统等核心逻辑运行在此层级。</li>
            </ul>

            <h3 className="pt-2 font-serif-book text-xl font-bold text-[#2C2825]">用户态 ↔ 内核态切换时的硬件动作</h3>
            <p>
              当用户态代码执行 <span className="font-mono text-sm">trap / syscall / int 0x80 / ecall</span> 指令
              时，CPU 在一条指令边界内自动完成以下操作：
            </p>
            <ol className="ml-1 list-decimal space-y-1.5 pl-5">
              <li><strong>读取中断描述符 / trap 处理程序入口</strong>：根据向量号查 IDT 或直接读 stvec 寄存器。</li>
              <li><strong>切换栈指针</strong>：自动将 SP 切换到内核栈（从 TSS / MSR 中读取内核栈指针），
                用户态栈指针保存到内核栈中。</li>
              <li><strong>保存现场</strong>：把用户态的 PC / PSW / 通用寄存器压入内核栈。</li>
              <li><strong>修改特权级</strong>：PSW 中的模式位置为内核态（UM=0 / PL=0），
                同时<strong>关中断</strong>（将全局中断允许位 IF 清零，防止嵌套破坏现场）。</li>
              <li><strong>设置新 PC</strong>：将程序计数器设为内核处理程序的入口地址，
                下一个取指周期即从内核代码开始执行。</li>
            </ol>
            <p>
              返回用户态时，执行 <span className="font-mono text-sm">iret / rfi / mret / sret</span> 指令，
              硬件从内核栈恢复用户态的 PC / PSW / 通用寄存器，SP 切回用户栈，模式位恢复为用户态。
              整个过程由硬件在几个周期内一次性完成，不是由软件模拟。
            </p>

            <h3 className="pt-2 font-serif-book text-xl font-bold text-[#2C2825]">内中断（异常）的三种细分</h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">类别</th>
                    <th className="py-2.5 pr-4 font-semibold">英文</th>
                    <th className="py-2.5 pr-4 font-semibold">触发条件</th>
                    <th className="py-2.5 pr-4 font-semibold">断点位置</th>
                    <th className="py-2.5 font-semibold">示例</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">陷入</td>
                    <td className="py-3 pr-4">Trap</td>
                    <td className="py-3 pr-4">软件主动执行 syscall / trap 指令请求内核服务</td>
                    <td className="py-3 pr-4"><strong>返回 trap 指令的下一条</strong></td>
                    <td className="py-3">read()、write()、fork()</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">故障</td>
                    <td className="py-3 pr-4">Fault</td>
                    <td className="py-3 pr-4">执行指令时出现可恢复的错误条件</td>
                    <td className="py-3 pr-4"><strong>返回发生故障的指令本身</strong>（修复后重新执行）</td>
                    <td className="py-3">缺页（Page Fault）、除零未捕获</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">终止</td>
                    <td className="py-3 pr-4">Abort</td>
                    <td className="py-3 pr-4">严重的不可恢复硬件错误</td>
                    <td className="py-3 pr-4"><strong>不返回</strong>，进程被强制终止</td>
                    <td className="py-3">双位错误、总线错误、断言失败</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h3 className="pt-2 font-serif-book text-xl font-bold text-[#2C2825]">外中断的完整处理流程</h3>
            <ol className="ml-1 list-decimal space-y-1.5 pl-5">
              <li><strong>设备申请</strong>：外设（如磁盘控制器、网卡）通过中断请求线 IRQ 向中断控制器（如 8259A / APIC）发送信号。</li>
              <li><strong>中断仲裁</strong>：中断控制器按优先级排序，将最高优先级的向量号经数据总线发给 CPU。</li>
              <li><strong>CPU 判优</strong>：CPU 在执行完当前指令后检查 IF 标志；仅当 IF=1 且无更高优先级 NMI 时响应。</li>
              <li><strong>隐指令（硬件完成）</strong>：关中断（IF←0）、保护断点（PC/PSW 入内核栈）、根据向量号查 IDT 转服务程序。</li>
              <li><strong>服务程序</strong>：保存现场→开中断（允许嵌套）→处理设备→关中断→恢复现场→iret。</li>
            </ol>

            <h3 className="pt-2 font-serif-book text-xl font-bold text-[#2C2825]">系统调用的参数传递约定</h3>
            <p>
              系统调用的传参方式由 ABI（Application Binary Interface）规定，典型约定如下：
            </p>
            <ul className="ml-1 list-disc space-y-2 pl-5">
              <li><strong>系统调用号</strong>：放在固定寄存器中，如 x86-64 的 <span className="font-mono text-sm">rax</span>、ARM64 的 <span className="font-mono text-sm">x8</span>。</li>
              <li><strong>参数</strong>：Linux x86-64 使用 <span className="font-mono text-sm">rdi, rsi, rdx, r10, r8, r9</span> 最多 6 个参数；超过时参数打包在用户栈中传递（指针送入寄存器）。</li>
              <li><strong>返回</strong>：内核将返回值写入 <span className="font-mono text-sm">rax</span>；错误码写入 <span className="font-mono text-sm">rax</span>（负值）或独立错误寄存器 errno。</li>
              <li><strong>同步保证</strong>：系统调用是同步操作——用户程序阻塞等待内核完成后再继续执行。异步 I/O 通过信号或回调实现，不属于系统调用的基本语义。</li>
            </ul>
            <p className="rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] px-4 py-3">
              <strong>易混点：</strong>系统调用的"陷入"属于 Trap——断点指向 trap 指令的下一条；
              而缺页属于 Fault——断点指向触发的指令本身，因此缺页处理后能从原指令重新执行。
              Abort 不返回，没有"恢复"语义。
            </p>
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
                    <th className="py-2.5 pr-4 font-semibold">量</th>
                    <th className="py-2.5 pr-4 font-semibold">表达式</th>
                    <th className="py-2.5 font-semibold">变量说明</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">系统调用延迟</td>
                    <td className="py-3 pr-4 font-mono text-sm">t_sys = t_trap + t_kernel + t_ret</td>
                    <td className="py-3">t_trap 为陷入与硬件切换开销 (~0.1 μs)，t_kernel 为内核服务时间，t_ret 为返回用户态开销</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">中断响应时间</td>
                    <td className="py-3 pr-4 font-mono text-sm">t_resp = t_irq + t_arb + t_save + t_idt</td>
                    <td className="py-3">t_irq 为设备到控制器延迟，t_arb 为仲裁等待，t_save 为硬件保存现场，t_idt 为查表转发</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">上下文切换开销</td>
                    <td className="py-3 pr-4 font-mono text-sm">t_ctx = 2·(t_save_reg + t_rest_reg + t_tlb_flush)</td>
                    <td className="py-3">进出内核各一次，两次均含寄存器保存与恢复、TLB 刷新（进程切换时）</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">中断处理总时间</td>
                    <td className="py-3 pr-4 font-mono text-sm">t_total = t_resp + t_isr</td>
                    <td className="py-3">t_isr 为中断服务程序的执行时间，包含 EOI 与恢复现场</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>
              <strong>推导要点：</strong>系统调用是同步操作，因此应用程序的性能直接受 t_sys 影响。
              减少 t_kernel 的关键在于缩短临界区、使用高效的内核数据结构（如 RCU 无锁读）。
              中断响应时间对实时系统至关重要，硬实时操作系统必须保证 t_resp 有严格上界。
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
              <table className="w-full min-w-[900px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">维度</th>
                    <th className="py-2.5 pr-4 font-semibold">内中断（异常 Exception）</th>
                    <th className="py-2.5 font-semibold">外中断（Interrupt）</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">来源</td>
                    <td className="py-3 pr-4">CPU 内部，指令执行过程中检测</td>
                    <td className="py-3">CPU 外部设备信号</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">同步性</td>
                    <td className="py-3 pr-4">同步——与当前指令相关联</td>
                    <td className="py-3">异步——与当前指令无关</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">可屏蔽性</td>
                    <td className="py-3 pr-4">不可屏蔽（必须处理）</td>
                    <td className="py-3">可屏蔽（通过 IF 标志位控制）</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">断点地址</td>
                    <td className="py-3 pr-4">Trap: 下一条；Fault: 本条；Abort: 不返回</td>
                    <td className="py-3">当前指令执行完毕后</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">典型触发方式</td>
                    <td className="py-3 pr-4">除零、缺页、非法指令、系统调用</td>
                    <td className="py-3">键盘中断、时钟中断、DMA 完成</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">对比项</th>
                    <th className="py-2.5 pr-4 font-semibold">系统调用（Trap）</th>
                    <th className="py-2.5 pr-4 font-semibold">库函数调用</th>
                    <th className="py-2.5 font-semibold">普通函数调用</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">权限切换</td>
                    <td className="py-3 pr-4">是，用户态→内核态→用户态</td>
                    <td className="py-3 pr-4">否，全部在用户空间</td>
                    <td className="py-3">否，全部用户态</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">执行空间</td>
                    <td className="py-3 pr-4">内核地址空间</td>
                    <td className="py-3 pr-4">用户地址空间</td>
                    <td className="py-3">用户地址空间</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">开销</td>
                    <td className="py-3 pr-4">~0.1–1 μs（含上下文切换）</td>
                    <td className="py-3 pr-4">~1–10 ns</td>
                    <td className="py-3">~ns 级</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">能否被抢占</td>
                    <td className="py-3 pr-4">可被硬中断抢占</td>
                    <td className="py-3 pr-4">可被系统调用或中断打断</td>
                    <td className="py-3">同左</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">维度</th>
                    <th className="py-2.5 pr-4 font-semibold">Trap（陷入）</th>
                    <th className="py-2.5 pr-4 font-semibold">Fault（故障）</th>
                    <th className="py-2.5 font-semibold">Abort（终止）</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">是否自愿</td>
                    <td className="py-3 pr-4">是，由 trap / syscall 指令主动触发</td>
                    <td className="py-3 pr-4">否，指令执行到异常条件时才触发</td>
                    <td className="py-3">否，硬件检测到严重错误</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">可否重试</td>
                    <td className="py-3 pr-4">N/A（返回下一条）</td>
                    <td className="py-3 pr-4">可重试（修改页表或除数后重新执行本条指令）</td>
                    <td className="py-3">不可重试</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">断点保存</td>
                    <td className="py-3 pr-4">PC ← trap 指令的下一条</td>
                    <td className="py-3 pr-4">PC ← 触发故障的指令（为了重试）</td>
                    <td className="py-3">不保存有效断点</td>
                  </tr>
                </tbody>
              </table>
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
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 1：系统调用开销分析</h3>
              <p className="mt-2">
                CPU 主频 <strong>2 GHz</strong>，一次用户态→内核态切换（trap/ret 合计）消耗 <strong>200</strong> 个时钟周期，
                内核服务程序耗时 <strong>400</strong> 个周期。求一次 read() 系统调用的延时（ns）。
              </p>
              <div className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                总周期 = t_trap + t_kernel + t_ret = 200 + 400 = 600 周期<br />
                周期时间 = 1 / (2×10⁹) = 0.5 ns<br />
                系统调用延时 = 600 × 0.5 = 300 ns<br />
                其中纯切换开销（t_trap + t_ret）= 200 周期 = 100 ns
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                易错点：t_trap 包含了硬件保存现场与栈指针切换，不只是执行 trap 指令本身；t_ret 包括恢复现场与 iret 指令。
              </p>
            </div>

            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 2：缺页故障的重试语义</h3>
              <p className="mt-2">
                某程序执行一条 load 指令，虚拟地址 A 对应的页有效位为 0。描述缺页故障发生后的硬件与内核协同动作。
              </p>
              <div className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                ① 硬件：load 指令触发缺页 → PC 保存到内核栈，<strong>PC 指向本条</strong> load<br />
                ② 内核：查磁盘 → 选牺牲页 → I/O 调入 → 更新页表 → 恢复现场<br />
                ③ 硬件恢复：执行 iret → PC ← 原 load 指令 → 重新取指<br />
                ④ 二次执行：MMU 查页表，有效位=1，翻译成功，指令正常完成
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                关键：Fault 保存的断点是<strong>当前指令</strong>而非下一条，因此硬件重新执行时页表已就绪。
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Cpu className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">速查：三张架构总览图</h2>
          </div>
          <div className="space-y-3 text-[15px] leading-relaxed text-[#4A443F]">
            <p>
              <strong>并发 vs 并行：</strong>并发（Concurrency）指多个任务在<strong>宏观上</strong>同时推进，
              在单核上通过时间片轮转实现；并行（Parallelism）指多个任务在<strong>微观上</strong>真正同时执行，
              需要多核硬件。操作系统对进程的调度实现并发，而多核系统才可能并行。
            </p>
          </div>
          <div className="mt-5 space-y-6">
            <div className="overflow-x-auto rounded-2xl border border-[#E8E2D9] bg-white p-4">
              <ConcurrencyParallelismSvg />
            </div>
            <div className="overflow-x-auto rounded-2xl border border-[#E8E2D9] bg-white p-4">
              <OsLayeringSvg />
            </div>
            <div className="overflow-x-auto rounded-2xl border border-[#E8E2D9] bg-white p-4">
              <ArchitectureSvg />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Zap className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">实验室：系统调用 / 中断穿越单步模拟器</h2>
          </div>
          <div className="mb-5 text-[15px] leading-relaxed text-[#4A443F]">
            <p>
              逐步观察 read() 系统调用或外设中断发生时，CPU 如何完成用户态→内核态→用户态的完整穿越。
            </p>
          </div>
          <SyscallLab />
        </div>
      </section>
    </article>
  );
};

export default OsMechanismNote;
