import assert from "node:assert/strict";
import { test } from "node:test";
import { COLS, createSnake, OPPOSITE, ROWS, spawnFood, step } from "./snake.ts";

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
