import { twMerge, type ClassNameValue } from "tailwind-merge"
export const cn = (...c: ClassNameValue[]) => twMerge(...c)
