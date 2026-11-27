/**
 * 勿停 · 挡风玻璃上趴着的东西（three.js；零素材：几段胶囊体按玻璃平面上的坐标直接摆）
 *
 * 驾驶员看不清路的原因就是它：开局就趴在挡风玻璃左下角、头朝着驾驶员，横在「路面成像」那条带上——
 * 左边的路因此看不见，只剩右前方一条缝。车一减速它往驾驶员脸前爬（creep 0→1，口径在 drive/clinger.ts），
 * 四肢迈步、刮着玻璃；它不参与任何规则判定，纯粹是视野遮挡 + 氛围。
 *
 * 不用 Figure 的关节层级：趴在倾斜玻璃上要反着算每个关节，不好调。这里肢体只分上下两节，
 * 直接给「根部位置 + 相对头方向的夹角」，每节挡住哪块画面都能算清楚。
 *
 * 坐标系：挂在车体上。「玻璃系」x=沿玻璃向上的坡向、y=横向（正=朝驾驶员）、z=朝车外，
 * 原点在挡风玻璃正中（驾驶舱 A 柱下沿 (±1.02,0.97,−1.0) → 前顶梁 (±0.84,1.47,−0.5) 这块斜面）。
 * 驾驶员眼睛在 (0.37,1.2,0.1)，离玻璃只有约 0.6 米——所以它看着很大。
 */
import * as THREE from 'three';

/** 挡风玻璃斜面：下沿中点与上沿中点（与 cockpit.ts 的 A 柱下沿 / 前顶梁一致） */
const GLASS_BOTTOM = new THREE.Vector3(0, 0.97, -1.0);
const GLASS_TOP = new THREE.Vector3(0, 1.47, -0.5);
/** 骨盆的横向位置（米，车体系）：趴着时 / 贴到驾驶员脸前时。
 *  驾驶员眼睛在 x=0.37：趴着时头的右沿在正前方左侧约 7°，左边的路全被挡住；
 *  贴到脸前时头正好在两眼之间（驾驶员只剩右前方二十多度的一条缝） */
const REST_X = -0.34;
const FACE_X = -0.12;
/** 骨盆沿玻璃坡向的位置（米，0=玻璃正中，正=朝车顶）：略低于正中，身体正好横在路面成像那条带上 */
const PELVIS_UP_SLOPE = -0.03;
/** 身体轴线低头的角度（rad）：头朝驾驶员一侧偏低，脚翘向左上角 */
const TILT = 0.35;
const SIZE = 1;

interface Limb {
  upper: THREE.Mesh;
  lower: THREE.Mesh;
  palm: THREE.Mesh;
  /** 根部（肩/髋）在身体系里的位置 */
  at: [number, number];
  lenU: number;
  lenL: number;
  /** 基准朝向：相对「头的方向」的夹角（朝 +x 为正），上段 / 下段 */
  base: [number, number];
  /** 迈步时上下段的摆幅（rad） */
  swing: [number, number];
  z: number;
  arm: boolean;
  phase: number;
}

/** 在身体平面里摆一节肢：从 (x,y) 出发、相对「头的方向」偏 angle（朝 +x 为正）、长 len；返回末端 */
function lay(mesh: THREE.Mesh, x: number, y: number, angle: number, len: number, z: number): [number, number] {
  const ex = x + Math.sin(angle) * len;
  const ey = y + Math.cos(angle) * len;
  mesh.position.set((x + ex) / 2, (y + ey) / 2, z);
  mesh.rotation.z = -angle;
  return [ex, ey];
}

export class Clinger {
  readonly group = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly torso: THREE.Mesh;
  private readonly head: THREE.Mesh;
  private readonly eyes: THREE.Mesh[];
  private readonly limbs: Limb[] = [];
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private readonly tmpSide = new THREE.Vector3();
  private readonly tmpQ = new THREE.Quaternion();

  constructor(car: THREE.Object3D) {
    // 玻璃系：原点在斜面正中，x=坡向（朝车顶），y=横向（朝驾驶员），z=朝车外（坡向 × 横向）
    const slope = GLASS_TOP.clone().sub(GLASS_BOTTOM).normalize();
    const normal = new THREE.Vector3().crossVectors(slope, new THREE.Vector3(1, 0, 0)).normalize();
    const basis = new THREE.Matrix4().makeBasis(slope, new THREE.Vector3(1, 0, 0), normal);
    this.group.position.copy(GLASS_BOTTOM).add(GLASS_TOP).multiplyScalar(0.5);
    this.group.quaternion.setFromRotationMatrix(basis);
    car.add(this.group);

    const skin = this.mat(new THREE.MeshStandardMaterial({ color: 0x9a9fa6, roughness: 0.3, metalness: 0.06 }));
    const limbSkin = this.mat(new THREE.MeshStandardMaterial({ color: 0x70757c, roughness: 0.36, metalness: 0.06 }));
    const eyeMat = this.mat(new THREE.MeshBasicMaterial({ color: 0xffd98a, fog: false, toneMapped: false }));

    this.torso = this.mesh(new THREE.CapsuleGeometry(0.1, 0.16, 6, 12), skin);
    this.torso.position.set(0, 0.2, 0.1);
    // 头偏大、眼睛偏大：像趴在玻璃上盯着你看的小东西，离驾驶员不到一米，表情要读得出来
    this.head = this.mesh(new THREE.SphereGeometry(0.105, 18, 14), skin);
    this.head.position.set(0, 0.52, 0.105);
    this.eyes = [-1, 1].map(() => {
      const e = this.mesh(new THREE.SphereGeometry(0.026, 10, 8), eyeMat);
      this.head.add(e);
      return e;
    });
    const palmGeo = new THREE.SphereGeometry(0.045, 8, 6);
    this.geos.push(palmGeo);
    const limb = (
      arm: boolean,
      at: [number, number],
      lenU: number,
      lenL: number,
      base: [number, number],
      swing: [number, number],
      phase: number,
    ): void => {
      const r = arm ? 0.034 : 0.048;
      const z = r + 0.004;
      this.limbs.push({
        upper: this.mesh(new THREE.CapsuleGeometry(r, lenU - r, 4, 8), limbSkin),
        lower: this.mesh(new THREE.CapsuleGeometry(r * 0.82, lenL - r, 4, 8), limbSkin),
        palm: new THREE.Mesh(palmGeo, limbSkin),
        at,
        lenU,
        lenL,
        base,
        swing,
        z,
        arm,
        phase,
      });
    };
    // 四肢张开扒住玻璃：两条腿伸向左上角，靠车顶的手伸向顶梁，靠仪表台的手顺着玻璃下沿伸向驾驶员
    limb(false, [-0.07, 0.02], 0.27, 0.25, [(186 * Math.PI) / 180, (184 * Math.PI) / 180], [0.2, 0.16], Math.PI);
    limb(false, [0.07, 0.02], 0.27, 0.25, [(146 * Math.PI) / 180, (168 * Math.PI) / 180], [0.24, 0.18], 0);
    limb(true, [-0.1, 0.31], 0.2, 0.18, [(-28 * Math.PI) / 180, (8 * Math.PI) / 180], [0.18, 0.22], 0);
    limb(true, [0.1, 0.31], 0.2, 0.18, [(62 * Math.PI) / 180, (26 * Math.PI) / 180], [0.2, 0.24], Math.PI);
    for (const l of this.limbs) {
      l.palm.scale.set(1, 1.15, 0.45);
      l.palm.position.z = 0.02;
    }

    this.body.scale.setScalar(SIZE);
    this.group.add(this.body);
    this.body.add(this.torso, this.head, ...this.limbs.flatMap((l) => [l.upper, l.lower, l.palm]));
  }

  private mat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  private mesh(geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh {
    this.geos.push(geo);
    return new THREE.Mesh(geo, mat);
  }

  /**
   * 每帧：creep 0..1（趴在左边 → 贴到驾驶员脸前）；crawling 0..1（正在爬动的幅度，四肢迈步）；
   * excited 0..1（附近有夜行者被惊动/扒着车时更躁动）；camera 是它盯着看的镜头。
   */
  update(creep: number, crawling: number, excited: number, camera: THREE.Object3D, now: number): void {
    const t = now / 1000;
    const agit = Math.min(1, Math.max(0, excited));
    this.body.position.set(PELVIS_UP_SLOPE, REST_X + (FACE_X - REST_X) * creep + Math.sin(t * 1.2) * 0.012, 0);
    this.body.rotation.z = TILT + Math.sin(t * 0.8) * 0.015 + Math.sin(t * 23) * 0.01 * agit;

    // 呼吸：身体贴着玻璃的那一面鼓起来又贴回去
    const breath = 0.5 + 0.5 * Math.sin(t * (1.7 + agit * 2.5));
    this.torso.scale.set(1 + 0.03 * breath, 1, 1 + 0.12 * breath);
    this.head.position.z = 0.105 + 0.012 * breath;

    for (const l of this.limbs) {
      const step = Math.sin(t * 12 + l.phase) * crawling;
      // 偶尔屈起指节敲一下玻璃（兴奋时敲得勤、敲得重）
      const tap = Math.sin(t * (2.4 + agit * 7) + l.phase * 1.7);
      const twitch = tap > 0.86 ? (tap - 0.86) * 3 * (0.05 + agit * 0.12) : 0;
      const [ex, ey] = lay(l.upper, l.at[0], l.at[1], l.base[0] + step * l.swing[0] + twitch, l.lenU, l.z);
      const [hx, hy] = lay(l.lower, ex, ey, l.base[1] + step * l.swing[1] - twitch * 0.8, l.lenL, l.z);
      l.palm.position.set(hx, hy, 0.02 + twitch * 0.3);
    }

    // 它一直在盯着车里看：两只眼睛长在头朝向镜头的那一面，镜头在哪它就看到哪
    this.head.getWorldPosition(this.tmpA);
    camera.getWorldPosition(this.tmpB);
    const dir = this.tmpB.sub(this.tmpA).normalize();
    this.body.getWorldQuaternion(this.tmpQ);
    dir.applyQuaternion(this.tmpQ.invert());
    const side = this.tmpSide.set(dir.y, -dir.x, 0).normalize(); // 贴着玻璃平面、与视线垂直：两眼沿它分开
    this.eyes.forEach((e, i) => {
      e.position.copy(dir).multiplyScalar(0.098).addScaledVector(side, (i === 0 ? -1 : 1) * 0.044);
    });
  }

  dispose(): void {
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
  }
}
