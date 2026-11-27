import { ShellSortNote } from '../notes/ShellSortNote';
import type { NoteCategory, NoteMeta } from '../types/note';

export const CATEGORIES: NoteCategory[] = ['全部', '数据结构', 'AI原理', '计算机基础'];

export const NOTES: NoteMeta[] = [
  {
    id: 'shell-sort',
    chapter: 'Ch.01 · 排序算法',
    category: '数据结构',
    title: '希尔排序 (Shell Sort)',
    summary: '通过动态缩小步长 gap 进行分组插入排序，让元素“大跨步”归位，突破 O(n²) 瓶颈。',
    readTime: '8 min',
    updatedAt: '2026-11-27',
    component: ShellSortNote,
  },
];
