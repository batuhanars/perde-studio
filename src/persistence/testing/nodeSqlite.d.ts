/**
 * `node:sqlite` için asgari tip bildirimi. `@types/node` EKLENMEZ (contract
 * K8: React Native'in global tiplerini kirletir); testin kullandığı yüzey
 * burada elle yazıldı.
 */
declare module 'node:sqlite' {
  type Value = string | number | null;
  export class DatabaseSync {
    constructor(location: string);
    exec(sql: string): void;
    prepare(sql: string): {
      run(...params: Value[]): unknown;
      all(...params: Value[]): unknown[];
    };
    close(): void;
  }
}
