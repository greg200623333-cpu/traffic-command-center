import ApiDocsPage from "@/components/docs/ApiDocsPage";

export default function PublicDocsPage() {
  return (
    <div className="min-h-screen bg-tactical-radial relative overflow-hidden">
      <div className="absolute inset-0 scan-grid opacity-20 pointer-events-none" />
      <div className="absolute inset-0 crosshair-overlay opacity-10 pointer-events-none" />

      <header className="glass-nav relative z-10">
        <div className="mx-auto max-w-7xl px-4 py-3">
          <div className="flex items-center justify-between">
            <a href="/" className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-sm border border-radar-green/30 bg-radar-green/10 crt-glow">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-radar-green"><polyline points="4 17 10 11 4 5"></polyline><line x1="12" y1="19" x2="20" y2="19"></line></svg>
              </div>
              <div>
                <h1 className="text-sm font-bold tracking-wider text-tactical-highlight tactical-text-glow-green">
                  数脉交管
                </h1>
                <p className="text-[9px] uppercase tracking-widest text-tactical-text">
                  开放 API 文档中心
                </p>
              </div>
            </a>
            <a
              href="/"
              className="flex items-center gap-1.5 rounded-sm border border-tactical-border bg-tactical-panel/50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-tactical-text transition-all hover:border-radar-green/40 hover:text-radar-green hover:bg-radar-green/5"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>
              返回首页
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 relative z-10">
        <ApiDocsPage />
      </main>

      <footer className="border-t border-white/5 bg-[#0D1117]/40 backdrop-blur-sm relative z-10">
        <div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between">
          <span className="text-[9px] text-tactical-text/40 font-mono">
            SYS.VER 3.1.0-SAAS | AUTH_GATEWAY: JWT_HS256
          </span>
          <span className="text-[9px] text-tactical-text/40 font-mono">
            数脉交管 · 全国赛事专用版本
          </span>
        </div>
      </footer>
    </div>
  );
}
