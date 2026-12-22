// The few pieces of 3-D drawing the screen savers need: lit surfaces, colored per corner, on WebGL 2.
export type V3 = [x: number, y: number, z: number];
/** A 4×4 matrix, column by column. */
export type M4 = number[];

export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const mix = (a: V3, b: V3, t: number): V3 => add(a, add(b, a, -1), t);

export const multiply = (...ms: M4[]): M4 =>
  ms.reduce((a, b) =>
    Array.from({ length: 16 }, (_, i) => {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += a[(i & 3) + 4 * k]! * b[(i & 12) + k]!;
      return sum;
    }),
  );
export const move = (x: number, y: number, z: number): M4 => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
export const scale = (k: number): M4 => [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1];
/** Turns by `angle` radians around an axis. */
export function turn(axis: V3, angle: number): M4 {
  const [x, y, z] = unit(axis),
    c = Math.cos(angle),
    s = Math.sin(angle),
    t = 1 - c;
  // prettier-ignore
  return [
    t * x * x + c, t * x * y + s * z, t * x * z - s * y, 0,
    t * x * y - s * z, t * y * y + c, t * y * z + s * x, 0,
    t * x * z + s * y, t * y * z - s * x, t * z * z + c, 0,
    0, 0, 0, 1,
  ];
}
/** A camera at the origin looking along -z; `half` is the tangent of half its vertical angle. */
export const perspective = (half: number, aspect: number, near: number, far: number): M4 => {
  const k = 1 / (near - far);
  return [1 / (half * aspect), 0, 0, 0, 0, 1 / half, 0, 0, 0, 0, (far + near) * k, -1, 0, 0, 2 * far * near * k, 0];
};

/** "#rrggbb" as three numbers from 0 to 1. */
export const rgb = (hex: string): V3 => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as V3;
/** A pure color of the rainbow; `hue` in turns. */
export const rainbow = (hue: number): V3 =>
  [0, 2 / 3, 1 / 3].map((o) => {
    const h = (((hue + o) % 1) + 1) % 1;
    return Math.min(1, Math.max(0, Math.abs(h * 6 - 3) - 1));
  }) as V3;

const FLOATS = 11; // a corner: position, normal, color, texture position
type Paint = V3 | ((row: number, column: number) => V3);
/**
 * Adds a curved sheet to a list of corners: `at` maps the unit square onto it, cut into rows × columns.
 * Its normals follow from its shape; `smooth: false` gives every tile one of its own. `image` is the stretch
 * of a texture that lies along the rows.
 */
export function sheet(
  out: number[],
  rows: number,
  columns: number,
  at: (u: number, v: number) => V3,
  paint: Paint,
  {
    smooth = true,
    image: [start, length] = [0, 1],
  }: { smooth?: boolean; image?: [start: number, length: number] } = {},
) {
  const EPS = 1e-3;
  const corner = (r: number, c: number) => {
    const u = r / rows,
      v = c / columns,
      p = at(u, v);
    if (!smooth) return { p, n: p, u, v };
    // Sampled a little inside the sheet, or a pole, where one side has no length, would have no normal.
    const u0 = Math.min(1 - 2 * EPS, Math.max(EPS, u)),
      v0 = Math.min(1 - 2 * EPS, Math.max(EPS, v)),
      q = at(u0, v0);
    return { p, n: unit(cross(add(at(u0 + EPS, v0), q, -1), add(at(u0, v0 + EPS), q, -1))), u, v };
  };
  const grid = Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: columns + 1 }, (_, c) => corner(r, c)));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < columns; c++) {
      const a = grid[r]![c]!,
        b = grid[r + 1]![c]!,
        d = grid[r]![c + 1]!,
        e = grid[r + 1]![c + 1]!;
      const color = typeof paint === "function" ? paint(r, c) : paint;
      const flat = smooth ? null : unit(cross(add(e.p, a.p, -1), add(d.p, b.p, -1)));
      for (const k of [a, b, e, a, e, d]) out.push(...k.p, ...(flat ?? k.n), ...color, start + k.u * length, k.v);
    }
}

const VERTEX = `#version 300 es
layout(location = 0) in vec3 position;
layout(location = 1) in vec3 normal;
layout(location = 2) in vec3 color;
layout(location = 3) in vec2 uv;
uniform mat4 model, camera;
out vec3 at, facing, paint;
out vec2 spot;
void main() {
  vec4 p = model * vec4(position, 1.0);
  at = p.xyz;
  facing = mat3(model) * normal;
  paint = color;
  spot = uv;
  gl_Position = camera * p;
}`;
const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D image;
uniform bool textured, cutout;
uniform float mirror;
in vec3 at, facing, paint;
in vec2 spot;
out vec4 result;
// What a polished surface reflects: a bright sky down to the horizon, dark ground below it.
vec3 room(vec3 d) {
  vec3 sky = mix(vec3(0.95, 0.97, 1.0), vec3(0.12, 0.3, 0.75), smoothstep(0.0, 0.8, d.y));
  vec3 ground = mix(vec3(0.12, 0.1, 0.09), vec3(0.8, 0.74, 0.66), smoothstep(-0.75, 0.0, d.y));
  return mix(ground, sky, smoothstep(-0.03, 0.03, d.y));
}
void main() {
  float alpha = 1.0;
  vec3 base = paint;
  if (textured) base *= texture(image, spot).rgb;
  if (cutout) {
    float m = texture(image, spot).r;
    alpha = clamp((m - 0.5) / max(fwidth(m), 0.0001) + 0.5, 0.0, 1.0);
    if (alpha <= 0.0) discard;
  }
  vec3 eye = normalize(-at), n = normalize(facing);
  if (dot(n, eye) < 0.0) n = -n; // both sides of a sheet are lit
  vec3 light = normalize(vec3(-0.4, 0.6, 1.1));
  float shine = pow(max(dot(n, normalize(light + eye)), 0.0), 50.0) * 0.75;
  vec3 lit = base * (0.32 + 0.78 * max(dot(n, light), 0.0)) + shine;
  vec3 seen = room(reflect(-eye, n)) * mix(vec3(1.0), base, 0.45) + shine * 0.5;
  result = vec4(mix(lit, seen, mirror), alpha);
}`;

export interface Look {
  image?: WebGLTexture;
  cutout?: boolean; // the image is a stencil: only what is white in it gets drawn
  mirror?: number;
}
export type Scene = NonNullable<ReturnType<typeof scene>>;
/** A canvas to draw surfaces on, or null where the browser has no WebGL. `keep`: frames add to the picture. */
export function scene(canvas: HTMLCanvasElement, { keep = false } = {}) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, preserveDrawingBuffer: keep });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "WebGL");
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); // smooth edges on cutouts
  gl.clearColor(0, 0, 0, 1);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const [model, camera, textured, cutout, mirror] = ["model", "camera", "textured", "cutout", "mirror"].map(at);

  /** A shape kept on the graphics card; `set` replaces its corners. */
  const shape = () => {
    const array = gl.createVertexArray(),
      buffer = gl.createBuffer();
    let count = 0;
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    let offset = 0;
    [3, 3, 3, 2].forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, FLOATS * 4, offset);
      offset += size * 4;
    });
    return {
      set(corners: number[]) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.DYNAMIC_DRAW);
        count = corners.length / FLOATS;
      },
      draw(where: M4, look: Look = {}) {
        gl.bindVertexArray(array);
        if (look.image) gl.bindTexture(gl.TEXTURE_2D, look.image);
        gl.uniformMatrix4fv(model!, false, where);
        gl.uniform1i(textured!, +(!!look.image && !look.cutout));
        gl.uniform1i(cutout!, +!!look.cutout);
        gl.uniform1f(mirror!, look.mirror ?? 0);
        gl.drawArrays(gl.TRIANGLES, 0, count);
      },
    };
  };
  return {
    shape,
    /** Points the camera and wipes the picture (unless frames are to add up). */
    begin(w: number, h: number, view: M4, wipe = true) {
      gl.viewport(0, 0, w, h);
      gl.uniformMatrix4fv(camera!, false, view);
      if (wipe) gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    },
    /** Blacks out a part of the picture; pixels, from the lower left. */
    blot(x: number, y: number, w: number, h: number) {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(x, y, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.SCISSOR_TEST);
    },
    image(source: TexImageSource, into = gl.createTexture()) {
      gl.bindTexture(gl.TEXTURE_2D, into);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      return into;
    },
    /** Browsers only allow a few of these at once, so a finished one is given back right away. */
    end: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}
