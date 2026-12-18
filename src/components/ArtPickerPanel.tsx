import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export interface ArtPickerItem {
  id: string;
  src: string;
  /** accessible name of the thumbnail button */
  label: string;
}

interface ArtPickerPanelProps {
  items: ArtPickerItem[];
  activeId: string;
  /** changes when the picker belongs to another character (re-measures position) */
  repositionKey: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}

/** Thumbnail popover shared by every game's "change art" button. */
export function ArtPickerPanel({
  items,
  activeId,
  repositionKey,
  onSelect,
  onClose,
}: ArtPickerPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState(0);
  const [flip, setFlip] = useState(false);

  // Adjust position to stay within viewport (horizontal shift + vertical flip)
  const reposition = useCallback(() => {
    const el = panelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const overhangRight = rect.right - window.innerWidth + 8;
    const overhangLeft = 8 - rect.left;
    if (overhangRight > 0) setShift(-overhangRight);
    else if (overhangLeft > 0) setShift(overhangLeft);
    else setShift(0);

    // 垂直：上方不足則往下開；若下方也不足，選溢出較少的一側
    const overhangTop = 8 - rect.top;
    const overhangBottom = rect.bottom - window.innerHeight + 8;
    if (overhangTop > 0 && overhangBottom > 0) {
      setFlip(overhangTop < overhangBottom); // 上方溢出較少 → 往下開
    } else if (overhangTop > 0) {
      setFlip(true);
    } else if (overhangBottom > 0) {
      setFlip(false);
    } else {
      setFlip(false); // 上下皆無溢出：維持向上開
    }
  }, []);

  useLayoutEffect(() => {
    reposition();
  }, [reposition, repositionKey]);

  // 視窗縮放／捲動時重算定位
  useLayoutEffect(() => {
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [reposition]);

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [onClose]);

  return (
    <div
      className={`skin-picker${flip ? " skin-picker--flip" : ""}`}
      ref={panelRef}
      style={{ "--picker-shift": `${shift}px` } as React.CSSProperties}
    >
      <div className="skin-picker__grid">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className="skin-picker__thumb"
            data-active={item.id === activeId}
            aria-label={item.label}
            title={item.label}
            onClick={() => {
              onSelect(item.id);
              onClose();
            }}
          >
            <img src={item.src} alt="" className="skin-picker__thumb-img" />
          </button>
        ))}
      </div>
    </div>
  );
}
