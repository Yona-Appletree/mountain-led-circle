declare module 'worley-noise' {
  interface WorleyOptions {
    numPoints?: number;
    seed?: number;
    dim?: number;
    xSize?: number;
    ySize?: number;
  }

  interface Point {
    x: number;
    y: number;
    z?: number;
  }

  class Worley {
    constructor(options?: WorleyOptions);
    addPoint(point: Point): void;
    getEuclidean(point: Point, k: number): number;
    getManhattan(point: Point, k: number): number;
    renderImage(width: number, options?: { normalize?: boolean; callback?: (e: (k: number) => number, m: (k: number) => number) => number }): number[];
  }

  export default Worley;
}
