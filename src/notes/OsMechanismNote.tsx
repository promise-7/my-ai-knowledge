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
          <span className="text-sm text-[#78716C]">阅读约 10 分钟</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          操作系统运行机制：内核态切换、中断与系统调用
        </h1>
        <p className="max-w-4xl text-[15px] leading-relaxed text-[#57534E]">
          操作系统之所以能“管住”硬件、又“服务”应用，核心在于运行机制：CPU 在
          <strong>用户态</strong>与<strong>内核态</strong>之间受控切换，通过<strong>中断/异常/系统调用</strong>
          进入内核，由内核统一完成特权操作并安全返回。
        </p>
      </header>

      <section className="space-y-6">
        {/* ============ (a) 操作系统到底是什么？ ============ */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">操作系统到底是什么？</h2>
          </div>
          <div className="space-y-4 text-[15px] leading-relaxed text-[#4A443F]">
            <p>
              你可能以为“操作系统”就是 Windows / macOS / Linux 那个桌面和图标，但它真正干的事比“好看的界面”深得多。
              我们换个角度来想：把一台电脑想象成一家<strong>餐厅</strong>。先把这个画面在脑子里搭好，后面所有术语都会顺。
            </p>
            <p>
              在这家餐厅里，<strong>CPU</strong> 是<strong>后厨厨师</strong>——只管一刀一火、照单做菜，但厨师很“死板”：
              你不能随便让他做一道他没接到单的菜，也不能让一百个顾客同时挤进后厨抢锅；<strong>内存</strong>是<strong>就餐区的座位</strong>，
              能同时摆多少盘菜、能坐多少桌有限；<strong>硬盘</strong>是<strong>储藏室仓库</strong>，能存得多，但东西得先搬到后厨才能用。
              这些“厨师、座位、仓库”统称<strong>硬件</strong>。
            </p>
            <p>
              普通 APP（微信、浏览器、游戏、你自己写的程序）就是<strong>普通顾客</strong>。顾客想吃饭、想点菜、想上洗手间，
              但顾客<strong>不能自己炒菜</strong>、<strong>不能改菜单</strong>、<strong>不能直接冲进储藏室翻食材</strong>、
              更<strong>不能跑进后厨把锅碗瓢盆砸了</strong>。顾客只能在<strong>柜台</strong>下单、等叫号。
              如果没人协调，一千个顾客同时冲柜台，餐厅立刻乱成一锅粥。
            </p>
            <p>
              <strong>操作系统（Operating System，OS）就是这家餐厅的“超级大管家”。</strong>
              它坐在柜台和后厨之间，替所有顾客做三件事：
            </p>
            <ul className="ml-1 list-disc space-y-2 pl-5">
              <li>
                <strong>制定排队规则</strong>——谁先用 CPU、谁先用打印机、谁等谁，避免一拥而上。这就是“调度”。
              </li>
              <li>
                <strong>分配座位与资源</strong>——给每个程序分内存、文件、磁盘块、打印机，用完还要回收复用，不能让两个程序抢同一块地。
              </li>
              <li>
                <strong>设卡把关</strong>——普通顾客只能在大厅/展厅活动，不能直接摸后厨的锅，更不能砸硬件；想用硬件，只能走“柜台点单”。
              </li>
            </ul>
            <p>
              一句话记住：<strong>硬件是后厨和柜台，普通 APP 是普通顾客，操作系统是那位既懂后厨又懂排队、还握着后厨钥匙的超级大管家。</strong>
              硬件只负责“执行”，操作系统负责“管理与保护”；它不替顾客吃饭，但它决定谁能点什么、什么时候轮到你、谁不能冲进后厨。
            </p>
          </div>

          <div className="mt-5 rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
            <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">分层架构 SVG：应用程序 → 操作系统 → 硬件</div>
            <p className="mb-4 text-[15px] leading-relaxed text-[#57534E]">
              越往下越“贴近裸机”，也越需要特权。应用永远不直接碰硬件，而是把请求交给操作系统这个中间层，
              由它代为访问硬件，再把结果安全返回。
            </p>
            <div className="overflow-x-auto">
              <div className="min-w-[820px]">
                <OsLayeringSvg />
              </div>
            </div>
          </div>
        </div>

        {/* ============ (b) 并发 vs 并行 ============ */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Zap className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">并发（Concurrency）vs 并行（Parallelism）：谁在“同时”？</h2>
          </div>
          <div className="space-y-4 text-[15px] leading-relaxed text-[#4A443F]">
            <p>
              零基础最容易晕的就是这两个词，因为日常口语把“同时”用得太宽。我们换成咖啡店来看，一眼就能分清。
            </p>
            <p>
              <strong>一个咖啡师的并发（Concurrency）：</strong>店里只有一个咖啡师、只有一双手，但他很会“交替”——
              先给杯 A 磨豆，趁 A 在萃取时顺手给杯 B 打奶、封口，再回头检查 A……你站在店外看，好像两杯咖啡在“同时做”；
              但任意一个确切的瞬间，他只在做一件事。<strong>并发</strong>的意思就是：
              <strong>多个任务在同一段时间里都在推进、交替穿插；宏观看像同时，微观看其实轮流。</strong>
            </p>
            <p>
              <strong>两个咖啡师的并行（Parallelism）：</strong>店里有两个咖啡师、两台机器，各自同时给一杯咖啡磨豆、萃取、打奶。
              任意一个瞬间，确实有两件事在<strong>物理上同时发生</strong>。<strong>并行</strong>的意思就是：
              <strong>多个任务在同一时刻真正同时执行，靠多核 / 多 CPU 这样的硬件支持。</strong>
            </p>
            <p>
              把“一个咖啡师”对应<strong>单核 CPU</strong>，把“两个咖啡师”对应<strong>多核 CPU</strong>。
              单核再快也只有一双手，它能做到并发（疯狂交替切换，让你感觉一边下载一边听歌都在进行），
              但做不到真正的多任务并行；多核才有多双手。判断关键就问一句：
              <strong>“此刻真的有两件事同时在算，还是只是快速轮流？”</strong>前者是并行，后者是并发。
            </p>
            <p>
              两者关系：<strong>并行一定包含并发</strong>（同时做的多个任务必然也在同一时间段推进），但<strong>并发不要求并行</strong>。
              操作系统靠<strong>调度</strong>在单核上制造“并发”的错觉，又利用多核实现真正的并行。
            </p>
          </div>

          <div className="mt-5 rounded-2xl border border-[#EFEAE1] bg-white p-5">
            <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">并发 / 并行直观对比</div>
            <div className="overflow-x-auto">
              <div className="min-w-[760px]">
                <ConcurrencyParallelismSvg />
              </div>
            </div>
          </div>
        </div>

        {/* ============ (c) 用户态 vs 内核态 ============ */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Shield className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">用户态（目态）vs 内核态（管态）：为什么要有两套权限？</h2>
          </div>
          <div className="space-y-4 text-[15px] leading-relaxed text-[#4A443F]">
            <p>
              餐厅里普通顾客可以在大厅看菜单、点菜、在餐桌吃饭，但<strong>不能进后厨砸锅</strong>、<strong>不能改菜单</strong>、
              <strong>不能直接从储藏室搬食材</strong>。博物馆也是：<strong>普通游客只能在展厅看展（用户态），
              只有持特级钥匙的馆长才能进文物库房调档案（内核态）。</strong>
              CPU 也一样——它不区分“你是好软件还是流氓软件”，只认一个标志位：现在是<strong>用户态</strong>还是<strong>内核态</strong>。
            </p>
            <p>
              <strong>用户态（User Mode，目态）：</strong>普通应用平时跑在这里。权限受限，只能执行普通的算术、逻辑运算，
              访问<strong>自己被分配的那块内存</strong>，调用系统给你的库；<strong>不能</strong>直接碰硬件寄存器、
              <strong>不能</strong>读别的进程的内存、<strong>不能</strong>关中断、<strong>不能</strong>改页表、<strong>不能</strong>直接发磁盘指令。
              出错也更容易被隔离——你崩了，不会把整个系统拖下水。
            </p>
            <p>
              <strong>内核态（Kernel Mode，管态）：</strong>只有操作系统内核代码跑在这里，拥有最高权限，
              能执行<strong>特权指令</strong>（关中断、修改页表、启动 I/O、访问任意内存、切换进程）。
              所有“能砸锅的危险操作”都收在这里，由这个可信的大管家代劳。
            </p>
            <p>
              <strong>为什么要分两套权限？</strong>如果每个 APP 都能直接碰硬件，那一个 bug 或一个<strong>流氓软件</strong>就能——
              把整块硬盘<strong>格式化</strong>、读走你微信的聊天记录和密码、篡改别的程序、让整个系统崩溃。
              <strong>权限隔离</strong>就是把“危险按钮”锁在后厨，只把安全的“点菜窗口”（系统调用）开给普通程序。
            </p>
            <p>
              用户态和内核态之间<strong>不能随便翻</strong>，只能通过<strong>受控的门</strong>过去：
              发起<strong>系统调用</strong>、遇到<strong>中断 / 异常</strong>、或内核主动返回。
              切到内核态时硬件会保存现场、换内核栈、提升特权级；回去时恢复现场、降回用户态。
              这扇门只开一条缝，且只允许走内核预先挂好的<strong>合法入口</strong>，谁也没法偷偷绕进后厨。
            </p>
          </div>
        </div>

        {/* ============ (d) 中断与异常 ============ */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <HardDrive className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">中断与异常：CPU 放下手头工作的唯一方式</h2>
          </div>
          <div className="space-y-4 text-[15px] leading-relaxed text-[#4A443F]">
            <p>
              CPU 平时一个劲儿地“取指 → 执行 → 取指 → 执行”，一路狂奔。可现实里，它必须随时被打断——
              键盘敲了一下、时钟到点了、磁盘把数据搬好了、网卡收到一个数据包、当前指令算错了……
              <strong>“中断 / 异常”是 CPU 放下手头工作、转去处理别的事的唯一方式。</strong>
              没有它，CPU 要么死等外设，要么碰到错误照样往下乱跑。
            </p>
            <p>
              <strong>外中断（External Interrupt，IRQ）：</strong>来自 <strong>CPU 外部</strong>的设备或时钟，
              和“此刻正在执行哪条指令”<strong>无关</strong>，是<strong>异步</strong>的——什么时候来你事先不知道。典型例子：
              <strong>时钟滴答</strong>（每隔固定时间一次，用来做进程调度）、<strong>键盘敲击</strong>（你按了一个键）、
              <strong>网卡收到数据</strong>、磁盘 I/O 完成通知。CPU 一般在<strong>指令边界</strong>检查中断信号再响应，
              先把手头这条指令收尾。
            </p>
            <p>
              <strong>内中断 / 异常（Internal Interrupt / Exception）：</strong>来自 <strong>CPU 内部</strong>，
              由<strong>当前指令的执行</strong>引发，是<strong>同步</strong>的——同样的代码、同样的状态，会在同一个地方再次触发。典型例子：
              <strong><code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">1/0</code> 除零错误</strong>（除数为 0，CPU 发出除零异常）、
              <strong>缺页异常</strong>（要访问的页不在内存，内核调页后可重试）、地址越界、非法指令、
              <strong>主动发起 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">Trap</code> 陷入指令</strong>。
            </p>
            <p>
              其中<strong>陷入（Trap）</strong>很特别：它是“内中断”，但不是“出错”，而是<strong>软件主动</strong>
              执行一条特殊指令（<code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">syscall</code> /
              <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">int 0x80</code> /
              <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">ecall</code>）<strong>礼貌地请求内核</strong>做事。
              一句话区分三者：<strong>外中断 = 外设异步敲门；内异常 = 自己这条指令出了事；陷入 = 自己主动敲内核的门。</strong>
            </p>
          </div>

          <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
            <div className="mb-3 flex items-center gap-2">
              <Cpu className="h-5 w-5 text-amber-700" />
              <div className="text-sm font-bold tracking-wider text-amber-900 uppercase">每次遇到中断，CPU 的完整心跳循环</div>
            </div>
            <p className="mb-3 text-[15px] leading-relaxed text-[#4A443F]">
              不管是哪种中断/异常，CPU 都按同一套“心跳”处理，这样才能处理完又一字不差地回来：
            </p>
            <ol className="ml-1 list-decimal space-y-3 pl-5 text-[15px] leading-relaxed text-[#4A443F]">
              <li>
                <strong>保存现场（save context）。</strong>把当前
                <strong>PC（程序计数器：下一条 / 出错那条指令的地址）</strong>、
                <strong>PSW（状态字：用户/内核态、中断开关、条件码等）</strong>、通用寄存器等压到<strong>内核栈</strong>，
                记下中断原因号。好比打断你做事前，先把你桌上所有东西摆好备忘，待会儿才能原样接着来。
              </li>
              <li>
                <strong>查中断向量表（interrupt vector table）。</strong>用<strong>中断向量号</strong>
                （异常号 / IRQ 号 / 系统调用号）去查一张表，得到对应<strong>处理程序的入口地址</strong>，跳过去。
                这张表是内核预先布置好的“合法入口清单”，普通软件没法私自加一条。
              </li>
              <li>
                <strong>执行处理程序（handler）。</strong>切到内核态、内核栈，运行内核代码——
                时钟中断就更新时间、做调度；键盘中断就读键盘缓冲；除零就发信号 / 终止进程；
                系统调用就替你读盘、分内存；缺页就调页。好比大管家接单后真正去办事。
              </li>
              <li>
                <strong>恢复现场（restore context）。</strong>处理完，把保存的 <strong>PC / PSW / 寄存器</strong> 弹回来，
                用 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">iret</code> /
                <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">sret</code> 这类返回指令
                <strong>回到原来的地方、原来的权限级</strong>，CPU 继续像什么都没发生一样往下走
                （或按内核决定切到另一个进程 / 信号处理）。好比办完事把你的桌子原样还给你。
              </li>
            </ol>
          </div>
        </div>

        {/* ============ (e) 系统调用全过程 ============ */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <ArrowRight className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">系统调用（System Call）全过程：<code className="font-mono">read(fd, buf, len)</code> 的完整 6 步之旅</h2>
          </div>
          <div className="space-y-4 text-[15px] leading-relaxed text-[#4A443F]">
            <p>
              用户程序不能直接碰硬盘，但你每天都在“读文件”。中间隔着一层<strong>系统调用</strong>：应用请求，内核代劳。
              就像普通顾客不能进后厨，只能在柜台喊“我要一份这个”，由大管家去后厨取、再端回来。
              下面用一段<strong>具体代码</strong>，把连零基础都能看懂的完整流程走一遍。
            </p>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-[#E6DFD3] bg-[#0F172A] p-4">
                <div className="mb-2 text-sm font-bold tracking-wider text-[#D6C7A1] uppercase">C 语言（read 系统调用）</div>
                <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-[15px] leading-relaxed text-slate-100">{`#include <unistd.h>
char buf[128];                 /* 你准备好的缓冲区 */
/* fd 通常由 open() 拿到的文件描述符 */
ssize_t n = read(fd, buf, sizeof buf);  /* 系统调用 */
/* 返回后，buf 里就有 n 个字节 */`}</pre>
              </div>
              <div className="rounded-xl border border-[#E6DFD3] bg-[#0F172A] p-4">
                <div className="mb-2 text-sm font-bold tracking-wider text-[#D6C7A1] uppercase">Python（底层仍是系统调用）</div>
                <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-[15px] leading-relaxed text-slate-100">{`n = os.read(fd, 128)   # 返回一个 bytes 对象
# Python 的 open(...).read() 更上层
# 但底层最终仍靠 read 系统调用去读文件`}</pre>
              </div>
            </div>

            <p>
              C 的 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">read(fd, buf, len)</code> 三个参数意思很直白：
              <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">fd</code> 是“第几号点单票据”（文件描述符，指向你 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">open</code> 过的文件），
              <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">buf</code> 是“把东西放到我这块内存地址”，
              <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">len</code> 是“最多取多少字节”。下面是从下单到上菜的<strong>完整 6 步流程</strong>：
            </p>

            <ol className="ml-1 list-decimal space-y-3 pl-5">
              <li>
                <strong>调用库函数封装。</strong>你写 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">read(fd, buf, len)</code>，
                其实先调到 C 库（glibc）或语言运行时里的<strong>封装函数</strong>。它替你把参数摆好、最后去发那条“陷入指令”。
                你不必知道机器细节——就像点菜时不必知道后厨怎么炒。
              </li>
              <li>
                <strong>寄存器传参。</strong>封装函数把<strong>系统调用号</strong>
                （<code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">read</code> 对应哪个号，<strong>以具体系统 / 架构为准</strong>）
                放进约定的寄存器，把三个参数 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">fd</code>、
                <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">buf</code> 的<strong>内存地址</strong>、
                <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">len</code> 也放进约定好的寄存器 / 栈。这是“把单子填好递给柜台”。
              </li>
              <li>
                <strong>执行 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">syscall</code> /
                <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">int 0x80</code> 陷入内核。</strong>
                执行一条<strong>陷入指令</strong>——x86-64 常见 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">syscall</code>，
                旧式 x86 用 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">int 0x80</code>，
                RISC-V 用 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">ecall</code>。
                硬件检测到“陷入”，<strong>保存现场、切到内核态、换内核栈、检查权限</strong>，跳到内核入口。
                这一步就是<strong>主动翻进后厨的那扇受控小门</strong>。
              </li>
              <li>
                <strong>内核查表分发 + 驱动读取磁盘。</strong>内核按<strong>系统调用号</strong>查<strong>系统调用表</strong>，
                跳到 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">sys_read</code>；它走
                <strong>VFS（虚拟文件系统）→ 具体文件系统 → 设备驱动</strong>，检查你有没有读权限、定位文件数据块，
                对硬盘 / SSD 发起读取；数据还没就绪时，<strong>把当前进程阻塞</strong>，调度器先跑别的进程，I/O 完成后再回来。
                大管家真的去后厨把菜做出来了。
              </li>
              <li>
                <strong>拷贝数据回用户缓冲区。</strong>内核把从磁盘读到的内容<strong>拷贝进你传进来的
                <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">buf</code> 所在的用户内存</strong>
                （中途做安全检查，确保地址合法、不越界、不写到你不该碰的地方），并把<strong>返回值</strong>
                （实际读到的字节数；出错时是错误码）放好。菜端到了你的餐桌 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">buf</code>。
              </li>
              <li>
                <strong>恢复现场返回用户态。</strong>内核把保存的 <strong>PC / PSW / 寄存器</strong> 恢复，
                <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">iret</code> /
                <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">sret</code> <strong>切回用户态</strong>，
                你的代码从 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">read(...)</code> 后面那一行继续执行；
                这时 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">n</code> 就是读到的字节数，
                <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">buf</code> 里已是文件内容。你接着点下一道菜，完全不知道后厨经历了多少波折。
              </li>
            </ol>

            <p>
              记住宏观一句话：<strong>应用只“下单”，内核“代办 + 把关”，硬件“干活”，最后原路安全返回。</strong>
              系统调用 = 用户态通往内核态的<strong>合法、可控入口</strong>；它和中断 / 异常共用同一套
              “保存现场 → 查向量表 → 处理 → 恢复现场”的心跳。
            </p>
          </div>
        </div>

        {/* ============ 四层穿越路径（保留并增强） ============ */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">四层穿越路径（用户空间 ↔ 内核空间 ↔ 硬件）</div>
          <p className="mb-4 text-[15px] leading-relaxed text-[#57534E]">
            用户程序不能直接操作硬件；当它需要读文件、申请内存或遇到异常 / 中断时，会通过<strong>系统调用接口 / 中断门</strong>
            进入内核，由内核代表它访问硬件，完成后再安全返回用户态。
          </p>
          <div className="overflow-x-auto">
            <div className="min-w-[820px]">
              <ArchitectureSvg />
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-5 border-t border-[#E8E2D9] pt-8">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">系统调用与中断穿越实验室</h2>
        </div>
        <p className="text-[15px] leading-relaxed text-[#57534E]">
          选择一个场景，单步观察 CPU 如何在用户态与内核态之间切换：PC/PSW 如何变化，硬件如何保存现场，
          内核如何通过向量表找到处理程序，并最终返回。
        </p>
        <SyscallLab />
      </section>
    </article>
  );
};

export default OsMechanismNote;
