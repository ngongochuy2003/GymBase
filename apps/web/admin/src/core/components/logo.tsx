import { cn } from '@gymbase/web-shared/lib';

/** Chữ G của GymBase, cùng hình với `apps/mobile/assets/images/logo-mark.svg`. */
const LOGO_PATH =
  'M915.3 4.5L738 256.9C671.3 237.4 603.2 233.2 532.4 236.9C478.3 239.7 427.9 258.8 383.2 288.5C345 313.9 312 346.3 286.5 384.3C259.3 424.9 246.5 471.5 248.2 520.3C257.3 779.7 627.7 816.1 718.9 576.7L487.4 572.7L605.1 395.3L1000 391.8C999.3 484.2 972.5 592.3 931.5 677.6C807.4 935.4 491 1019.8 238.1 904.4C10.1 800.4 -63.2 508.6 57.6 298.5C92.8 237.3 139.6 180.5 195.8 137.3C269.5 80.6 350.4 41.2 441.2 20.4C588.7 -13.4 763.9 5.1 915.3 4.5Z';

/** Logo và tên trên nền xanh đậm (menu, ảnh nền). */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('flex items-center gap-2.5 text-lg font-semibold text-white', className)}>
      <svg viewBox="0 0 1000 955" className="size-7 text-sidebar-muted" aria-hidden>
        <path d={LOGO_PATH} fill="currentColor" />
      </svg>
      GymBase
    </span>
  );
}
