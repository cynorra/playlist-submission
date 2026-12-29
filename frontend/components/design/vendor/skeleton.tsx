// Adapted shadcn/ui Skeleton, MIT. See licenses.
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
const cn = (...values: ClassValue[]) => twMerge(clsx(values));

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("pb-skeleton rounded-md", className)}
      {...props}
    />
  )
}

export { Skeleton }
