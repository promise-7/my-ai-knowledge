import { AiAgentNote } from '../notes/AiAgentNote';
import { AiModelsAndAgentsNote } from '../notes/AiModelsAndAgentsNote';
import { AlgorithmIntroNote } from '../notes/AlgorithmIntroNote';
import { ApiPrincipleNote } from '../notes/ApiPrincipleNote';
import { BinaryTreePreorderNote } from '../notes/BinaryTreePreorderNote';
import { BubbleSortNote } from '../notes/BubbleSortNote';
import { DsAlgoMindMapNote } from '../notes/DsAlgoMindMapNote';
import { FineTuneQuantNote } from '../notes/FineTuneQuantNote';
import { InsertionSortNote } from '../notes/InsertionSortNote';
import { LinkedListNote } from '../notes/LinkedListNote';
import { LlmPrincipleNote } from '../notes/LlmPrincipleNote';
import { MultimodalNote } from '../notes/MultimodalNote';
import { PromptEngineeringNote } from '../notes/PromptEngineeringNote';
import { QuickSortNote } from '../notes/QuickSortNote';
import { RagPrincipleNote } from '../notes/RagPrincipleNote';
import { SelectSortNote } from '../notes/SelectSortNote';
import { ShellSortNote } from '../notes/ShellSortNote';
import { StackQueueNote } from '../notes/StackQueueNote';
import type { NoteCategory, NoteMeta } from '../types/note';

export const CATEGORIES: NoteCategory[] = ['全部', '数据结构与算法', 'AI原理', '计算机基础'];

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
    title: '二叉树的遍历与非递归实战（先序 / 中序 / 后序 / 层序 / 树高与深度）',
    summary: '显式栈拆解先序、中序与后序非递归，FIFO 队列演练层序，逐层锁长求树高，栈存 (节点, 深度) 算深度；代码行同步高亮。',
    readTime: '12 min',
    updatedAt: '2026-11-28',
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
    id: 'linked-list',
    chapter: 'CH.08 · 单链表',
    category: '数据结构与算法',
    title: '带头结点单链表的按位查找与指定位置插入实战',
    summary: '单步追踪 p / j 的起点差异与两次改指针顺序：从 L.next 查找到 L 定位前驱，拆开 s.next 与 p.next 的断链重连动画。',
    readTime: '10 min',
    updatedAt: '2026-11-28',
    component: LinkedListNote,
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
