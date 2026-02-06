import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Tailwind 클래스명을 조건부로 합치고, 중복/충돌 시 tailwind-merge로 나중 값 우선 적용.
 * 예: cn('px-2', isActive && 'px-4', 'py-1') → 'px-4 py-1'
 * @param inputs - class 이름들 또는 조건부 클래스 (clsx 인자)
 * @returns 병합된 단일 클래스 문자열
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
