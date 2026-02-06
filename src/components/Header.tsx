import { Coins, RefreshCw } from 'lucide-react';

interface HeaderProps {
  lastUpdated: string;
  onRefresh: () => void;
}

export function Header({ lastUpdated, onRefresh }: HeaderProps) {
  return (
    <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg gradient-gold">
              <Coins className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">금 시세 AI 대시보드</h1>
              <p className="text-xs text-muted-foreground">Korea Gold Price Dashboard</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <p className="text-xs text-muted-foreground">
              마지막 업데이트: {lastUpdated}
            </p>
            <button 
              onClick={onRefresh}
              className="p-2 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors group"
            >
              <RefreshCw className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
