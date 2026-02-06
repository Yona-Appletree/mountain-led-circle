import type { RingConfig } from "../types/config";
import type { LEDPoint } from "./led-point";

export function generateLEDPoints(config: RingConfig): LEDPoint[] {
  const { center, diameter, startRingInclusive, endRingExclusive, ringLampCounts, offsetAngle, order } = config;

  // Calculate max ring index for spacing
  const maxRingIndex = endRingExclusive > startRingInclusive
    ? endRingExclusive - startRingInclusive - 1
    : 0;

  // Determine ring processing order
  const ringIndices: number[] = [];
  if (order === "InnerFirst") {
    for (let i = startRingInclusive; i < endRingExclusive; i++) {
      ringIndices.push(i);
    }
  } else {
    // OuterFirst
    for (let i = endRingExclusive - 1; i >= startRingInclusive; i--) {
      ringIndices.push(i);
    }
  }

  const points: LEDPoint[] = [];
  let currentChannel = 0;

  for (const ringIndex of ringIndices) {
    // Calculate ring radius (even spacing from center to diameter/2)
    const ringRadius = maxRingIndex > 0
      ? (diameter / 2) * ((ringIndex - startRingInclusive) / maxRingIndex)
      : 0;

    // Get lamp count for this ring
    const lampCount = ringLampCounts[ringIndex] ?? 0;

    // Generate points for each lamp in the ring
    for (let lampIndex = 0; lampIndex < lampCount; lampIndex++) {
      const angle = (2 * Math.PI * lampIndex / lampCount) + offsetAngle;

      const x = center[0] + ringRadius * Math.cos(angle);
      const y = center[1] + ringRadius * Math.sin(angle);

      points.push({
        channel: currentChannel,
        ring: ringIndex,
        center: [x, y],
      });

      currentChannel += 1;
    }
  }

  return points;
}
