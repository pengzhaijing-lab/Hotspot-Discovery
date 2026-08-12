import React, { useState, useCallback } from 'react';
import type { Report } from '../types';

interface Props {
  report: Report;
  onSendEmail: (editedReport: Report) => void;
  onNewSearch: () => void;
}

export default function ReportView({ report, onSendEmail, onNewSearch }: Props) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set([report.hotspots[0]?.title || '']));
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editReport, setEditReport] = useState<Report>(() => JSON.parse(JSON.stringify(report)));

  // Sync editReport when a new report comes in
  React.useEffect(() => {
    setEditReport(JSON.parse(JSON.stringify(report)));
    setEditing(false);
    setExpanded(new Set([report.hotspots[0]?.title || '']));
  }, [report]);

  const toggleExpand = (title: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });
  };

  const updateHotspot = useCallback((index: number, field: string, value: any) => {
    setEditReport((prev) => {
      const next = { ...prev, hotspots: [...prev.hotspots] };
      next.hotspots[index] = { ...next.hotspots[index], [field]: value };
      return next;
    });
  }, []);

  const updateOverview = useCallback((value: string) => {
    setEditReport((prev) => ({
      ...prev,
      overview: { ...prev.overview, summary: value },
    }));
  }, []);

  const handleSaveEdit = () => {
    setEditing(false);
  };

  const buildMarkdown = (): string => {
    const data = editing ? editReport : report;
    const lines: string[] = [];
    lines.push(`# ${data.topic} — 热点分析报告`);
    lines.push(`**生成时间**：${new Date(data.generatedAt).toLocaleString()}`);
    lines.push('');
    lines.push(`## 📊 概览`);
    lines.push(data.overview.summary);
    lines.push('');

    data.hotspots.forEach((h, i) => {
      lines.push(`### ${i + 1}. ${h.title}  ⭐${h.valueScore}/10`);
      lines.push(`**概述**：${h.summary}`);
      lines.push(`**为什么重要**：${h.valueReason}`);
      if (h.keyFacts.length) {
        lines.push('**关键证据**：');
        h.keyFacts.forEach((f) => lines.push(`- ${f.fact} — [来源](${f.sourceUrl})`));
      }
      lines.push(`**可信度**：${h.credibility.score}/10 — ${h.credibility.reasoning}`);
      if (h.perspectives.length) {
        lines.push('**不同观点**：');
        h.perspectives.forEach((p) => lines.push(`- ${p.viewpoint} — ${p.source}`));
      }
      if (h.uncertainties.length) {
        lines.push('**⚠️ 不确定**：');
        h.uncertainties.forEach((u) => lines.push(`- ${u}`));
      }
      lines.push('');
    });

    return lines.join('\n');
  };

  const handleCopy = async () => {
    const md = buildMarkdown();
    await navigator.clipboard.writeText(md);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const md = buildMarkdown();
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.topic.replace(/\s+/g, '_')}_热点报告.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const displayReport = editing ? editReport : report;

  return (
    <div className="report-section">
      <div className="report-header">
        <h2>📋 {report.topic} — 热点分析报告</h2>
        <p className="report-meta">
          生成时间：{new Date(report.generatedAt).toLocaleString()} |
          覆盖 {report.overview.totalSources} 个来源 |
          深度分析 {report.overview.finalHotspots} 条热点
        </p>
        <div className="report-actions">
          {editing ? (
            <>
              <button className="btn-action btn-action-primary" onClick={handleSaveEdit}>
                💾 保存编辑
              </button>
              <button className="btn-action" onClick={() => { setEditReport(JSON.parse(JSON.stringify(report))); setEditing(false); }}>
                取消
              </button>
            </>
          ) : (
            <>
              <button className="btn-action" onClick={handleCopy}>
                {copied ? '✅ 已复制' : '📋 复制报告'}
              </button>
              <button className="btn-action" onClick={handleDownload}>
                📥 下载 Markdown
              </button>
              <button className="btn-action" onClick={() => setEditing(true)}>
                ✏️ 编辑报告
              </button>
              <button className="btn-action btn-action-primary" onClick={() => onSendEmail(displayReport)}>
                📧 发送邮件
              </button>
              <button className="btn-action btn-action-secondary" onClick={onNewSearch}>
                🔍 新的搜索
              </button>
            </>
          )}
        </div>
      </div>

      <div className="report-overview">
        <h3>📊 概览</h3>
        {editing ? (
          <textarea
            className="edit-textarea"
            value={displayReport.overview.summary}
            onChange={(e) => updateOverview(e.target.value)}
            rows={3}
          />
        ) : (
          <p>{displayReport.overview.summary}</p>
        )}
      </div>

      <div className="hotspots-list">
        {displayReport.hotspots.map((h, i) => {
          const isExpanded = expanded.has(h.title);
          return (
            <div key={i} className={`hotspot-card ${isExpanded ? 'expanded' : ''}`}>
              <div className="hotspot-card-header" onClick={() => toggleExpand(h.title)}>
                <div className="hotspot-title-row">
                  <span className="hotspot-index">#{i + 1}</span>
                  {editing ? (
                    <input
                      className="edit-inline"
                      value={h.title}
                      onChange={(e) => { e.stopPropagation(); updateHotspot(i, 'title', e.target.value); }}
                      onClick={(e) => e.stopPropagation()}
                    />
                  ) : (
                    <span className="hotspot-title-text">{h.title}</span>
                  )}
                  {editing ? (
                    <input
                      className="edit-score"
                      type="number"
                      min={1}
                      max={10}
                      value={h.valueScore}
                      onChange={(e) => updateHotspot(i, 'valueScore', parseInt(e.target.value) || 5)}
                      onClick={(e) => e.stopPropagation()}
                    />
                  ) : (
                    <span className="hotspot-score">⭐{h.valueScore}/10</span>
                  )}
                </div>
                <div className="hotspot-toggle">{isExpanded ? '▲' : '▼'}</div>
              </div>

              {isExpanded && (
                <div className="hotspot-card-body">
                  <div className="hotspot-summary">
                    <strong>概述：</strong>
                    {editing ? (
                      <textarea
                        className="edit-textarea"
                        value={h.summary}
                        onChange={(e) => updateHotspot(i, 'summary', e.target.value)}
                        rows={2}
                      />
                    ) : (
                      h.summary
                    )}
                  </div>

                  <div className="hotspot-value">
                    <strong>为什么重要：</strong>
                    {editing ? (
                      <textarea
                        className="edit-textarea"
                        value={h.valueReason}
                        onChange={(e) => updateHotspot(i, 'valueReason', e.target.value)}
                        rows={2}
                      />
                    ) : (
                      h.valueReason
                    )}
                  </div>

                  {h.keyFacts.length > 0 && (
                    <div className="hotspot-facts">
                      <strong>关键证据：</strong>
                      <ul>
                        {h.keyFacts.map((f, j) => (
                          <li key={j}>
                            {f.fact}
                            {f.sourceUrl && (
                              <> — <a href={f.sourceUrl} target="_blank" rel="noopener noreferrer">[来源]</a></>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="hotspot-credibility">
                    <strong>可信度：</strong>
                    {editing ? (
                      <input
                        className="edit-score"
                        type="number"
                        min={1}
                        max={10}
                        value={h.credibility.score}
                        onChange={(e) => updateHotspot(i, 'credibility', { ...h.credibility, score: parseInt(e.target.value) || 5 })}
                      />
                    ) : (
                      <span className={`credibility-badge score-${Math.round(h.credibility.score)}`}>
                        {h.credibility.score}/10
                      </span>
                    )}
                    {editing ? (
                      <input
                        className="edit-inline"
                        style={{ flex: 1 }}
                        value={h.credibility.reasoning}
                        onChange={(e) => updateHotspot(i, 'credibility', { ...h.credibility, reasoning: e.target.value })}
                      />
                    ) : (
                      <span className="credibility-reason">— {h.credibility.reasoning}</span>
                    )}
                  </div>

                  {h.perspectives.length > 0 && (
                    <div className="hotspot-perspectives">
                      <strong>不同观点：</strong>
                      <ul>
                        {h.perspectives.map((p, j) => (
                          <li key={j}>
                            {p.viewpoint} — <em>{p.source}</em>
                            {p.url && <> <a href={p.url} target="_blank" rel="noopener noreferrer">[链接]</a></>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {h.uncertainties.length > 0 && (
                    <div className="hotspot-uncertainties">
                      <strong>⚠️ 不确定：</strong>
                      {editing ? (
                        <textarea
                          className="edit-textarea"
                          value={h.uncertainties.join('\n')}
                          onChange={(e) => updateHotspot(i, 'uncertainties', e.target.value.split('\n').filter(Boolean))}
                          rows={4}
                        />
                      ) : (
                        <ul>
                          {h.uncertainties.map((u, j) => (
                            <li key={j}>{u}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  <div className="hotspot-sources">
                    <strong>信息来源：</strong>
                    <div className="source-tags">
                      {h.sources.map((s, j) => (
                        <a
                          key={j}
                          className="source-tag"
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {s.source}
                        </a>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
