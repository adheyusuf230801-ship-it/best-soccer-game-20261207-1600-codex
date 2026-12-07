// A small integer PRNG. All match randomness lives here, never in the renderer.
export function createRandom(seed = 1) {
  let value = (seed >>> 0) || 0x9e3779b9;
  return () => {
    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;
    return (value >>> 0) / 4294967296;
  };
}
