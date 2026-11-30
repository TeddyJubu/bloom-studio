import type { ComponentProps, ElementType } from "react"
import { twMerge, type ClassNameValue } from "tailwind-merge"
export const cn = (...c: ClassNameValue[]) => twMerge(...c)

/** A Base UI part's props with a plain string className. */
export type PartProps<T extends ElementType> = Omit<ComponentProps<T>, "className"> & { className?: string }
