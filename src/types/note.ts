import type { ComponentType } from 'react';

export type NoteCategory = '全部' | '数据结构与算法' | 'AI原理' | '计算机组成原理' | '操作系统';

export interface NoteMeta {
  id: string;
  chapter: string;
  category: Exclude<NoteCategory, '全部'>;
  title: string;
  summary: string;
  readTime: string;
  updatedAt: string;
  component: ComponentType;
}
