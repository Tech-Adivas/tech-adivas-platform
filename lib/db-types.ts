/** Minimal database surface used by services, satisfied by lib/platform's adapter and by the test adapter. */
export interface Stmt {
  bind(...values: unknown[]): Stmt;
  first<T = any>(): Promise<T | null>;
  all<T = any>(): Promise<{results: T[]}>;
  run(): Promise<{meta: {changes: number}}>;
}
export interface Db {
  prepare(sql: string): Stmt;
  batch(statements: Stmt[]): Promise<unknown[]>;
}
