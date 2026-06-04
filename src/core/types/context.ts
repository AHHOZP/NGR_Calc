/**
 * 技能类型标签：区分不同的伤害来源
 */
export type SkillType = 'NORMAL' | 'SKILL' | 'CO_SKILL' | 'ULTIMATE'; // 普攻, 流技, 共流技, 绝技

/**
 * 带有来源标记的基础数值属性
 * 用于追踪每一项能力的具体出处（如装备、武器、Buff）
 */
export interface StatSource {
  source: string; // 来源名称，例如："无尽战刃-被动", "圣遗物羽毛"
  value: number;  // 加成数值
}

/**
 * 一般增伤乘区细分项（破势强度、英勇等）
 */
export interface GeneralZoneItem {
  name: string;   // 细分项名称，如 "破势强度"
  value: number;  // 增伤百分比（如 0.2 代表 +20%）
}

/**
 * 属性动态转换规则接口
 * 专门用来解决：生命/防御 -> 按照规则转换为攻击力的需求
 */
export interface ConversionRule {
  id: string;
  sourceName: string;                     // 触发转换的源头，例如 "太古神兵被动"
  fromStat: 'totalHP' | 'totalDEF';       // 从哪个属性转出来（总生命或总防御）
  targetStat: 'bonusATK';                 // 转换到哪个目标属性（目前主要是加成攻击力）
  rate: number;                           // 转化系数（例如 0.015 代表总生命的 1.5%）
  maxLimit?: number;                      // 转换上限（可选，防止数值无限堆叠爆表）
}

/**
 * 伤害计算核心上下文（前端传入的原始表单/状态数据面板）
 */
export interface CalcContext {
  // 当前触发计算的技能环境
  skillType: SkillType;
  skillScaling: number;                   // 技能倍率（面板百分比，如 2.5 代表 250%）

  // 生存属性
  baseHP: number;                         // 基础生命值
  bonusHP: StatSource[];                  // 加成生命值列表
  baseDEF: number;                        // 基础防御力
  bonusDEF: StatSource[];                 // 加成防御力列表
  allFlowResist: number;                  // 全流抗性

  // 伤害属性
  baseATK: number;                        // 基础攻击力
  bonusATK: StatSource[];                 // 加成攻击力列表
  critRate: number;                       // 暴击率（0.5 代表 50%）
  critDamage: number;                     // 暴击效果（2.0 代表 200%）
  
  flowSkillIntensity: number;             // 流技强度
  pursuitRate: number;                    // 追击率
  counterIntensity: number;               // 流相克制强度
  weaponIntensity: number;                // 武器强度
  allFlowIntensity: number;               // 全流强度

  // 动态乘区列表
  generalIntensity: GeneralZoneItem[];    // 一般乘区（破势、英勇等）
  independentMultipliers: StatSource[];   // 独立乘区（全部相乘）

  // 其他加成
  ultRecharge: number;                    // 绝技充能效率
  healingIntensity: number;               // 治愈强度
  breakEfficiency: number;                // 破势效率

  // 属性转化规则集
  conversionRules: ConversionRule[];      // 挂载的转换逻辑（如：护盾流生命转攻击）
}