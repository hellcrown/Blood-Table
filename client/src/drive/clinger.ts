/**
 * 勿停 · 挡风玻璃上趴着的东西（纯逻辑，无 three/React 依赖，node 可单测）
 *
 * 驾驶员看不清路的原因就是它：从开局起就趴在挡风玻璃左半边、头朝着驾驶员，横在「路面成像」那条带上——
 * 左边的路因此看不见，只剩右前方一条缝。车一减速它就往驾驶员脸前爬，越慢挡得越死；开快了退回去。
 * 它不参与任何规则判定（不伤车、不吃人），纯粹是视野遮挡 + 氛围。
 * 3D 模型在 scene/clinger.ts，这里只有「爬到哪」的数值口径。
 */

/** 车速 ≥ 此值（km/h）它老老实实趴在左边 */
export const CLINGER_STAY_SPEED = 48;
/** 车速 ≤ 此值（km/h）它整个贴到驾驶员脸前 */
export const CLINGER_FACE_SPEED = 10;
/** 爬动速率（/s）：油门一松，两秒左右就凑过来；踩下油门也是两秒左右退回去 */
export const CLINGER_CRAWL_RATE = 1.6;
/** 它开始/停止爬动时刮一声玻璃；两次刮玻璃之间的最短间隔（ms） */
export const CLINGER_SCRATCH_MS = 1_500;
/** 开局提示「挡风玻璃上趴着个东西」的时长（ms） */
export const CLINGER_TIP_MS = 9_000;

/** 它该爬到哪：0=趴在左边，1=贴到驾驶员脸前（随车速线性变化，钳在 0..1） */
export function clingerCreep(speed: number): number {
  if (Number.isNaN(speed)) return 0; // 异常车速当作「开得够快」：别让它无缘无故贴到脸前
  return Math.min(1, Math.max(0, (CLINGER_STAY_SPEED - speed) / (CLINGER_STAY_SPEED - CLINGER_FACE_SPEED)));
}
