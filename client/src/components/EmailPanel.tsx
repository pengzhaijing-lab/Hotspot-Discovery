import React, { useState } from 'react';
import type { Report } from '../types';
import { api } from '../api/client';

interface Props {
  report: Report;
  onClose: () => void;
}

export default function EmailPanel({ report, onClose }: Props) {
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState(`${report.topic} — 热点分析报告`);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ success: boolean; messageId?: string; error?: string } | null>(null);

  const handleSend = async () => {
    const recipients = to.split(',').map((e) => e.trim()).filter(Boolean);
    if (recipients.length === 0) {
      alert('请至少输入一个收件人邮箱');
      return;
    }

    setSending(true);
    setResult(null);
    try {
      const res = await api.sendEmail(recipients, subject, report);
      setResult(res);
    } catch (err) {
      setResult({ success: false, error: (err as Error).message });
    } finally {
      setSending(false);
    }
  };

  if (result?.success) {
    return (
      <div className="email-panel">
        <div className="email-success">
          <div className="success-icon">✅</div>
          <h3>发送成功！</h3>
          <p>报告已发送至：{to}</p>
          {result.messageId && <p className="message-id">Message ID: {result.messageId}</p>}
          <button className="btn-primary" onClick={onClose}>
            返回报告
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="email-panel">
      <div className="email-panel-header">
        <h3>📧 发送报告邮件</h3>
        <button className="btn-close" onClick={onClose}>✕</button>
      </div>

      <div className="email-form">
        <div className="form-group">
          <label>收件人邮箱</label>
          <input
            type="text"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder="多个邮箱用逗号分隔，如：user1@example.com, user2@example.com"
          />
        </div>

        <div className="form-group">
          <label>邮件主题</label>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          />
        </div>

        <div className="email-preview">
          <h4>邮件内容预览</h4>
          <div className="email-preview-box">
            <p>将发送包含 {report.hotspots.length} 条热点分析的 HTML 邮件</p>
            <p className="email-preview-detail">
              覆盖来源：{report.overview.totalSources} 个 |
              最终热点：{report.overview.finalHotspots} 条
            </p>
          </div>
        </div>

        {result?.success === false && (
          <div className="send-error">❌ 发送失败：{result.error}</div>
        )}

        <div className="email-actions">
          <button
            className="btn-primary"
            onClick={handleSend}
            disabled={sending || !to.trim()}
          >
            {sending ? '发送中...' : '📨 确认发送'}
          </button>
          <button className="btn-secondary" onClick={onClose}>
            取消
          </button>
        </div>
      </div>
    </div>
  );
}
