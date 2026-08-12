import React, { useState } from 'react';
import SearchInput from './components/SearchInput';
import ProgressPanel from './components/ProgressPanel';
import ReportView from './components/ReportView';
import EmailPanel from './components/EmailPanel';
import { useSearch } from './hooks/useSearch';
import type { Report } from './types';

export default function App() {
  const { state, search, cancel, reset } = useSearch();
  const [showEmail, setShowEmail] = useState(false);
  const [finalReport, setFinalReport] = useState<Report | null>(null);

  const isSearching = state.phase === 'searching';

  const handleSearch = (topic: string, context?: string) => {
    setShowEmail(false);
    setFinalReport(null);
    search(topic, context);
  };

  const handleNewSearch = () => {
    setShowEmail(false);
    setFinalReport(null);
    reset();
  };

  const handleSendEmail = (editedReport: Report) => {
    setFinalReport(editedReport);
    setShowEmail(true);
  };

  const currentReport = finalReport || state.report;

  return (
    <div className="app">
      <SearchInput onSearch={handleSearch} disabled={isSearching} />

      {isSearching && (
        <ProgressPanel
          phase={state.phase}
          stage={state.stage}
          error={state.error}
          onCancel={cancel}
        />
      )}

      {state.phase === 'error' && !isSearching && (
        <div className="error-banner">
          <p>❌ {state.error}</p>
          <button className="btn-primary" onClick={handleNewSearch}>
            返回重试
          </button>
        </div>
      )}

      {state.phase === 'done' && state.report && !showEmail && (
        <ReportView
          report={state.report}
          onSendEmail={handleSendEmail}
          onNewSearch={handleNewSearch}
        />
      )}

      {state.phase === 'done' && currentReport && showEmail && (
        <EmailPanel
          report={currentReport}
          onClose={() => setShowEmail(false)}
        />
      )}
    </div>
  );
}
