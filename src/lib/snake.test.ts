import assert from "node:assert/strict";
import { test } from "node:test";
import {
  COLS,
  createEnemy,
  createSnake,
  headHits,
  moveSnake,
  OPPOSITE,
  pickEnemyDirection,
  ROWS,
  spawnFood,
  spawnFoodAvoiding,
  spawnRandomFood,
  step,
} from "./snake.ts";

const at = (x: number, y: number) => ({ x, y });

test("蛇初始在棋盘中央且不重复", () => {
  const snake = createSnake();
  assert.equal(snake.length, 3);
  assert.equal(new Set(snake.map((p) => `${p.x},${p.y}`)).size, 3);
  for (const p of snake) {
    assert.ok(p.x >= 0 && p.x < COLS && p.y >= 0 && p.y < ROWS);
  }
});

test("食物不会生成在蛇身上", () => {
  const snake = [{ x: 0, y: 0 }];
  // 每次随机都取最小值，应跳过被占据的格子
  const food = spawnFood(snake, () => 0);
  assert.deepEqual(food, at(1, 0));
});

test("棋盘被占满时食物为 null", () => {
  const snake = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) snake.push(at(x, y));
  assert.equal(spawnFood(snake), null);
});

test("前进一格，尾部不变长", () => {
  const snake = [at(3, 3), at(2, 3), at(1, 3)];
  const res = step(snake, "right", at(9, 9));
  assert.equal(res.dead, false);
  assert.equal(res.ate, false);
  assert.deepEqual(res.snake, [at(4, 3), at(3, 3), at(2, 3)]);
});

test("吃到食物后变长", () => {
  const snake = [at(3, 3), at(2, 3), at(1, 3)];
  const res = step(snake, "right", at(4, 3));
  assert.equal(res.ate, true);
  assert.equal(res.snake.length, 4);
  assert.notEqual(res.food, null);
});

test("撞墙判定", () => {
  const snake = [at(COLS - 1, 0), at(COLS - 2, 0)];
  assert.equal(step(snake, "right", at(0, 5)).dead, true);
  const top = [at(5, 0), at(5, 1)];
  assert.equal(step(top, "up", at(0, 5)).dead, true);
});

test("撞自己判定", () => {
  // 头 (2,2)，身体绕成 U 形，向上会撞到 (2,1)
  const snake = [at(2, 2), at(3, 2), at(3, 1), at(2, 1), at(1, 1), at(1, 2)];
  assert.equal(step(snake, "up", at(9, 9)).dead, true);
});

test("紧贴尾巴移动不算碰撞（尾巴会移开）", () => {
  const snake = [at(2, 2), at(2, 3), at(1, 3), at(1, 2)];
  // 向左进入 (1,2)，即原来是尾巴的位置
  const res = step(snake, "left", at(9, 9));
  assert.equal(res.dead, false);
});

test("OPPOSITE 映射正确", () => {
  assert.equal(OPPOSITE.up, "down");
  assert.equal(OPPOSITE.left, "right");
});

test("随机食物为苹果或大便且不在蛇身上", () => {
  const snake = [{ x: 0, y: 0 }];
  // rng 返回 0：位置取第一个空格，类型为苹果（0 < 0.5）
  const apple = spawnRandomFood([snake], () => 0);
  assert.ok(apple);
  assert.equal(apple.kind, "apple");
  assert.notDeepEqual({ x: apple.x, y: apple.y }, at(0, 0));

  // rng 返回 0.9：位置取最后一个空格，类型为大便（0.9 >= 0.5）
  const poop = spawnRandomFood([snake], () => 0.9);
  assert.ok(poop);
  assert.equal(poop.kind, "poop");
  assert.notDeepEqual({ x: poop.x, y: poop.y }, at(0, 0));
});

test("食物不会生成在任意一条蛇身上", () => {
  const snakes = [[{ x: 0, y: 0 }], [{ x: 1, y: 0 }]];
  const food = spawnFoodAvoiding(snakes, () => 0);
  assert.deepEqual(food, at(2, 0));
});

test("敌蛇初始位置在棋盘内且不与玩家重叠", () => {
  const enemy = createEnemy();
  const player = createSnake();
  const playerSet = new Set(player.map((p) => `${p.x},${p.y}`));
  assert.equal(new Set(enemy.map((p) => `${p.x},${p.y}`)).size, enemy.length);
  for (const p of enemy) {
    assert.ok(p.x >= 0 && p.x < COLS && p.y >= 0 && p.y < ROWS);
    assert.ok(!playerSet.has(`${p.x},${p.y}`));
  }
});

test("moveSnake 前进一格且长度不变", () => {
  const snake = [at(3, 3), at(2, 3), at(1, 3)];
  assert.deepEqual(moveSnake(snake, "right"), [at(4, 3), at(3, 3), at(2, 3)]);
});

test("moveSnake 吃到食物时变长", () => {
  const snake = [at(3, 3), at(2, 3), at(1, 3)];
  assert.deepEqual(moveSnake(snake, "right", true), [
    at(4, 3),
    at(3, 3),
    at(2, 3),
    at(1, 3),
  ]);
});

test("pickEnemyDirection 不会反向或撞墙", () => {
  const snake = [at(1, 0), at(0, 0)]; // 头朝右
  const dir = pickEnemyDirection(snake, "right", [], () => 0);
  assert.ok(dir === "down" || dir === "right");
  assert.notEqual(dir, "left"); // 反向
  assert.notEqual(dir, "up"); // 撞墙
});

test("pickEnemyDirection 有食物时会朝食物方向移动", () => {
  const snake = [at(5, 5), at(5, 6), at(5, 7)];
  // 食物在正右方，应选择向右
  assert.equal(pickEnemyDirection(snake, "up", [], () => 0, at(8, 5)), "right");
  // 食物在正上方，应选择向上
  assert.equal(pickEnemyDirection(snake, "up", [], () => 0, at(5, 2)), "up");
});

test("pickEnemyDirection 食物被阻挡时会绕行", () => {
  // 头 (2,2)，右侧 (3,2) 被障碍占住，食物在 (4,2)，需先绕开
  const snake = [at(2, 2), at(2, 3), at(2, 4)];
  const dir = pickEnemyDirection(snake, "up", [at(3, 2)], () => 0, at(4, 2));
  assert.ok(dir === "up" || dir === "down"); // 先向上/下绕行，而不是直接向右
});

test("pickEnemyDirection 食物无法到达时退回随机安全方向", () => {
  const snake = [at(2, 2), at(2, 3), at(2, 4)];
  // 用一道竖向障碍墙把食物隔开，食物无法到达
  const wall = Array.from({ length: ROWS }, (_, y) => at(3, y));
  const dir = pickEnemyDirection(snake, "up", wall, () => 0, at(5, 2));
  // 向右被墙挡住，退化为在安全方向（上/左）中随机
  assert.ok(dir === "up" || dir === "left");
});

test("pickEnemyDirection 无路可走时返回 null", () => {
  const snake = [at(1, 1), at(1, 2)];
  const obstacles = [at(1, 0), at(0, 1), at(2, 1)];
  assert.equal(pickEnemyDirection(snake, "up", obstacles, () => 0), null);
});

test("headHits 判断蛇头是否撞进对方蛇身", () => {
  assert.equal(headHits([at(1, 1)], [at(2, 2), at(1, 1)]), true);
  assert.equal(headHits([at(0, 0)], [at(1, 1)]), false);
});
