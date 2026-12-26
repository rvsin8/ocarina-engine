type TouchButton = 'Attack' | 'Guard' | 'Item' | 'Action';
export function mountTouch(root: HTMLElement, options: {
  move: (x: number, y: number) => void;
  look: (x: number, y: number) => void;
  button: (name: TouchButton, down: boolean) => void;
  menu: () => void;
  cycle?: () => void;
  enabled: () => boolean;
}): {clear(): void; destroy(): void};
