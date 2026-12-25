import React, { useState } from 'react';
import { Button, PageHeader, Segmented } from '../components/ui.jsx';
import CalibrationPanel from '../components/modeling/CalibrationPanel.jsx';
import DiagnosisPanel from '../components/modeling/DiagnosisPanel.jsx';
import SimulatorPanel from '../components/modeling/SimulatorPanel.jsx';
import N1Panel from '../components/modeling/N1Panel.jsx';
import ModelCardPanel from '../components/modeling/ModelCardPanel.jsx';

const TABS = [
  { id: 'calibration', label: '校准闭环' },
  { id: 'diagnosis', label: '诊断 2.0' },
  { id: 'simulator', label: '提分模拟器' },
  { id: 'n1', label: 'N1 实验' },
  { id: 'card', label: '模型卡' },
];

export default function Modeling({
  questions,
  settings,
  subjects,
  n1,
  simulatorLogs,
  onUpdateModeling,
  onUpdateN1,
  onUpdateSimulatorLogs,
  onNavigate,
  onToast,
}) {
  const [tab, setTab] = useState('calibration');

  return (
    <div className="page modeling-page">
      <PageHeader
        eyebrow="数学建模 / 1.11 模型中心"
        title="会算、会标不确定、会被历史检验"
        description="复盘时自动积累校准数据（只存本机）：证据分级、复盘预测闭环、六指标诊断 2.0、带门槛的提分模拟器、N1 实验与模型卡。全部本机确定性计算，不上传新数据。"
        actions={(
          <>
            <Button variant="secondary" icon="chart" onClick={() => onNavigate?.('analysis')}>薄弱分析</Button>
            <Button variant="secondary" icon="target" onClick={() => setTab('card')}>模型卡</Button>
          </>
        )}
      />

      <div className="modeling-tabs">
        <Segmented options={TABS} value={tab} onChange={setTab} />
        <span className="modeling-tabs__note">模型情景不是承诺 · 未通过回测的结论只作参考</span>
      </div>

      {tab === 'calibration' && (
        <CalibrationPanel
          questions={questions}
          settings={settings}
          n1={n1}
          simulatorLogs={simulatorLogs}
          onNavigate={onNavigate}
          onOpenTab={setTab}
          onToast={onToast}
        />
      )}
      {tab === 'diagnosis' && (
        <DiagnosisPanel
          questions={questions}
          settings={settings}
          subjects={subjects}
          onUpdateModeling={onUpdateModeling}
          onNavigate={onNavigate}
        />
      )}
      {tab === 'simulator' && (
        <SimulatorPanel
          questions={questions}
          settings={settings}
          subjects={subjects}
          simulatorLogs={simulatorLogs}
          onUpdateModeling={onUpdateModeling}
          onUpdateSimulatorLogs={onUpdateSimulatorLogs}
          onToast={onToast}
          onOpenDiagnosis={() => setTab('diagnosis')}
        />
      )}
      {tab === 'n1' && <N1Panel n1={n1} onUpdateN1={onUpdateN1} onToast={onToast} />}
      {tab === 'card' && (
        <ModelCardPanel
          questions={questions}
          settings={settings}
          simulatorLogs={simulatorLogs}
          n1={n1}
          onToast={onToast}
        />
      )}
    </div>
  );
}
