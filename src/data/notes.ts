import { AiAgentNote } from '../notes/AiAgentNote';
import { AiModelsAndAgentsNote } from '../notes/AiModelsAndAgentsNote';
import { AlgorithmIntroNote } from '../notes/AlgorithmIntroNote';
import { ApiPrincipleNote } from '../notes/ApiPrincipleNote';
import { BinaryTreePreorderNote } from '../notes/BinaryTreePreorderNote';
import { BubbleSortNote } from '../notes/BubbleSortNote';
import { BusIoDmaNote } from '../notes/BusIoDmaNote';
import { CacheMappingNote } from '../notes/CacheMappingNote';
import { CoMindMapNote } from '../notes/CoMindMapNote';
import { ComputerSystemOverviewNote } from '../notes/ComputerSystemOverviewNote';
import { CpuPipelineNote } from '../notes/CpuPipelineNote';
import { DoublyCircularListNote } from '../notes/DoublyCircularListNote';
import { DsAlgoMindMapNote } from '../notes/DsAlgoMindMapNote';
import { FileDiskScheduleNote } from '../notes/FileDiskScheduleNote';
import { NumberRepresentationNote } from '../notes/NumberRepresentationNote';
import { OsMindMapNote } from '../notes/OsMindMapNote';
import { OsMechanismNote } from '../notes/OsMechanismNote';
import { ProcessSchedulingNote } from '../notes/ProcessSchedulingNote';
import { FineTuneQuantNote } from '../notes/FineTuneQuantNote';
import { GraphTraversalNote } from '../notes/GraphTraversalNote';
import { HeapSortNote } from '../notes/HeapSortNote';
import { InsertionSortNote } from '../notes/InsertionSortNote';
import { LinkedListNote } from '../notes/LinkedListNote';
import { LlmPrincipleNote } from '../notes/LlmPrincipleNote';
import { MergeRadixSortNote } from '../notes/MergeRadixSortNote';
import { MultimodalNote } from '../notes/MultimodalNote';
import { PromptEngineeringNote } from '../notes/PromptEngineeringNote';
import { QuickSortNote } from '../notes/QuickSortNote';
import { RagPrincipleNote } from '../notes/RagPrincipleNote';
import { SelectSortNote } from '../notes/SelectSortNote';
import { ShellSortNote } from '../notes/ShellSortNote';
import { StackQueueNote } from '../notes/StackQueueNote';
import { VirtualMemoryNote } from '../notes/VirtualMemoryNote';
import type { NoteCategory, NoteMeta } from '../types/note';

export const CATEGORIES: NoteCategory[] = ['全部', '数据结构与算法', 'AI原理', '计算机组成原理', '操作系统'];

export const NOTES: NoteMeta[] = [
  {
    id: 'algorithm-intro',
    chapter: 'CH.00 · 入门与复杂度基础',
    category: '数据结构与算法',
    title: '算法导论：什么是好算法？（时间与空间复杂度交互实验室）',
    summary: '从食谱类比与五大特征出发，丢掉秒表学会数 T(n)，拖动 n 亲眼看 O(1)、O(log n)、O(n)、O(n²) 的爆炸差距，并掌握空间与最坏情况分析。',
    readTime: '15 min',
    updatedAt: '2026-11-27',
    component: AlgorithmIntroNote,
  },
  {
    id: 'ds-algo-mindmap',
    chapter: 'CH.00 · 全景导图',
    category: '数据结构与算法',
    title: '数据结构与算法全景思维导图（知识体系导航）',
    summary: '以沃斯公式引出两大支柱，用可折叠矢量思维导图串联数据结构与核心算法，并联动已收录交互实验室。',
    readTime: '6 min',
    updatedAt: '2026-11-28',
    component: DsAlgoMindMapNote,
  },
  {
    id: 'process-scheduling',
    chapter: 'OS.02 · 进程管理',
    category: '操作系统',
    title: 'CPU 进程调度：五大经典算法与甘特图计算实验室',
    summary:
      '从菜谱 / 厨房 / 帮工讲透程序、进程、线程与 PCB，拆解五状态转换和周转时间公式，手算 FCFS / SJF / SRTF / RR / MLFQ，并用单步模拟器与动态甘特图验证。',
    readTime: '30 min',
    updatedAt: '2026-12-06',
    component: ProcessSchedulingNote,
  },
  {
    id: 'os-mechanism',
    chapter: 'OS.01 · 概述与机制',
    category: '操作系统',
    title: '操作系统运行机制：内核态切换、中断与系统调用',
    summary: '用四层穿越图与三类典型场景，单步观察用户态/内核态切换、PC/PSW 变化、中断向量与系统调用返回过程。',
    readTime: '10 min',
    updatedAt: '2026-12-05',
    component: OsMechanismNote,
  },
  {
    id: 'os-mindmap',
    chapter: 'OS.00 · 全景导图',
    category: '操作系统',
    title: '操作系统全景思维导图（核心知识导航）',
    summary: '以四大板块串联操作系统核心知识：运行机制、进程与线程管理、内存管理、文件与I/O，支持折叠展开与节点速查。',
    readTime: '8 min',
    updatedAt: '2026-12-05',
    component: OsMindMapNote,
  },
  {
    id: 'virtual-memory',
    chapter: 'OS.03 · 内存管理',
    category: '操作系统',
    title: '虚拟内存管理：TLB 快表地址变换与页面置换实验室',
    summary:
      '从“8 GB 内存为何能跑 30 GB 游戏”讲起，用手算 0x2345 → 0x5345 拆透页号与偏移、TLB 命中路径与缺页中断，再用 OPT/FIFO/LRU/Clock 单步对比 3/4 帧的淘汰与 Belady 异常。',
    readTime: '30 min',
    updatedAt: '2026-12-06',
    component: VirtualMemoryNote,
  },
  {
    id: 'file-disk-schedule',
    chapter: 'OS.04 · 文件与I/O',
    category: '操作系统',
    title: '文件与磁盘管理：从 inode 混合索引到磁头调度',
    summary:
      '从“4GB 电影怎么塞进不连续盘块”讲起，用电影院连座、寻宝图、索引卡三种类比吃透连续/链接/索引分配，再手算 4KB 块 + 1024 指针下 inode 的 40KB→4MB→4GB→4TB 容量阶梯，最后拆解寻道/旋转/传输三段时间并单步对比 FCFS / SSTF / SCAN / C-SCAN 的寻道折线。',
    readTime: '30 min',
    updatedAt: '2026-12-06',
    component: FileDiskScheduleNote,
  },

  {
    id: 'co-mindmap',
    chapter: 'CO.00 · 全景导图',
    category: '计算机组成原理',
    title: '计算机组成原理全景思维导图（硬件底层地基）',
    summary:
      '以四大分支串联整机概述、数据表示、存储层次、CPU 与总线 I/O，可折叠节点附“硬件含义 + OS 衔接”速查，并与五篇互动实验室全部打通。',
    readTime: '8 min',
    updatedAt: '2026-12-06',
    component: CoMindMapNote,
  },
  {
    id: 'cs-overview',
    chapter: 'CO.01 · 计算机系统概述',
    category: '计算机组成原理',
    title: '计算机是如何跑起来的：冯·诺依曼架构与性能指标实验室',
    summary:
      '用自动化厨房类比五大部件，拆解存储程序工作流与字长/主频/CPI/IPC/MIPS，附指令周期单步模拟器和双机性能对比计算台。',
    readTime: '16 min',
    updatedAt: '2026-12-06',
    component: ComputerSystemOverviewNote,
  },
  {
    id: 'cs-number',
    chapter: 'CO.02 · 数据的表示与运算',
    category: '计算机组成原理',
    title: '机器里的数字密码：补码算术、溢出与 IEEE 754 浮点数实验室',
    summary:
      '用钟表拨针讲透原码/反码/补码与双符号位溢出，手算 −12.75 的 32 位编码，附 8 位补码加法器与 IEEE 754 实时拆解器，现场解释 0.1+0.2。',
    readTime: '20 min',
    updatedAt: '2026-12-06',
    component: NumberRepresentationNote,
  },
  {
    id: 'cs-cache',
    chapter: 'CO.03 · 存储系统',
    category: '计算机组成原理',
    title: '存储层次金字塔：主存译码与 Cache 三大映射模拟器',
    summary:
      '从金字塔与局部性原理出发，手算芯片位扩展/字扩展与 [Tag|Index|Offset] 切分，附直接映射 vs 2 路组相联单步模拟器，实时统计命中率与 LRU 替换。',
    readTime: '22 min',
    updatedAt: '2026-12-06',
    component: CacheMappingNote,
  },
  {
    id: 'cs-cpu',
    chapter: 'CO.04 · 指令系统与 CPU',
    category: '计算机组成原理',
    title: 'CPU 大脑内部构造：关键寄存器、指令周期与流水线实验室',
    summary:
      '用五张便签认识 PC/IR/MAR/MDR/PSW 并衔接进程上下文，绘制 CPU 数据通路，拆解取指/间址/执行/中断与三类冒险，附微操作动画和五级流水线时空图。',
    readTime: '24 min',
    updatedAt: '2026-12-06',
    component: CpuPipelineNote,
  },
  {
    id: 'cs-busio',
    chapter: 'CO.05 · 总线与 I/O',
    category: '计算机组成原理',
    title: '外设通信桥梁：系统总线仲裁、中断隐指令与 DMA 实验室',
    summary:
      '讲清地址/数据/控制三总线与仲裁，对比程序查询、中断驱动和 DMA，配 DMA 与中断向量表架构图，并用 4 KB 磁盘读取单步台对比 CPU 占用率与总线控制权。',
    readTime: '20 min',
    updatedAt: '2026-12-06',
    component: BusIoDmaNote,
  },

  {
    id: 'shell-sort',
    chapter: 'Ch.01 · 排序算法',
    category: '数据结构与算法',
    title: '希尔排序 (Shell Sort)',
    summary: '通过动态缩小步长 gap 进行分组插入排序，让元素“大跨步”归位，突破 O(n²) 瓶颈。',
    readTime: '8 min',
    updatedAt: '2026-11-27',
    component: ShellSortNote,
  },
  {
    id: 'insertion-sort',
    chapter: 'CH.02 · 排序算法',
    category: '数据结构与算法',
    title: '直接插入排序 (Insertion Sort)',
    summary: '像整理扑克牌一样，把未排序元素逐个插入左侧已排序区；支持经典移位法与 insert/pop 插入法双模式演示。',
    readTime: '6 min',
    updatedAt: '2026-11-27',
    component: InsertionSortNote,
  },
  {
    id: 'stack-queue',
    chapter: 'CH.03 · 线性表',
    category: '数据结构与算法',
    title: '栈与队列（增删改查全景）',
    summary: '对比 LIFO 竖向开口栈容器与 FIFO 横向双端管道队列，交互演练增删改查与空容器 IndexError 边界。',
    readTime: '7 min',
    updatedAt: '2026-11-27',
    component: StackQueueNote,
  },
  {
    id: 'binary-tree-preorder',
    chapter: 'CH.04 · 树与图',
    category: '数据结构与算法',
    title: '二叉树的四大遍历实战（先序 / 中序 / 后序 / 层序）',
    summary: '同一棵 A(B(D,E),C(F,G)) 满二叉树上，显式栈拆解先序/中序/后序非递归，FIFO 队列演练层序；代码行同步高亮，附四大遍历核心规则对比。',
    readTime: '12 min',
    updatedAt: '2026-12-04',
    component: BinaryTreePreorderNote,
  },
  {
    id: 'bubble-sort',
    chapter: 'CH.05 · 排序算法',
    category: '数据结构与算法',
    title: '冒泡排序（Bubble Sort · 双优化版）',
    summary: '相邻比较、逆序交换，配合 flag 提前终止与 endPoint 边界收窄，把最好情况优化到 O(n)，附单步实验室。',
    readTime: '8 min',
    updatedAt: '2026-11-27',
    component: BubbleSortNote,
  },
  {
    id: 'select-sort',
    chapter: 'CH.06 · 排序算法',
    category: '数据结构与算法',
    title: '简单选择排序（Simple Selection Sort）',
    summary: '每轮在待排序区打擂台找出最小值下标 minPoint，扫描结束才一次性交换；附指针可视化与稳定性反例实验室。',
    readTime: '7 min',
    updatedAt: '2026-11-27',
    component: SelectSortNote,
  },
  {
    id: 'quick-sort',
    chapter: 'CH.07 · 排序算法',
    category: '数据结构与算法',
    title: '快速排序（Quick Sort · 分治核心）',
    summary: '用 pivot 分区、左右双指针交替挖坑填数；对比原地挖坑法与列表推导式分治，并用有序反例直击 O(n²) 退化陷阱。',
    readTime: '10 min',
    updatedAt: '2026-11-28',
    component: QuickSortNote,
  },
  {
    id: 'heap-sort',
    chapter: 'CH.09 · 排序算法',
    category: '数据结构与算法',
    title: '堆排序（Heap Sort · 大根堆与下滤筛选）',
    summary: '从完全二叉树下标映射出发，自底向上建大根堆，再交换堆顶并反复下滤；树与数组双视图实时联动，代码逐行高亮。',
    readTime: '12 min',
    updatedAt: '2026-12-04',
    component: HeapSortNote,
  },
  {
    id: 'merge-radix-sort',
    chapter: 'CH.10 · 排序算法',
    category: '数据结构与算法',
    title: '归并排序与基数排序（分治合并与桶分配）',
    summary: '对比二路归并的分治合并与基数排序 LSD 的分配收集：双指针合并 R1、0~9 桶队列动画，理解两种稳定排序的复杂度与适用场景。',
    readTime: '12 min',
    updatedAt: '2026-12-04',
    component: MergeRadixSortNote,
  },
  {
    id: 'graph-traversal',
    chapter: 'CH.08 · 图状结构',
    category: '数据结构与算法',
    title: '图论基础：邻接矩阵、邻接表与 DFS / BFS 遍历',
    summary:
      '从 G=(V,E)、度与连通分量出发，对比邻接矩阵 O(n²) 与邻接表 O(n+e) 的存储差异，再用三栏联动实验室单步拆解 DFS 递归栈与 BFS 队列。',
    readTime: '14 min',
    updatedAt: '2026-12-04',
    component: GraphTraversalNote,
  },
  {
    id: 'linked-list',
    chapter: 'CH.08 · 线性表',
    category: '数据结构与算法',
    title: '线性表实战：顺序表与带头结点单链表',
    summary:
      '从顺序表 SqList 类实现出发，对比单链表的尾插法与头插法建表代码，再用三阶递进方式拆解带头结点单链表的按位查找与指定位置插入指针动画。',
    readTime: '14 min',
    updatedAt: '2026-12-04',
    component: LinkedListNote,
  },
  {
    id: 'doubly-circular-list',
    chapter: 'CH.11 · 线性结构',
    category: '数据结构与算法',
    title: '双链表与循环链表（前驱后继指针与循环环路）',
    summary: '从 prior/data/next 三域结点出发，拆解插入四步为何最后才断旧线，并对比非循环 NULL 封口与循环表 p.next == L 的双向闭环。',
    readTime: '12 min',
    updatedAt: '2026-12-04',
    component: DoublyCircularListNote,
  },
  {
    id: 'llm-principle',
    chapter: 'AI.01 · 模型底层原理',
    category: 'AI原理',
    title: 'LLM 大语言模型：机器如何“理解”并接龙文字',
    summary: '从 Token 切分、Self-Attention 注意力到 Next-Token 自回归预测，并附可调 Temperature 的交互接龙实验室。',
    readTime: '10 min',
    updatedAt: '2026-11-27',
    component: LlmPrincipleNote,
  },
  {
    id: 'api-principle',
    chapter: 'AI.02 · 工程通信原理',
    category: 'AI原理',
    title: 'API 接口协议：本地程序如何远程调用云端算力',
    summary: '从 Base URL、API Key 到无状态 messages 与 SSE 流式传输，附可实时构造请求的 OpenAI 兼容 API 调试台。',
    readTime: '9 min',
    updatedAt: '2026-11-27',
    component: ApiPrincipleNote,
  },
  {
    id: 'ai-agent',
    chapter: 'AI.03 · 智能体架构',
    category: 'AI原理',
    title: 'AI Agent：智能体架构、主流生态与大模型底座选型',
    summary: '拆解 Agent = LLM + Memory + Planning + Tools、ReAct 闭环与 2026 生态图谱，附可切换强推理/轻量底座的智能体工作台模拟器。',
    readTime: '12 min',
    updatedAt: '2026-11-27',
    component: AiAgentNote,
  },
  {
    id: 'prompt-engineering',
    chapter: 'AI.04 · 交互与推理优化',
    category: 'AI原理',
    title: 'Prompt 工程：如何用结构化指令释放大模型推理力',
    summary: '从条件概率、System Prompt、Few-Shot、CoT 到结构化输出，附可叠加模块的 Prompt 改造与推理对比实验室。',
    readTime: '9 min',
    updatedAt: '2026-11-27',
    component: PromptEngineeringNote,
  },
  {
    id: 'rag-principle',
    chapter: 'AI.05 · 知识库架构',
    category: 'AI原理',
    title: 'RAG 检索增强生成：给大模型外挂“实时专业知识库”',
    summary: '从 Embedding 语义检索、余弦相似度到离线建库与在线问答双阶段流水线，附向量检索与幻觉抑制模拟器。',
    readTime: '10 min',
    updatedAt: '2026-11-27',
    component: RagPrincipleNote,
  },
  {
    id: 'finetune-quant',
    chapter: 'AI.06 · 训练与工程部署',
    category: 'AI原理',
    title: '模型微调（LoRA）与量化：如何定制并本地部署大模型',
    summary: '对比 RAG 与微调、拆解 LoRA 低秩旁路与 INT4 量化，附显存实时计算器与业务场景选型诊断器。',
    readTime: '10 min',
    updatedAt: '2026-11-27',
    component: FineTuneQuantNote,
  },
  {
    id: 'multimodal',
    chapter: 'AI.07 · 多模态感知',
    category: 'AI原理',
    title: '多模态大模型（Multimodal）：AI 如何“看懂”图片与截图',
    summary: '从 Image Patch 切分、ViT 视觉编码、Projector 映射到 Visual/Text Token 统一自注意力，附网格切分与跨模态注意力热区实验室。',
    readTime: '9 min',
    updatedAt: '2026-11-27',
    component: MultimodalNote,
  },
  {
    id: 'ai-models-agents',
    chapter: 'AI.08 · 模型与生态图鉴',
    category: 'AI原理',
    title: '主流大模型（LLM）与 AI Agent 全景图鉴与实战指南',
    summary: '以第一人称实测视角梳理 Claude、GPT、Gemini、DeepSeek 等模型与 OpenCode、Claude Code、MCP 等 Agent 的定位、场景和局限，附选型搭配公式。',
    readTime: '14 min',
    updatedAt: '2026-11-27',
    component: AiModelsAndAgentsNote,
  },
];
