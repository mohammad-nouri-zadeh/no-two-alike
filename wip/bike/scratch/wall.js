// The light on the wall. One WebGL context works out light and shadow; every section keeps its own copy of the result
// in a canvas that is multiplied over the painted wall, words included.
const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float;
uniform vec2 uSize;          // canvas in css pixels
uniform float uDpr, uTop;    // pixels per css pixel; where this section starts on the wall
uniform vec2 uK;             // sun: sideways and downward travel of a shadow for each pixel of distance from the wall
uniform vec3 uSun, uSky;     // light, linear
uniform float uSoft, uRelief;
uniform vec4 uWheel;         // centre x, y (section), distance from the wall, radius
uniform vec2 uAxis;          // direction of the wheel's plane, seen from above: (along the wall, away from it)
uniform float uSpin, uWheelOn;
uniform vec4 uRoof;          // edge of the roofs opposite: height at x=0, slope, softness, on
uniform sampler2D uSlope, uMask;
out vec4 o;

// how much of the sun a point of the wall loses to the wheel
float wheel(vec2 q){
  vec2 n = vec2(uAxis.y, -uAxis.x);
  float den = uK.x * n.x + n.y;
  if (abs(den) < .02) den = den < 0. ? -.02 : .02;
  float s = ((uWheel.x - q.x) * n.x + uWheel.z * n.y) / den;
  vec2 a = vec2((q.x + uK.x * s - uWheel.x) * uAxis.x + (s - uWheel.z) * uAxis.y, q.y - uK.y * s - uWheel.y) / uWheel.w;
  float r = length(a);
  if (r > 1.25 || s < 0.) return 0.;
  // the tyre is a tube, so it keeps its thickness when the light comes along the wheel
  vec3 l = normalize(vec3(uK.x, -uK.y, 1.));
  vec2 e = a / max(r, 1e-4), lp = vec2(l.x * uAxis.x + l.z * uAxis.y, l.y);
  float c = abs(l.x * n.x + l.z * n.y), t = dot(lp, vec2(-e.y, e.x));
  float d = abs(r - .954) * c / sqrt(max(1. - t * t, .02));
  float w = max(s * uSoft / uWheel.w * .5, .0015);
  float tyre = 1. - smoothstep(.046 - w, .046 + w, d);
  float cs = cos(uSpin), sn = sin(uSpin);
  vec2 m = mat2(cs, -sn, sn, cs) * a / 1.04 * .5 + .5;
  // blur grows with the distance between the wall and the part that throws the shadow
  float px = s * uSoft * float(textureSize(uMask, 0).x) / (2.08 * uWheel.w);
  float lod = clamp(log2(max(px, 1.)) , 0., 7.);
  float inside = step(r, .93);
  return max(tyre, textureLod(uMask, m, lod).r * inside);
}
float wheelSoft(vec2 q){
  if (uWheelOn < .5) return 0.;
  // eight looks at the sun's disc
  float sum = 0.;
  vec2 n = vec2(uAxis.y, -uAxis.x);
  float den = uK.x * n.x + n.y; if (abs(den) < .02) den = .02;
  float s = max(((uWheel.x - q.x) * n.x + uWheel.z * n.y) / den, 0.);
  float R = s * uSoft * .75;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 2.39996, r = sqrt((float(i) + .5) / 8.) * R;
    sum += wheel(q + vec2(cos(a) * r, sin(a) * r));
  }
  return sum / 8.;
}
void main(){
  vec2 q = vec2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr;
  vec2 w = vec2(q.x, q.y + uTop);
  vec3 g = texture(uSlope, w / 1024.).rgb;
  vec2 h = (g.rg - .50196) * 2.;
  vec3 g2 = texture(uSlope, w / 2700. + .37).rgb;
  h += (g2.rg - .50196) * .9;
  float cav = g.b - .5;
  float rel = 1. + uRelief * (-h.x * uK.x + h.y * uK.y);
  rel = rel < 1. ? max(rel, 0.) : 1. + (rel - 1.) / (1. + (rel - 1.) * .9);
  float shade = 1. - wheelSoft(q);
  if (uRoof.w > .5) shade *= smoothstep(-uRoof.z, uRoof.z, uRoof.x + uRoof.y * q.x - q.y);
  vec3 light = uSky * (1. + cav * .5 - .10 * h.y) + uSun * rel * shade;
  o = vec4(pow(clamp(light, 0., 1.), vec3(1. / 2.2)), 1.);
}`;

export async function makeWall({ base = 'img/' } = {}) {
  const glc = document.createElement('canvas');
  const gl = glc.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr)); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (let i = 0; i < gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(pr, i).name; U[n] = gl.getUniformLocation(pr, n); }
  const tex = async (unit, src, repeat) => {
    const im = new Image(); im.src = base + src; await im.decode();
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
  };
  await Promise.all([tex(0, 'plaster-slope.webp', true), tex(1, 'wheel.webp', false)]);
  gl.uniform1i(U.uSlope, 0); gl.uniform1i(U.uMask, 1);
  return {
    draw(canvas, v, dpr = 1) {
      const w = canvas.clientWidth, h = canvas.clientHeight, W = Math.round(w * dpr), H = Math.round(h * dpr);
      if (glc.width !== W || glc.height !== H) { glc.width = W; glc.height = H; }
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      gl.viewport(0, 0, W, H);
      gl.uniform2f(U.uSize, w, h); gl.uniform1f(U.uDpr, dpr); gl.uniform1f(U.uTop, v.top || 0);
      gl.uniform2f(U.uK, v.kx, v.ky); gl.uniform3fv(U.uSun, v.sun); gl.uniform3fv(U.uSky, v.sky);
      gl.uniform1f(U.uSoft, v.soft ?? .02); gl.uniform1f(U.uRelief, v.relief ?? 1);
      gl.uniform4fv(U.uWheel, v.wheel); gl.uniform2fv(U.uAxis, v.axis); gl.uniform1f(U.uSpin, v.spin || 0); gl.uniform1f(U.uWheelOn, v.wheelOn ?? 1);
      gl.uniform4fv(U.uRoof, v.roof || [0, 0, 1, 0]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.getContext('2d').drawImage(glc, 0, 0);
    },
  };
}
