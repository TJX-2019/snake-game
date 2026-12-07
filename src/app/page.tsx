import SnakeGame from "@/components/SnakeGame";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 bg-zinc-50 px-4 py-10 font-sans dark:bg-black">
      <header className="text-center">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          🐍 贪吃蛇
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Next.js + TypeScript 实现
        </p>
      </header>
      <SnakeGame />
    </main>
  );
}
