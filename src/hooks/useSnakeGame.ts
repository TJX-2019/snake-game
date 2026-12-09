"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  createEnemy,
  createSnake,
  DELTA,
  headHits,
  moveSnake,
  pickEnemyDirection,
  spawnFoodAvoiding,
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
  const [enemy, setEnemy] = useState<Point[]>(createEnemy);
  const [food, setFood] = useState<Point | null>(() =>
    spawnFoodAvoiding([createSnake(), createEnemy()], () => 0.5)
  );
  const [direction, setDirection] = useState<Direction>("right");
  const [status, setStatus] = useState<Status>("ready");
  const [score, setScore] = useState(0);
  const [best, setBest] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    const saved = Number(localStorage.getItem(BEST_KEY));
    return Number.isNaN(saved) ? 0 : saved;
  });
  const [speed, setSpeed] = useState(BASE_INTERVAL); // 当前每格耗时（ms）

  // 权威状态放在 ref 中，游戏循环内读取的都是最新值
  const snakeRef = useRef<Point[]>(createSnake());
  const enemyRef = useRef<Point[]>(createEnemy());
  const enemyDirRef = useRef<Direction>("right");
  const foodRef = useRef<Point | null>(
    spawnFoodAvoiding([createSnake(), createEnemy()], () => 0.5)
  );
  const directionRef = useRef<Direction>("right");
  const queueRef = useRef<Direction[]>([]);
  const statusRef = useRef<Status>("ready");

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const setup = useCallback(() => {
    const fresh = createSnake();
    const freshEnemy = createEnemy();
    const freshFood = spawnFoodAvoiding([fresh, freshEnemy]);
    snakeRef.current = fresh;
    enemyRef.current = freshEnemy;
    enemyDirRef.current = "right";
    foodRef.current = freshFood;
    directionRef.current = "right";
    queueRef.current = [];
    setSnake(fresh);
    setEnemy(freshEnemy);
    setFood(freshFood);
    setDirection("right");
    setScore(0);
    setSpeed(BASE_INTERVAL);
  }, []);

  const reset = useCallback(() => {
    setup();
    setStatus("ready");
  }, [setup]);

  const start = useCallback(() => {
    if (statusRef.current === "over") setup();
    setStatus("running");
  }, [setup]);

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

  // 游戏主循环：玩家与敌蛇同帧移动
  useEffect(() => {
    if (status !== "running") return;

    const id = window.setInterval(() => {
      const queued = queueRef.current.shift();
      const dir = queued ?? directionRef.current;
      if (queued) {
        directionRef.current = queued;
        setDirection(queued);
      }

      const player = snakeRef.current;
      const enemyNow = enemyRef.current;
      const foodNow = foodRef.current;
      if (!foodNow) return;

      // 玩家移动（含撞墙/撞自己/吃食物判定）
      const playerResult = step(player, dir, foodNow);

      // 敌蛇以吃食物为目标移动：避开墙、自身与玩家当前蛇身
      const enemyDir = pickEnemyDirection(
        enemyNow,
        enemyDirRef.current,
        player,
        Math.random,
        foodNow
      );
      let enemyNext = enemyNow;
      let enemyAte = false;
      if (enemyDir !== null) {
        const d = DELTA[enemyDir];
        const nextHead = {
          x: enemyNow[0].x + d.x,
          y: enemyNow[0].y + d.y,
        };
        // 本帧食物没被玩家吃掉时，敌蛇头落到食物上才算吃到
        enemyAte =
          !playerResult.ate &&
          nextHead.x === foodNow.x &&
          nextHead.y === foodNow.y;
        enemyNext = moveSnake(enemyNow, enemyDir, enemyAte);
        enemyDirRef.current = enemyDir;
      }
      enemyRef.current = enemyNext;
      setEnemy(enemyNext);

      // 玩家撞到敌蛇，或敌蛇撞到玩家，都算玩家失败
      const hitEnemy =
        !playerResult.dead &&
        (headHits(playerResult.snake, enemyNext) ||
          headHits(enemyNext, playerResult.snake));

      if (playerResult.dead || hitEnemy) {
        setStatus("over");
        setBest((b) => {
          const next = Math.max(b, score);
          localStorage.setItem(BEST_KEY, String(next));
          return next;
        });
        return;
      }

      snakeRef.current = playerResult.snake;
      setSnake(playerResult.snake);

      if (playerResult.ate || enemyAte) {
        // 食物被任意一条蛇吃掉后，重新生成并避开两条蛇
        const newFood = spawnFoodAvoiding([playerResult.snake, enemyNext]);
        foodRef.current = newFood;
        setFood(newFood);
        if (playerResult.ate) setScore((s) => s + 1);
      }
    }, speed);

    return () => window.clearInterval(id);
  }, [status, speed, score]);

  return {
    snake,
    enemy,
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
