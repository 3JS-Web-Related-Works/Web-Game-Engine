// Sky sphere fragment shader — procedural blue sky with 2D FBM clouds.
//
// The clouds are NOT volumetric: fractal value noise is projected onto a
// virtual "cloud plane" above the camera (dir.xz / dir.y), which gives
// flat cloud layers correct-looking perspective compression toward the
// horizon. uTime drifts the noise field for wind.

precision highp float;

uniform float uTime;
uniform vec3  uZenithColor;    // deep blue straight up
uniform vec3  uHorizonColor;   // pale haze at the horizon
uniform vec3  uCloudColor;     // sunlit cloud white
uniform float uCloudScale;     // noise frequency
uniform float uCloudCoverage;  // 0 = clear sky … 1 = overcast
uniform float uCloudSpeed;     // wind

varying vec3 vDir;

// ── Value noise + FBM ────────────────────────────────────────────────────

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);          // smoothstep interpolation
  return mix(mix(hash(i),                hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
             u.y);
}

float fbm(vec2 p) {
  float value     = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {              // 4 octaves — perf/quality sweet spot
    value     += amplitude * noise(p);
    p          = p * 2.03 + vec2(11.3, 7.9); // decorrelate octaves
    amplitude *= 0.5;
  }
  return value;                               // ~[0, 1]
}

// ── Sky ──────────────────────────────────────────────────────────────────

void main() {
  vec3 dir = normalize(vDir);

  // Vertical gradient: horizon haze → zenith blue (bias keeps haze low)
  float h   = clamp(dir.y, 0.0, 1.0);
  vec3  sky = mix(uHorizonColor, uZenithColor, pow(h, 0.45));

  // Below the horizon: darken toward the "ground"
  sky = mix(sky, uHorizonColor * 0.35, smoothstep(0.0, 0.25, -dir.y));

  // Project the view ray onto a cloud plane above the camera.
  // Near the horizon dir.y → 0, so uv stretches — natural perspective.
  vec2 uv = dir.xz / (abs(dir.y) + 0.08) * uCloudScale;
  uv += uTime * uCloudSpeed * vec2(1.0, 0.35);   // wind drift

  // Base shape (FBM) + ONE finer noise sample breaking up the edges.
  // (A second full FBM here doubles the pixel cost for little visual gain.)
  float shape  = fbm(uv);
  float detail = noise(uv * 2.7 + vec2(uTime * uCloudSpeed * 0.5, 0.0));
  float d      = shape * 0.75 + detail * 0.35;

  // Coverage: carve clouds out of the noise field
  float threshold = 1.0 - uCloudCoverage;
  float cloud     = smoothstep(threshold, threshold + 0.28, d);

  // Clouds vanish at (and below) the horizon line
  cloud *= smoothstep(0.0, 0.12, dir.y);

  // Denser cores read slightly darker (fake self-shadowing)
  vec3 cloudCol = mix(uCloudColor, uCloudColor * 0.82, smoothstep(0.5, 1.0, d));

  vec3 color = mix(sky, cloudCol, cloud * 0.95);
  gl_FragColor = vec4(color, 1.0);
}
