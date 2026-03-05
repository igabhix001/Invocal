import { useRef, useState, useCallback, useEffect } from "react";
import { Loader2 } from "lucide-react";

interface PullToRefreshProps {
  onRefresh: () => Promise<void>;
  children: React.ReactNode;
}

/**
 * Wraps scrollable content with pull-to-refresh for touch devices.
 */
const PullToRefresh = ({ onRefresh, children }: PullToRefreshProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pulling, setPulling] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [pullY, setPullY] = useState(0);
  const startY = useRef(0);
  const threshold = 60;

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (containerRef.current && containerRef.current.scrollTop === 0) {
      startY.current = e.touches[0].clientY;
      setPulling(true);
    }
  }, []);

  const handleTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (!pulling) return;
      const diff = e.touches[0].clientY - startY.current;
      if (diff > 0) {
        setPullY(Math.min(diff * 0.4, 80));
      }
    },
    [pulling]
  );

  const handleTouchEnd = useCallback(async () => {
    if (pullY >= threshold && !refreshing) {
      setRefreshing(true);
      try {
        await onRefresh();
      } finally {
        setRefreshing(false);
      }
    }
    setPulling(false);
    setPullY(0);
  }, [pullY, refreshing, onRefresh]);

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-auto relative"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {(pullY > 10 || refreshing) && (
        <div
          className="flex justify-center items-center transition-all"
          style={{ height: refreshing ? 40 : pullY }}
        >
          <Loader2
            className={`h-5 w-5 text-primary ${refreshing ? "animate-spin" : ""}`}
            style={{ opacity: Math.min(pullY / threshold, 1) }}
          />
        </div>
      )}
      {children}
    </div>
  );
};

export default PullToRefresh;
