import {
  CircleGeometry, Color, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, HemisphereLight, InstancedMesh, LatheGeometry,
  Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Scene as World, Shape, ShapeGeometry, Vector2,
  Vector3, WebGLRenderer, type BufferGeometry, type Texture,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { calm } from '../theme.ts';
import { cardBack, cardFace, token, wood } from './paint.ts';
import { allInSpot, chipsFor, seatAngle, SEATS_R, type Scene, type SceneSeat } from './scene.ts';

export type Level = 'low' | 'medium' | 'high';
const LEVELS = {
  low: { pixels: 1, smooth: false, shadow: 0, gloss: false, wood: 512 },
  medium: { pixels: 1.5, smooth: true, shadow: 1024, gloss: true, wood: 1024 },
  high: { pixels: 2, smooth: true, shadow: 2048, gloss: true, wood: 2048 },
} as const;

/** Zeiten wie in 2D, siehe DESIGN.md. */
const MOVE = 320;
const TURN = 280;
const STEP = 120;
const ZOOM = 900;
const HOLD = 1_500;

const TABLE_R = 6;
const CARD_W = 1.4;
const CARD_H = 1.96;
const THICK = 0.025;
const CHIP_R = 0.27;
const CHIP_H = 0.085;
const COLORS: Record<number, string> = { 1000: '--ink', 500: '--yellow', 100: '--green', 50: '--blue', 10: '--red', 5: '--muted', 1: '--muted' };

const out = (k: number) => 1 - (1 - k) ** 3;
const smooth = (k: number) => k * k * (3 - 2 * k);

interface Pose {
  x: number;
  y: number;
  z: number;
  /** Drehung auf dem Tisch. */
  spin: number;
  /** Zur Kamera aufgestellt. */
  tilt: number;
  scale: number;
}
interface CardMesh {
  group: Group;
  /** Dreht sich beim Umdecken. */
  flip: Group;
  front: Mesh<BufferGeometry, MeshStandardMaterial>;
  face: string | null;
  pose: Pose;
  /** Wohin sie gerade unterwegs ist. */
  goal: Pose | null;
  moving: Tween | null;
}
interface Pile {
  group: Group;
  amount: number;
}
interface Tween {
  start: number;
  length: number;
  step: (k: number) => void;
  done?: (() => void) | undefined;
}

/** Zeichnet eine `Scene`. Weiß nichts von Regeln, Servern oder verdeckten Karten. */
export class Stage {
  private readonly renderer: WebGLRenderer;
  private readonly world = new World();
  private readonly table = new Group();
  /** Im Hochformat wird der Tisch länger als breit. */
  private long = 1;
  private readonly camera = new PerspectiveCamera(32, 1, 1, 80);
  private readonly controls: OrbitControls;
  private readonly sun: DirectionalLight;
  private readonly cards = new Map<string, CardMesh>();
  private readonly piles = new Map<string, Pile>();
  private readonly faces = new Map<string, Texture>();
  private tweens: Tween[] = [];
  private scene: Scene | null = null;
  private frame = 0;
  private last = 0;
  private slow = 0;
  private readonly home = { at: new Vector3(), target: new Vector3() };
  private zoomed: Tween[] = [];
  private turned = false;
  private alive = true;
  private readonly cardBody: BufferGeometry;
  private readonly cardSide: BufferGeometry;
  private readonly chipBody = new CylinderGeometry(CHIP_R, CHIP_R, CHIP_H * 0.94, 28);
  private readonly chipMark = new CylinderGeometry(CHIP_R * 0.62, CHIP_R * 0.62, CHIP_H, 24);
  private readonly chipPaint = new MeshStandardMaterial({ roughness: 0.55 });
  private readonly markPaint = new MeshStandardMaterial({ roughness: 0.6 });
  private readonly edgePaint = new MeshStandardMaterial({ roughness: 0.7 });
  private readonly backPaint = new MeshStandardMaterial({ roughness: 0.6 });
  private readonly woodPaint: MeshPhysicalMaterial;
  private readonly rimPaint: MeshPhysicalMaterial;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly level: Level,
    private readonly events: {
      /** Nach jedem Bild, damit die Namen an ihren Plätzen bleiben. */
      drawn: () => void;
      /** Ob die Ansicht verdreht ist. */
      turned: (on: boolean) => void;
      /** Die Grafik fiel aus. */
      lost: () => void;
      /** Das Gerät kommt nicht mit. */
      slow: () => void;
    },
  ) {
    const q = LEVELS[level];
    this.renderer = new WebGLRenderer({ canvas, antialias: q.smooth, alpha: true, powerPreference: level === 'low' ? 'low-power' : 'default' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, q.pixels));
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.shadowMap.enabled = q.shadow > 0;
    this.renderer.shadowMap.type = PCFShadowMap;

    if (q.gloss) {
      const maker = new PMREMGenerator(this.renderer);
      const room = new RoomEnvironment();
      this.world.environment = maker.fromScene(room, 0.04).texture;
      this.world.environmentIntensity = 0.35;
      room.dispose();
      maker.dispose();
    }
    this.world.add(new HemisphereLight('#ffffff', '#8a7a68', q.gloss ? 0.9 : 1.5));
    this.sun = new DirectionalLight('#fff4e2', 1.9);
    this.sun.position.set(-5, 12, 4);
    if (q.shadow) {
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(q.shadow, q.shadow);
      Object.assign(this.sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 4, far: 24 });
      this.sun.shadow.radius = 3;
      this.sun.shadow.normalBias = 0.02;
    }
    this.world.add(this.sun);

    const gloss = q.gloss ? { clearcoat: 0.7, clearcoatRoughness: 0.22 } : {};
    this.woodPaint = new MeshPhysicalMaterial({ roughness: 0.55, ...gloss });
    this.rimPaint = new MeshPhysicalMaterial({ roughness: 0.45, ...gloss });
    const top = new Mesh(new CircleGeometry(TABLE_R - 0.35, 96), this.woodPaint);
    top.rotation.x = -Math.PI / 2;
    top.receiveShadow = true;
    // Der Rand ist ein gedrehtes Profil: innen eine Fuge, außen rund.
    const profile = [[5.65, 0], [5.67, -0.03], [5.7, 0.03], [5.78, 0.07], [5.92, 0.07], [6.02, 0.02], [6.06, -0.1], [6.02, -0.28], [5.8, -0.42], [5, -0.5]] as const;
    const rim = new Mesh(new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), 96), this.rimPaint);
    rim.receiveShadow = true;
    this.table.add(top, rim);
    this.world.add(this.table);

    const shape = new Shape();
    const [w, h, r] = [CARD_W / 2, CARD_H / 2, 0.13];
    shape.moveTo(-w + r, -h).lineTo(w - r, -h).quadraticCurveTo(w, -h, w, -h + r).lineTo(w, h - r).quadraticCurveTo(w, h, w - r, h);
    shape.lineTo(-w + r, h).quadraticCurveTo(-w, h, -w, h - r).lineTo(-w, -h + r).quadraticCurveTo(-w, -h, -w + r, -h);
    this.cardSide = new ShapeGeometry(shape, 6);
    const [at, uv] = [this.cardSide.getAttribute('position'), this.cardSide.getAttribute('uv')];
    for (let i = 0; i < uv.count; i++) uv.setXY(i, at.getX(i) / CARD_W + 0.5, at.getY(i) / CARD_H + 0.5);
    this.cardBody = new ExtrudeGeometry(shape, { depth: THICK, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -THICK / 2);

    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enablePan: false, enableDamping: !calm(), dampingFactor: 0.12, minPolarAngle: 0.12, maxPolarAngle: 1.2, rotateSpeed: 0.7 });
    let held = false;
    this.controls.addEventListener('start', () => {
      held = true;
      this.stopZoom();
    });
    this.controls.addEventListener('end', () => (held = false));
    this.controls.addEventListener('change', () => {
      if (held && !this.turned) this.events.turned((this.turned = true));
      this.wake();
    });
    canvas.addEventListener('webglcontextlost', this.onLost);
    this.paint();
  }

  private readonly onLost = (event: Event) => {
    event.preventDefault();
    if (this.alive) this.events.lost();
  };

  /** Farben aus den Tokens, auch nach dem Wechsel von Hell und Dunkel. */
  paint(): void {
    const light = document.documentElement.dataset.theme === 'light';
    this.renderer.toneMappingExposure = light ? 1.05 : 1;
    this.woodPaint.map?.dispose();
    this.woodPaint.map = wood(light, LEVELS[this.level].wood);
    this.woodPaint.needsUpdate = true;
    this.rimPaint.color.set(light ? '#a87b4c' : '#3d281a');
    this.backPaint.map?.dispose();
    this.backPaint.map = cardBack();
    this.backPaint.needsUpdate = true;
    this.edgePaint.color.set(token('--piece'));
    this.markPaint.color.set(token('--piece'));
    for (const texture of this.faces.values()) texture.dispose();
    this.faces.clear();
    for (const card of this.cards.values()) if (card.face) card.front.material.map = this.faceOf(card.face);
    this.wake();
  }

  private faceOf(card: string): Texture {
    let texture = this.faces.get(card);
    if (!texture) this.faces.set(card, (texture = cardFace(card)));
    return texture;
  }

  resize(width: number, height: number): void {
    if (width < 1 || height < 1) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    // Der ganze Tisch passt in die Fläche, hinten bleibt Platz für die Namen.
    const long = Math.min(1.7, Math.max(1, (height / width) * 0.95));
    const lift = long > 1 ? 1.15 : 0.9;
    const half = Math.tan((this.camera.fov * Math.PI) / 360);
    const distance = Math.max((TABLE_R + 0.55) / (half * this.camera.aspect) + 1.5, (TABLE_R * long * Math.sin(lift) + 1.6) / half + 1);
    this.home.target.set(0, 0, height < width ? -0.35 : -0.1);
    this.home.at.set(0, Math.sin(lift) * distance, Math.cos(lift) * distance).add(this.home.target);
    this.controls.minDistance = distance * 0.35;
    this.controls.maxDistance = distance * 1.15;
    this.stopZoom();
    if (Math.abs(long - this.long) > 0.01) {
      this.long = long;
      this.table.scale.z = long;
      if (this.scene) this.show(this.scene, false);
    }
    if (!this.turned) this.goHome();
    this.wake();
  }

  private goHome(): void {
    this.camera.position.copy(this.home.at);
    this.controls.target.copy(this.home.target);
    this.controls.update();
  }

  reset(): void {
    this.stopZoom();
    this.turned = false;
    this.events.turned(false);
    if (calm()) this.goHome();
    else this.fly(this.home.at, this.home.target, 400);
    this.wake();
  }

  /** Wo ein Platz auf der Zeichenfläche liegt, in Pixeln. */
  spotOf(index: number, count: number, front: boolean): { x: number; y: number } {
    const a = seatAngle(index, count, front);
    const spot = this.project(new Vector3(Math.sin(a) * (TABLE_R + 0.5), 0.3, Math.cos(a) * (TABLE_R * this.long + 0.5)));
    // Am Handy ragen die Namen über den Tisch, darum stehen sie dort über den Karten statt darauf.
    if (this.long > 1) spot.y -= Math.abs(Math.sin(a)) * 56;
    // Ganz hinten läge der Name sonst auf den Karten.
    spot.y -= Math.max(0, -Math.cos(a) - 0.5) * 36;
    return spot;
  }
  potSpot(): { x: number; y: number } {
    return this.project(new Vector3(0, 0, 1.45 * this.long));
  }
  private project(at: Vector3): { x: number; y: number } {
    at.project(this.camera);
    return { x: ((at.x + 1) / 2) * this.canvas.clientWidth, y: ((1 - at.y) / 2) * this.canvas.clientHeight };
  }

  /** Neuer Stand. Ohne `lively` liegt alles sofort am Ziel. */
  show(next: Scene, lively: boolean): void {
    const old = this.scene;
    this.scene = next;
    const moving = lively && !calm();
    const wanted = new Map<string, { face: string | null; pose: Pose; order: number }>();
    next.board.forEach((face, i) => {
      const fresh = i - (old?.round === next.round ? old.board.length : 0);
      const gap = Math.min(1.48, 7.4 / Math.max(1, next.board.length));
      wanted.set(`${next.round} board ${i}`, {
        face,
        order: Math.max(0, fresh),
        pose: { x: (i - (Math.max(next.board.length, next.slots) - 1) / 2) * gap, y: 0.02 + (gap < CARD_W ? i * THICK : 0), z: -0.4, spin: 0, tilt: 0, scale: 1 },
      });
    });
    next.seats.forEach((seat, s) => {
      const own = s === 0 && next.front;
      const a = seatAngle(s, next.seats.length, next.front);
      const count = seat.hands.length;
      seat.hands.forEach((cards, h) =>
        cards.forEach((face, i) => {
          const scale = own ? (count > 1 ? 0.95 : 1.35) : count > 1 ? 0.5 : face ? 0.7 : 0.62;
          const gap = Math.min(own ? 0.92 : face ? 0.9 : 0.6, 2.2 / cards.length) * CARD_W * scale;
          const along = (i - (cards.length - 1) / 2) * gap + (h - (count - 1) / 2) * (own ? 2.3 : 1.2);
          const r = own ? 4.35 : SEATS_R - 0.35;
          const deep = this.depth(r, a);
          // Offene Karten liegen so, dass man sie von vorn lesen kann.
          const spin = own || face ? 0 : a;
          wanted.set(`${next.round} ${seat.id} ${h} ${i}`, {
            face,
            order: old?.round === next.round ? 0 : i * next.seats.length + s,
            pose: { x: Math.sin(a) * r + Math.cos(spin) * along, y: 0.02 + i * (THICK + 0.004) + (own ? 0.58 : 0), z: Math.cos(a) * deep - Math.sin(spin) * along, spin, tilt: own ? 0.38 : 0, scale },
          });
        }),
      );
    });
    for (const [key, card] of this.cards) {
      if (wanted.has(key)) continue;
      this.cards.delete(key);
      const drop = () => {
        this.world.remove(card.group);
        card.front.material.dispose();
      };
      if (moving) this.moveCard(card, { ...card.pose, x: 0, y: 0.4, z: -9, scale: card.pose.scale * 0.6 }, 0, drop);
      else drop();
    }
    for (const [key, { face, pose, order }] of wanted) {
      const known = this.cards.get(key);
      const card = known ?? this.makeCard(key);
      if (!known) {
        // Vom Geber aus, verdeckt wie in 2D.
        this.place(card, moving ? { x: 0, y: 0.6, z: -7.5, spin: 0.4, tilt: 0, scale: 0.7 } : pose);
        card.flip.rotation.z = moving || !face ? Math.PI : 0;
      }
      const delay = known || !moving ? 0 : order * STEP;
      if (moving) this.moveCard(card, pose, delay);
      else this.place(card, pose);
      if (face !== card.face) {
        card.face = face;
        card.front.material.map = face ? this.faceOf(face) : null;
        card.front.material.needsUpdate = true;
        const to = face ? 0 : Math.PI;
        const from = card.flip.rotation.z;
        if (!moving) card.flip.rotation.z = to;
        else this.tween(TURN, delay + (known ? 0 : MOVE), (k) => {
          card.flip.rotation.z = from + (to - from) * out(k);
          card.flip.position.y = Math.sin(k * Math.PI) * 0.7;
        });
      }
    }

    this.showChips(old, next, moving);
    const spot = moving && !this.turned ? allInSpot(old, next) : null;
    if (spot) this.zoomTo(spot, next);
    this.wake();
  }

  private makeCard(key: string): CardMesh {
    const [group, flip] = [new Group(), new Group()];
    const front = new Mesh(this.cardSide, new MeshStandardMaterial({ roughness: 0.55 }));
    const back = new Mesh(this.cardSide, this.backPaint);
    const body = new Mesh(this.cardBody, this.edgePaint);
    for (const mesh of [front, back, body]) mesh.rotation.x = -Math.PI / 2;
    front.position.y = THICK / 2 + 0.002;
    back.rotation.x = Math.PI / 2;
    back.rotation.z = Math.PI;
    back.position.y = -THICK / 2 - 0.002;
    body.castShadow = true;
    front.receiveShadow = back.receiveShadow = true;
    flip.add(front, back, body);
    group.add(flip);
    group.rotation.order = 'YXZ';
    this.world.add(group);
    const card: CardMesh = { group, flip, front, face: null, pose: { x: 0, y: 0, z: 0, spin: 0, tilt: 0, scale: 1 }, goal: null, moving: null };
    this.cards.set(key, card);
    return card;
  }

  private place(card: CardMesh, pose: Pose): void {
    card.pose = pose;
    card.group.position.set(pose.x, pose.y, pose.z);
    card.group.rotation.set(pose.tilt, pose.spin, 0);
    card.group.scale.setScalar(pose.scale);
  }

  private moveCard(card: CardMesh, to: Pose, delay: number, done?: () => void): void {
    const aim = card.goal ?? card.pose;
    if (!done && (Object.keys(to) as (keyof Pose)[]).every((k) => Math.abs(aim[k] - to[k]) < 1e-4)) return;
    const from = card.pose;
    this.tweens = this.tweens.filter((t) => t !== card.moving);
    card.goal = to;
    const far = Math.hypot(to.x - from.x, to.z - from.z);
    const mix = (a: number, b: number, k: number) => a + (b - a) * k;
    let first = from;
    card.moving = this.tween(MOVE, delay, (k) => {
      if (k === 0) first = card.pose;
      const e = out(k);
      this.place(card, {
        x: mix(first.x, to.x, e), y: mix(first.y, to.y, e) + Math.sin(e * Math.PI) * far * 0.08, z: mix(first.z, to.z, e),
        spin: mix(first.spin, to.spin, e), tilt: mix(first.tilt, to.tilt, e), scale: mix(first.scale, to.scale, e),
      });
    }, done);
  }

  /** Abstand nach vorn und hinten. Am langen Tisch rückt hinten alles herein, dort steht der Name. */
  private depth(r: number, a: number): number {
    return r + TABLE_R * (this.long - 1) - (this.long > 1 ? Math.max(0, -Math.cos(a) - 0.5) * 1.9 : 0);
  }

  /* Chips */

  private stackSpot(s: number, scene: Scene): Vector3 {
    const a = seatAngle(s, scene.seats.length, scene.front);
    const own = s === 0 && scene.front;
    const [r, side] = own ? [4.3, 2.6] : [SEATS_R - 0.2, 1.42];
    return new Vector3(Math.sin(a) * r + Math.cos(a) * side, 0, Math.cos(a) * this.depth(r, a) - Math.sin(a) * side);
  }
  private betSpot(s: number, scene: Scene): Vector3 {
    const a = seatAngle(s, scene.seats.length, scene.front);
    const at = new Vector3(Math.sin(a) * 2.6, 0, Math.cos(a) * 3 * this.long);
    // Die Mitte gehört den Karten: Einsätze weichen nach vorn oder hinten aus.
    if (at.z > -2.3 && at.z < 0.9) at.z = at.z > -0.75 ? 0.95 : -2.35;
    if (s === 0 && scene.front) at.set(0, 0, 2.35 + (this.long - 1) * 4);
    return at;
  }

  private showChips(old: Scene | null, next: Scene, moving: boolean): void {
    const pot = new Vector3(0, 0, next.bank === 'pot' ? 1.05 * this.long : -2.6);
    const same = old !== null && old.seats.length === next.seats.length;
    const before = (seat: SceneSeat) => (same ? old.seats.find((s) => s.id === seat.id) : undefined);
    const length = MOVE + 80;
    const paid = next.seats.some((s) => s.won > 0) && !old?.seats.some((s) => s.won > 0);
    let collected = false;
    next.seats.forEach((seat, s) => {
      const was = before(seat);
      const [stack, bet] = [this.stackSpot(s, next), this.betSpot(s, next)];
      if (moving && was && seat.bet > was.bet) this.slide(seat.bet - was.bet, stack, bet, 0);
      if (moving && was && was.bet > 0 && seat.bet < was.bet) {
        collected = true;
        this.slide(was.bet, bet, seat.keeps ? stack : pot, 0);
      }
      if (moving && paid && seat.won > 0) this.slide(seat.won, pot, stack, collected ? length : 0);
      this.pile(`bet ${seat.id}`, seat.bet, bet, 10, moving && seat.bet > (was?.bet ?? 0) ? length : 0);
      this.pile(`stack ${seat.id}`, seat.stack, stack, 18, moving && paid && seat.won > 0 ? length * (collected ? 2 : 1) : 0);
    });
    this.pile('pot', next.pot, pot, 18, moving && next.pot > (old?.pot ?? 0) ? length : 0);
    for (const key of this.piles.keys()) {
      if (key !== 'pot' && !next.seats.some((s) => key === `bet ${s.id}` || key === `stack ${s.id}`)) this.pile(key, 0, pot, 1, 0);
    }
  }

  private pile(key: string, amount: number, at: Vector3, max: number, delay: number): void {
    const known = this.piles.get(key);
    if (known?.amount === amount && known.group.position.equals(at)) return;
    const pile: Pile = { group: this.makeChips(amount, max), amount };
    this.piles.set(key, pile);
    pile.group.position.copy(at);
    const swap = () => {
      if (known) this.dropChips(known.group);
      if (this.piles.get(key) === pile) this.world.add(pile.group);
    };
    if (delay) this.tween(1, delay, () => undefined, swap);
    else swap();
  }

  /** Chips, die nur unterwegs zu sehen sind. */
  private slide(amount: number, from: Vector3, to: Vector3, delay: number): void {
    const group = this.makeChips(amount, 10);
    group.position.copy(from);
    group.visible = delay === 0;
    this.world.add(group);
    this.tween(MOVE, delay, (k) => {
      group.visible = true;
      group.position.lerpVectors(from, to, out(k));
      group.position.y = Math.sin(out(k) * Math.PI) * 0.35;
    }, () => this.dropChips(group));
  }

  private makeChips(amount: number, max: number): Group {
    const group = new Group();
    const chips = chipsFor(amount, max);
    if (chips.length === 0) return group;
    const body = new InstancedMesh(this.chipBody, this.chipPaint, chips.length);
    const mark = new InstancedMesh(this.chipMark, this.markPaint, chips.length);
    const towers = Math.ceil(chips.length / 6);
    const at = new Matrix4();
    chips.forEach((value, i) => {
      const tower = i % towers;
      const level = Math.floor(i / towers);
      // Von Hand gestapelt liegt nichts ganz genau.
      const sway = Math.sin(i * 12.9) * 0.018;
      at.makeTranslation((tower - (towers - 1) / 2) * CHIP_R * 2.15 + sway, (level + 0.5) * CHIP_H + 0.005, Math.cos(i * 7.7) * 0.018 + (towers === 3 && tower === 1 ? -0.2 : 0));
      body.setMatrixAt(i, at);
      mark.setMatrixAt(i, at);
      body.setColorAt(i, new Color(token(COLORS[value]!)));
    });
    body.castShadow = true;
    body.receiveShadow = mark.receiveShadow = true;
    group.add(body, mark);
    return group;
  }
  private dropChips(group: Group): void {
    this.world.remove(group);
    for (const mesh of group.children) if (mesh instanceof InstancedMesh) mesh.dispose();
  }

  /* Kamera */

  private zoomTo(spot: { seat: number } | 'board', scene: Scene): void {
    this.stopZoom();
    const focus = new Vector3(0, 0, -0.5);
    if (spot !== 'board') {
      const a = seatAngle(spot.seat, scene.seats.length, scene.front);
      focus.set(Math.sin(a) * 3.6, 0, Math.cos(a) * 3.6 * this.long);
    }
    const near = spot === 'board' ? 0.72 : 0.5;
    const at = this.home.at.clone().sub(this.home.target).multiplyScalar(near);
    // Etwas flacher, damit der Einsatz Höhe bekommt.
    at.y *= 0.85;
    at.add(focus);
    this.fly(at, focus, ZOOM);
    this.fly(this.home.at, this.home.target, ZOOM, ZOOM + HOLD);
  }

  private fly(at: Vector3, target: Vector3, length: number, delay = 0): void {
    const [from, look] = [new Vector3(), new Vector3()];
    this.zoomed.push(this.tween(length, delay, (k) => {
      if (k === 0) {
        from.copy(this.camera.position);
        look.copy(this.controls.target);
      }
      this.camera.position.lerpVectors(from, at, smooth(k));
      this.controls.target.lerpVectors(look, target, smooth(k));
    }));
  }
  /** Wer selbst dreht, übernimmt die Kamera sofort. */
  private stopZoom(): void {
    this.tweens = this.tweens.filter((t) => !this.zoomed.includes(t));
    this.zoomed = [];
  }

  /* Ablauf: Gezeichnet wird nur, solange sich etwas ändert. Das schont den Akku. */

  private tween(length: number, delay: number, step: (k: number) => void, done?: () => void): Tween {
    let begun = false;
    const tween: Tween = {
      start: performance.now() + delay,
      length,
      step: (k) => {
        if (!begun) step(0);
        begun = true;
        if (k > 0) step(k);
      },
      done,
    };
    this.tweens.push(tween);
    this.wake();
    return tween;
  }

  private readonly wake = (): void => {
    if (!this.frame && this.alive) this.frame = requestAnimationFrame(this.draw);
  };

  private readonly draw = (now: number): void => {
    this.frame = 0;
    if (!this.alive) return;
    const ended: Tween[] = [];
    for (const tween of this.tweens) {
      if (now < tween.start) continue;
      const k = Math.min(1, (now - tween.start) / tween.length);
      tween.step(k);
      if (k === 1) ended.push(tween);
    }
    if (ended.length) {
      this.tweens = this.tweens.filter((t) => !ended.includes(t));
      for (const tween of ended) tween.done?.();
    }
    const gliding = this.controls.update();
    this.renderer.render(this.world, this.camera);
    this.events.drawn();
    this.measure(now);
    if (this.tweens.length || gliding) this.wake();
    else this.last = 0;
  };

  /** Erst wenn es anhaltend ruckelt, ein Hinweis. Ein einzelner langer Schritt zählt nicht. */
  private measure(now: number): void {
    const took = this.last ? now - this.last : 0;
    this.last = now;
    if (!took || took > 1_000) return;
    this.slow = took > 45 ? this.slow + 1 : Math.max(0, this.slow - 1);
    if (this.slow < 25) return;
    this.slow = 0;
    this.events.slow();
  }

  dispose(): void {
    this.alive = false;
    cancelAnimationFrame(this.frame);
    this.tweens = [];
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.controls.dispose();
    for (const { group } of this.piles.values()) this.dropChips(group);
    for (const card of this.cards.values()) card.front.material.dispose();
    for (const texture of this.faces.values()) texture.dispose();
    for (const paint of [this.woodPaint, this.rimPaint, this.backPaint, this.chipPaint, this.markPaint, this.edgePaint]) {
      paint.map?.dispose();
      paint.dispose();
    }
    this.world.traverse((thing) => thing instanceof Mesh && (thing.geometry as BufferGeometry).dispose());
    this.world.environment?.dispose();
    this.renderer.dispose();
    // Sonst sammeln sich am gemeinsamen Gerät alte Flächen an.
    this.renderer.forceContextLoss();
  }
}
