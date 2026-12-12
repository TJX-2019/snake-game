"use client";

import { useEffect, useRef } from "react";
import { useSnakeGame } from "@/hooks/useSnakeGame";
import { COLS, ROWS, type Direction } from "@/lib/snake";

const KEY_MAP: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  s: "down",
  a: "left",
  d: "right",
  S: "down",
  A: "left",
  D: "right",
};

export default function SnakeGame() {
  const { snake, enemy, food, status, score, best, direction, turn, start, togglePause, reset, speed, speedUp, slowDown } =
    useSnakeGame();
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  // 键盘控制
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const dir = KEY_MAP[e.key];
      if (dir) {
        e.preventDefault();
        turn(dir);
        if (status === "ready" || status === "paused") start();
        else if (status === "running") return;
        else start();
        return;
      }
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (status === "over") start();
        else togglePause();
      }
      if (e.key === "q" || e.key === "Q") {
        e.preventDefault();
        speedUp();
      }
      if (e.key === "w" || e.key === "W") {
        e.preventDefault();
        slowDown();
      }
      if (e.key === "r" || e.key === "R") reset();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [turn, start, togglePause, reset, status, speedUp, slowDown]);

  // 移动端滑动控制
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s = touchStart.current;
    if (!s) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    touchStart.current = null;
    if (Math.abs(dx) < 24 && Math.abs(dy) < 24) {
      // 轻点 = 开始/暂停
      if (status === "over") start();
      else togglePause();
      return;
    }
    const dir: Direction =
      Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
    turn(dir);
    if (status !== "running") start();
  };

  const headKey = `${snake[0].x},${snake[0].y}`;

  return (
    <div className="flex w-full max-w-md flex-col items-center gap-4">
      {/* HUD */}
      <div className="flex w-full items-center justify-between gap-3 rounded-xl bg-zinc-100 px-4 py-3 text-sm font-medium dark:bg-zinc-900">
        <div className="flex gap-6">
          <span>
            得分 <b className="text-emerald-600 text-lg dark:text-emerald-400">{score}</b>
          </span>
          <span>
            最高 <b className="text-lg text-zinc-500 dark:text-zinc-400">{best}</b>
          </span>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {speed}ms/格
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {status === "running" ? "进行中" : status === "paused" ? "已暂停" : status === "over" ? "结束" : "准备"}
          </span>
          <button
            onClick={status === "over" ? reset : togglePause}
            className="rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {status === "running" ? "暂停" : status === "over" ? "重开" : "开始"}
          </button>
          <button
            onClick={reset}
            className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-semibold transition hover:bg-zinc-200 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            重置
          </button>
        </div>
      </div>

      {/* 棋盘 */}
      <div className="relative w-full">
        <div
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          className="relative aspect-square w-full touch-none overflow-hidden rounded-xl border-2 border-zinc-300 bg-zinc-50 select-none dark:border-zinc-700 dark:bg-zinc-950"
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${COLS}, 1fr)`,
            gridTemplateRows: `repeat(${ROWS}, 1fr)`,
            containerType: "inline-size",
          }}
        >
          {/* 网格背景 */}
          {Array.from({ length: COLS * ROWS }).map((_, i) => {
            const x = i % COLS;
            const y = Math.floor(i / COLS);
            const dark = (x + y) % 2 === 0;
            return (
              <div
                key={i}
                className={dark ? "bg-emerald-200/80 dark:bg-emerald-800/40" : ""}
              />
            );
          })}

          {/* 食物：苹果或大便 */}
          {food &&
            (food.kind === "apple" ? (
              <div
                className="absolute rounded-full bg-rose-500 shadow-[0_0_10px_2px_rgba(244,63,94,0.6)]"
                style={{
                  width: `${100 / COLS}%`,
                  height: `${100 / ROWS}%`,
                  left: `${(food.x * 100) / COLS}%`,
                  top: `${(food.y * 100) / ROWS}%`,
                  transform: "scale(0.75)",
                }}
              />
            ) : (
              <div
                className="pointer-events-none absolute flex items-center justify-center"
                style={{
                  width: `${100 / COLS}%`,
                  height: `${100 / ROWS}%`,
                  left: `${(food.x * 100) / COLS}%`,
                  top: `${(food.y * 100) / ROWS}%`,
                  fontSize: "4.5cqw",
                  lineHeight: 1,
                }}
              >
                💩
              </div>
            ))}

          {/* 蛇身 */}
          {snake.map((p, i) => {
            const isHead = `${p.x},${p.y}` === headKey && i === 0;
            return (
              <div
                key={`${p.x},${p.y}-${i}`}
                className={
                  "absolute rounded-[22%] " +
                  (isHead
                    ? "bg-emerald-600 dark:bg-emerald-400"
                    : "bg-emerald-500/85 dark:bg-emerald-500")
                }
                style={{
                  width: `${100 / COLS}%`,
                  height: `${100 / ROWS}%`,
                  left: `${(p.x * 100) / COLS}%`,
                  top: `${(p.y * 100) / ROWS}%`,
                  transform: "scale(0.9)",
                }}
              />
            );
          })}

          {/* 敌蛇（随机游走） */}
          {enemy.map((p, i) => {
            const isHead = i === 0;
            return (
              <div
                key={`enemy-${p.x},${p.y}-${i}`}
                className={
                  "absolute rounded-[22%] " +
                  (isHead
                    ? "bg-amber-600 dark:bg-amber-400"
                    : "bg-amber-500/85 dark:bg-amber-500")
                }
                style={{
                  width: `${100 / COLS}%`,
                  height: `${100 / ROWS}%`,
                  left: `${(p.x * 100) / COLS}%`,
                  top: `${(p.y * 100) / ROWS}%`,
                  transform: "scale(0.9)",
                }}
              />
            );
          })}

          {/* 蛇眼睛 */}
          {snake[0] && <Eyes head={snake[0]} direction={direction} />}
        </div>

        {/* 遮罩层 */}
        {status !== "running" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-xl bg-black/50 backdrop-blur-sm">
            {status === "over" ? (
              <>
                <p className="text-2xl font-bold text-white">游戏结束</p>
                <p className="text-sm text-white/80">本局得分 {score}</p>
                <button
                  onClick={start}
                  className="mt-2 rounded-lg bg-emerald-500 px-5 py-2 font-semibold text-white transition hover:bg-emerald-400"
                >
                  再来一局
                </button>
              </>
            ) : status === "paused" ? (
              <>
                <p className="text-2xl font-bold text-white">已暂停</p>
                <button
                  onClick={togglePause}
                  className="mt-2 rounded-lg bg-emerald-500 px-5 py-2 font-semibold text-white transition hover:bg-emerald-400"
                >
                  继续
                </button>
              </>
            ) : (
              <>
                <p className="text-2xl font-bold text-white">贪吃蛇</p>
                <p className="max-w-[16rem] text-center text-sm text-white/75">
                  方向键 / ASD 控制，空格暂停，Q 加速，W 减速，R 重置
                </p>
                <p className="max-w-[16rem] text-center text-xs text-white/60">
                  红苹果是你的食物，💩 是敌蛇的食物，吃错对方食物会死
                </p>
                <button
                  onClick={start}
                  className="mt-2 rounded-lg bg-emerald-500 px-5 py-2 font-semibold text-white transition hover:bg-emerald-400"
                >
                  开始游戏
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
        键盘：↑↓←→ 或 A S D · 空格 暂停/继续 · Q 加速 · W 减速 · R 重置 · 手机可滑动操作
      </p>
      <p className="text-center text-xs text-zinc-400 dark:text-zinc-500">
        红色苹果是你的食物，💩 是敌蛇的食物；吃错对方食物会死，橙色敌蛇撞到也会游戏结束
      </p>
    </div>
  );
}

function Eyes({ head, direction }: { head: { x: number; y: number }; direction: Direction }) {
  const cell = 100 / COLS;
  const left = head.x * cell;
  const top = head.y * cell;
  const offset: Record<Direction, { dx: number; dy: number }> = {
    up: { dx: 0, dy: -0.18 },
    down: { dx: 0, dy: 0.18 },
    left: { dx: -0.18, dy: 0 },
    right: { dx: 0.18, dy: 0 },
  };
  const { dx, dy } = offset[direction];
  const cx = left + cell / 2 + dx * cell;
  const cy = top + cell / 2 + dy * cell;
  const spread = cell * 0.2;
  const perpX = direction === "up" || direction === "down" ? spread : 0;
  const perpY = direction === "left" || direction === "right" ? spread : 0;
  const size = cell * 0.13;

  return (
    <>
      {[1, -1].map((sign) => (
        <div
          key={sign}
          className="pointer-events-none absolute rounded-full bg-zinc-900 dark:bg-zinc-950"
          style={{
            width: `${size}%`,
            height: `${size}%`,
            left: `${cx + perpX * sign - size / 2}%`,
            top: `${cy + perpY * sign - size / 2}%`,
          }}
        />
      ))}
    </>
  );
}
