import React from 'react';
import type { SSEStageEvent, SearchPhase } from '../types';

const STAGES = [
  { key: 'search', label: '搜索', icon: '🔍' },
  { key: 'filter', label: 'AI 初筛', icon: '🤖' },
  { key: 'deepread', label: '深度分析', icon: '📖' },
  { key: 'report', label: '生成报告', icon: '📝' },
];

interface Props {
  phase: SearchPhase;
  stage: SSEStageEvent | null;
  error: string | null;
  onCancel: () => void;
}

export default function ProgressPanel({ phase, stage, error, onCancel }: Props) {
  const currentStageIndex = STAGES.findIndex((s) => s.key === stage?.stage);

  return (
    <div className="progress-section">
      <h2>正在分析...</h2>

      <div className="progress-bar-wrapper">
        <div className="progress-bar">
          <div
            className="progress-fill"
            style={{ width: `${(stage?.progress || 0) * 100}%` }}
          />
        </div>
        <span className="progress-text">{Math.round((stage?.progress || 0) * 100)}%</span>
      </div>

      <div className="stage-indicators">
        {STAGES.map((s, i) => {
          let status: 'done' | 'active' | 'pending' = 'pending';
          if (i < currentStageIndex) status = 'done';
          else if (i === currentStageIndex) status = 'active';
          return (
            <div key={s.key} className={`stage-item ${status}`}>
              <div className="stage-icon">
                {status === 'done' ? '✅' : status === 'active' ? s.icon : '⏳'}
              </div>
              <div className="stage-label">{s.label}</div>
            </div>
          );
        })}
      </div>

      <div className="stage-detail">
        {error ? (
          <div className="stage-error">❌ {error}</div>
        ) : (
          <div className="stage-message">{stage?.detail || '准备中...'}</div>
        )}
      </div>

      {error ? (
        <button className="btn-cancel" onClick={onCancel}>
          返回重试
        </button>
      ) : (
        <button className="btn-cancel" onClick={onCancel}>
          取消
        </button>
      )}
    </div>
  );
}
