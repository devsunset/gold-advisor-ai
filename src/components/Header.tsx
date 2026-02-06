/**
 * 상단 헤더: 로고·타이틀, 마지막 업데이트 시각, 새로고침 버튼
 */
import { Coins, RefreshCw } from 'lucide-react';

interface HeaderProps {
  /** 마지막 시세 갱신 시각 (예: "오후 3:45:22") */
  lastUpdated: string;
  /** 새로고침 버튼 클릭 시 호출. 시세 재조회 트리거 */
  onRefresh: () => void;
  /** true면 서버가 기본값/시뮬레이션 데이터를 사용한 경우 */
  isFallbackData?: boolean;
}

/**
 * 스티키 헤더. 금 시세 대시보드 제목과 업데이트 시각·새로고침 버튼을 표시한다.
 */
export function Header({ lastUpdated, onRefresh, isFallbackData }: HeaderProps) {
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
              <p className="text-xs text-muted-foreground flex items-center gap-2">
                Korea Gold Price Dashboard
                {isFallbackData && (
                  <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-400">참고 데이터</span>
                )}
              </p>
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
