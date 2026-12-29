import { Menu } from '@base-ui/react/menu';

export type MenuAnchor = Element | { x: number; y: number };

export interface ShotMenuProps {
  /** The shot the menu is for; null keeps it closed. */
  shot: { id: string; label: string; excluded: boolean } | null;
  /** The dot (opened from the keyboard) or the pointer position in client coordinates. */
  anchor: MenuAnchor | null;
  onClose(): void;
  onSetExcluded(excluded: boolean): void;
  onInspect(): void;
}

/** A zero-size box at a client point, for positioning the menu where the pointer was. */
function pointAnchor({ x, y }: { x: number; y: number }) {
  return {
    getBoundingClientRect: () => ({ x, y, top: y, left: x, right: x, bottom: y, width: 0, height: 0, toJSON: () => ({}) }),
  };
}

/** A dot's menu on the Explore plot: exclude or include the shot, or open it in the Shot Inspector. */
export function ShotMenu({ shot, anchor, onClose, onSetExcluded, onInspect }: ShotMenuProps) {
  const open = shot !== null && anchor !== null;
  const element = anchor instanceof Element ? anchor : null;
  return (
    <Menu.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <Menu.Portal>
        <Menu.Positioner
          anchor={element ?? (anchor ? pointAnchor(anchor as { x: number; y: number }) : null)}
          side="bottom"
          align="start"
          sideOffset={6}
          className="lib-menu__positioner"
        >
          {/* Back to the dot when it was opened from the keyboard. */}
          <Menu.Popup className="lib-menu" finalFocus={() => (element as HTMLElement | null) ?? true}>
            {shot && (
              <Menu.Group>
                <Menu.GroupLabel className="explore-menu__label">{`Shot ${shot.label}`}</Menu.GroupLabel>
                <Menu.Item className="lib-menu__item fsa-touch" onClick={() => onSetExcluded(!shot.excluded)}>
                  {shot.excluded ? 'Include shot' : 'Exclude shot'}
                </Menu.Item>
                <Menu.Item className="lib-menu__item fsa-touch" onClick={onInspect}>Open in Shot Inspector</Menu.Item>
              </Menu.Group>
            )}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
