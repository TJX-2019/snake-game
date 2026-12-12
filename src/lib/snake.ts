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

/** 随机生成一个不在任意蛇身上、也不在额外占用格上的食物位置；返回 null 表示棋盘已满 */
export function spawnFoodAvoiding(
  snakes: Point[][],
  rng: () => number = Math.random,
  extra: Point[] = []
): Point | null {
  const occupied = new Set(
    [...snakes.flat(), ...extra].map((p) => `${p.x},${p.y}`)
  );
  const free: Point[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return null;
  return free[Math.floor(rng() * free.length)];
}

export type FoodKind = "apple" | "poop";
export type Food = Point & { kind: FoodKind };

/** 随机生成一个食物（随机为苹果或大便），不在任意蛇身上；返回 null 表示棋盘已满 */
export function spawnRandomFood(
  snakes: Point[][],
  rng: () => number = Math.random
): Food | null {
  const point = spawnFoodAvoiding(snakes, rng);
  if (!point) return null;
  return { ...point, kind: rng() < 0.5 ? "apple" : "poop" };
}

/** 随机生成一个不在蛇身上的食物位置；返回 null 表示棋盘已满 */
export function spawnFood(
  snake: Point[],
  rng: () => number = Math.random
): Point | null {
  return spawnFoodAvoiding([snake], rng);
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

/** 创建第二条蛇（随机游走的敌蛇），默认在棋盘左上角 */
export function createEnemy(): Point[] {
  return [
    { x: 2, y: 2 },
    { x: 1, y: 2 },
    { x: 0, y: 2 },
  ];
}

/**
 * 为敌蛇挑选一个安全方向：优先以吃食物为目标，用 BFS 求到食物的最短路径；
 * 无法到达（或未提供食物）时退化为随机安全方向。
 * 安全方向要求：不反向、不撞墙、不撞自身（尾巴除外）与障碍物。
 * 无路可走时返回 null（本帧不动）。
 */
export function pickEnemyDirection(
  snake: Point[],
  current: Direction,
  obstacles: Point[],
  rng: () => number = Math.random,
  food?: Point
): Direction | null {
  const head = snake[0];
  const body = snake.slice(0, -1); // 尾巴会移开，不算障碍
  const blocked = new Set(
    [...body, ...obstacles].map((p) => `${p.x},${p.y}`)
  );

  // 有目标食物时，先用 BFS 找最短路径，走出第一步
  if (food) {
    const next = bfsNextStep(head, food, blocked);
    if (next) {
      const dir = directionBetween(head, next);
      // 反向即撞向自己的脖子（已被 blocked 排除），这里再做一次兜底
      if (dir !== OPPOSITE[current]) return dir;
    }
  }

  const dirs: Direction[] = ["up", "down", "left", "right"];
  const candidates = dirs.filter((dir) => {
    if (dir === OPPOSITE[current]) return false;
    const d = DELTA[dir];
    const nx = head.x + d.x;
    const ny = head.y + d.y;
    if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) return false;
    return !blocked.has(`${nx},${ny}`);
  });
  if (candidates.length === 0) return null;
  return candidates[Math.floor(rng() * candidates.length)];
}

/** 返回从 a 到相邻格 b 的方向（a、b 必须正交相邻） */
function directionBetween(a: Point, b: Point): Direction {
  if (b.x > a.x) return "right";
  if (b.x < a.x) return "left";
  if (b.y > a.y) return "down";
  return "up";
}

/** 用 BFS 求从 start 到 food 的最短路径，返回路径上的第一格；无法到达返回 null */
function bfsNextStep(
  start: Point,
  food: Point,
  blocked: Set<string>
): Point | null {
  const startKey = `${start.x},${start.y}`;
  const foodKey = `${food.x},${food.y}`;
  const prev = new Map<string, string>();
  const visited = new Set<string>([startKey]);
  prev.set(startKey, "");

  const queue: Point[] = [start];
  while (queue.length) {
    const cur = queue.shift()!;
    const curKey = `${cur.x},${cur.y}`;
    if (curKey === foodKey) break;
    for (const dir of ["up", "down", "left", "right"] as Direction[]) {
      const d = DELTA[dir];
      const nx = cur.x + d.x;
      const ny = cur.y + d.y;
      if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue;
      const key = `${nx},${ny}`;
      if (visited.has(key) || blocked.has(key)) continue;
      visited.add(key);
      prev.set(key, curKey);
      queue.push({ x: nx, y: ny });
    }
  }

  if (!prev.has(foodKey)) return null;

  // 从食物回溯到起点的下一格
  let node = foodKey;
  while (prev.get(node) !== startKey) {
    const parent = prev.get(node);
    if (parent === undefined) return null; // 理论上不会发生
    node = parent;
  }
  const [x, y] = node.split(",").map(Number);
  return { x, y };
}

/** 将蛇沿指定方向移动一格；grow 为 true 时不掉落尾巴（吃到食物变长） */
export function moveSnake(
  snake: Point[],
  direction: Direction,
  grow = false
): Point[] {
  const head = snake[0];
  const d = DELTA[direction];
  const next = { x: head.x + d.x, y: head.y + d.y };
  return [next, ...(grow ? snake : snake.slice(0, -1))];
}

/** 判断 a 的蛇头是否撞进 b 的蛇身 */
export function headHits(a: Point[], b: Point[]): boolean {
  const head = a[0];
  return b.some((p) => p.x === head.x && p.y === head.y);
}
