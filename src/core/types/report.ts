import { SkillType } from './context';

/**
 * 乘区内部的一笔账目明细
 */
export interface ZoneRecord {
  source: string;       // 数值来源
  value: number | string; // 贡献的数值或百分比描述
}

/**
 * 单个乘区的完整透视分析
 */
export interface ZoneDetail {
  zoneName: string;     // 乘区中文名，如 "双暴期望乘区"
  finalMultiplier: number; // 该乘区最终参与相乘的系数（如 1.45）
  formulaStr: string;   // 该乘区的计算公式公示，如 "1 + 暴击率 * (暴击效果 - 1)"
  records: ZoneRecord[]; // 这一区由哪些装备或初始数值堆起来的明细
}

/**
 * 最终输出给前端的伤害透视报告
 */
export interface DamageReport {
  skillType: SkillType;        // 计算的技能类型标签
  finalExpectedDamage: number; // 最终伤害期望（总分）
  
  // 核心四大生存状态快照（方便前端做基础展示）
  summaryStats: {
    totalHP: number;
    totalDEF: number;
    totalATK: number;
  };

  // 属性转化历史记录（在此可 debug 看到“XX装备把 20000 生命转化为了 300 攻击力”）
  conversionLogs: {
    source: string;
    fromStat: string;
    addedValue: number;
  }[];

  // 各个乘区的独立解剖报告，前端可以直接拿这个数组循环渲染出 Debug 瀑布流
  zones: ZoneDetail[];
}