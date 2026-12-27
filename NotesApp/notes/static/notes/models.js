const PAGE_WIDTH = 100;
const PAGE_HEIGHT = 124;
const THICKNESS = 5;
const MARGIN = 9;
const MOST = 420;
const BOOKS = 700;
const BUDGET = 2400;
const ROW = 2.5;
const DISTANCE = 1500;
const FULL = 146;
const TILT = -0.92;
const TURN = 0.46;

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const COVERS = ["#7a1f69", "#a23f95", "#56124d", "#6b2f96", "#c063ae", "#8d2360", "#43206e"].map((shade) => new THREE.Color(shade));
const LIT = new THREE.Color("#19c48c");
const matrix = new THREE.Matrix4();
const place = new THREE.Vector3();
const size = new THREE.Vector3();
const flat = new THREE.Quaternion();
const spin = new THREE.Euler();
const color = new THREE.Color();
const down = new THREE.Vector3();
const facing = new THREE.Quaternion();

const segmenter = "Segmenter" in Intl ? new Intl.Segmenter() : null;

function letters(word) {
  const clean = word.replace(/[^\p{L}\p{N}\p{M}]/gu, "");
  return segmenter ? [...segmenter.segment(clean)].map((part) => part.segment) : [...clean];
}

function readWords(text) {
  const words = [];
  for (const match of text.matchAll(/\S+/g)) {
    const length = letters(match[0]).length;
    if (!length) continue;
    words.push({
      text: match[0],
      start: match.index,
      end: match.index + match[0].length,
      length,
      paragraph: /\n\s*$/.test(text.slice(0, match.index)),
    });
  }
  return words;
}

function arrange(words, columns) {
  let column = 0;
  let line = 0;
  const spots = words.map((word) => {
    const wide = Math.min(word.length, columns);
    if (word.paragraph && (column || line)) {
      column = 0;
      line += 1.7;
    } else if (column + wide > columns) {
      column = 0;
      line += 1;
    }
    const spot = { column, line, wide };
    column += wide + 1;
    return spot;
  });
  return { spots, lines: line + 1 };
}

function fit(words) {
  const inside = PAGE_WIDTH - MARGIN * 2;
  const room = PAGE_HEIGHT - MARGIN * 2;
  for (let columns = 16; ; columns += 1) {
    const unit = inside / columns;
    const plan = arrange(words, columns);
    if (plan.lines * unit * ROW <= room || columns > 160) return { ...plan, unit, leading: unit * ROW };
  }
}

const world = {};

function roundedPage() {
  const radius = 5;
  const x = PAGE_WIDTH / 2;
  const y = PAGE_HEIGHT / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-x + radius, -y);
  shape.lineTo(x - radius, -y);
  shape.quadraticCurveTo(x, -y, x, -y + radius);
  shape.lineTo(x, y - radius);
  shape.quadraticCurveTo(x, y, x - radius, y);
  shape.lineTo(-x + radius, y);
  shape.quadraticCurveTo(-x, y, -x, y - radius);
  shape.lineTo(-x, -y + radius);
  shape.quadraticCurveTo(-x, -y, -x + radius, -y);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: THICKNESS, bevelEnabled: false, curveSegments: 8 });
  geometry.translate(0, 0, -THICKNESS);
  return geometry;
}

function merge(parts) {
  const geometry = new THREE.BufferGeometry();
  for (const [name, step] of [["position", 3], ["normal", 3]]) {
    const values = parts.flatMap((part) => [...part.getAttribute(name).array]);
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, step));
  }
  return geometry;
}

function slice(outline, from, to) {
  const shape = new THREE.Shape();
  outline(shape);
  return new THREE.ExtrudeGeometry(shape, { depth: to - from, bevelEnabled: false, curveSegments: 2 }).translate(0, 0, from);
}

function bookParts() {
  const cover = slice((shape) => {
    shape.moveTo(-0.5, 0.5);
    shape.lineTo(-0.5, -0.36);
    shape.quadraticCurveTo(0, -0.62, 0.5, -0.36);
    shape.lineTo(0.5, 0.5);
    shape.lineTo(0.37, 0.5);
    shape.lineTo(0.37, -0.36);
    shape.lineTo(-0.37, -0.36);
    shape.lineTo(-0.37, 0.5);
  }, 0, 1);
  const pages = slice((shape) => {
    shape.moveTo(-0.37, 0.43);
    shape.lineTo(-0.37, -0.37);
    shape.lineTo(0.37, -0.37);
    shape.lineTo(0.37, 0.43);
  }, 0.01, 0.93);
  const foil = (shape) => {
    shape.moveTo(-0.53, -0.3);
    shape.lineTo(-0.53, -0.38);
    shape.quadraticCurveTo(0, -0.67, 0.53, -0.38);
    shape.lineTo(0.53, -0.3);
  };
  return { cover, pages, gold: merge([slice(foil, 0.14, 0.2), slice(foil, 0.74, 0.82)]) };
}

function start() {
  const canvas = document.createElement("canvas");
  canvas.className = "world";
  canvas.setAttribute("aria-hidden", "true");
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  document.body.append(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 100, 4000);
  camera.position.z = DISTANCE;
  scene.add(new THREE.HemisphereLight("#ffffff", "#c9a3bd", 2.1));
  const sun = new THREE.DirectionalLight("#ffffff", 2.3);
  sun.position.set(-500, 900, 900);
  scene.add(sun);
  Object.assign(world, {
    renderer, scene, camera,
    page: roundedPage(),
    book: bookParts(),
    leaf: new THREE.MeshLambertMaterial({ color: "#fff3dc" }),
    foil: new THREE.MeshLambertMaterial({ color: "#f6c65b" }),
    paper: new THREE.MeshLambertMaterial({ color: "#fbeef6" }),
    shade: new THREE.MeshBasicMaterial({ color: "#8c5a80", transparent: true, opacity: 0.35, depthWrite: false }),
    ground: new THREE.PlaneGeometry(1, 1),
    models: [],
    ratio: Math.min(1.25, devicePixelRatio || 1),
    slow: 0,
    pointer: { x: 0, y: 0 },
    look: { x: 0, y: 0 },
  });
  addEventListener("resize", resize);
  addEventListener("pointermove", (event) => {
    wake();
    if (event.pointerType === "touch") return;
    world.pointer.x = event.clientX / innerWidth * 2 - 1;
    world.pointer.y = event.clientY / innerHeight * 2 - 1;
  });
  addEventListener("scroll", wake, { passive: true });
  for (const name of ["input", "focusin", "focusout", "pointerover", "toggle", "visibilitychange"]) {
    document.addEventListener(name, wake, true);
  }
  resize();
}

function resize() {
  const { renderer, camera } = world;
  const width = document.documentElement.clientWidth;
  world.width = width;
  world.height = innerHeight;
  renderer.setPixelRatio(world.ratio);
  renderer.setSize(width, innerHeight);
  camera.aspect = width / innerHeight;
  camera.fov = 2 * Math.atan(innerHeight / 2 / DISTANCE) * 180 / Math.PI;
  camera.updateProjectionMatrix();
  wake();
}

function wake() {
  if (world.frame || document.hidden) return;
  world.frame = requestAnimationFrame(tick);
}

function tick(now) {
  world.frame = null;
  const gap = now - (world.last || now);
  const pace = Math.min(3, Math.max(1, gap / 16.7));
  world.last = now;
  world.slow = gap > 32 && gap < 400 ? world.slow + 1 : Math.max(0, world.slow - 1);
  if (world.slow > 12 && world.ratio > 0.7) {
    world.slow = 0;
    world.ratio = Math.max(0.7, world.ratio - 0.25);
    resize();
  }
  const ease = 1 - 0.9 ** pace;
  let moving = false;
  for (const axis of ["x", "y"]) {
    const left = world.pointer[axis] - world.look[axis];
    if (Math.abs(left) < 0.004) world.look[axis] = world.pointer[axis];
    else {
      world.look[axis] += left * ease;
      moving = !still;
    }
  }
  for (const model of world.models) moving = model.update(now, pace) || moving;
  world.renderer.render(world.scene, world.camera);
  if (moving) wake();
}

class Model {
  constructor(stage, text) {
    if (!world.renderer) start();
    this.stage = stage;
    this.order = world.models.length;
    this.group = new THREE.Group();
    const page = new THREE.Mesh(world.page, world.paper);
    this.covers = new THREE.InstancedMesh(world.book.cover, new THREE.MeshLambertMaterial({ color: "#ffffff" }), BOOKS);
    this.pages = new THREE.InstancedMesh(world.book.pages, world.leaf, BOOKS);
    this.gold = new THREE.InstancedMesh(world.book.gold, world.foil, BOOKS);
    this.pages.instanceMatrix = this.covers.instanceMatrix;
    this.gold.instanceMatrix = this.covers.instanceMatrix;
    this.group.add(page);
    for (const part of [this.covers, this.pages, this.gold]) {
      part.frustumCulled = false;
      this.group.add(part);
    }
    this.shades = new THREE.InstancedMesh(world.ground, world.shade, MOST);
    this.shades.frustumCulled = false;
    this.group.add(this.shades);
    world.scene.add(this.group);
    this.near = 0;
    this.touched = -1;
    this.scan = null;
    this.falling = false;
    this.words = [];
    this.limit = Math.max(MOST + 60, Math.min(BOOKS, BUDGET / document.querySelectorAll(".stage").length));
    this.setText(text, true);
    const host = stage.closest("a, button") || stage;
    host.addEventListener("pointerenter", () => { this.over = true; });
    host.addEventListener("pointerleave", () => { this.over = false; });
    host.addEventListener("focus", () => { this.over = true; });
    host.addEventListener("blur", () => { this.over = false; });
    world.models.push(this);
    wake();
  }

  setText(text, first = false) {
    const old = this.words;
    this.words = readWords(text).slice(0, MOST);
    const plan = fit(this.words);
    const rtl = this.words.filter((word) => /[\u0590-\u08ff]/.test(word.text)).length > this.words.length / 2;
    this.words.forEach((word, index) => {
      const spot = plan.spots[index];
      const wide = spot.wide * plan.unit;
      const across = -PAGE_WIDTH / 2 + MARGIN + spot.column * plan.unit + wide / 2;
      word.goal = {
        x: rtl ? -across : across,
        y: PAGE_HEIGHT / 2 - MARGIN - (spot.line + 0.5) * plan.leading,
        wide,
        deep: plan.unit * 1.5,
        tall: plan.unit * (2 + Math.min(word.length, 12) * 0.1),
      };
      const before = old[index];
      word.now = before ? before.now : { ...word.goal, tall: word.goal.tall };
      word.lift = before ? before.lift : 0;
      word.glow = before ? before.glow : 0;
      word.above = before ? before.above : still ? 0 : 46 + (first ? Math.random() * 60 : 0);
      word.wait = before ? before.wait : first ? index * Math.min(9, 620 / this.words.length) : 0;
      word.cover = COVERS[index * 3 % COVERS.length];
    });
    const total = this.words.reduce((sum, word) => sum + Math.min(word.length, 40), 0);
    const share = Math.max(1, total / (this.limit - this.words.length));
    this.books = this.words.flatMap((word, index) => {
      const count = Math.max(1, Math.floor(Math.min(word.length, 40) / share));
      return Array.from({ length: count }, (_, at) => {
        const chance = Math.abs(Math.sin((index + 1) * 12.99 + at * 78.23) * 43758.5) % 1;
        const last = at === count - 1;
        return { word, at, count, tall: 0.8 + chance * 0.32, pull: (chance * 7 % 1 - 0.5) * 0.2, lean: last && count > 3 && index % 3 === 1 ? -0.24 : 0, fall: null };
      });
    });
    this.moving = true;
    this.born ??= performance.now();
    this.unit = plan.unit;
    for (const part of [this.covers, this.pages, this.gold]) part.count = Math.min(BOOKS, this.books.length);
    this.shades.count = this.words.length;
    wake();
  }

  startScan(delay = 0) {
    this.scan = performance.now() + delay;
    wake();
  }

  fall(on) {
    if (still) return;
    this.falling = on;
    this.fallen = performance.now();
    wake();
    this.books.forEach((book) => {
      book.fall ??= { x: 0, y: 0, z: 0, turn: 0 };
      book.speed = { x: (Math.random() - 0.5) * 1.6, y: Math.random() * 0.8, z: 0.4 + Math.random() * 1.1, turn: (Math.random() - 0.5) * 0.12, pull: 0 };
    });
  }

  update(now, pace) {
    const box = this.stage.getBoundingClientRect();
    const seen = box.width > 0 && box.bottom > -120 && box.top < world.height + 120;
    this.group.visible = seen;
    if (!seen) return false;
    const ease = 1 - 0.86 ** pace;
    const close = this.over ? 1 : 0;
    const closing = Math.abs(close - this.near) > 0.002;
    this.near = closing ? this.near + (close - this.near) * ease : close;
    const scale = Math.min(box.width / FULL, box.height / 132) * (1 + this.near * 0.07);
    this.group.position.set(
      box.left + box.width / 2 - world.width / 2,
      world.height / 2 - box.top - box.height / 2 - scale * 3 + this.near * scale * 4,
      0,
    );
    const look = still ? { x: 0, y: 0 } : world.look;
    this.group.rotation.set(
      TILT + look.y * 0.2 + this.near * 0.16,
      look.x * 0.22,
      TURN - look.x * 0.42 + Math.sin(this.order * 2) * 0.05 - this.near * 0.12,
    );
    this.group.scale.setScalar(scale);
    this.group.updateMatrixWorld();

    let head = null;
    if (this.scan !== null && now > this.scan) {
      const total = this.words.length + 16;
      const span = Math.max(1300, Math.min(3000, total * 26));
      head = ((now - this.scan) % span) / span * total - 8;
    }
    if (this.falling) {
      facing.copy(this.group.quaternion).invert();
      down.set(0, -1, 0).applyQuaternion(facing);
    }
    let moving = head !== null || this.falling && now - this.fallen < 2500;
    const step = (from, to) => {
      const gap = to - from;
      if (Math.abs(gap) < 0.002) return to;
      moving = true;
      return from + gap * ease;
    };
    this.words.forEach((word, index) => {
      for (const key of ["x", "y", "wide", "deep", "tall"]) word.now[key] = step(word.now[key], word.goal[key]);
      word.hidden = now - this.born <= word.wait;
      if (word.hidden) moving = true;
      else word.above = step(word.above, 0);
      const read = head === null ? 0 : still ? 1 : Math.max(0, 1 - Math.abs(index - head) / 6);
      const wanted = Math.max(word.lit ? 1 : 0, read);
      word.glow = read ? wanted : step(word.glow, wanted);
      word.lift = step(word.lift, Math.max(this.touched === index ? 1 : 0, wanted * 0.8));
    });
    for (const book of this.books) {
      const { fall, speed } = book;
      if (!fall) continue;
      if (!this.falling) {
        for (const key of ["x", "y", "z", "turn"]) fall[key] = step(fall[key], 0);
        continue;
      }
      speed.pull += 0.11 * pace;
      fall.x += (speed.x + down.x * speed.pull) * pace;
      fall.y += (speed.y + down.y * speed.pull) * pace;
      fall.z += (speed.z + down.z * speed.pull) * pace;
      fall.turn += speed.turn * pace;
      const { x, y } = book.word.now;
      if (fall.z < 0 && Math.abs(x + fall.x) < PAGE_WIDTH / 2 && Math.abs(y + fall.y) < PAGE_HEIGHT / 2) fall.z = 0;
    }
    if (moving || this.moving) this.shelve();
    this.moving = moving;
    if (head !== null) this.onscan?.(still ? -1 : Math.round(head));
    return moving || closing || this.scan !== null;
  }

  shelve() {
    this.books.forEach((book, index) => {
      const { word, at, count, lean } = book;
      const thick = word.now.wide / count;
      const fall = book.fall || { x: 0, y: 0, z: 0, turn: 0 };
      const across = word.now.x - word.now.wide / 2 + (at + 0.5) * thick + (lean ? this.unit * 0.55 : 0);
      place.set(across + fall.x, word.now.y + book.pull * this.unit + fall.y, word.above + word.lift * this.unit * 1.5 + fall.z);
      size.set(word.hidden ? 0.0001 : thick * 0.93, word.now.deep, word.now.tall * book.tall);
      flat.setFromEuler(spin.set(fall.turn, lean + fall.turn * 0.7, fall.turn * 0.4));
      this.covers.setMatrixAt(index, matrix.compose(place, flat, size));
      this.covers.setColorAt(index, color.copy(word.cover).lerp(LIT, Math.min(1, word.glow)));
    });
    this.words.forEach((word, index) => {
      const { x, y, wide, deep, tall } = word.now;
      const near = word.hidden || this.falling ? 0.0001 : 1 / (1 + (word.above + word.lift * this.unit) / 30);
      place.set(x + tall * 0.16, y + tall * 0.05, 0.15);
      size.set((wide + tall * 0.2) * near, (deep + tall * 0.12) * near, 1);
      this.shades.setMatrixAt(index, matrix.compose(place, flat.identity(), size));
    });
    this.shades.instanceMatrix.needsUpdate = true;
    this.covers.instanceMatrix.needsUpdate = true;
    this.covers.instanceColor.needsUpdate = true;
  }
}
