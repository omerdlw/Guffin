// Scroll probe: paste into the page (devtools or claude-in-chrome javascript_tool),
// then `await window.__scrollProbe({ speed: 1400 })`. Measure on `next build && next start` only.
// Scrolls the window at `speed` px/s with instant writes, one per frame, and reports
// dropped frames (delta > 1.5 × median) and long animation frames (> 50 ms) with their scripts.
(() => {
  window.__scrollProbe = ({ speed = 1400, from = 0, to = null } = {}) =>
    new Promise((resolve) => {
      const end = to ?? document.documentElement.scrollHeight - innerHeight;
      const loafs = [];
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.duration <= 50) continue;
          loafs.push({
            start: Math.round(entry.startTime),
            duration: Math.round(entry.duration),
            blocking: Math.round(entry.blockingDuration ?? 0),
            scripts: (entry.scripts ?? []).map(
              (s) =>
                `${s.sourceFunctionName || s.invoker || "?"} @ ${(s.sourceURL || "").split("/").pop()}:${s.sourceCharPosition ?? ""} (${Math.round(s.duration)}ms)`,
            ),
          });
        }
      });
      observer.observe({ type: "long-animation-frame", buffered: false });
      scrollTo({ top: from, behavior: "instant" });
      const deltas = [];
      let last = 0;
      let begun = 0;
      const frame = (now) => {
        if (!begun) begun = now;
        else deltas.push(now - last);
        last = now;
        const top = Math.min(end, from + ((now - begun) / 1000) * speed);
        scrollTo({ top, behavior: "instant" });
        if (top < end) return requestAnimationFrame(frame);
        setTimeout(() => {
          observer.disconnect();
          const sorted = [...deltas].sort((a, b) => a - b);
          const median = sorted[Math.floor(sorted.length / 2)] || 16.7;
          const dropped = deltas.filter((d) => d > median * 1.5).length;
          resolve({
            frames: deltas.length,
            dropped,
            droppedPct: +((dropped / Math.max(1, deltas.length)) * 100).toFixed(
              2,
            ),
            loafs,
            worstFrameMs: Math.round(sorted.at(-1) ?? 0),
          });
        }, 300);
      };
      requestAnimationFrame(frame);
    });
})();
