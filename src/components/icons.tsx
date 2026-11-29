import type { ReactNode, SVGProps } from "react";

/**
 * Line icons from the design canvas: 24 × 24 grid, 2 px stroke, round caps.
 * Colour follows `currentColor`. Icons are decorative (aria-hidden): the
 * button or link around them carries the aria-label.
 */
type IconProps = Omit<SVGProps<SVGSVGElement>, "children"> & {
  size?: number;
  strokeWidth?: number;
};

function Icon({
  size = 22,
  strokeWidth = 2,
  children,
  ...rest
}: IconProps & { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
    >
      {children}
    </svg>
  );
}

/** Fermer, Quitter la partition */
export const CloseIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icon>
);

/** « ← CADRAN », « ← ANNULER » */
export const ArrowLeftIcon = (p: IconProps) => (
  <Icon size={16} {...p}>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </Icon>
);

/** « Lire la partition → » */
export const ArrowRightIcon = (p: IconProps) => (
  <Icon size={18} {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Icon>
);

/** Café précédent */
export const ChevronLeftIcon = (p: IconProps) => (
  <Icon size={18} {...p}>
    <path d="M15 5l-7 7 7 7" />
  </Icon>
);

/** Café suivant */
export const ChevronRightIcon = (p: IconProps) => (
  <Icon size={18} {...p}>
    <path d="M9 5l7 7-7 7" />
  </Icon>
);

/** Nav: Le cadran */
export const DialIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="13" r="8" />
    <path d="M12 13V7M12 2v1" />
  </Icon>
);

/** Nav: Scanner un café */
export const ScanIcon = (p: IconProps) => (
  <Icon size={26} {...p}>
    <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" />
    <path d="M8 9v6M12 9v6M16 9v6" />
  </Icon>
);

/** Nav: Le comptoir */
export const CounterIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M2 20h20" />
    <rect x="4" y="8" width="8" height="12" />
    <path d="M15 20v-6h4v6M16 14l-1-6h4l-1 6" />
  </Icon>
);

/** « Jouer la partition » */
export const TimerIcon = (p: IconProps) => (
  <Icon size={20} {...p}>
    <circle cx="12" cy="13" r="8" />
    <path d="M12 13V9M10 2h4" />
  </Icon>
);

/** Écrire ma partition */
export const PencilIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 20h4L19 9l-4-4L4 16z" />
  </Icon>
);

/** Ranger, ajouter un équipement */
export const PlusIcon = (p: IconProps) => (
  <Icon size={20} strokeWidth={2.4} {...p}>
    <path d="M12 5v14M5 12h14" />
  </Icon>
);

/** Drag handle on La portée (filled dots, no stroke) */
export const DragHandleIcon = ({ size = 16, ...rest }: Omit<IconProps, "strokeWidth">) => (
  <svg
    aria-hidden="true"
    focusable="false"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    {...rest}
  >
    <circle cx="9" cy="6" r="1.6" />
    <circle cx="15" cy="6" r="1.6" />
    <circle cx="9" cy="12" r="1.6" />
    <circle cx="15" cy="12" r="1.6" />
    <circle cx="9" cy="18" r="1.6" />
    <circle cx="15" cy="18" r="1.6" />
  </svg>
);

export const icons = {
  CloseIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DialIcon,
  ScanIcon,
  CounterIcon,
  TimerIcon,
  PencilIcon,
  PlusIcon,
  DragHandleIcon,
} as const;
