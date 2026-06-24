import type { CalcContext, SkillType, StatSource } from '../types/context';
import type { DamageReport, ZoneDetail, ZoneRecord } from '../types/report';
/**
 * 敌方目标防御配置接口（由于目前未知，设计为可配置传入，或由系统提供默认整合成的数值）
 */
export interface EnemyConfig {
  defense: number;        // 敌方防御力（默认可设 1000）
  defenseConstant: number;// 防御常数系数（默认可设 1000）
  ignoreDefRate: number;  // 自身无视防御比例（0.2 代表无视 20% 防御）
}

/**
 * 默认敌方属性（当不传时使用）
 */
const DEFAULT_ENEMY: EnemyConfig = {
  defense: 1000,
  defenseConstant: 1000,
  ignoreDefRate: 0
};

/**
 * 王者荣耀世界 - 核心伤害计算引擎
 */
export function calculateDamage(context: CalcContext, enemy: EnemyConfig = DEFAULT_ENEMY): DamageReport {
  // -------------------------------------------------------------------------
  // 1. 属性转换阶段 (Pre-process: 生命/防御 -> 攻击力)
  // -------------------------------------------------------------------------
  // 先计算出未加成前的初始总生命和总防御，用于触发转换规则
  const initialTotalHP = context.baseHP + context.bonusHP.reduce((sum, item) => sum + item.value, 0);
  const initialTotalDEF = context.baseDEF + context.bonusDEF.reduce((sum, item) => sum + item.value, 0);

  // 克隆一份动态加成攻击力列表，防止污染原始数据
  const runtimeBonusATK = [...context.bonusATK];
  const conversionLogs: { source: string; fromStat: string; addedValue: number }[] = [];

  context.conversionRules.forEach(rule => {
    let baseValue = 0;
    if (rule.fromStat === 'totalHP') baseValue = initialTotalHP;
    if (rule.fromStat === 'totalDEF') baseValue = initialTotalDEF;

    let added = baseValue * rule.rate;
    if (rule.maxLimit && added > rule.maxLimit) {
      added = rule.maxLimit;
    }

    if (added > 0) {
      runtimeBonusATK.push({ source: rule.sourceName, value: added });
      conversionLogs.push({
        source: rule.sourceName,
        fromStat: rule.fromStat === 'totalHP' ? '总生命值' : '总防御力',
        addedValue: Number(added.toFixed(2))
      });
    }
  });

  // -------------------------------------------------------------------------
  // 2. 基础面板属性终值计算
  // -------------------------------------------------------------------------
  const totalHP = context.baseHP + context.bonusHP.reduce((sum, item) => sum + item.value, 0);
  const totalDEF = context.baseDEF + context.bonusDEF.reduce((sum, item) => sum + item.value, 0);
  const totalATK = context.baseATK + runtimeBonusATK.reduce((sum, item) => sum + item.value, 0);

  // 收集各个乘区的报告
  const zones: ZoneDetail[] = [];

  // -------------------------------------------------------------------------
  // 3. 独立静态乘区计算 (Deterministic Zones)
  // -------------------------------------------------------------------------
  
  // A. 攻击力乘区
  const atkRecords: ZoneRecord[] = [{ source: '基础攻击力', value: context.baseATK }];
  runtimeBonusATK.forEach(item => atkRecords.push({ source: item.source, value: `+${item.value}` }));
  zones.push({
    zoneName: '攻击力乘区',
    finalMultiplier: totalATK,
    formulaStr: '基础攻击力 + 各项攻击力加成之和',
    records: atkRecords
  });

  // B. 技能倍率乘区
  zones.push({
    zoneName: '技能倍率乘区',
    finalMultiplier: context.skillScaling,
    formulaStr: '技能配置面板百分比',
    records: [{ source: `技能类型 [${context.skillType}] 基础倍率`, value: `${(context.skillScaling * 100).toFixed(1)}%` }]
  });

  // C. 一般增伤乘区 (破势、英勇等)
  let generalMultiplier = 1;
  const generalRecords: ZoneRecord[] = [];
  context.generalIntensity.forEach(item => {
    generalMultiplier += item.value;
    generalRecords.push({ source: item.name, value: `+${(item.value * 100).toFixed(1)}%` });
  });
  zones.push({
    zoneName: '一般增伤乘区',
    finalMultiplier: generalMultiplier,
    formulaStr: '1 + 各项增伤之和',
    records: generalRecords.length ? generalRecords : [{ source: '无常规增伤加成', value: '1.0' }]
  });

  // D. 流强度与其余常规乘区
  const flowZoneMultiplier = (1 + context.allFlowIntensity) * (1 + context.counterIntensity) * (1 + context.weaponIntensity);
  zones.push({
    zoneName: '流派与克制乘区',
    finalMultiplier: flowZoneMultiplier,
    formulaStr: '(1 + 全流强度) * (1 + 流相克制强度) * (1 + 武器强度)',
    records: [
      { source: '全流强度', value: `+${(context.allFlowIntensity * 100).toFixed(1)}%` },
      { source: '流相克制强度', value: `+${(context.counterIntensity * 100).toFixed(1)}%` },
      { source: '武器强度', value: `+${(context.weaponIntensity * 100).toFixed(1)}%` }
    ]
  });

  // E. 防御减伤乘区 (预留减防/穿防)
  // 自身无视防御系数与敌方配置结合
  const finalIgnoreRate = Math.min(1, Math.max(0, enemy.ignoreDefRate)); 
  const effectiveEnemyDEF = enemy.defense * (1 - finalIgnoreRate);
  const defenseReduction = effectiveEnemyDEF / (effectiveEnemyDEF + enemy.defenseConstant);
  const defenseMultiplier = 1 - defenseReduction; // 实际受到的伤害比例
  
  zones.push({
    zoneName: '防御抗性乘区',
    finalMultiplier: defenseMultiplier,
    formulaStr: '1 - (有效防御 / (有效防御 + 防御常数))',
    records: [
      { source: '敌方原始防御力', value: enemy.defense },
      { source: '自身无视防御比例', value: `${(finalIgnoreRate * 100).toFixed(1)}%` },
      { source: '有效防御力', value: effectiveEnemyDEF.toFixed(1) },
      { source: '防御减伤率', value: `${(defenseReduction * 100).toFixed(2)}%` }
    ]
  });

  // F. 独立增伤乘区 (全部相乘)
  let independentMultiplier = 1;
  const independentRecords: ZoneRecord[] = [];
  context.independentMultipliers.forEach(item => {
    independentMultiplier *= item.value;
    independentRecords.push({ source: item.source, value: `*${item.value}` });
  });
  zones.push({
    zoneName: '独立增伤乘区',
    finalMultiplier: independentMultiplier,
    formulaStr: '各独立增伤项连续相乘',
    records: independentRecords.length ? independentRecords : [{ source: '无独立增伤', value: '1.0' }]
  });

  // 基础确定性伤害（未计算双暴和追击/流技波动的伤害底数）
  const deterministicBaseDamage = totalATK * context.skillScaling * generalMultiplier * flowZoneMultiplier * defenseMultiplier * independentMultiplier;

  // -------------------------------------------------------------------------
  // 4. 概率随机乘区与统计学建模 (随机变量 X_crit 和 X_conditional)
  // -------------------------------------------------------------------------
  
  // --- 随机变量 1: 双暴 (X_crit) ---
  const p_crit = Math.min(1, Math.max(0, context.critRate)); // 限制在 0~1
  const m_crit = context.critDamage; // 暴击时的伤害倍率 (例如 2.0 代表 200%)
  
  // 期望 E[X_crit] = p * m + (1 - p) * 1
  const E_X_crit = p_crit * m_crit + (1 - p_crit);
  // 二阶矩 E[X_crit^2] = p * m^2 + (1 - p) * 1
  const E_X_crit_sq = p_crit * (m_crit ** 2) + (1 - p_crit);
  // 方差 Var(X_crit) = E[X_crit^2] - (E[X_crit])^2
  const Var_X_crit = E_X_crit_sq - (E_X_crit ** 2);

  zones.push({
    zoneName: '双暴期望乘区',
    finalMultiplier: E_X_crit,
    formulaStr: '1 + 暴击率 * (暴击效果 - 1)',
    records: [
      { source: '有效暴击率', value: `${(p_crit * 100).toFixed(1)}%` },
      { source: '暴击效果', value: `${(m_crit * 100).toFixed(1)}%` }
    ]
  });

  // --- 随机变量 2: 追击与流技条件判定 (X_cond) ---
  let E_X_cond = 1;
  let Var_X_cond = 0;
  const condRecords: ZoneRecord[] = [];
  let condFormula = '未触发特殊判定';

  if (context.skillType === 'NORMAL') {
    // 普通攻击：触发追击率判定，不享受流技强度
    const p_pursuit = Math.min(1, Math.max(0, context.pursuitRate));
    // 假设追击触发时带来额外一击（总伤害变为2倍），若有具体倍率后续可改
    const m_pursuit = 2.0; 

    E_X_cond = 1 + p_pursuit;
    Var_X_cond = p_pursuit * (1 - p_pursuit);

    condFormula = '1 + 追击率';
    condRecords.push({ source: '技能标签类型', value: '普通攻击 (NORMAL)' });
    condRecords.push({ source: '有效追击率', value: `${(p_pursuit * 100).toFixed(1)}%` });
  } else if (context.skillType === 'SKILL' || context.skillType === 'CO_SKILL') {
    // 流技/共流技：百分百享受流技强度加成，不触发普通追击
    const skillIntensityMultiplier = 1 + context.flowSkillIntensity;
    
    E_X_cond = skillIntensityMultiplier;
    Var_X_cond = 0; // 确定性加成，无概率波动

    condFormula = '1 + 流技强度 [追击率不生效]';
    condRecords.push({ source: '技能标签类型', value: '流技伤害 (SKILL/CO_SKILL)' });
    condRecords.push({ source: '流技强度加成', value: `+${(context.flowSkillIntensity * 100).toFixed(1)}%` });
  } else {
    // 绝技 (ULTIMATE) 或其他：两者均不享受
    E_X_cond = 1;
    Var_X_cond = 0;
    condFormula = '常规伤害 [不触发追击与流技加成]';
    condRecords.push({ source: '技能标签类型', value: '绝技伤害 (ULTIMATE)' });
  }

  zones.push({
    zoneName: '追击与流技特定乘区',
    finalMultiplier: E_X_cond,
    formulaStr: condFormula,
    records: condRecords
  });

  // -------------------------------------------------------------------------
  // 5. 最终期望与方差/置信区间合成 (Synthesis)
  // -------------------------------------------------------------------------
  // 最终总伤害期望
  const finalExpectedDamage = deterministicBaseDamage * E_X_crit * E_X_cond;

  // 依赖独立随机变量相乘的方差公式：
  // Var(A * B) = E[A^2]*E[B^2] - (E[A])^2*(E[B])^2
  // 总伤害 Y = Base * X_crit * X_cond
  const E_Y_sq = (deterministicBaseDamage ** 2) * E_X_crit_sq * (Var_X_cond + (E_X_cond ** 2));
  const totalVariance = E_Y_sq - (finalExpectedDamage ** 2);
  const standardDeviation = Math.sqrt(totalVariance); // 标准差 sigma

  // 📌 核心校准：精准计算单次伤害可能发生的真实物理绝对边界
  let condMinFactor = 1;
  let condMaxFactor = 1;
  if (context.skillType === 'NORMAL') {
    condMinFactor = 1; // 绝对不追击
    condMaxFactor = 2; // 绝对追击 (1 + 1倍额外伤害)
  } else if (context.skillType === 'SKILL' || context.skillType === 'CO_SKILL') {
    condMinFactor = 1 + context.flowSkillIntensity;
    condMaxFactor = 1 + context.flowSkillIntensity;
  }

  const absoluteMin = deterministicBaseDamage * 1 * condMinFactor; // 1代表不暴击保底
  const absoluteMax = deterministicBaseDamage * context.critDamage * condMaxFactor; // 极限极限爆点

  // 📌 核心校准：99.7% 区间严禁穿透物理保底和极限
  const min3Sigma = Math.max(absoluteMin, finalExpectedDamage - 3 * standardDeviation);
  const max3Sigma = Math.min(absoluteMax, finalExpectedDamage + 3 * standardDeviation);

  // 📌 核心指标统一：伤害波动率（变异系数 CV = 标准差 / 期望）
const waveRate = finalExpectedDamage > 0 ? (standardDeviation / finalExpectedDamage) * 100 : 0;

  return {
    skillType: context.skillType,
    finalExpectedDamage: Number(finalExpectedDamage.toFixed(0)),
    summaryStats: {
      totalHP: Number(totalHP.toFixed(0)),
      totalDEF: Number(totalDEF.toFixed(0)),
      totalATK: Number(totalATK.toFixed(0))
    },
    conversionLogs,
    zones,
    // ✨ 将所有高阶统计数据整合输出至专用对象字段中
    stats3Sigma: {
      variance: Number(totalVariance.toFixed(0)),
      standardDeviation: Number(standardDeviation.toFixed(1)),
      min3Sigma: Number(min3Sigma.toFixed(0)),
      max3Sigma: Number(max3Sigma.toFixed(0)),
      range: Number((max3Sigma - min3Sigma).toFixed(0)),
      absoluteMin: Number(absoluteMin.toFixed(0)),
      absoluteMax: Number(absoluteMax.toFixed(0)),
      waveRate: Number(waveRate.toFixed(1))
    }
  };
}