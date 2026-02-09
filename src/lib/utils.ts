/**
 * Tailwind·clsx 유틸 (shadcn/ui 공통)
 * - cn(): 조건부 클래스명 병합. 중복 시 tailwind-merge로 나중 값 우선.
 */
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** 조건부 클래스명 병합. 예: cn('px-2', isActive && 'px-4') → 'px-4' */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
