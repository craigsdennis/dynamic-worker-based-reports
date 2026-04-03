import { useEffect, useRef, useState } from "react";
import type { RunResult, LogEntry } from "./App";

interface OutputPanelProps {
  result: RunResult | null;
  running: boolean;
  statusMessage?: string;
  slug?: string; // set after the report is saved
  onSaveAndOpen?: () => Promise<string | undefined>; // saves, returns slug, caller opens tab
}

export function OutputPanel({ result, running, statusMessage, slug, onSaveAndOpen }: OutputPanelProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [activeTab, setActiveTab] = useState<"report" | "code">("report");
  const lastHtmlRef = useRef<string>("");
  const [opening, setOpening] = useState(false);

  const handleSaveAndOpen = async () => {
    if (!onSaveAndOpen || opening) return;
    setOpening(true);
    try {
      const resolvedSlug = await onSaveAndOpen();
      if (resolvedSlug) {
        window.open(`/r/${resolvedSlug}`, "_blank", "noopener,noreferrer");
      }
    } finally {
      setOpening(false);
    }
  };

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    if (running) {
      iframe.srcdoc = "";
      lastHtmlRef.current = "";
      return;
    }
    // Only reassign srcdoc when html actually changes — avoids reloading the
    // iframe when unrelated result fields (e.g. logs) update
    if (result?.html && result.html !== lastHtmlRef.current) {
      lastHtmlRef.current = result.html;
      iframe.srcdoc = result.html;
    } else if (!result?.html && lastHtmlRef.current) {
      iframe.srcdoc = "";
      lastHtmlRef.current = "";
    }
  }, [result?.html, running]);

  return (
    <div style={styles.panel}>
      <div style={styles.tabs}>
        <button
          style={{ ...styles.tab, ...(activeTab === "report" ? styles.tabActive : {}) }}
          onClick={() => setActiveTab("report")}
        >
          Report
        </button>
        <button
          style={{ ...styles.tab, ...(activeTab === "code" ? styles.tabActive : {}) }}
          onClick={() => setActiveTab("code")}
        >
          Generated Code
        </button>

      </div>

      <div style={styles.content}>
        {activeTab === "report" && (
          <div style={styles.reportArea}>
            {/* Browser chrome */}
            <div style={styles.browserChrome}>
              <div style={styles.trafficLights}>
                <div style={{ ...styles.dot, background: "#ff5f57" }} />
                <div style={{ ...styles.dot, background: "#febc2e" }} />
                <div style={{ ...styles.dot, background: "#28c840" }} />
              </div>
              <div style={styles.addressBar}>
                {slug
                  ? `dynamic-workers-report-builder.craigsdemos.workers.dev/r/${slug}`
                  : result?.workerId
                  ? `dynamic-workers-report-builder.craigsdemos.workers.dev/r/${result.workerId}`
                  : "dynamic-workers-report-builder.craigsdemos.workers.dev"}
              </div>
              {result?.workerId && onSaveAndOpen && (
                <button
                  onClick={handleSaveAndOpen}
                  disabled={opening}
                  title={slug ? "Open in new tab" : "Save and open in new tab"}
                  style={{
                    ...styles.openTabBtn,
                    ...(opening ? styles.openTabBtnDisabled : {}),
                  }}
                >
                  {opening ? "…" : (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                      <polyline points="15 3 21 3 21 9"/>
                      <line x1="10" y1="14" x2="21" y2="3"/>
                    </svg>
                  )}
                </button>
              )}
            </div>

            {/* Content area */}
            <div style={styles.browserContent}>
              {running && (
                <div style={styles.loadingOverlay}>
                  <div style={styles.spinner} />
                  <div style={styles.loadingText}>
                    {statusMessage ?? "Generating code with Workers AI…"}
                  </div>
                </div>
              )}
              {!running && result?.workerError && (
                <div style={styles.errorBanner}>
                  <div style={styles.errorTitle}>Worker Error</div>
                  <div style={styles.errorMessage}>{result.workerError.message}</div>
                  {result.workerError.stack && (
                    <pre style={styles.errorStack}>{result.workerError.stack}</pre>
                  )}
                </div>
              )}
              <iframe
                ref={iframeRef}
                style={{
                  ...styles.iframe,
                  display: running || (result?.workerError && !result.html) ? "none" : "block",
                }}
                sandbox="allow-scripts"
                title="Report Output"
              />
              {!running && !result && (
                <div style={styles.placeholder}>
                  <div style={styles.placeholderIcon}>⚡</div>
                  <div style={styles.placeholderText}>
                    Enter a prompt and click Run to generate a report
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "code" && (
          <div style={styles.codeArea}>
            {result?.generatedCode ? (
              <pre style={styles.code}>{result.generatedCode}</pre>
            ) : (
              <div style={styles.placeholder}>
                <div style={styles.placeholderText}>No code generated yet</div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Dynamic Worker Logs */}
      <div style={styles.logsSection}>
        <div style={styles.logHeader}>
          <span style={styles.logTitle}>Dynamic Worker Logs</span>
        </div>
        <div style={styles.logEntries}>
          {running && (
            <div style={styles.logEntry}>
              <span style={{ ...styles.logLevel, color: "#60a5fa" }}>info</span>
              <span style={styles.logMsg}>Running…</span>
            </div>
          )}
          {result?.logs.map((log, i) => (
            <LogLine key={i} log={log} />
          ))}
          {result?.logs.length === 0 && !running && result && (
            <div style={{ ...styles.logEntry, color: "#475569" }}>
              No console output
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function LogLine({ log }: { log: LogEntry }) {
  const levelColor: Record<string, string> = {
    log: "#94a3b8",
    info: "#60a5fa",
    warn: "#fbbf24",
    error: "#f87171",
    debug: "#a78bfa",
  };
  const color = levelColor[log.level] ?? "#94a3b8";
  const ts = new Date(log.timestamp).toISOString().split("T")[1].slice(0, 12);

  return (
    <div style={styles.logEntry}>
      <span style={{ ...styles.logTs }}>{ts}</span>
      <span style={{ ...styles.logLevel, color }}>{log.level}</span>
      <span style={styles.logMsg}>{log.message}</span>
    </div>
  );
}


const styles: Record<string, React.CSSProperties> = {
  panel: {
    display: "flex",
    flexDirection: "column",
    background: "#0f1117",
    overflow: "hidden",
  },
  tabs: {
    display: "flex",
    alignItems: "center",
    gap: 0,
    borderBottom: "1px solid #1e2433",
    padding: "0 16px",
    background: "#0d1117",
    minHeight: 40,
  },
  tab: {
    background: "none",
    border: "none",
    borderBottom: "2px solid transparent",
    color: "#64748b",
    cursor: "pointer",
    padding: "10px 14px",
    fontSize: 13,
    fontWeight: 500,
  },
  tabActive: {
    color: "#e2e8f0",
    borderBottomColor: "#3b82f6",
  },
  content: {
    flex: 1,
    overflow: "hidden",
    position: "relative",
  },
  reportArea: {
    height: "100%",
    display: "flex",
    flexDirection: "column",
    background: "#1e1e1e",
  },
  browserChrome: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "8px 12px",
    background: "#2d2d2d",
    borderBottom: "1px solid #3a3a3a",
    flexShrink: 0,
  },
  trafficLights: {
    display: "flex",
    gap: 6,
    flexShrink: 0,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: "50%",
  },
  addressBar: {
    flex: 1,
    background: "#3a3a3a",
    borderRadius: 6,
    padding: "4px 10px",
    fontSize: 12,
    color: "#a3a3a3",
    fontFamily: "monospace",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  openTabBtn: {
    flexShrink: 0,
    background: "none",
    border: "none",
    color: "#a3a3a3",
    cursor: "pointer",
    padding: "4px 6px",
    borderRadius: 5,
    display: "flex",
    alignItems: "center",
    lineHeight: 1,
  },
  openTabBtnDisabled: {
    opacity: 0.4,
    cursor: "not-allowed",
  },
  browserContent: {
    flex: 1,
    position: "relative",
    overflow: "hidden",
    background: "#fff",
  },
  iframe: {
    width: "100%",
    height: "100%",
    border: "none",
    background: "#fff",
  },
  loadingOverlay: {
    position: "absolute",
    inset: 0,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    background: "#0f1117",
    zIndex: 10,
  },
  spinner: {
    width: 36,
    height: 36,
    border: "3px solid #1e2d45",
    borderTopColor: "#3b82f6",
    borderRadius: "50%",
    animation: "spin 0.8s linear infinite",
  },
  loadingText: {
    color: "#64748b",
    fontSize: 14,
  },
  errorBanner: {
    background: "#1c0a0a",
    border: "1px solid #7f1d1d",
    margin: 16,
    padding: 16,
    borderRadius: 8,
  },
  errorTitle: {
    color: "#f87171",
    fontWeight: 700,
    marginBottom: 8,
    fontSize: 14,
  },
  errorMessage: {
    color: "#fca5a5",
    fontSize: 13,
    fontFamily: "monospace",
    wordBreak: "break-all",
  },
  errorStack: {
    color: "#94a3b8",
    fontSize: 11,
    fontFamily: "monospace",
    marginTop: 8,
    overflow: "auto",
    maxHeight: 120,
    background: "#0f1117",
    padding: 8,
    borderRadius: 4,
  },
  placeholder: {
    height: "100%",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    color: "#334155",
  },
  placeholderIcon: {
    fontSize: 48,
  },
  placeholderText: {
    fontSize: 14,
    color: "#475569",
    textAlign: "center",
  },
  codeArea: {
    height: "100%",
    overflow: "auto",
    padding: 16,
  },
  code: {
    margin: 0,
    fontFamily: "'Fira Code', 'JetBrains Mono', monospace",
    fontSize: 12,
    lineHeight: 1.6,
    color: "#94a3b8",
    whiteSpace: "pre-wrap",
    wordBreak: "break-all",
  },
  logsSection: {
    borderTop: "1px solid #1e2433",
    background: "#080d15",
    maxHeight: 200,
    display: "flex",
    flexDirection: "column",
  },
  logHeader: {
    display: "flex",
    alignItems: "center",
    padding: "6px 12px",
    borderBottom: "1px solid #1e2433",
    gap: 12,
  },
  logTitle: {
    fontSize: 11,
    fontWeight: 600,
    color: "#475569",
    textTransform: "uppercase",
    letterSpacing: "0.08em",
  },
  logEntries: {
    flex: 1,
    overflow: "auto",
    padding: "4px 0",
  },
  logEntry: {
    display: "flex",
    gap: 10,
    padding: "3px 12px",
    fontSize: 12,
    fontFamily: "monospace",
    alignItems: "baseline",
  },
  logTs: {
    color: "#334155",
    flexShrink: 0,
    fontSize: 11,
  },
  logLevel: {
    flexShrink: 0,
    minWidth: 38,
    fontSize: 11,
  },
  logMsg: {
    color: "#94a3b8",
    whiteSpace: "pre-wrap",
    wordBreak: "break-word",
  },
};
