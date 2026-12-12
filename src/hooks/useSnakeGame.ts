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

/** 同时生成一个“我的食物”和一个“大便”（敌蛇的食物），两者互不重叠 */
function makeInitialFoods() {
  const player = createSnake();
  const enemy = createEnemy();
  const food = spawnFoodAvoiding([player, enemy], () => 0.5);
  const poop = spawnFoodAvoiding([player, enemy], () => 0.5, food ? [food] : []);
  return { food, poop };
}

export function useSnakeGame() {
  const [snake, setSnake] = useState<Point[]>(createSnake);
  const [enemy, setEnemy] = useState<Point[]>(createEnemy);
  const [food, setFood] = useState<Point | null>(() => makeInitialFoods().food);
  const [poop, setPoop] = useState<Point | null>(() => makeInitialFoods().poop);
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
  const foodRef = useRef<Point | null>(makeInitialFoods().food);
  const poopRef = useRef<Point | null>(makeInitialFoods().poop);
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
    const freshPoop = spawnFoodAvoiding(
      [fresh, freshEnemy],
      Math.random,
      freshFood ? [freshFood] : []
    );
    snakeRef.current = fresh;
    enemyRef.current = freshEnemy;
    enemyDirRef.current = "right";
    foodRef.current = freshFood;
    poopRef.current = freshPoop;
    directionRef.current = "right";
    queueRef.current = [];
    setSnake(fresh);
    setEnemy(freshEnemy);
    setFood(freshFood);
    setPoop(freshPoop);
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
      const poopNow = poopRef.current;
      if (!foodNow || !poopNow) return;

      // 玩家移动（含撞墙/撞自己/吃食物判定）
      const playerResult = step(player, dir, foodNow);

      // 敌蛇以吃大便为目标移动：避开墙、自身与玩家当前蛇身
      const enemyDir = pickEnemyDirection(
        enemyNow,
        enemyDirRef.current,
        player,
        Math.random,
        poopNow
      );
      let enemyNext = enemyNow;
      let enemyAte = false;
      if (enemyDir !== null) {
        const d = DELTA[enemyDir];
        const nextHead = {
          x: enemyNow[0].x + d.x,
          y: enemyNow[0].y + d.y,
        };
        // 敌蛇头落到大便上才算吃到（与玩家的食物互不影响）
        enemyAte = nextHead.x === poopNow.x && nextHead.y === poopNow.y;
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
        // 谁吃了就补谁：玩家吃掉食物补“我的食物”，敌蛇吃掉大便补“大便”
        let newFood: Point | null = foodNow;
        let newPoop: Point | null = poopNow;
        if (playerResult.ate) {
          newFood = spawnFoodAvoiding(
            [playerResult.snake, enemyNext],
            Math.random,
            newPoop ? [newPoop] : []
          );
          setScore((s) => s + 1);
        }
        if (enemyAte) {
          newPoop = spawnFoodAvoiding(
            [playerResult.snake, enemyNext],
            Math.random,
            newFood ? [newFood] : []
          );
        }
        foodRef.current = newFood;
        setFood(newFood);
        poopRef.current = newPoop;
        setPoop(newPoop);
      }
    }, speed);

    return () => window.clearInterval(id);
  }, [status, speed, score]);

  return {
    snake,
    enemy,
    food,
    poop,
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
