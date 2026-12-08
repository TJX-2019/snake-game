"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  createSnake,
  spawnFood,
  step,
  type Direction,
  type Point,
  type Status,
  OPPOSITE,
} from "@/lib/snake";

const BASE_INTERVAL = 500; // 最慢速度：500ms/格
const SPEED_UP_FACTOR = 0.8; // Q 键：加快 20%
const SLOW_DOWN_FACTOR = 1.2; // W 键：减慢 20%

const BEST_KEY = "snake-best-score";

export function useSnakeGame() {
  const [snake, setSnake] = useState<Point[]>(createSnake);
  const [food, setFood] = useState<Point | null>(() => spawnFood(createSnake(), () => 0.5));
  const [direction, setDirection] = useState<Direction>("right");
  const [status, setStatus] = useState<Status>("ready");
  const [score, setScore] = useState(0);
  const [best, setBest] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    const saved = Number(localStorage.getItem(BEST_KEY));
    return Number.isNaN(saved) ? 0 : saved;
  });
  const [speed, setSpeed] = useState(BASE_INTERVAL); // 当前每格耗时（ms）

  // 用队列缓存按键，避免两次 tick 之间连按导致反向自杀
  const queueRef = useRef<Direction[]>([]);
  const directionRef = useRef<Direction>("right");
  const statusRef = useRef<Status>("ready");

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const reset = useCallback(() => {
    const fresh = createSnake();
    setSnake(fresh);
    setFood(spawnFood(fresh));
    setDirection("right");
    directionRef.current = "right";
    queueRef.current = [];
    setScore(0);
    setSpeed(BASE_INTERVAL);
    setStatus("ready");
  }, []);

  const start = useCallback(() => {
    if (statusRef.current === "over") {
      // 结束后按开始 = 重开
      const fresh = createSnake();
      setSnake(fresh);
      setFood(spawnFood(fresh));
      setDirection("right");
      directionRef.current = "right";
      queueRef.current = [];
      setScore(0);
      setSpeed(BASE_INTERVAL);
    }
    setStatus("running");
  }, []);

  const togglePause = useCallback(() => {
    setStatus((s) => {
      if (s === "running") return "paused";
      if (s === "paused" || s === "ready") return "running";
      return s;
    });
  }, []);

  const speedUp = useCallback(() => {
    setSpeed((s) => Math.max(1, Math.round(s * SPEED_UP_FACTOR)));
  }, []);

  const slowDown = useCallback(() => {
    setSpeed((s) => Math.min(BASE_INTERVAL, Math.round(s * SLOW_DOWN_FACTOR)));
  }, []);

  const turn = useCallback((dir: Direction) => {
    const last = queueRef.current.at(-1) ?? directionRef.current;
    if (dir === last || dir === OPPOSITE[last]) return;
    if (queueRef.current.length < 2) queueRef.current.push(dir);
  }, []);

  // 游戏主循环
  useEffect(() => {
    if (status !== "running") return;

    const id = window.setInterval(() => {
      const queued = queueRef.current.shift();
      const dir = queued ?? directionRef.current;
      if (queued) {
        directionRef.current = queued;
        setDirection(queued);
      }

      setSnake((prev) => {
        if (!food) return prev;
        const result = step(prev, dir, food);

        if (result.dead) {
          setStatus("over");
          setBest((b) => {
            const next = Math.max(b, score);
            localStorage.setItem(BEST_KEY, String(next));
            return next;
          });
          return prev;
        }

        if (result.ate) {
          setScore((s) => s + 1);
          setFood(result.food);
        }
        return result.snake;
      });
    }, speed);

    return () => window.clearInterval(id);
  }, [status, score, food, speed]);

  return {
    snake,
    food,
    direction,
    status,
    score,
    best,
    speed,
    turn,
    start,
    togglePause,
    reset,
    speedUp,
    slowDown,
  };
}
