export type Point = { x: number; y: number };
export type Direction = "up" | "down" | "left" | "right";
export type Status = "ready" | "running" | "paused" | "over";

export const COLS = 20;
export const ROWS = 20;

export const OPPOSITE: Record<Direction, Direction> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

export const DELTA: Record<Direction, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export function createSnake(): Point[] {
  const midY = Math.floor(ROWS / 2);
  const midX = Math.floor(COLS / 2);
  return [
    { x: midX, y: midY },
    { x: midX - 1, y: midY },
    { x: midX - 2, y: midY },
  ];
}

/** 随机生成一个不在蛇身上的食物位置；返回 null 表示棋盘已满 */
export function spawnFood(
  snake: Point[],
  rng: () => number = Math.random
): Point | null {
  const occupied = new Set(snake.map((p) => `${p.x},${p.y}`));
  const free: Point[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return null;
  return free[Math.floor(rng() * free.length)];
}

/** 单步推进：返回新的蛇、食物与是否吃到食物 */
export function step(
  snake: Point[],
  direction: Direction,
  food: Point
): { snake: Point[]; food: Point | null; ate: boolean; dead: boolean } {
  const head = snake[0];
  const d = DELTA[direction];
  const next: Point = { x: head.x + d.x, y: head.y + d.y };

  // 撞墙
  if (next.x < 0 || next.x >= COLS || next.y < 0 || next.y >= ROWS) {
    return { snake, food, ate: false, dead: true };
  }

  const ate = next.x === food.x && next.y === food.y;
  // 未吃到食物时尾巴会移开，因此不算撞到自身
  const body = ate ? snake : snake.slice(0, -1);
  if (body.some((p) => p.x === next.x && p.y === next.y)) {
    return { snake, food, ate: false, dead: true };
  }

  const newSnake = [next, ...body];
  return {
    snake: newSnake,
    food: ate ? spawnFood(newSnake) : food,
    ate,
    dead: false,
  };
}
