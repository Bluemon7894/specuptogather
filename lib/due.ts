import { daysLeft } from "./catalog";

export function dueText(end: string) {
  const d = daysLeft(end);
  return d === null ? "마감일 확인" : d < 0 ? "마감" : d > 730 ? "상시" : `D-${d}`;
}
