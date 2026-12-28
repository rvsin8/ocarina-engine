// Turns a render into something laid on with a brush. Sector (Kuwahara) smoothing keeps edges and drops texture; the
// pigment then settles into the grain of the paper. gcc -O3 -march=native -ffast-math -o /tmp/paint paint.c -lm
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
static float hash(int x, int y) { unsigned h = (unsigned)x * 374761393u + (unsigned)y * 668265263u; h = (h ^ (h >> 13)) * 1274126177u; return ((h ^ (h >> 16)) & 0xffff) / 65535.f; }
static float noise(float x, float y) { int i = (int)floorf(x), j = (int)floorf(y); float u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; }
int main(int c, char **v) {
  int W = atoi(v[1]), H = atoi(v[2]), R = atoi(v[3]), n = W * H * 3; unsigned char *a = malloc(n), *b = malloc(n); if (fread(a, 1, n, stdin) != (size_t)n) return 1;
  float cs[8], sn[8]; for (int k = 0; k < 8; k++) { cs[k] = cosf(k * .7854f); sn[k] = sinf(k * .7854f); }
  for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
    float m[8][3] = {{0}}, q[8] = {0}, w[8] = {0};
    for (int j = -R; j <= R; j++) for (int i = -R; i <= R; i++) { int d = i * i + j * j; if (d > R * R) continue; int X = x + i < 0 ? 0 : x + i >= W ? W - 1 : x + i, Y = y + j < 0 ? 0 : y + j >= H ? H - 1 : y + j; const unsigned char *p = a + (Y * W + X) * 3; float g = expf(-d / (.5f * R * R)); int s = d ? ((int)floorf((atan2f(j, i) + 6.2832f) / .7854f)) & 7 : -1; for (int k = 0; k < 8; k++) { if (s >= 0 && k != s) continue; float l = p[0] * .3f + p[1] * .59f + p[2] * .11f; for (int z = 0; z < 3; z++) m[k][z] += p[z] * g; q[k] += l * l * g; w[k] += g; } }
    float o[3] = {0}, t = 0; for (int k = 0; k < 8; k++) { float l = 0; for (int z = 0; z < 3; z++) m[k][z] /= w[k]; l = m[k][0] * .3f + m[k][1] * .59f + m[k][2] * .11f; float s2 = q[k] / w[k] - l * l; if (s2 < 0) s2 = 0; float f = 1.f / (1.f + powf(s2 * .06f, 4.f)); f += 1e-6f; t += f; for (int z = 0; z < 3; z++) o[z] += m[k][z] * f; }
    float paper = .5f * noise(x * .55f, y * .55f) + .5f * noise(x * .17f + 9, y * .21f), wash = noise(x * .013f, y * .016f), L = (o[0] * .3f + o[1] * .59f + o[2] * .11f) / t / 255.f, k = 1.f + (paper - .5f) * .15f * (1.f - .4f * L) + (wash - .5f) * .10f;
    float ex = fminf(x, W - x) / W, ey = fminf(y, H - y) / H, e = fminf(ex, ey) + .02f * (noise(x * .03f, y * .03f) - .5f), fade = e < .035f ? e / .035f : 1.f; if (fade < 0) fade = 0;
    static const float P[3] = {236, 233, 222}; for (int z = 0; z < 3; z++) { float r = o[z] / t * k, y0 = 255.f * powf(r / 255.f, .93f); r = y0 * (.25f + .75f * fade) + P[z] * (.75f * (1.f - fade)); b[(y * W + x) * 3 + z] = r < 0 ? 0 : r > 255 ? 255 : (unsigned char)r; }
  }
  fwrite(b, 1, n, stdout); return 0; }
