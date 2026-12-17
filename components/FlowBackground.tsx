"use client";

import { useEffect, useRef } from "react";

const VERTEX = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

// Two layers of warped noise drifting slowly, coloured in the brand palette.
// The middle stays darker so text on top is easy to read.
const FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float time;

float hash(vec2 p){
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1,0)), f.x),
             mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
}
float fbm(vec2 p){
  float v = 0., a = .5;
  for (int i = 0; i < 4; i++){ v += a * noise(p); p = p * 2.03 + 17.; a *= .5; }
  return v;
}
void main(){
  vec2 uv = gl_FragCoord.xy / size;
  vec2 p = (gl_FragCoord.xy - .5 * size) / max(size.x, size.y) * 2.6;
  float t = time * .06;
  vec2 q = vec2(fbm(p + t), fbm(p + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p + 2.4 * q + vec2(1.7, 9.2) + t * 1.3),
                fbm(p + 2.4 * q + vec2(8.3, 2.8) - t));
  float flow = fbm(p + 2.2 * r);

  vec3 c = vec3(.085, .035, .20);
  c = mix(c, vec3(.36, .14, .86), smoothstep(.35, .75, r.x) * .75);
  c = mix(c, vec3(.92, .14, .56), smoothstep(.48, .78, q.y) * .65);
  c = mix(c, vec3(.10, .34, .88), smoothstep(.50, .80, r.y) * .50);
  c += vec3(1., .66, .18) * smoothstep(.60, .85, flow) * .30;
  // thin bright folds, like light on oil
  c += vec3(.75, .45, 1.) * pow(1. - abs(flow - .5) * 2., 22.) * .13;

  float edge = length((uv - .5) * vec2(1., .9)) * 1.45;
  c *= mix(.58, 1., smoothstep(.05, .95, edge));
  c += (hash(gl_FragCoord.xy) - .5) / 128.; // hide banding
  gl_FragColor = vec4(c, 1.);
}`;

const SCALE = 0.4; // the image is soft, so a small canvas is enough
const FRAME_MS = 1000 / 30;

/** Slow flowing colour behind every page. CSS shows if WebGL is missing. */
export default function FlowBackground() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const gl = canvas.getContext("webgl", { antialias: false });
    if (!gl) return;

    const program = gl.createProgram()!;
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
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW
    );
    const position = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const size = gl.getUniformLocation(program, "size");
    const time = gl.getUniformLocation(program, "time");

    const render = (now: number) => {
      gl.uniform1f(time, 40 + now / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const resize = () => {
      canvas.width = Math.max(1, Math.round(innerWidth * SCALE));
      canvas.height = Math.max(1, Math.round(innerHeight * SCALE));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(size, canvas.width, canvas.height);
      render(performance.now());
    };
    resize();
    addEventListener("resize", resize);

    let raf = 0;
    let last = 0;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        if (now - last < FRAME_MS - 2) return;
        last = now;
        render(now);
      };
      raf = requestAnimationFrame(loop);
    }
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full"
    />
  );
}
