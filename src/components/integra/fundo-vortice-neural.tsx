"use client";

// Baseado em "interactive-neural-vortex-background (só o fundo)" de Minh Thanh (@minhxthanh) (21st.dev), licença MIT: https://21st.dev/@minhxthanh/components/interactive-neural-vortex-background
// Textos traduzidos para português e adaptado pelo Integra Sites. O aviso de licença está em THIRD_PARTY_NOTICES.md.
import React, { useEffect, useRef } from "react";

type Props = {
  children?: React.ReactNode;
  /** Primeira cor do vórtice (hex). */
  corA?: string;
  /** Segunda cor do vórtice (hex). */
  corB?: string;
  /** Cor somada ao vórtice conforme a página rola (o original usa um azul-violeta). */
  corRolagem?: string;
  /** 0 a 1: força do fundo. */
  opacidade?: number;
  className?: string;
};

const hexParaRgb = (hex: string): [number, number, number] => {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

const vsSource = `
      precision mediump float;
      attribute vec2 a_position;
      varying vec2 vUv;
      void main() {
        vUv = .5 * (a_position + 1.);
        gl_Position = vec4(a_position, 0.0, 1.0);
      }
    `;

const fsSource = `
      precision mediump float;
      varying vec2 vUv;
      uniform float u_time;
      uniform float u_ratio;
      uniform vec2 u_pointer_position;
      uniform float u_scroll_progress;
      uniform vec3 u_color_a;
      uniform vec3 u_color_b;
      uniform vec3 u_color_c;
      
      vec2 rotate(vec2 uv, float th) {
        return mat2(cos(th), sin(th), -sin(th), cos(th)) * uv;
      }
      
      float neuro_shape(vec2 uv, float t, float p) {
        vec2 sine_acc = vec2(0.);
        vec2 res = vec2(0.);
        float scale = 8.;
        for (int j = 0; j < 15; j++) {
          uv = rotate(uv, 1.);
          sine_acc = rotate(sine_acc, 1.);
          vec2 layer = uv * scale + float(j) + sine_acc - t;
          sine_acc += sin(layer) + 2.4 * p;
          res += (.5 + .5 * cos(layer)) / scale;
          scale *= (1.2);
        }
        return res.x + res.y;
      }
      
      void main() {
        vec2 uv = .5 * vUv;
        uv.x *= u_ratio;
        vec2 pointer = vUv - u_pointer_position;
        pointer.x *= u_ratio;
        float p = clamp(length(pointer), 0., 1.);
        p = .5 * pow(1. - p, 2.);
        float t = .001 * u_time;
        vec3 color = vec3(0.);
        float noise = neuro_shape(uv, t, p);
        noise = 1.2 * pow(noise, 3.);
        noise += pow(noise, 10.);
        noise = max(.0, noise - .5);
        noise *= (1. - length(vUv - .5));
        color = u_color_a;
        color = mix(color, u_color_b, 0.32 + 0.16 * sin(2.0 * u_scroll_progress + 1.2));
        color += u_color_c * sin(2.0 * u_scroll_progress + 1.5);
        color = color * noise;
        gl_FragColor = vec4(color, noise);
      }
    `;

/** Fundo em shader WebGL: um vórtice neural que acompanha o ponteiro. O conteúdo vai por cima, em `children`. */
export default function FundoVorticeNeural({ children, corA = "#8026a6", corB = "#05b3e6", corRolagem = "#260099", opacidade = 0.95, className = "" }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointer = useRef({ x: 0, y: 0, tX: 0, tY: 0 });

  useEffect(() => {
    const box = boxRef.current;
    const canvasEl = canvasRef.current;
    if (!box || !canvasEl) return;
    const gl = (canvasEl.getContext("webgl") || canvasEl.getContext("experimental-webgl")) as WebGLRenderingContext | null;
    if (!gl) return;

    const compile = (source: string, type: number) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error("Erro no shader:", gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };
    const vertexShader = compile(vsSource, gl.VERTEX_SHADER);
    const fragmentShader = compile(fsSource, gl.FRAGMENT_SHADER);
    if (!vertexShader || !fragmentShader) return;
    const program = gl.createProgram()!;
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(program, "u_time");
    const uRatio = gl.getUniformLocation(program, "u_ratio");
    const uPointer = gl.getUniformLocation(program, "u_pointer_position");
    const uScroll = gl.getUniformLocation(program, "u_scroll_progress");
    gl.uniform3f(gl.getUniformLocation(program, "u_color_a"), ...hexParaRgb(corA));
    gl.uniform3f(gl.getUniformLocation(program, "u_color_b"), ...hexParaRgb(corB));
    gl.uniform3f(gl.getUniformLocation(program, "u_color_c"), ...hexParaRgb(corRolagem));

    let w = 1;
    let h = 1;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio, 2);
      const r = box.getBoundingClientRect();
      w = Math.max(1, r.width);
      h = Math.max(1, r.height);
      canvasEl.width = w * dpr;
      canvasEl.height = h * dpr;
      gl.viewport(0, 0, canvasEl.width, canvasEl.height);
      gl.uniform1f(uRatio, canvasEl.width / canvasEl.height);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(box);

    let frame = 0;
    const render = () => {
      pointer.current.x += (pointer.current.tX - pointer.current.x) * 0.2;
      pointer.current.y += (pointer.current.tY - pointer.current.y) * 0.2;
      gl.uniform1f(uTime, performance.now());
      gl.uniform2f(uPointer, pointer.current.x / w, 1 - pointer.current.y / h);
      gl.uniform1f(uScroll, window.scrollY / (2 * window.innerHeight));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      frame = requestAnimationFrame(render);
    };
    pointer.current = { x: w / 2, y: h / 2, tX: w / 2, tY: h / 2 };
    render();

    const mover = (e: PointerEvent) => {
      const r = box.getBoundingClientRect();
      pointer.current.tX = e.clientX - r.left;
      pointer.current.tY = e.clientY - r.top;
    };
    window.addEventListener("pointermove", mover);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener("pointermove", mover);
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
    };
  }, [corA, corB, corRolagem]);

  return (
    <div ref={boxRef} className={className} style={{ position: "relative", overflow: "hidden", isolation: "isolate", background: "#000" }}>
      <canvas ref={canvasRef} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", opacity: opacidade, zIndex: 0 }} />
      <div style={{ position: "relative", zIndex: 1, height: "100%" }}>{children}</div>
    </div>
  );
}
