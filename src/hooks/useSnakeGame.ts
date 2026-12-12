"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  createEnemy,
  createSnake,
  DELTA,
  headHits,
  moveSnake,
  pickEnemyDirection,
  spawnRandomFood,
  step,
  type Direction,
  type Food,
  type Point,
  type Status,
  OPPOSITE,
} from "@/lib/snake";

const BASE_INTERVAL = 500; // 最慢速度：500ms/格
const SPEED_UP_FACTOR = 0.8; // Q 键：加快 20%
const SLOW_DOWN_FACTOR = 1.2; // W 键：减慢 20%

const BEST_KEY = "snake-best-score";

/** 生成一个随机食物（苹果或大便），使用固定随机数保证初始渲染稳定 */
function makeInitialFood(): Food | null {
  return spawnRandomFood([createSnake(), createEnemy()], () => 0.5);
}

export function useSnakeGame() {
  const [snake, setSnake] = useState<Point[]>(createSnake);
  const [enemy, setEnemy] = useState<Point[]>(createEnemy);
  const [food, setFood] = useState<Food | null>(makeInitialFood);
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
  const foodRef = useRef<Food | null>(makeInitialFood());
  const directionRef = useRef<Direction>("right");
  const queueRef = useRef<Direction[]>([]);
  const statusRef = useRef<Status>("ready");

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const setup = useCallback(() => {
    const fresh = createSnake();
    const freshEnemy = createEnemy();
    const freshFood = spawnRandomFood([fresh, freshEnemy]);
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

      const gameOver = () => {
        setStatus("over");
        setBest((b) => {
          const next = Math.max(b, score);
          localStorage.setItem(BEST_KEY, String(next));
          return next;
        });
      };

      // 玩家移动（含撞墙/撞自己/吃到食物判定）
      const playerResult = step(player, dir, foodNow);

      // 玩家误吃大便：立即失败
      if (playerResult.ate && foodNow.kind === "poop") {
        gameOver();
        return;
      }

      // 玩家撞墙/撞自己：失败
      if (playerResult.dead) {
        gameOver();
        return;
      }

      // 敌蛇只追大便；苹果是危险物，需避开
      const target =
        foodNow.kind === "poop"
          ? { x: foodNow.x, y: foodNow.y }
          : undefined;
      const obstacles =
        foodNow.kind === "apple"
          ? [...player, { x: foodNow.x, y: foodNow.y }]
          : player;
      const enemyDir = pickEnemyDirection(
        enemyNow,
        enemyDirRef.current,
        obstacles,
        Math.random,
        target
      );

      let enemyNext = enemyNow;
      let enemyAtePoop = false;
      let enemyAteApple = false;
      if (enemyDir !== null) {
        const d = DELTA[enemyDir];
        const nextHead = {
          x: enemyNow[0].x + d.x,
          y: enemyNow[0].y + d.y,
        };
        // 敌蛇头落到食物上：吃到大便才变长，吃到苹果则死亡
        if (nextHead.x === foodNow.x && nextHead.y === foodNow.y) {
          if (foodNow.kind === "poop") enemyAtePoop = true;
          else enemyAteApple = true;
        }
        enemyNext = moveSnake(enemyNow, enemyDir, enemyAtePoop);
        enemyDirRef.current = enemyDir;
      }
      enemyRef.current = enemyNext;
      setEnemy(enemyNext);

      // 敌蛇误吃苹果：死亡，重生一条新敌蛇，并补一个新食物
      if (enemyAteApple) {
        const freshEnemy = createEnemy();
        enemyRef.current = freshEnemy;
        setEnemy(freshEnemy);
        const newFood = spawnRandomFood([playerResult.snake, freshEnemy]);
        foodRef.current = newFood;
        setFood(newFood);
        return;
      }

      // 玩家撞到敌蛇，或敌蛇撞到玩家，都算玩家失败
      const hitEnemy =
        headHits(playerResult.snake, enemyNext) ||
        headHits(enemyNext, playerResult.snake);
      if (hitEnemy) {
        gameOver();
        return;
      }

      snakeRef.current = playerResult.snake;
      setSnake(playerResult.snake);

      // 谁吃了就补谁：玩家吃苹果得分，敌蛇吃大便变长
      if (playerResult.ate || enemyAtePoop) {
        const newFood = spawnRandomFood([playerResult.snake, enemyNext]);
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
