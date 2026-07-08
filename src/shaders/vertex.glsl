// Sky sphere vertex shader.
// The sphere is centered on its own origin, so the normalized LOCAL
// position of each vertex is exactly the view direction for that texel —
// pass it to the fragment stage as the sky-dome lookup direction.

varying vec3 vDir;

void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
