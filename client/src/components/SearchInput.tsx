import React, { useState } from 'react';

const EXAMPLES = [
  'OpenAI Sora 发布',
  '美联储加息',
  'AI Agent 2025趋势',
  '特斯拉FSD中国',
  '比特币ETF',
];

interface Props {
  onSearch: (topic: string, context?: string) => void;
  disabled: boolean;
}

export default function SearchInput({ onSearch, disabled }: Props) {
  const [topic, setTopic] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (topic.trim() && !disabled) {
      onSearch(topic.trim());
    }
  };

  const handleExample = (example: string) => {
    if (!disabled) {
      setTopic(example);
      onSearch(example);
    }
  };

  return (
    <div className="search-section">
      <div className="search-header">
        <h1>🔥 热点发现 Agent</h1>
        <p className="search-subtitle">输入主题，AI 自动搜索、筛选、验证、生成分析报告</p>
      </div>

      <form className="search-form" onSubmit={handleSubmit}>
        <input
          className="search-input"
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="输入你关注的主题，例如：AI Agent 最新动态"
          disabled={disabled}
          autoFocus
        />
        <button className="btn-search" type="submit" disabled={disabled || !topic.trim()}>
          {disabled ? '🔍 分析中...' : '🔍 开始分析'}
        </button>
      </form>

      <div className="examples">
        <span className="examples-label">快速体验：</span>
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            className="btn-example"
            onClick={() => handleExample(ex)}
            disabled={disabled}
          >
            {ex}
          </button>
        ))}
      </div>
    </div>
  );
}
