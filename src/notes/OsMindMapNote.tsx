import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Minus, Plus, RotateCcw, X } from 'lucide-react';
import { NOTES } from '../data/notes';

type Branch = 'root' | 'green' | 'amber';

interface Node {
  id: string;
  label: string;
  branch: Branch;
  idea: string;
  complexity: string;
  use: string;
  mechanism: string;
  complexityDetail: string;
  traits: string;
  code: string;
  noteId?: string;
  children?: Node[];
}

const leaf = (
  id: string,
  label: string,
  branch: Branch,
  fields: {
    idea: string;
    complexity: string;
    use: string;
    mechanism: string;
    complexityDetail: string;
    traits: string;
    code: string;
    noteId?: string;
  }
): Node => ({ id, label, branch, ...fields });

const branchNode = (
  id: string,
  label: string,
  b: Branch,
  children: Node[],
  fields: {
    idea: string;
    complexity: string;
    use: string;
    mechanism: string;
    complexityDetail: string;
    traits: string;
    code: string;
    noteId?: string;
  }
): Node => ({ id, label, branch: b, children, ...fields });

const overview = branchNode(
  'overview',
  '概述与运行机制',
  'green',
  [
    leaf('features', '基本特征', 'green', {
      idea: '并发、共享、虚拟、异步是操作系统的四大基本特征。',
      complexity: '概念节点，不对应单一算法复杂度。',
      use: '理解 OS 为何能同时管理多程序与多资源。',
      mechanism: '并发指多个事件在同一时间间隔内发生，是最基本特征；共享指系统资源可供多个并发进程共同使用，分互斥共享和同时共享；虚拟把物理实体变为逻辑上的多个对应物，如虚拟内存、虚拟处理器；异步指进程以不可预知的速度推进，但在 OS 调度下最终能正确完成。',
      complexityDetail: '并发与并行不同：并发是宏观同时、微观交替；并行是真正同时。共享与并发互为存在条件：没有并发就无需共享，没有共享并发也难以实现。',
      traits: '高频边界：并发≠并行；虚拟的本质是时分/空分复用；异步要求系统提供同步机制保证结果正确。四特征中并发与共享是最基本的两点。',
      code: `# 四大特征速记\n并发: 宏观同时, 微观交替\n共享: 互斥共享 / 同时共享\n虚拟: 时分复用 + 空分复用\n异步: 走走停停, 结果确定`
    }),
    leaf('os-types', '系统分类', 'green', {
      idea: '批处理、分时、实时、微内核代表不同设计目标。',
      complexity: '概念节点，不对应单一算法复杂度。',
      use: '根据响应时间、吞吐量与可靠性需求选型。',
      mechanism: '批处理追求吞吐量，用户脱机提交作业；分时系统按时间片轮流服务多个交互用户，强调及时响应；实时系统要求在严格时限内完成处理，分硬实时与软实时；微内核把最基本功能留在内核，其余服务放用户态，通过消息传递协作。',
      complexityDetail: '分时系统响应时间近似 T ≈ Q·N（时间片×用户数）。实时系统关注截止期（deadline）而非平均吞吐。微内核优点是可靠、易扩展，代价是频繁用户态/内核态切换与消息通信开销。',
      traits: '边界：批处理响应差但资源利用率高；分时交互好但不保证硬截止期；硬实时错过截止期可能造成灾难。微内核与大内核是结构取舍，不是性能绝对优劣。',
      code: `# 选型速记\n高吞吐离线作业 -> 批处理\n多用户交互     -> 分时\n严格截止期     -> 实时(硬/软)\n高可靠可扩展   -> 微内核`
    }),
    leaf('kernel-mode', '底层机制', 'green', {
      noteId: 'os-mechanism',
      idea: '内核态/用户态、中断异常与系统调用构成 OS 运行基石。',
      complexity: '状态切换有固定硬件开销，系统调用涉及陷入与返回。',
      use: '理解程序如何安全地请求 OS 服务。',
      mechanism: 'CPU 通过特权级区分内核态与用户态：用户程序不能直接执行特权指令。系统调用是用户态请求内核服务的受控入口，通常由 trap 指令触发。中断来自外部设备（异步），异常来自当前指令执行（同步），两者都会导致控制权转入内核处理程序。',
      complexityDetail: '系统调用流程：用户态传参→陷入指令→保存现场→内核服务例程→恢复现场→返回用户态。中断响应需要保存 PC/PSW，开销虽小但频繁发生会影响性能。',
      traits: '边界：中断可屏蔽/不可屏蔽，异常如缺页、除零、非法指令。用户态到内核态的唯一合法途径是中断/异常/系统调用；内核态返回用户态通过特权指令修改状态字。',
      code: `# 运行机制\nuser_mode --trap/syscall--> kernel_mode\nkernel_mode --iret/sret--> user_mode\n# 中断(外部,异步) vs 异常(内部,同步)`
    }),
  ],
  {
    idea: 'OS 是软硬件之间的管理者与抽象层。',
    complexity: '概念框架节点。',
    use: '建立对操作系统整体角色与运行方式的认识。',
    mechanism: '操作系统向下管理硬件资源（CPU、内存、设备、文件），向上为用户和程序提供抽象接口。其运行依赖特权级机制、中断体系和系统调用边界，保证并发环境下的安全与有序。',
    complexityDetail: '关键成本来自模式切换、中断处理和资源调度；关键收益是复用、隔离、抽象与公平。',
    traits: '学习边界：先分清“资源管理者”和“扩展机器”两种视角，再理解并发/共享/虚拟/异步四特征如何贯穿全部模块。',
    code: `# OS 两大视角\nmanager: 管理 CPU/内存/文件/设备\nextended_machine: 提供系统调用与抽象`
  }
);

const processMgmt = branchNode(
  'process-mgmt',
  '进程与线程管理',
  'amber',
  [
    branchNode(
      'proc-thread',
      '进程与线程',
      'amber',
      [
        leaf('pcb-state', 'PCB与状态转换', 'amber', {
          idea: 'PCB 是进程存在的唯一标志，进程在状态间受调度驱动转换。',
          complexity: '状态切换涉及上下文保存与恢复，开销为常数级但不可忽略。',
          use: '理解多道程序并发执行的基本单位。',
          mechanism: '进程是程序的一次执行过程，也是资源分配的基本单位。PCB 记录 PID、状态、寄存器现场、调度信息、内存与打开文件等。典型三态为就绪、运行、阻塞：就绪→运行由调度完成，运行→阻塞因等待事件，阻塞→就绪因事件完成，运行→就绪因时间片用完或被抢占。',
          complexityDetail: '上下文切换保存/恢复寄存器、PC、栈指针等，时间复杂度 O(1) 但常数较大，频繁切换会降低吞吐。创建/销毁进程还需分配/回收 PCB 与资源。',
          traits: '边界：阻塞态不能直接到运行态；挂起态是内存换出后的扩展状态。进程与程序不同：程序静态，进程动态、有生命周期。',
          code: `# 三态转换\nready --dispatch--> running\nrunning --wait/io--> blocked\nblocked --event_ok--> ready\nrunning --timeslice/preempt--> ready`
        }),
        leaf('thread-model', '线程模型', 'amber', {
          idea: '线程是 CPU 调度基本单位，同进程线程共享地址空间。',
          complexity: '线程切换通常比进程切换轻量。',
          use: '提升并发度并降低并发开销。',
          mechanism: '线程共享进程的代码、数据、堆和文件等资源，但拥有独立的栈、寄存器和程序计数器。实现模型有用户级线程（ULT）、内核级线程（KLT）和组合模型；多线程映射关系影响阻塞行为与并行能力。',
          complexityDetail: 'ULT 切换不进内核、快但一个阻塞可能阻塞全进程；KLT 由内核调度，可利用多核但切换开销更大。组合模型兼顾两者。',
          traits: '边界：进程是资源分配单位，线程是调度单位（传统 OS）。同进程线程通信更容易，但也更容易产生数据竞争。',
          code: `# 线程共享与私有\nshared: code, data, heap, files\nprivate: PC, registers, stack, TCB`
        }),
        leaf('ipc', '进程间通信IPC', 'amber', {
          idea: 'IPC 解决进程隔离带来的数据交换与协作问题。',
          complexity: '不同机制在拷贝次数、同步成本上差异明显。',
          use: '管道、消息队列、共享内存、信号等场景。',
          mechanism: '进程地址空间相互独立，需 OS 提供通信机制。管道是半双工字节流；消息传递通过 send/receive 由内核转交；共享内存让多个进程映射同一物理区域，速度快但需同步；信号用于异步通知事件。',
          complexityDetail: '共享内存通常最快（少拷贝），但必须配合互斥/同步机制；消息传递安全清晰但有内核拷贝与系统调用开销；管道实现简单但受缓冲区与方向限制。',
          traits: '边界：匿名管道用于亲缘进程，命名管道可跨无关进程；共享内存不自带同步；消息队列有容量与消息边界。',
          code: `# IPC 取舍\npipe/msg_queue: 简单, 有内核拷贝\nshared_memory: 最快, 需同步\nsignal: 异步通知, 信息量小`
        }),
      ],
      {
        idea: '进程/线程是并发执行与资源管理的核心抽象。',
        complexity: '核心开销在创建、切换与同步。',
        use: '支撑多任务、并发服务与并行计算。',
        mechanism: 'OS 通过 PCB/TCB 描述执行实体，通过状态转换和调度器推进并发，通过 IPC 与同步机制保证协作正确。',
        complexityDetail: '进程切换重于线程切换；通信机制越快通常越需要额外同步约束。',
        traits: '边界：并发带来竞争与不确定性，必须配合互斥、同步与调度策略。',
        code: `# 并发实体\nprocess = resource_owner + execution\nthread  = lightweight_execution`
      }
    ),
    branchNode(
      'cpu-scheduling',
      'CPU调度',
      'amber',
      [
        leaf('sched-metrics', '调度评价指标', 'amber', {
          noteId: 'process-scheduling',
          idea: '用周转、等待、响应等指标衡量调度好坏。',
          complexity: '计算为 O(1) 指标公式。',
          use: '比较不同调度算法的适用场景。',
          mechanism: 'CPU 利用率和吞吐量衡量系统效率；周转时间=完成时间-到达时间，带权周转=周转/服务时间；等待时间关注就绪队列中的等待；响应时间关注交互系统首次响应速度。',
          complexityDetail: '平均周转/等待时间常用于批处理评价；响应时间方差对分时系统更关键。没有单一指标能覆盖所有场景。',
          traits: '边界：周转时间短不代表响应快；抢占式调度可能提升响应但增加切换开销与饥饿风险。',
          code: `turnaround = finish - arrival\nweighted = turnaround / service\nwaiting = turnaround - service`
        }),
        leaf('fcfs-sjf', 'FCFS与SJF', 'amber', {
          noteId: 'process-scheduling',
          idea: 'FCFS 按到达先后，SJF 按作业长短优先。',
          complexity: '选择/排序开销 O(n log n)（按实现）。',
          use: '批处理系统的基础调度策略。',
          mechanism: 'FCFS 简单公平但可能导致短作业排在长作业后形成“护航效应”。SJF/SPF 选择预计运行时间最短的作业，平均等待时间最优（非抢占情况下的经典结论），但依赖运行时间估计且可能饿死长作业。',
          complexityDetail: 'SJF 有非抢占版和抢占版（SRTF，最短剩余时间优先）。SRTF 平均等待时间更优，但抢占与估计误差带来代价。',
          traits: '边界：FCFS 对长作业友好、对交互差；SJF 可能饥饿；运行时间不可精确获知时需指数平均预测。',
          code: `# FCFS: by arrival\n# SJF:  by burst_time\nSRTF -> preempt when new job shorter`
        }),
        leaf('rr-mlfq', '时间片轮转RR与多级反馈队列', 'amber', {
          idea: 'RR 强调公平响应，MLFQ 兼顾短作业与长作业。',
          complexity: '队列调度每次选择 O(1)~O(k)。',
          use: '分时系统与通用操作系统。',
          mechanism: 'RR 为每个就绪进程分配固定时间片，用完则回到队尾，保证响应性；时间片过大退化为 FCFS，过小切换开销大。MLFQ 设置多个优先级队列，新/短任务优先高队列，时间片用完则降级，等待过久可提升优先级以缓解饥饿。',
          complexityDetail: 'RR 响应时间上界与就绪队列长度相关。MLFQ 通过“动态优先级+反馈”自适应负载，是通用 OS 常见思路。',
          traits: '边界：RR 不区分任务长短；MLFQ 参数多（队列数、时间片、升降级规则）需调优。I/O 密集型任务应保持较高优先级。',
          code: `# RR\nrun task for quantum; if not done -> tail\n# MLFQ\nhigh_q: short quantum\nlow_q:  long quantum, lower priority`
        }),
      ],
      {
        idea: '调度决定“谁获得 CPU、获得多久”。',
        complexity: '常在公平、吞吐、响应之间权衡。',
        use: '批处理、交互式与通用系统的 CPU 分配。',
        mechanism: '调度器依据策略从就绪队列选择进程，并在合适时机触发切换。不同算法对应不同目标函数。',
        complexityDetail: '评价调度要结合指标与负载类型；抢占会提升响应但引入切换开销。',
        traits: '边界：饥饿、护航效应、时间片选择、优先级反转等都是调度设计中的经典问题。',
        code: `# 调度目标\nbatch -> throughput/turnaround\ninteractive -> response time`
      }
    ),
    branchNode(
      'sync',
      '同步与互斥',
      'amber',
      [
        leaf('critical', '临界区原则', 'amber', {
          idea: '互斥访问临界资源，遵循空闲让进、忙则等待等原则。',
          complexity: '协议本身 O(1)，关键在正确性。',
          use: '保护共享数据一致性。',
          mechanism: '临界资源一次只允许一个进程使用，访问临界资源的代码段称临界区。互斥协议应满足：空闲让进、忙则等待、有限等待、让权等待（理想情况下）。',
          complexityDetail: '软件算法（如 Peterson）可用于两进程互斥；硬件原语（关中断、TSL/XCHG）实现更直接，但关中断不适合多核/用户态长时间使用。',
          traits: '边界：自旋等待浪费 CPU；让权等待需要阻塞/唤醒支持。竞态条件源于并发访问共享状态且执行顺序不受控。',
          code: `# 临界区协议\nentry_section()\ncritical_section()\nexit_section()\nremainder_section()`
        }),
        leaf('semaphore', '信号量与PV操作', 'amber', {
          idea: '用信号量的 P/V 原语实现互斥与同步。',
          complexity: 'P/V 操作为 O(1)。',
          use: '生产者-消费者、读者-写者等经典问题。',
          mechanism: '整型/记录型信号量表示可用资源数。P(wait) 申请资源：若不足则阻塞；V(signal) 释放资源：若有等待者则唤醒。互斥时信号量初值常为 1；同步时初值表示可用事件/资源数量。',
          complexityDetail: '记录型信号量通过阻塞队列避免忙等。使用顺序很关键：同步 P 操作通常在互斥 P 之前，否则可能死锁。',
          traits: '边界：漏写 V 会永久阻塞；错写 P/V 顺序会死锁；互斥信号量必须成对出现。PV 是低级原语，易错但表达力强。',
          code: `# semaphore S\nP(S): if (--S.value < 0) block()\nV(S): if (++S.value <= 0) wakeup()\n# mutex init 1, empty/full for sync`
        }),
        leaf('classic-sync', '经典同步问题', 'amber', {
          idea: '生产者-消费者、读者-写者、哲学家进餐考察同步建模。',
          complexity: '取决于具体约束，核心是避免死锁与饥饿。',
          use: '训练并发控制的抽象与实现能力。',
          mechanism: '生产者-消费者用互斥访问缓冲区并用空/满信号量同步；读者-写者区分共享读与独占写，存在读者优先/写者优先公平性问题；哲学家进餐展示循环等待导致死锁的风险。',
          complexityDetail: '常见解法：限制同时就餐人数、资源分级编号、引入服务员/互斥信号量。正确性目标包括互斥、无死锁、无饥饿（视策略）。',
          traits: '边界：读者优先可能饿死写者；哲学家问题若都先拿左筷子会死锁。建模时先识别互斥关系与同步先后关系。',
          code: `# producer-consumer\nP(empty); P(mutex); put(); V(mutex); V(full)\nP(full);  P(mutex); get(); V(mutex); V(empty)`
        }),
      ],
      {
        idea: '同步互斥保证并发下共享数据正确。',
        complexity: '正确性优先，性能其次。',
        use: '多线程/多进程共享资源访问。',
        mechanism: '通过临界区协议、信号量、管程等机制约束并发执行顺序，避免竞态条件并协调协作。',
        complexityDetail: '阻塞式原语减少忙等但有切换开销；自旋适合临界区很短的场景。',
        traits: '边界：死锁、饥饿、优先级反转、活锁。设计时明确“谁互斥、谁先谁后”。',
        code: `# 两类关系\nmutex: 不能同时进入\nsync:  必须按先后发生`
      }
    ),
    branchNode(
      'deadlock',
      '死锁处理',
      'amber',
      [
        leaf('deadlock-cond', '四个必要条件', 'amber', {
          idea: '互斥、占有并等待、不可剥夺、循环等待同时成立才可能死锁。',
          complexity: '判定条件为概念性检查。',
          use: '分析死锁成因与破坏思路。',
          mechanism: '死锁指多个进程因竞争资源而相互等待、都无法推进的僵局。四个必要条件缺一不可：互斥使用资源；已持有资源又请求新资源；资源不可被强制剥夺；存在进程资源的循环等待链。',
          complexityDetail: '循环等待通常由资源分配图中的环体现；有环不一定死锁（多实例资源时需进一步判断），但死锁一定有环（单实例时等价）。',
          traits: '边界：饥饿与死锁不同，饥饿是长期得不到资源但系统仍在推进。排查死锁先看四条件是否同时满足。',
          code: `# necessary conditions\nmutex && hold_and_wait && no_preemption && circular_wait`
        }),
        leaf('deadlock-prevent', '死锁预防', 'amber', {
          idea: '通过破坏必要条件之一来预防死锁。',
          complexity: '降低死锁风险但可能降低资源利用率。',
          use: '对安全性要求高、资源模式可控的系统。',
          mechanism: '可破坏占有并等待（一次性申请）、破坏不可剥夺（申请失败则释放已有资源）、破坏循环等待（资源按序申请）。互斥通常难以破坏，因为很多资源本身就是互斥的。',
          complexityDetail: '静态预防简单但保守，易造成资源浪费与吞吐下降；按序申请能防环，但编号维护与灵活性受限。',
          traits: '边界：预防是“宁可不用也不死锁”；与避免（银行家算法）不同，避免允许动态申请但要做安全性检查。',
          code: `# prevention examples\nall-at-once allocation\npreempt on failure\norder resources: R1 < R2 < ...`
        }),
        leaf('banker', '银行家算法', 'amber', {
          idea: '在分配前做安全性检查，避免进入不安全状态。',
          complexity: '安全性检查 O(m*n^2)（n 进程, m 资源类）。',
          use: '多实例资源的死锁避免。',
          mechanism: '系统维护 Available、Max、Allocation、Need。进程提出请求时先试探分配，再运行安全性算法寻找是否存在安全序列；若存在则正式分配，否则让进程等待，从而避免进入不安全状态。',
          complexityDetail: '安全状态一定无死锁；不安全状态不一定立即死锁，但有死锁风险。银行家算法需预知最大需求，且运行开销较高。',
          traits: '边界：适用于可预知 Max 的场景；不处理资源突然故障。与检测/解除相比，它是事前避免。',
          code: `# banker (sketch)\nif Request <= Need and Request <= Available:\n  pretend_allocate()\n  if safe(): commit()\n  else: rollback()`
        }),
      ],
      {
        idea: '死锁处理分为预防、避免、检测与解除。',
        complexity: '越保守越安全，但资源利用率越低。',
        use: '数据库、OS 资源分配、并发系统设计。',
        mechanism: '通过破坏必要条件、拒绝不安全分配、或周期性检测并解除死锁来处理资源僵局。',
        complexityDetail: '预防静态、避免动态、检测解除事后补救；选择取决于代价与业务容忍度。',
        traits: '边界：不安全≠死锁；死锁≠饥饿。工程上也常用超时、重试、资源排序等实用策略。',
        code: `# strategies\nprevent -> avoid -> detect & recover`
      }
    ),
  ],
  {
    idea: '让多个执行流正确、高效地共享 CPU 与资源。',
    complexity: '核心难点是并发正确性与调度开销。',
    use: '所有多任务操作系统的核心模块。',
    mechanism: '进程/线程提供并发抽象，调度器分配 CPU，同步互斥保证共享数据一致，死锁处理兜底资源竞争风险。',
    complexityDetail: '时间开销来自切换与调度；空间开销来自 PCB/TCB、队列与内核栈。正确性依赖对竞态与阻塞的严格控制。',
    traits: '边界：并发越高，吞吐潜力越大，但同步复杂度与死锁风险也越高。',
    code: `# process management\nconcurrency + scheduling + sync + deadlock_control`
  }
);

const memoryMgmt = branchNode(
  'memory-mgmt',
  '内存管理',
  'green',
  [
    branchNode(
      'contiguous',
      '连续分配',
      'green',
      [
        leaf('partition', '单一与固定分区', 'green', {
          idea: '最早的连续分配方式，实现简单但碎片严重。',
          complexity: '分配查找 O(n)（分区表）。',
          use: '早期批处理或简单嵌入式场景理解基础概念。',
          mechanism: '单一连续分配把内存分为系统区和用户区，一次只装入一道程序；固定分区将用户区预先划分为若干大小固定的分区，分区可等大或不等大。作业进入时选择能容纳它的分区。',
          complexityDetail: '固定分区分配通常扫描分区说明表 O(n)。分区大小固定导致内部碎片；分区总数固定限制并发度。',
          traits: '边界：内部碎片=分配给进程但未使用的分区内空间；外部碎片=分区之间零散空闲（固定分区主要是内部碎片）。',
          code: `# fixed partition\nfor p in partitions:\n  if p.free and p.size >= job.size:\n      assign(p, job); break`
        }),
        leaf('dynamic-partition', '动态分区分配算法', 'green', {
          idea: '按进程实际大小分配，使用首次/最佳/最坏适应等策略。',
          complexity: '首次/最坏 O(n)，最佳 O(n log n)（维护有序）。',
          use: '理解可变分区与外部碎片问题。',
          mechanism: '动态分区在装入时按进程需要划出一块连续空间。首次适应从低地址找第一块够用空闲区；最佳适应找最小够用空闲区；最坏适应找最大空闲区；邻近适应从上次位置继续找。回收时需合并相邻空闲区。',
          complexityDetail: '首次适应综合较好；最佳适应易产生大量小外部碎片；最坏适应不利于大进程。外部碎片可通过紧凑(compaction)缓解，但有搬移开销。',
          traits: '边界：外部碎片是动态分区核心问题；紧凑要求支持动态重定位。空闲区表/链的组织影响算法成本。',
          code: `# policies\nfirst_fit: first block >= size\nbest_fit:  smallest block >= size\nworst_fit: largest block >= size`
        }),
      ],
      {
        idea: '连续分配要求进程在内存中占一整段连续空间。',
        complexity: '分配简单但受碎片与连续性限制。',
        use: '引出分页/分段等非连续分配的动机。',
        mechanism: '通过分区表管理空闲/占用区域，按策略分配与回收。连续性约束使得大进程装入困难。',
        complexityDetail: '主要代价是内部/外部碎片与紧凑成本。',
        traits: '边界：连续分配不需要复杂地址变换，但内存利用率受限。',
        code: `# contiguous allocation\nneed contiguous block of size >= process_size`
      }
    ),
    branchNode(
      'noncontiguous',
      '非连续分配',
      'green',
      [
        leaf('paging', '基本分页与快表TLB', 'green', {
          noteId: 'virtual-memory',
          idea: '把进程和内存划分为固定大小页/页框，离散分配。',
          complexity: '无 TLB 两次访存；命中 TLB 后近似一次访存。',
          use: '现代 OS 主流内存管理基础。',
          mechanism: '逻辑地址分为页号和页内偏移。页表记录页号到物理块号的映射，地址变换由硬件完成。TLB（快表）缓存近期页表项，先查 TLB，命中则直接得到物理地址；未命中再查内存页表并回填 TLB。',
          complexityDetail: '设访存时间 t、TLB 命中率 h、TLB 访问时间 ε，则有效访问时间 EAT ≈ ε + h*t + (1-h)*(t+t)（忽略回填细节）。分页消除外部碎片，但有页内碎片。',
          traits: '边界：页大小固定，最后一页可能产生内部碎片；页表本身占内存。页号越界会触发异常。',
          code: `# logical address\npage_no = addr / page_size\noffset  = addr % page_size\n# phys = frame_no * page_size + offset`
        }),
        leaf('multilevel-page', '多级页表', 'green', {
          idea: '把页表再分页，按需调入，减少连续大页表占用。',
          complexity: '每多一级，未命中 TLB 时多一次访存。',
          use: '大地址空间（如 64 位）下的页表组织。',
          mechanism: '单级页表在大地址空间下会非常大且需连续存放。多级页表将页表分层，顶级页表项指向二级页表页，只为实际使用的地址区域建立下级页表，从而节省空间。',
          complexityDetail: 'n 级页表在 TLB 未命中时最多需要 n+1 次访存（含取数据）。因此多级页表节省空间但增加访存次数，TLB 对性能至关重要。',
          traits: '边界：级数越多越省空间但访存越慢；必须配合 TLB。页目录/页表缺失时可能触发缺页或分配新页表页。',
          code: `# two-level\np1 = (addr >> (p2_bits+off)) & mask1\np2 = (addr >> off_bits) & mask2\noff = addr & off_mask`
        }),
        leaf('segmentation', '分段与段页式', 'green', {
          idea: '分段按逻辑意义划分；段页式结合分段与分页优点。',
          complexity: '段表/页表查询带来额外访存开销。',
          use: '兼顾程序逻辑可见性与内存利用率。',
          mechanism: '分段把地址空间按代码段、数据段、栈等逻辑模块划分，段长可变，地址为(段号, 段内偏移)，便于共享与保护。段页式先分段、段内再分页：段表指向页表，既保留逻辑结构又减少外部碎片。',
          complexityDetail: '分段可能产生外部碎片；分页可能产生内部碎片。段页式地址变换更复杂，TLB 未命中时访存次数更多。',
          traits: '边界：分段易于共享/保护（按逻辑模块）；分页便于管理物理内存。段内偏移不能超过段长，否则越界。',
          code: `# segmentation: (S, d) -> seg_table[S] + d\n# seg-paged: (S, P, d) -> seg->page_table->frame + d`
        }),
      ],
      {
        noteId: 'virtual-memory',
        idea: '非连续分配允许进程分散装入内存。',
        complexity: '以地址变换开销换取更高内存利用率。',
        use: '现代通用操作系统的标准方案。',
        mechanism: '通过页表/段表建立逻辑地址到物理地址映射，硬件 MMU 完成转换，TLB 缓存加速。',
        complexityDetail: '核心成本是页表空间与额外访存；核心收益是消除/减少外部碎片并支持虚拟内存。',
        traits: '边界：地址越界、缺页、TLB 刷新（上下文切换）是关键问题。',
        code: `# address translation\nlogical -> (table lookup / TLB) -> physical`
      }
    ),
    branchNode(
      'virtual-mem',
      '虚拟内存',
      'green',
      [
        leaf('locality', '局部性原理与请求分页', 'green', {
          noteId: 'virtual-memory',
          idea: '利用局部性，只把当前需要的页调入内存。',
          complexity: '缺页时有磁盘 I/O 开销，远高于内存访问。',
          use: '让程序“看起来”拥有比物理内存更大的地址空间。',
          mechanism: '局部性包括时间局部性（刚访问过的数据很快再访问）和空间局部性（访问附近地址）。请求分页在基本分页上增加“请求调页+置换”：访问的页不在内存时触发缺页中断，由 OS 从外存调入；若无空闲页框则按置换算法换出。',
          complexityDetail: '有效访问时间受缺页率 p 影响：EAT ≈ (1-p)*memory_access + p*page_fault_time。缺页处理包含中断、找页、可能写回、调入、更新页表，成本极高。',
          traits: '边界：缺页是异常但也是正常机制；页表项需包含存在位、修改位、访问位、外存地址等。写回脏页会增加开销。',
          code: `# demand paging\nif not page_table[p].present:\n    page_fault()\n    load_page_from_disk(p)\n    update_page_table(p)`
        }),
        leaf('replacement', '页面置换算法', 'green', {
          noteId: 'virtual-memory',
          idea: '缺页且无空闲页框时，决定淘汰哪一页。',
          complexity: 'FIFO/Clock O(1) 决策，LRU 精确实现成本更高。',
          use: '降低缺页率，提升虚拟内存性能。',
          mechanism: 'OPT 淘汰未来最长时间不再使用的页（理想基准）；FIFO 淘汰最先进入的页，可能出现 Belady 异常；LRU 淘汰最近最久未使用的页，符合局部性但精确实现贵；Clock/NRU 用访问位近似 LRU，扫一圈给二次机会。',
          complexityDetail: 'OPT 缺页率最低但不可实现。LRU 需要时间戳或栈维护。Clock 实现简单、开销低，是工程常用近似。',
          traits: '边界：Belady 异常=页框数增加缺页反而增多（FIFO 可能出现，LRU/OPT 不会）。抖动时置换算法再好也难救。',
          code: `# common policies\nOPT:   evict farthest future use\nFIFO:  evict oldest loaded\nLRU:   evict least recently used\nClock: second chance by ref bit`
        }),
        leaf('thrashing', '抖动与工作集', 'green', {
          noteId: 'virtual-memory',
          idea: '抖动是频繁换页导致 CPU 利用率骤降的现象。',
          complexity: '本质是缺页率与并发度失衡问题。',
          use: '指导多道程序度与内存驻留集控制。',
          mechanism: '当进程分得的页框不足以覆盖其工作集时，会频繁缺页、频繁换入换出，CPU 大量时间花在 I/O 上，称为抖动。工作集模型根据进程最近一段时间访问的页面集合来分配页框，防止过度并发。',
          complexityDetail: '可通过缺页频率(PFF)策略调节：缺页率高则分配更多页框，过低则回收。局部置换比全局置换更能隔离抖动影响。',
          traits: '边界：抖动不是单个算法 bug，而是系统负载与内存分配失衡。增加多道程序度并不总能提高利用率。',
          code: `# working set\nW(t, Δ) = pages referenced in last Δ\nif frames < |W|: thrashing likely`
        }),
      ],
      {
        noteId: 'virtual-memory',
        idea: '虚拟内存用“部分装入+按需调页”扩展逻辑地址空间。',
        complexity: '性能取决于缺页率与置换策略。',
        use: '运行大程序、提高多道程序度。',
        mechanism: '基于局部性原理，把磁盘作为内存后备；请求分页/分段触发缺页中断，OS 负责调入与置换。',
        complexityDetail: '关键指标是 EAT 与缺页率；抖动会使系统性能崩溃。',
        traits: '边界：缺页中断频率、驻留集大小、页面大小与写回策略共同影响性能。',
        code: `# virtual memory goal\nsmall physical memory -> large logical space`
      }
    ),
  ],
  {
    idea: '内存管理负责分配、保护、共享与扩展地址空间。',
    complexity: '在利用率、速度与实现复杂度间平衡。',
    use: '支撑多道程序并发与大程序运行。',
    mechanism: '从连续分配到分页分段，再到请求调页与置换，核心是地址映射与缺页处理。',
    complexityDetail: 'TLB、页表结构、置换策略决定访问性能；碎片与抖动决定系统稳定性。',
    traits: '边界：内部/外部碎片、越界访问、缺页率、Belady 异常与抖动。',
    code: `# memory mgmt\nallocation + protection + translation + replacement`
  }
);

const fileIo = branchNode(
  'file-io',
  '文件与I/O管理',
  'amber',
  [
    branchNode(
      'fs',
      '文件系统',
      'amber',
      [
        leaf('file-structure', '逻辑与物理结构', 'amber', {
          idea: '逻辑结构面向用户，物理结构面向磁盘存放。',
          complexity: '顺序/索引访问性能差异取决于结构。',
          use: '选择合适的文件组织方式。',
          mechanism: '逻辑结构常见有顺序文件、索引文件、索引顺序文件；物理结构包括连续分配、链接分配（隐式/显式FAT）、索引分配（inode 多级索引）。连续分配支持顺序/随机访问但易外部碎片；链接分配适合顺序访问；索引分配兼顾随机访问。',
          complexityDetail: '连续分配定位快 O(1)；隐式链接访问第 i 块需 O(i)；FAT 在内存中可加速；多级索引支持大文件但访问深层块需要多次索引。',
          traits: '边界：连续分配扩展困难；链接分配可靠性受指针影响；索引分配有索引块开销。UNIX inode 常用直接+一级/二级/三级间接。',
          code: `# physical allocation\ncontiguous: fast, ext fragmentation\nlinked:     sequential, no random\nindexed:    inode/index block`
        }),
        leaf('dir-inode', '目录与inode', 'amber', {
          idea: '目录实现文件名到文件元数据/数据的映射。',
          complexity: '查找取决于目录结构，线性 O(n)，散列 O(1) 平均。',
          use: '定位文件、管理权限与元信息。',
          mechanism: '目录项可包含文件名和 FCB，或文件名与 inode 号（UNIX）。inode 存储类型、权限、大小、时间、数据块指针等元数据，不存文件名。路径解析按目录层次逐级查找。',
          complexityDetail: '单级/两级目录简单但命名冲突或共享受限；树形目录支持分层管理。目录查询可线性扫描或哈希加速。',
          traits: '边界：硬链接共享 inode，删除需引用计数；软链接保存路径，可能悬空。权限检查发生在路径解析与访问时。',
          code: `# path lookup\n/dir/file -> find inode(dir) -> find entry(file) -> inode(file)`
        }),
        leaf('free-space', '空闲空间管理', 'amber', {
          idea: '文件系统需跟踪磁盘空闲块以支持分配与回收。',
          complexity: '位图查找可 O(n) 扫描，成组链接/空闲链表视实现。',
          use: '磁盘块分配、回收与一致性维护。',
          mechanism: '常见方法：空闲表（连续空闲区）、空闲链表（块/区链）、位图/位示图（每块一位）、成组链接法（UNIX）。位图直观、易找连续块；成组链接适合大型文件系统。',
          complexityDetail: '位图空间开销为磁盘块数/8 字节；空闲链表回收简单但分配连续块不便。分配策略也会影响碎片与寻道。',
          traits: '边界：崩溃恢复时需保证位图/链表与实际分配一致；SSD 场景还受磨损均衡影响（由下层管理）。',
          code: `# bitmap\nbit[i]=0 -> free, bit[i]=1 -> used\nallocate: find first 0; free: set 0`
        }),
      ],
      {
        idea: '文件系统把磁盘块抽象为文件与目录。',
        complexity: '性能受元数据组织与磁盘访问模式影响。',
        use: '持久化存储、命名、共享与保护。',
        mechanism: '通过目录、FCB/inode、分配结构与空闲管理把裸盘块组织成可用文件接口。',
        complexityDetail: '随机小 I/O、深路径查找、碎片化会显著降低性能。',
        traits: '边界：一致性（崩溃后）、权限、命名冲突与空间回收。',
        code: `# file system layers\nname -> metadata -> data blocks -> disk`,
        noteId: 'file-disk-schedule',
      }
    ),
    branchNode(
      'io-control',
      'I/O控制',
      'amber',
      [
        leaf('programmed', '程序直接控制', 'amber', {
          idea: 'CPU 轮询设备状态，简单但浪费 CPU。',
          complexity: 'CPU 忙等，利用率低。',
          use: '极简单设备或教学理解。',
          mechanism: 'CPU 发出 I/O 命令后不断查询设备状态寄存器，直到设备就绪再传送数据。整个等待期间 CPU 不能做其他有用工作。',
          complexityDetail: '数据传输单位通常为字/字节；I/O 与 CPU 串行，吞吐差。',
          traits: '边界：实现最简单；对高速设备极不划算。也称轮询方式。',
          code: `# polling\nwhile device.busy: pass\nread/write data`
        }),
        leaf('interrupt-dma', '中断驱动与DMA', 'amber', {
          idea: '中断减少忙等，DMA 进一步减少 CPU 参与的数据搬运。',
          complexity: '中断按字/块通知；DMA 按块传输后中断一次。',
          use: '通用设备与高速块设备。',
          mechanism: '中断驱动：设备就绪后发中断，CPU 执行中断服务程序完成数据传输，等待期间可运行其他进程。DMA：CPU 只需设置源/目的地址、长度等参数，DMA 控制器直接在内存与设备间传块，完成后再中断通知 CPU。',
          complexityDetail: '中断驱动仍需 CPU 参与每次数据传送；DMA 将 CPU 从逐字搬运中解放，适合磁盘等块设备。通道方式更进一步可执行 I/O 通道程序。',
          traits: '边界：DMA 与 CPU 可能争用总线（周期挪用/突发）；中断频率过高会造成中断开销。',
          code: `# evolution\npolling -> interrupt-driven -> DMA -> channel`
        }),
      ],
      {
        idea: 'I/O 控制方式决定 CPU 与设备并行程度。',
        complexity: '从忙等到 DMA，CPU 负担逐步降低。',
        use: '设备驱动与性能优化的基础。',
        mechanism: '通过轮询、中断、DMA/通道逐步把数据传送工作从 CPU 转移到设备控制器。',
        complexityDetail: '关键指标是 CPU 利用率、响应延迟与吞吐量。',
        traits: '边界：高速设备适合 DMA；低速简单设备可用中断甚至轮询。',
        code: `# choose by device speed\nslow/simple -> interrupt\nfast/block  -> DMA`
      }
    ),
    branchNode(
      'device-disk',
      '设备与磁盘',
      'amber',
      [
        leaf('spooling-buffer', 'SPOOLing与缓冲', 'amber', {
          idea: 'SPOOLing 用磁盘把独占设备虚拟为共享设备，缓冲缓解速度不匹配。',
          complexity: '以磁盘/内存空间换取并发与吞吐。',
          use: '打印机等慢速独占设备、I/O 性能平滑。',
          mechanism: 'SPOOLing（假脱机）在磁盘上建立输入井/输出井，由预输入/缓输出进程配合，将独占设备改造成逻辑上的共享设备。缓冲区（单/双/循环/缓冲池）用于缓和 CPU 与设备速度差、减少中断频率。',
          complexityDetail: '单缓冲可部分重叠 I/O 与计算；双缓冲进一步提高并行度；循环缓冲适合生产者-消费者式连续传输。',
          traits: '边界：SPOOLing 本质是空间换时间；缓冲不是越多越好，要匹配负载。打印队列是典型 SPOOLing。',
          code: `# spooling\nuser -> output_well(disk) -> daemon -> printer\n# buffer\nsingle / double / circular / pool`
        }),
        leaf('disk-sched', '磁盘调度算法', 'amber', {
          idea: '通过调度磁头访问顺序减少寻道时间。',
          complexity: 'FCFS O(n)，SSTF/SCAN 类 O(n log n)（排序/选择）。',
          use: '机械硬盘的 I/O 请求调度。',
          mechanism: 'FCFS 按请求到达顺序服务；SSTF 选离当前磁头最近的请求，平均寻道好但可能饥饿；SCAN 电梯算法沿一个方向扫到末端再折返；LOOK 扫到最远请求即折返；C-SCAN/C-LOOK 单向服务后快速回起点，等待时间更均匀。',
          complexityDetail: '磁盘访问时间=寻道时间+旋转延迟+传输时间，调度主要优化寻道。SSTF 局部最优非全局最优。',
          traits: '边界：SSTF 饥饿；SCAN 偏向中间磁道；C-SCAN 对两端更公平。SSD 无机械寻道，传统寻道调度意义减弱。',
          code: `# disk scheduling\nFCFS  : arrival order\nSSTF  : nearest first\nSCAN  : elevator\nC-SCAN: one-way sweep`
        }),
      ],
      {
        idea: '设备管理目标是高效、安全地抽象与调度硬件。',
        complexity: '关注吞吐、延迟与公平。',
        use: '块设备/字符设备管理与磁盘 I/O 优化。',
        mechanism: '通过缓冲、SPOOLing、调度与驱动分层协调设备与 CPU 的速度差异。',
        complexityDetail: '磁盘调度优化寻道；缓冲/SPOOLing 优化等待与并发。',
        traits: '边界：设备类型不同策略不同；机械盘与 SSD 的优化重点不同。',
        code: `# device mgmt\nabstract -> buffer/spool -> schedule -> driver`,
        noteId: 'file-disk-schedule',
      }
    ),
  ],
  {
    idea: '文件与 I/O 子系统负责持久化与设备交互。',
    complexity: '瓶颈常在磁盘/设备 I/O 而非 CPU。',
    use: '文件存取、设备共享与系统性能优化。',
    mechanism: '文件系统管理命名与磁盘块映射，I/O 子系统管理控制方式与设备调度。',
    complexityDetail: '关键成本是磁盘寻道/缺页 I/O/中断与数据拷贝。',
    traits: '边界：一致性、可靠性、设备异构与速度差异。',
    code: `# fs + io\nfiles: name->inode->blocks\nio:    cpu<->controller<->device`,
    noteId: 'file-disk-schedule',
  }
);

const TREE: Node = {
  id: 'root',
  label: '操作系统',
  branch: 'root',
  idea: '操作系统管理硬件资源并为程序提供抽象与服务。',
  complexity: '知识体系导航节点，不对应单一复杂度。',
  use: '从运行机制到进程、内存、文件与 I/O 建立全局认知。',
  mechanism: '操作系统位于硬件与应用之间：向下调度 CPU、分配内存、管理文件与设备；向上通过系统调用提供统一抽象。其核心矛盾是在有限资源上实现并发、安全、高效与公平。',
  complexityDetail: '性能关注点分布在上下文切换、缺页与磁盘 I/O、调度与同步开销；空间关注点包括 PCB/页表/缓存/缓冲区等内核数据结构。',
  traits: '学习边界：抓住两条主线——“资源管理”和“并发控制”。每个模块都要回答：管理什么资源、给谁、何时分配、如何回收、如何保证正确。',
  code: `# OS big picture\ndef os():\n    manage(cpu, memory, fs, io)\n    provide(syscalls)\n    ensure(concurrency, safety)`,
  children: [overview, processMgmt, memoryMgmt, fileIo],
};

const colors = {
  root: { fill: '#1F1D1A', stroke: '#1F1D1A', text: '#FAF8F5', line: '#81796E' },
  green: { fill: '#EFF5F1', stroke: '#B8D0C1', text: '#243B2E', line: '#7FA38D' },
  amber: { fill: '#FAF1E6', stroke: '#E3C6A4', text: '#4A3219', line: '#C4925A' },
};

const NODE_HEIGHT = 40;
const DRAG_THRESHOLD = 5;
const LAYER_GAP = 230;
const LEAF_GAP = 40;
const VIEW_PADDING = 48;
const COLLAPSED_DEFAULT = new Set([
  'overview', 'process-mgmt', 'memory-mgmt', 'file-io',
  'proc-thread', 'cpu-scheduling', 'sync', 'deadlock',
  'contiguous', 'noncontiguous', 'virtual-mem', 'fs', 'io-control', 'device-disk'
]);

interface Placed {
  node: Node;
  x: number;
  y: number;
  width: number;
  depth: number;
  collapsed: boolean;
}

interface LayoutResult {
  nodes: Placed[];
  links: { from: Placed; to: Placed }[];
  viewBox: string;
  contentWidth: number;
  contentHeight: number;
}

function nodeWidth(label: string, depth: number): number {
  const base = depth === 0 ? 150 : depth === 1 ? 150 : depth === 2 ? 138 : 132;
  const charW = depth === 0 ? 17 : 15.5;
  return Math.max(base, label.length * charW + 28);
}

function layout(root: Node, collapsed: Set<string>, filter: 'all' | 'green' | 'amber'): LayoutResult {
  const nodes: Placed[] = [];
  const links: { from: Placed; to: Placed }[] = [];
  let leafCursor = 0;

  const walk = (n: Node, depth: number): Placed | null => {
    if (depth === 1 && filter !== 'all' && n.branch !== filter) return null;
    const kids = collapsed.has(n.id)
      ? []
      : (n.children ?? [])
          .map((child) => walk(child, depth + 1))
          .filter((item): item is Placed => item !== null);
    const y = kids.length
      ? (kids[0].y + kids[kids.length - 1].y) / 2
      : 24 + leafCursor++ * LEAF_GAP;
    const placed: Placed = {
      node: n,
      x: depth * LAYER_GAP,
      y,
      width: nodeWidth(n.label, depth),
      depth,
      collapsed: collapsed.has(n.id),
    };
    nodes.push(placed);
    kids.forEach((kid) => links.push({ from: placed, to: kid }));
    return placed;
  };

  walk(root, 0);

  const minX = Math.min(...nodes.map((n) => n.x));
  const maxX = Math.max(...nodes.map((n) => n.x + n.width + (n.node.children?.length ? 24 : 0)));
  const minY = Math.min(...nodes.map((n) => n.y - NODE_HEIGHT / 2));
  const maxY = Math.max(...nodes.map((n) => n.y + NODE_HEIGHT / 2));
  const contentWidth = maxX - minX + VIEW_PADDING * 2;
  const contentHeight = maxY - minY + VIEW_PADDING * 2;
  const viewBox = `${minX - VIEW_PADDING} ${minY - VIEW_PADDING} ${contentWidth} ${contentHeight}`;

  return { nodes, links, viewBox, contentWidth, contentHeight };
}

function findNode(node: Node, id: string): Node | null {
  if (node.id === id) return node;
  for (const child of node.children ?? []) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

function findPath(node: Node, id: string, path: Node[] = []): Node[] | null {
  const next = [...path, node];
  if (node.id === id) return next;
  for (const child of node.children ?? []) {
    const found = findPath(child, id, next);
    if (found) return found;
  }
  return null;
}

export const OsMindMap: React.FC = () => {
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set(COLLAPSED_DEFAULT));
  const [filter, setFilter] = useState<'all' | 'green' | 'amber'>('all');
  const [selected, setSelected] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [zoomActive, setZoomActive] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const draggingRef = useRef(false);
  const suppressClickRef = useRef(false);
  const canvasRef = useRef<HTMLDivElement>(null);

  const map = useMemo(() => layout(TREE, collapsed, filter), [collapsed, filter]);
  const selectedNode = useMemo(() => (selected ? findNode(TREE, selected) : null), [selected]);
  const selectedPath = useMemo(() => (selected ? findPath(TREE, selected) : null), [selected]);
  const note = selectedNode?.noteId ? NOTES.find((item) => item.id === selectedNode.noteId) : undefined;

  const goToNote = (noteId?: string) => {
    if (!noteId || !NOTES.some((item) => item.id === noteId)) return;
    setSelected(null);
    navigate(`/note/${noteId}`);
  };

  const canvasHeight = useMemo(() => {
    const target = map.contentHeight * 0.82 + 40;
    return Math.max(460, Math.min(920, Math.round(target)));
  }, [map.contentHeight]);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const handler = (e: WheelEvent) => {
      if (!zoomActive) return;
      e.preventDefault();
      const delta = -e.deltaY * 0.0012;
      setZoom((z) => Math.max(0.5, Math.min(2.5, Number((z + delta * z).toFixed(3)))));
    };
    el.addEventListener('wheel', handler, { passive: false });
    return () => el.removeEventListener('wheel', handler);
  }, [zoomActive]);

  useEffect(() => {
    if (!zoomActive) return;
    const onDown = (e: MouseEvent) => {
      if (canvasRef.current && !canvasRef.current.contains(e.target as globalThis.Node)) {
        setZoomActive(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomActive(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [zoomActive]);

  const setDepth = (depth: number) => {
    const ids = new Set<string>();
    const walk = (node: Node, d: number) => {
      if (node.children?.length && d >= depth) ids.add(node.id);
      node.children?.forEach((child) => walk(child, d + 1));
    };
    walk(TREE, 0);
    setCollapsed(ids);
    setSelected(null);
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const toggle = (id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const onPointerDown: React.PointerEventHandler<HTMLDivElement> = (e) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragStartRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
  };
  const onPointerMove: React.PointerEventHandler<HTMLDivElement> = (e) => {
    const start = dragStartRef.current;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (!draggingRef.current && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    if (!draggingRef.current) {
      draggingRef.current = true;
      suppressClickRef.current = true;
      setDragging(true);
      (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    }
    setPan({ x: start.px + dx, y: start.py + dy });
  };
  const endDrag: React.PointerEventHandler<HTMLDivElement> = (e) => {
    if ((e.currentTarget as HTMLDivElement).hasPointerCapture(e.pointerId)) {
      (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
    }
    draggingRef.current = false;
    dragStartRef.current = null;
    setDragging(false);
  };

  const controls: { id: string; label: string }[] = [
    { id: 'expand', label: '全部展开' },
    { id: 'depth', label: '折叠至二级分类' },
    { id: 'green', label: '仅看机制与内存' },
    { id: 'amber', label: '仅看进程与I/O' },
  ];

  return (
    <section className="col-span-full overflow-hidden rounded-3xl border border-[#E6E0D6] bg-[#FDFBF7] shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E0D6] px-5 py-4">
        <div>
          <h2 className="font-serif-book text-2xl font-bold text-[#1F1D1A]">操作系统全景导图</h2>
          <p className="mt-1 text-[15px] leading-relaxed text-[#645D57]">
            单击节点查看精讲速查，双击节点展开/折叠或跳转笔记；点击画布空白处切换滚轮缩放（再点一次取消）。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {controls.map((control) => (
            <button
              key={control.id}
              type="button"
              onClick={() => {
                setSelected(null);
                resetView();
                if (control.id === 'expand') {
                  setCollapsed(new Set());
                  setFilter('all');
                } else if (control.id === 'depth') {
                  setDepth(2);
                } else {
                  setFilter(control.id as 'green' | 'amber');
                  setCollapsed(new Set());
                }
              }}
              className="rounded-lg border border-[#D8D0C5] bg-white px-3 py-2 text-sm font-semibold text-[#4A443F] transition hover:bg-[#F3EFE8]"
            >
              {control.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4">
        <div className="relative">
          <div className="absolute right-3 top-3 z-10">
            <div className="flex items-center gap-1 rounded-xl border border-[#E6DFD3] bg-[#FDFBF7]/95 p-1 shadow-sm backdrop-blur">
              <span
                className={`mx-1.5 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-sm font-medium ${
                  zoomActive ? 'text-[#4F6F5A]' : 'text-[#8C837A]'
                }`}
                aria-label={zoomActive ? '滚轮缩放已开启' : '滚轮缩放未开启'}
                title={zoomActive ? '滚轮缩放已开启' : '滚轮缩放未开启'}
              >
                <span className={`h-2 w-2 rounded-full ${zoomActive ? 'bg-[#6B8E78] animate-pulse' : 'bg-[#CFC5B8]'}`} />
                <span className="hidden sm:inline">{zoomActive ? '缩放开启' : '缩放关闭'}</span>
              </span>
              <button type="button" aria-label="缩小" onClick={() => { setZoomActive(true); setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2)))); }} className="rounded-lg p-2 text-[#57534E] hover:bg-[#EFEAE1]">
                <Minus className="h-4 w-4" />
              </button>
              <button type="button" aria-label="复位" onClick={() => { setZoomActive(true); resetView(); }} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-sm font-semibold text-[#57534E] hover:bg-[#EFEAE1]">
                <RotateCcw className="h-4 w-4" />
                {Math.round(zoom * 100)}%
              </button>
              <button type="button" aria-label="放大" onClick={() => { setZoomActive(true); setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2)))); }} className="rounded-lg p-2 text-[#57534E] hover:bg-[#EFEAE1]">
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            ref={canvasRef}
            tabIndex={0}
            className={`w-full overflow-hidden rounded-2xl border bg-[#FAF8F5] outline-none transition ${
              zoomActive
                ? 'border-[#6B8E78] ring-2 ring-[#6B8E78]/20'
                : 'border-[#E6E0D6]'
            }`}
            style={{
              height: canvasHeight,
              backgroundImage: 'radial-gradient(#DDD6CB 0.65px, transparent 0.65px)',
              backgroundSize: '14px 14px',
              cursor: dragging ? 'grabbing' : 'grab',
              touchAction: 'none',
            }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onPointerLeave={endDrag}
            onClick={(event) => {
              if (suppressClickRef.current) {
                suppressClickRef.current = false;
                event.stopPropagation();
                return;
              }
              setZoomActive((v) => !v);
              setSelected(null);
            }}
          >
            <svg
              viewBox={map.viewBox}
              preserveAspectRatio="xMidYMid meet"
              className="h-full w-full select-none"
              style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: 'center center' }}
              role="img"
              aria-label="操作系统思维导图"
            >
              <defs>
                <filter id="paperShadowOs" x="-20%" y="-20%" width="140%" height="150%">
                  <feDropShadow dx="0" dy="2" stdDeviation="2.2" floodColor="#594B3D" floodOpacity=".12" />
                </filter>
              </defs>

              {map.links.map((link) => {
                const startX = link.from.x + link.from.width + 22;
                const endX = link.to.x;
                const midX = (startX + endX) / 2;
                const color = colors[link.to.node.branch];
                return (
                  <path
                    key={`${link.from.node.id}-${link.to.node.id}`}
                    d={`M ${startX} ${link.from.y} C ${midX} ${link.from.y}, ${midX} ${link.to.y}, ${endX} ${link.to.y}`}
                    fill="none"
                    stroke={color.line}
                    strokeWidth="2.2"
                  />
                );
              })}

              {map.nodes.map((placed) => {
                const color = colors[placed.node.branch];
                const isSelected = selected === placed.node.id;
                const hasNote = Boolean(placed.node.noteId && NOTES.some((item) => item.id === placed.node.noteId));
                const fontSize = placed.depth === 0 ? 17 : placed.depth <= 2 ? 15.5 : 15;
                return (
                  <g
                    key={placed.node.id}
                    onClick={(event) => {
                      event.stopPropagation();
                      if (suppressClickRef.current) {
                        suppressClickRef.current = false;
                        return;
                      }
                      setSelected(placed.node.id);
                    }}
                    onDoubleClick={(event) => {
                      event.stopPropagation();
                      goToNote(placed.node.noteId);
                    }}
                    className="cursor-pointer"
                    role="button"
                    aria-label={`查看 ${placed.node.label}`}
                  >
                    <rect
                      x={placed.x}
                      y={placed.y - NODE_HEIGHT / 2}
                      width={placed.width}
                      height={NODE_HEIGHT}
                      rx="10"
                      fill={color.fill}
                      stroke={isSelected ? '#B77932' : color.stroke}
                      strokeWidth={isSelected ? 2.6 : 1.5}
                      filter="url(#paperShadowOs)"
                    />
                    <text
                      x={placed.x + 12}
                      y={placed.y + 5.5}
                      fontSize={fontSize}
                      fontWeight="600"
                      fill={color.text}
                    >
                      {placed.node.label}
                    </text>
                    {hasNote && (
                      <g
                        onClick={(event) => {
                          event.stopPropagation();
                          if (suppressClickRef.current) {
                            suppressClickRef.current = false;
                            return;
                          }
                          goToNote(placed.node.noteId);
                        }}
                        onDoubleClick={(event) => event.stopPropagation()}
                        className="cursor-pointer"
                        role="button"
                        aria-label={`直接进入 ${placed.node.label} 的互动笔记`}
                      >
                        <circle cx={placed.x + placed.width - 11} cy={placed.y - 10} r="5" fill="#C4925A" />
                        <circle cx={placed.x + placed.width - 11} cy={placed.y - 10} r="10" fill="transparent" />
                      </g>
                    )}
                    {placed.node.children?.length ? (
                      <g
                        onClick={(event) => {
                          event.stopPropagation();
                          toggle(placed.node.id);
                        }}
                        onDoubleClick={(event) => event.stopPropagation()}
                      >
                        <circle
                          cx={placed.x + placed.width + 12}
                          cy={placed.y}
                          r="10"
                          fill="#FDFBF7"
                          stroke={color.stroke}
                        />
                        <text
                          x={placed.x + placed.width + 12}
                          y={placed.y + 4.5}
                          textAnchor="middle"
                          fontSize="14"
                          fill={color.text}
                        >
                          {placed.collapsed ? '+' : '−'}
                        </text>
                      </g>
                    ) : null}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {selectedNode && (
          <div className="mt-4 rounded-2xl border border-[#E6E0D6] bg-[#FFFCF7] p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#ECE4D8] pb-4">
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-medium tracking-wide text-[#8A7D6B]">
                  {(selectedPath ?? [selectedNode]).map((n) => n.label).join(' / ')}
                </div>
                <h3 className="mt-1.5 font-sans text-xl font-bold tracking-tight text-[#2C3531]">
                  {selectedNode.label}
                </h3>
                {note && (
                  <p className="mt-1.5 text-[15px] leading-relaxed text-[#645D57]">{note.summary}</p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {note ? (
                  <button
                    type="button"
                    onClick={() => goToNote(note.id)}
                    className="inline-flex items-center rounded-xl bg-[#6B8E78] px-4 py-2.5 text-[15px] font-semibold text-white shadow-sm transition hover:bg-[#5F816C]"
                  >
                    进入互动实验室 →
                  </button>
                ) : (
                  <span className="inline-flex items-center rounded-xl border border-[#DDD4C6] bg-[#F7F3EC] px-3.5 py-2 text-[15px] font-medium text-[#7A7268]">
                    待补充互动实验
                  </span>
                )}
                <button
                  type="button"
                  aria-label="关闭速查卡片"
                  onClick={() => setSelected(null)}
                  className="rounded-xl border border-[#DDD4C6] bg-white p-2.5 text-[#78716C] transition hover:bg-[#F7F3EC] hover:text-[#3F3A36]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-[#E8E1D6] bg-white p-4">
                <div className="flex items-center gap-2 text-[15px] font-bold text-[#5F6F65]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#7FA38D]" />
                  核心思想与运行机制
                </div>
                <p className="mt-2.5 text-[15px] leading-relaxed text-[#4A443F]">{selectedNode.mechanism}</p>
              </div>

              <div className="rounded-xl border border-[#E8E1D6] bg-white p-4">
                <div className="flex items-center gap-2 text-[15px] font-bold text-[#8A6A45]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#C4925A]" />
                  复杂度与性能代价
                </div>
                <p className="mt-2.5 text-[15px] leading-relaxed text-[#4A443F]">{selectedNode.complexityDetail}</p>
              </div>

              <div className="rounded-xl border border-[#E8E1D6] bg-white p-4">
                <div className="flex items-center gap-2 text-[15px] font-bold text-[#5F6F65]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#7FA38D]" />
                  核心特性与边界条件
                </div>
                <p className="mt-2.5 text-[15px] leading-relaxed text-[#4A443F]">{selectedNode.traits}</p>
              </div>

              <div className="rounded-xl border border-[#E8E1D6] bg-white p-4">
                <div className="flex items-center gap-2 text-[15px] font-bold text-[#8A6A45]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#C4925A]" />
                  典型场景与核心代码骨架
                </div>
                <pre className="mt-2.5 overflow-x-auto whitespace-pre-wrap rounded-lg bg-[#FAF8F5] p-3 font-mono text-[15px] leading-relaxed text-[#4A443F]">{selectedNode.code}</pre>
              </div>
            </div>
          </div>
        )}

        <div className="mt-4 border-t border-[#EAE4D9] pt-4">
          <div className="flex items-center gap-2 text-[15px] font-bold text-[#6B6258]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#C4925A]" />
            节点速查条
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {map.nodes
              .filter((n) => n.depth >= 2)
              .map((n) => {
                const color = colors[n.node.branch];
                const active = selected === n.node.id;
                return (
                  <button
                    key={n.node.id}
                    type="button"
                    onClick={() => {
                      setSelected(n.node.id);
                      if (n.node.children?.length) {
                        setCollapsed((prev) => {
                          const next = new Set(prev);
                          next.delete(n.node.id);
                          return next;
                        });
                      }
                    }}
                    className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${active ? 'ring-2 ring-amber-500/30' : 'hover:bg-white'}`}
                    style={{ backgroundColor: color.fill, borderColor: color.stroke, color: color.text }}
                  >
                    {n.node.label}
                  </button>
                );
              })}
          </div>
        </div>
      </div>
    </section>
  );
};

export const OsMindMapNote: React.FC = () => (
  <article className="mx-auto w-[94vw] max-w-[1440px] space-y-6">
    <header>
      <p className="text-sm text-amber-800">OS.00 · 全景导图</p>
      <h1 className="mt-2 font-serif-book text-3xl font-bold sm:text-4xl">操作系统全景思维导图（核心知识导航）</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-[#4A443F]">
        从运行机制到进程、内存、文件与 I/O，用一张可折叠导图串联操作系统核心知识。单击节点查看精讲速查，展开分支把握整体脉络。
      </p>
    </header>
    <OsMindMap />
  </article>
);
