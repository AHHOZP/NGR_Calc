<template>
  <view class="container">
    <header class="app-header">
      <view class="header-top-row">
        <view class="app-title">王者荣耀世界伤害计算器</view>
        <view class="mode-toggle-area">
          <text :class="['toggle-lbl', currentMode === 'normal' ? 'active' : '']">普通</text>
          <switch :checked="currentMode === 'pro'" @change="onModeToggle" color="#007aff" style="transform:scale(0.8)"/>
          <text :class="['toggle-lbl', currentMode === 'pro' ? 'active' : '']">专业</text>
        </view>
      </view>
      
      <view class="resonance-section">
        <view class="section-title-inline">共鸣选择</view>
        <scroll-view class="res-scroll" scroll-x>
          <view 
            v-for="res in resonanceList" 
            :key="res.id" 
            :class="['res-item-card', selectedResonanceId === res.id ? 'selected' : '']"
            @tap="selectResonance(res.id)"
          >
            <view class="res-avatar">icon</view>
            <text class="res-name">{{ res.name }}</text>
          </view>
        </scroll-view>
      </view>
    </header>

    <view class="panel comparison-panel" v-if="activeReports.length > 0">
      <view class="panel-title">🎯 方案伤害边界与 99.7% 可信高频区间同轴对比表</view>
      <view class="chart-container">
        <view class="axis-labels">
          <text>全局物理下限: {{ globalScale.min.toFixed(0) }}</text>
          <text>全局物理上限: {{ globalScale.max.toFixed(0) }}</text>
        </view>
        
        <view v-for="(item, idx) in activeReports" :key="idx" class="chart-row">
          <view class="plan-info">
            <text class="p-idx-tag" :style="{ backgroundColor: planColors[idx] || '#666' }">
              {{ currentMode === 'normal' ? '方案 ' + (idx + 1) : '沙盒自定' }}
            </text>
            <text class="p-title">{{ item.name }}</text>
          </view>
          
          <view class="bar-track">
            <view class="axis-guide-line"></view>
            
            <view 
              class="abs-range-bar"
              :style="{ 
                left: getPercent(item.absoluteMin, globalScale.min, globalScale.max) + '%', 
                width: getPercent(item.absoluteMax - item.absoluteMin, 0, globalScale.max - globalScale.min) + '%' 
              }"
            ></view>
            
            <view 
              class="range-bar" 
              :style="{ 
                left: getPercent(item.min, globalScale.min, globalScale.max) + '%', 
                width: getPercent(item.max - item.min, 0, globalScale.max - globalScale.min) + '%' 
              }"
            ></view>
            
            <view class="center-dot" :style="{ left: getPercent(item.expected, globalScale.min, globalScale.max) + '%' }"></view>
          </view>
          
          <view class="bar-data-grid">
            <text class="grid-cell orange">🎯 期望伤害: {{ item.expected }}</text>
            <text class="grid-cell">🛡️ 物理保底: {{ item.absoluteMin }}</text>
            <text class="grid-cell">💥 极限爆点: {{ item.absoluteMax }}</text>
            <text class="grid-cell blue">🟢 99.7%区间下限: {{ item.min }}</text>
            <text class="grid-cell blue">🟢 99.7%区间上限: {{ item.max }}</text>
            <text class="grid-cell purple">⚡ 伤害波动率: {{ item.waveRate }}%</text>
          </view>
        </view>
      </view>
    </view>

    <view v-if="currentMode === 'normal'" class="mode-body">
      <view v-for="(plan, pIdx) in activeReports" :key="pIdx" class="panel formula-plan-card">
        <view class="card-head">
          <text class="plan-badge" :style="{ backgroundColor: planColors[pIdx] }">最优方案 {{ pIdx + 1 }}</text>
          <text class="plan-title-text">{{ plan.name }}</text>
        </view>
        <view class="plan-desc-text">{{ plan.description }}</view>

        <scroll-view class="horizontal-formula-scroll" scroll-x>
          <view class="formula-flex-row">
            <template v-for="(zone, zIdx) in plan.report.zones" :key="zIdx">
              <view class="factor-block" @tap="showSourceModal(zone)">
                <text class="factor-lbl">{{ getShortZoneName(zone.zoneName) }}</text>
                <view class="factor-val-box">
                  <text class="factor-num">{{ zone.finalMultiplier.toFixed(1) }}</text>
                </view>
              </view>
              <text v-if="zIdx < plan.report.zones.length - 1" class="math-op">×</text>
            </template>
            <text class="math-op">=</text>
            <view class="factor-block result-block">
              <text class="factor-lbl">最终期望</text>
              <view class="factor-val-box">
                <text class="factor-num">{{ plan.report.finalExpectedDamage }}</text>
              </view>
            </view>
          </view>
        </scroll-view>
        <view class="click-tip">💡 提示：点击各因子方块可弹窗追溯属性加成来源</view>
      </view>
    </view>

    <view v-else class="mode-body">
      <view class="panel pro-config-panel">
        <view class="panel-title">🛠️ 装备与铭文自定义配置 (专业端)</view>
        
        <view class="env-row">
          <text class="label">伤害倾向：</text>
          <radio-group @change="onProSkillTagChange" class="radio-flex">
            <label class="r-lbl"><radio value="NORMAL" :checked="proContext.skillType === 'NORMAL'" />普攻倾向</label>
            <label class="r-lbl"><radio value="SKILL" :checked="proContext.skillType === 'SKILL'" />流技倾向</label>
          </radio-group>
        </view>

        <view class="slots-section">
          <text class="sub-lbl">装备部位 (5格 slots)</text>
          <view class="slots-row">
            <view v-for="i in 5" :key="i" class="box-slot">部位 {{ i }}</view>
          </view>
        </view>

        <view class="slots-section">
          <text class="sub-lbl">铭文矩阵 (红/蓝/绿各6孔)</text>
          <view class="matrix-row red"><view v-for="i in 6" :key="i" class="dot-slot">红</view></view>
          <view class="matrix-row blue"><view v-for="i in 6" :key="i" class="dot-slot">蓝</view></view>
          <view class="matrix-row green"><view v-for="i in 6" :key="i" class="dot-slot">绿</view></view>
        </view>

        <button class="action-btn" @tap="executeProSearch">🔍 约束暴力搜索最优解</button>
      </view>

      <view class="panel timeline-panel">
        <view class="panel-title collapsible-head" @tap="isTimelineOpen = !isTimelineOpen">
          <text>⏱️ 进阶动作排轴系统 ({{ isTimelineOpen ? '点击折叠' : '点击展开' }})</text>
          <text>{{ isTimelineOpen ? '▲' : '▼' }}</text>
        </view>
        
        <view v-if="isTimelineOpen" class="timeline-container">
          <view class="pool-box">
            <text class="tip">点击动作排入动作链：</text>
            <view class="btn-group">
              <button size="mini" @tap="addStep('NORMAL')">普攻</button>
              <button size="mini" @tap="addStep('SKILL')">流技</button>
              <button size="mini" @tap="addStep('CO_SKILL')">共流技</button>
              <button size="mini" @tap="addStep('ULTIMATE')">绝技</button>
            </view>
          </view>
          <scroll-view class="axis-scroll" scroll-x>
            <view v-for="(step, sIdx) in proTimeline" :key="sIdx" class="axis-node">
              <text class="node-num">#{{ sIdx + 1 }}</text>
              <text class="node-tag">{{ step }}</text>
              <text class="node-del" @tap="removeStep(sIdx)">×</text>
            </view>
            <view v-if="proTimeline.length === 0" class="empty-text">轴线暂无动作，请上方添加</view>
          </scroll-view>
        </view>
      </view>

      <view v-if="activeReports.length > 0" class="panel pro-report-card">
        <view class="panel-title-row">
          <text class="pro-report-badge">实时运算核心公式链</text>
          <text class="pro-report-hint">沙盒配置实时刷新，点击各方块溯源底层细节</text>
        </view>

        <scroll-view class="horizontal-formula-scroll margin-v" scroll-x>
          <view class="formula-flex-row">
            <template v-for="(zone, zIdx) in activeReports[0].report.zones" :key="'pro-formula-'+zIdx">
              <view class="factor-block" @tap="showSourceModal(zone)">
                <text class="factor-lbl">{{ getShortZoneName(zone.zoneName) }}</text>
                <view class="factor-val-box">
                  <text class="factor-num">{{ zone.finalMultiplier.toFixed(1) }}</text>
                </view>
              </view>
              <text v-if="zIdx < activeReports[0].report.zones.length - 1" class="math-op">×</text>
            </template>
            <text class="math-op">=</text>
            <view class="factor-block result-block">
              <text class="factor-lbl">实时期望</text>
              <view class="factor-val-box">
                <text class="factor-num">{{ activeReports[0].report.finalExpectedDamage }}</text>
              </view>
            </view>
          </view>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, reactive, computed } from 'vue';
import { calculateDamage } from "@/core/formulas/damageCalculator";
import type { CalcContext, SkillType } from "@/core/types/context";
import type { DamageReport, ZoneDetail } from "@/core/types/report";

const currentMode = ref<'normal' | 'pro'>('normal');
const selectedResonanceId = ref<string>('res_01');
const isTimelineOpen = ref<boolean>(false);
const proTimeline = ref<SkillType[]>([]);
const planColors = ['#34c759', '#ff9500', '#007aff'];

const resonanceList = ref([
  { id: 'res_01', name: '破空之刃' },
  { id: 'res_02', name: '守御之盾' },
  { id: 'res_03', name: '流火法杖' }
]);

const mockPresetsDatabase: Record<string, any[]> = {
  'res_01': [
    {
      name: '极限双暴流 (方案 1)',
      description: '大数值高爆上限流派。牺牲基础攻击，拉满无尽与双暴面板，上限极高但有波动。',
      context: {
        skillType: 'NORMAL', skillScaling: 1.5, baseHP: 4000, bonusHP: [], baseDEF: 300, bonusDEF: [], allFlowResist: 0,
        baseATK: 500, bonusATK: [{ source: '破空长剑', value: 120 }], critRate: 0.75, critDamage: 2.1,
        flowSkillIntensity: 0.1, pursuitRate: 0.4, counterIntensity: 0.1, weaponIntensity: 0.1, allFlowIntensity: 0.2,
        generalIntensity: [{ name: '破势强度', value: 0.2 }], independentMultipliers: [], ultRecharge: 1, healingIntensity: 0, breakEfficiency: 1, conversionRules: []
      }
    },
    {
      name: '不灭流技增伤流 (方案 2)',
      description: '高频流技脱手流。舍弃普攻暴击，全身配装和铭文洗流技强度与一般常规增伤。',
      context: {
        skillType: 'SKILL', skillScaling: 2.8, baseHP: 4500, bonusHP: [], baseDEF: 320, bonusDEF: [], allFlowResist: 0,
        baseATK: 520, bonusATK: [{ source: '苍穹法刃', value: 240 }], critRate: 0.15, critDamage: 1.5,
        flowSkillIntensity: 0.65, pursuitRate: 0, counterIntensity: 0.1, weaponIntensity: 0.2, allFlowIntensity: 0.35,
        generalIntensity: [{ name: '英勇强度', value: 0.3 }], independentMultipliers: [], ultRecharge: 1.2, healingIntensity: 0, breakEfficiency: 1, conversionRules: []
      }
    }
  ],
  'res_02': [
    {
      name: '防御磐石反击流 (方案 1)',
      description: '依靠生命值与防御力通过特定规则 100% 映射转化为攻击力的稳定流派。',
      context: {
        skillType: 'NORMAL', skillScaling: 1.2, baseHP: 6000, bonusHP: [{ source: '霸者重装', value: 1200 }], baseDEF: 450, bonusDEF: [{ source: '反伤刺甲', value: 150 }], allFlowResist: 0,
        baseATK: 400, bonusATK: [], critRate: 0.3, critDamage: 1.6, flowSkillIntensity: 0, pursuitRate: 0.2, counterIntensity: 0, weaponIntensity: 0.05, allFlowIntensity: 0.1,
        generalIntensity: [{ name: '不屈意念', value: 0.15 }], independentMultipliers: [], ultRecharge: 1, healingIntensity: 0, breakEfficiency: 1,
        conversionRules: [{ id: 'conv_1', sourceName: '磐石天赋转化', fromStat: 'totalHP', targetStat: 'bonusATK', rate: 0.04 }]
      }
    }
  ]
};

const proContext = reactive<CalcContext>({
  skillType: 'NORMAL', skillScaling: 1.8, baseHP: 4200, bonusHP: [{ source: '词条生命', value: 300 }], baseDEF: 320, bonusDEF: [], allFlowResist: 0,
  baseATK: 540, bonusATK: [{ source: '强化长剑', value: 150 }], critRate: 0.55, critDamage: 1.9,
  flowSkillIntensity: 0.25, pursuitRate: 0.35, counterIntensity: 0, weaponIntensity: 0.12, allFlowIntensity: 0.18,
  generalIntensity: [{ name: '破势加成', value: 0.15 }], independentMultipliers: [], ultRecharge: 1.0, healingIntensity: 0, breakEfficiency: 1.0, conversionRules: []
});

// 计算映射整合管线
const activeReports = computed(() => {
  if (currentMode.value === 'normal') {
    const presets = mockPresetsDatabase[selectedResonanceId.value] || [];
    return presets.map(p => {
      const report = calculateDamage(p.context);
      return {
        name: p.name,
        description: p.description,
        expected: report.finalExpectedDamage,
        absoluteMin: report.stats3Sigma.absoluteMin,
        absoluteMax: report.stats3Sigma.absoluteMax,
        min: report.stats3Sigma.min3Sigma,
        max: report.stats3Sigma.max3Sigma,
        waveRate: report.stats3Sigma.waveRate,
        range: report.stats3Sigma.range,
        report: report
      };
    });
  } else {
    const report = calculateDamage(proContext);
    return [{
      name: '当前沙盒自定参数方案',
      description: '正在监听配置区，实时渲染全量公式。',
      expected: report.finalExpectedDamage,
      absoluteMin: report.stats3Sigma.absoluteMin,
      absoluteMax: report.stats3Sigma.absoluteMax,
      min: report.stats3Sigma.min3Sigma,
      max: report.stats3Sigma.max3Sigma,
      waveRate: report.stats3Sigma.waveRate,
      range: report.stats3Sigma.range,
      report: report
    }];
  }
});

// 📌 比例尺起点为物理绝对保底的最小值，终点为极限爆点的最大值
const globalScale = computed(() => {
  if (activeReports.value.length === 0) return { min: 0, max: 100 };
  const allAbsMin = activeReports.value.map(r => r.absoluteMin);
  const allAbsMax = activeReports.value.map(r => r.absoluteMax);
  return {
    min: Math.min(...allAbsMin) * 0.95,
    max: Math.max(...allAbsMax) * 1.05
  };
});

function onModeToggle(e: any) {
  currentMode.value = e.detail.value ? 'pro' : 'normal';
}

function selectResonance(id: string) {
  selectedResonanceId.value = id;
}

function onProSkillTagChange(e: any) {
  proContext.skillType = e.detail.value as SkillType;
}

function executeProSearch() {
  uni.showLoading({ title: '进行约束极值搜索' });
  setTimeout(() => uni.hideLoading(), 400);
}

function addStep(type: SkillType) {
  proTimeline.value.push(type);
}

function removeStep(idx: number) {
  proTimeline.value.splice(idx, 1);
}

function getPercent(val: number, min: number, max: number): number {
  if (max === min) return 0;
  return ((val - min) / (max - min)) * 100;
}

function getShortZoneName(fullName: string): string {
  if (fullName.includes('攻击力')) return '攻击力';
  if (fullName.includes('技能倍率')) return '技能倍率';
  if (fullName.includes('一般增伤')) return '一般增伤';
  if (fullName.includes('流派与克制')) return '流派/克制';
  if (fullName.includes('防御抗性')) return '防御抗性';
  if (fullName.includes('独立增伤')) return '独立增伤';
  if (fullName.includes('双暴期望')) return '双暴期望';
  if (fullName.includes('追击与流技')) return '追击/特定';
  return fullName;
}

function showSourceModal(zone: ZoneDetail) {
  const contentStr = zone.records.map(r => `${r.source}: ${r.value}`).join('\n');
  uni.showModal({
    title: `[${zone.zoneName}] 来源透视`,
    content: contentStr,
    showCancel: false,
    confirmText: '我知道了'
  });
}
</script>

<style scoped lang="scss">
.container { padding: 16px; background-color: #f4f6fa; min-height: 100vh; box-sizing: border-box; }

.app-header { background: #fff; padding: 16px; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.03); margin-bottom: 16px; }
.header-top-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
.app-title { font-size: 18px; font-weight: bold; color: #1c1c1e; }
.mode-toggle-area {
  display: flex; align-items: center; gap: 6px;
  .toggle-lbl { font-size: 13px; color: #8e8e93; &.active { color: #007aff; font-weight: bold; } }
}

.section-title-inline { font-size: 14px; font-weight: bold; color: #666; margin-bottom: 8px; }
.res-scroll { white-space: nowrap; width: 100%; }
.res-item-card {
  display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; margin-right: 10px; background: #f2f2f7; border-radius: 30px;
  &.selected { background: #e1f0ff; border: 1px solid #007aff; .res-name { color: #007aff; font-weight: bold; } }
}
.res-avatar { width: 24px; height: 24px; background: #b0b0b8; border-radius: 50%; font-size: 9px; color: #fff; text-align: center; line-height: 24px; }
.res-name { font-size: 13px; color: #3a3a3c; }

.panel {
  background: #fff; padding: 16px; border-radius: 12px; margin-bottom: 16px; box-shadow: 0 4px 12px rgba(0,0,0,0.03);
  .panel-title { font-size: 15px; font-weight: bold; color: #1c1c1e; margin-bottom: 12px; }
}

.chart-container { background: #fafafa; padding: 12px; border-radius: 8px; }
.axis-labels { display: flex; justify-content: space-between; font-size: 11px; color: #8e8e93; margin-bottom: 10px; border-bottom: 1px dashed #e5e5ea; padding-bottom: 4px; }
.chart-row { margin-bottom: 20px; &:last-child { margin-bottom: 0; } }
.plan-info {
  display: flex; align-items: center; gap: 6px; margin-bottom: 4px;
  .p-idx-tag { font-size: 10px; color: #fff; padding: 1px 5px; border-radius: 4px; font-weight: bold; }
  .p-title { font-size: 12px; font-weight: bold; color: #3a3a3c; }
}

/* 🚀 升级后的嵌套轨道条形图 */
.bar-track {
  height: 20px; background: #f2f2f7; border-radius: 10px; position: relative; margin: 10px 0;
  .axis-guide-line { position: absolute; width: 100%; height: 1px; background: #e5e5ea; top: 10px; }
  
  /* 1层：浅灰色代表整个可发生的物理绝对边界 */
  .abs-range-bar {
    position: absolute; height: 14px; background: #e5e5ea; top: 3px; border-radius: 7px;
    border: 1px solid #c7c7cc; box-sizing: border-box;
  }
  
  /* 2层：绿色代表 99.7% 掉落的高频置信区间 */
  .range-bar { 
    position: absolute; height: 8px; background: #34c759; top: 6px; border-radius: 4px; 
    opacity: 0.9; display: flex; align-items: center; 
  }
  
  /* 3层：期望伤害中心红点 */
  .center-dot { 
    position: absolute; width: 10px; height: 10px; background: #ff3b30; border-radius: 50%; 
    top: 5px; transform: translateX(-5px); box-shadow: 0 0 5px rgba(255,59,48,0.6); 
  }
}

/* 升级后的高清晰度数据指标网格 */
.bar-data-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px; background: #fff; padding: 10px; border-radius: 8px;
  border: 1px solid #e5e5ea; margin-top: 8px;
  .grid-cell {
    font-size: 11px; color: #3a3a3c;
    &.orange { color: #ff9500; font-weight: bold; }
    &.blue { color: #007aff; font-weight: bold; }
    &.purple { color: #af52de; font-weight: bold; }
  }
}

.formula-plan-card { border-left: 4px solid #34c759; .card-head { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; } .plan-badge { font-size: 11px; color: #fff; padding: 2px 6px; border-radius: 4px; font-weight: bold; } .plan-title-text { font-size: 14px; font-weight: bold; color: #1c1c1e; } .plan-desc-text { font-size: 12px; color: #8e8e93; margin-bottom: 12px; line-height: 1.4; } }
.horizontal-formula-scroll { width: 100%; background: #f8f9fa; padding: 10px; border-radius: 8px; box-sizing: border-box; }
.margin-v { margin: 12px 0; }
.formula-flex-row { display: flex; align-items: center; gap: 8px; width: max-content; padding-right: 10px; }
.factor-block {
  display: flex; flex-direction: column; align-items: center; background: #fff; border: 1px solid #e5e5ea; border-radius: 6px; min-width: 65px; padding: 6px; box-shadow: 0 2px 6px rgba(0,0,0,0.02);
  &:active { background: #e1f0ff; }
  .factor-lbl { font-size: 10px; color: #8e8e93; margin-bottom: 4px; text-align: center; }
  .factor-val-box { background: #f2f2f7; width: 100%; text-align: center; border-radius: 4px; padding: 2px 0; }
  .factor-num { font-size: 12px; font-weight: bold; color: #1c1c1e; }
  &.result-block { border: 1px solid #ff9500; background: #fff9f0; .factor-lbl { color: #ff9500; font-weight: bold; } .factor-val-box { background: #ff9500; } .factor-num { color: #fff; } }
}
.math-op { font-size: 16px; font-weight: bold; color: #8e8e93; padding: 0 2px; }
.click-tip { font-size: 11px; color: #007aff; margin-top: 8px; text-align: right; }

.env-row { display: flex; align-items: center; margin-bottom: 12px; font-size: 14px; }
.radio-flex { display: flex; gap: 16px; }
.r-lbl { display: flex; align-items: center; gap: 4px; }
.slots-section { margin-top: 14px; .sub-lbl { font-size: 13px; color: #666; display: block; margin-bottom: 6px; } }
.slots-row { display: flex; gap: 6px; }
.box-slot { flex: 1; height: 36px; background: #f2f2f7; text-align: center; line-height: 36px; font-size: 11px; color: #8e8e93; border-radius: 6px; }
.matrix-row {
  display: flex; gap: 4px; margin-bottom: 6px;
  .dot-slot { width: 26px; height: 26px; border-radius: 50%; font-size: 10px; color: #fff; text-align: center; line-height: 26px; }
  &.red .dot-slot { background: #ff3b30; } &.blue .dot-slot { background: #007aff; } &.green .dot-slot { background: #34c759; }
}
.action-btn { background: #ff9500; color: #fff; margin-top: 14px; font-size: 14px; font-weight: bold; border-radius: 8px; }

.collapsible-head { display: flex; justify-content: space-between; cursor: pointer; }
.pool-box { background: #f2f2f7; padding: 8px; border-radius: 6px; margin-bottom: 8px; .btn-group { display: flex; gap: 6px; margin-top: 6px; } }
.axis-scroll { white-space: nowrap; background: #f2f2f7; padding: 8px; border-radius: 6px; min-height: 40px; }
.axis-node {
  display: inline-flex; align-items: center; background: #fff; border: 1px solid #d1d1d6; padding: 4px 8px; border-radius: 4px; margin-right: 6px; font-size: 12px;
  .node-num { color: #007aff; font-weight: bold; margin-right: 4px; } .node-del { color: #ff3b30; margin-left: 6px; font-weight: bold; }
}
.empty-text { line-height: 40px; text-align: center; font-size: 12px; color: #c7c7cc; }

.pro-report-card { border-top: 4px solid #007aff; margin-top: 20px; background: #fff; }
.panel-title-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; .pro-report-badge { font-size: 15px; font-weight: bold; color: #007aff; } .pro-report-hint { font-size: 11px; color: #8e8e93; } }
</style>