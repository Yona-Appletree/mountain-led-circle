import type { Point2D } from "../types/point";

export interface LEDPoint {
  channel: number;
  ring: number;
  center: Point2D;
}
