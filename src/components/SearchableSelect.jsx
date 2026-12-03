import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Search, X } from "lucide-react";

/**
 * A standardized, searchable dropdown component for the ERP system.
 * Replaces standard <select> tags to provide a premium feel with filtering
 * and full keyboard arrow-key / enter / escape / tab navigation.
 */
const SearchableSelect = ({
  options = [],
  value,
  onChange,
  placeholder = "Select...",
  className = "",
  disabled = false,
  position = "bottom",
  variant = "primary",
  multiple = false,
  hideSearch = false,
  searchPlaceholder = "Search...",
  menuPortalTarget = null,
  size = "default",
  maxMenuHeight = 220,
  onSearchChange = null,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const [menuFlip, setMenuFlip] = useState(position);

  const containerRef = useRef(null);
  const listRef = useRef(null);
  const menuRef = useRef(null);
  const searchInputRef = useRef(null);
  const flipRef = useRef(position);

  // Always render dropdown via portal into document.body so it floats above
  // all parent overflow/z-index stacking contexts (tables, modals, etc.)
  const effectivePortalTarget =
    typeof document !== "undefined" ? document.body : null;
  const isNeutral = variant === "neutral";

  // Normalize options
  const normalizedOptions = (options || [])
    .filter((opt) => opt !== null && opt !== undefined)
    .map((opt) => (typeof opt === "object" ? opt : { value: opt, label: opt }));

  const filtered = hideSearch
    ? normalizedOptions
    : normalizedOptions.filter((opt) =>
        (opt.label?.toString() || "")
          .toLowerCase()
          .includes(search.toLowerCase()),
      );

  // Helper to check if a value is selected
  const isSelected = (val) => {
    if (multiple) {
      return Array.isArray(value) && value.includes(val);
    }
    return value === val;
  };

  const selectedOptions = multiple
    ? normalizedOptions.filter(
        (opt) => Array.isArray(value) && value.includes(opt.value),
      )
    : normalizedOptions.find((opt) => opt.value === value);

  // Initialize focus when opening
  useEffect(() => {
    if (isOpen) {
      const selectedIdx = filtered.findIndex((opt) => isSelected(opt.value));
      setFocusedIndex(selectedIdx >= 0 ? selectedIdx : 0);
    } else {
      setFocusedIndex(-1);
      setSearch("");
    }
  }, [isOpen]);

  // When search query changes, reset focus to top matching result
  useEffect(() => {
    if (isOpen) {
      setFocusedIndex(0);
    }
  }, [search]);

  // Auto-scroll the focused item into view when navigating with keyboard
  useEffect(() => {
    if (!isOpen || focusedIndex < 0 || !listRef.current) return;
    const items = listRef.current.querySelectorAll('[data-ss-item="true"]');
    if (items[focusedIndex]) {
      items[focusedIndex].scrollIntoView({ block: "nearest" });
    }
  }, [focusedIndex, isOpen]);

  // Click-outside listener
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (effectivePortalTarget && isOpen) {
        const dropdownElement = document.querySelector(".ss-portal-dropdown");
        if (dropdownElement && dropdownElement.contains(e.target)) return;
      }
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
        setSearch("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen, effectivePortalTarget]);

  // Close on scroll — the portal-positioned menu tracks the trigger via a
  // per-frame rAF loop below, which reliably lags behind fast scroll
  // (trackpad / touch momentum) since the browser can move the compositor
  // layer faster than the main thread re-measures getBoundingClientRect().
  // Rather than trying to win that race, close the menu the instant any
  // scroll happens while it's open — same behavior as a native <select>.
  // `capture: true` catches scroll events bubbling from ANY nested
  // scrollable ancestor (.data-table-container, .sticky-scroll,
  // .page-content, etc.), not just window, since scroll events don't
  // bubble normally but do fire in the capture phase on ancestors.
  useEffect(() => {
    if (!isOpen) return;
    const closeOnScroll = (e) => {
      // Ignore scroll events that originate *inside* the dropdown's own
      // option list — scrolling through search results shouldn't close it.
      if (listRef.current && listRef.current.contains(e.target)) return;
      setIsOpen(false);
      setSearch("");
    };
    window.addEventListener("scroll", closeOnScroll, {
      passive: true,
      capture: true,
    });
    return () =>
      window.removeEventListener("scroll", closeOnScroll, { capture: true });
  }, [isOpen]);

  // Continuous coordinate tracking for portal dropdown
  useLayoutEffect(() => {
    const computeCoords = () => {
      if (!containerRef.current) return null;
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const menuHeight = maxMenuHeight + 60;

      const decidedPosition =
        position === "bottom" &&
        spaceBelow < menuHeight &&
        spaceAbove > spaceBelow
          ? "top"
          : position;

      return {
        top: decidedPosition === "bottom" ? rect.bottom : null,
        bottom:
          decidedPosition === "top" ? window.innerHeight - rect.top : null,
        left: rect.left,
        width: rect.width,
        actualPosition: decidedPosition,
      };
    };

    const applyCoords = (coords) => {
      if (!coords || !menuRef.current) return;
      const el = menuRef.current;
      el.style.top = coords.top !== null ? `${coords.top}px` : "auto";
      el.style.bottom = coords.bottom !== null ? `${coords.bottom}px` : "auto";
      el.style.left = `${coords.left}px`;
      el.style.width = `${coords.width}px`;
      if (flipRef.current !== coords.actualPosition) {
        flipRef.current = coords.actualPosition;
        setMenuFlip(coords.actualPosition);
      }
    };

    if (isOpen && effectivePortalTarget && containerRef.current) {
      applyCoords(computeCoords());

      let rafId = window.requestAnimationFrame(function tick() {
        applyCoords(computeCoords());
        rafId = window.requestAnimationFrame(tick);
      });
      return () => {
        window.cancelAnimationFrame(rafId);
      };
    }
    return undefined;
  }, [isOpen, position, maxMenuHeight, effectivePortalTarget]);

  const handleSelect = (val) => {
    if (multiple) {
      const currentValues = Array.isArray(value) ? value : [];
      const newValues = currentValues.includes(val)
        ? currentValues.filter((v) => v !== val)
        : [...currentValues, val];
      onChange(newValues);
    } else {
      onChange(val);
      setIsOpen(false);
      setSearch("");
      if (containerRef.current) {
        containerRef.current.focus();
      }
    }
  };

  const removeValue = (e, val) => {
    e.stopPropagation();
    if (multiple) {
      onChange(value.filter((v) => v !== val));
    } else {
      onChange("");
    }
  };

  // Helper to step through options while skipping disabled items
  const getNextIndex = (currentIndex, step) => {
    if (!filtered.length) return -1;
    let next = currentIndex;
    for (let i = 0; i < filtered.length; i++) {
      next = (next + step + filtered.length) % filtered.length;
      if (!filtered[next]?.isDisabled) return next;
    }
    return currentIndex;
  };

  const handleKeyDown = (e) => {
    if (!isOpen) {
      if (
        e.key === "Enter" ||
        e.key === "ArrowDown" ||
        e.key === "ArrowUp" ||
        e.key === " "
      ) {
        e.preventDefault();
        e.stopPropagation();
        setIsOpen(true);
      }
      return;
    }

    // Stop event from bubbling up through React portal to the parent container,
    // which would cause handleKeyDown to execute twice per keystroke (skipping items).
    e.stopPropagation();

    if (e.key === "Tab") {
      if (
        !multiple &&
        focusedIndex >= 0 &&
        focusedIndex < filtered.length &&
        !filtered[focusedIndex]?.isDisabled
      ) {
        handleSelect(filtered[focusedIndex].value);
      } else {
        setIsOpen(false);
        setSearch("");
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocusedIndex((prev) => getNextIndex(prev < 0 ? -1 : prev, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusedIndex((prev) =>
        getNextIndex(prev < 0 ? filtered.length : prev, -1),
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (
        focusedIndex >= 0 &&
        focusedIndex < filtered.length &&
        !filtered[focusedIndex]?.isDisabled
      ) {
        handleSelect(filtered[focusedIndex].value);
      } else if (filtered.length === 1 && !filtered[0]?.isDisabled) {
        handleSelect(filtered[0].value);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setIsOpen(false);
      setSearch("");
      if (containerRef.current) {
        containerRef.current.focus();
      }
    }
  };

  return (
    <div
      className={`searchable-select ${className || ""}`}
      ref={containerRef}
      style={{ position: "relative", width: "100%", outline: "none" }}
      tabIndex={disabled ? -1 : 0}
      onKeyDown={handleKeyDown}
    >
      <div
        className="ss-display"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        style={{
          minHeight: size === "small" ? "28px" : "34px",
          border: "1px solid",
          borderColor: isOpen
            ? isNeutral
              ? "#94a3b8"
              : "var(--primary)"
            : "#cbd5e1",
          borderRadius: "2px",
          padding: size === "small" ? "2px 8px" : "4px 10px",
          background: disabled ? "#f1f5f9" : "#fff",
          display: "flex",
          alignItems: "center",
          flexWrap: multiple ? "wrap" : "nowrap",
          gap: "4px",
          justifyContent: "space-between",
          cursor: disabled ? "not-allowed" : "pointer",
          fontSize: size === "small" ? "11px" : "13px",
          opacity: disabled ? 0.7 : 1,
          borderBottomColor:
            isOpen && menuFlip === "bottom"
              ? "transparent"
              : isOpen
                ? isNeutral
                  ? "#94a3b8"
                  : "var(--primary)"
                : "#cbd5e1",
          borderTopColor:
            isOpen && menuFlip === "top"
              ? "transparent"
              : isOpen
                ? isNeutral
                  ? "#94a3b8"
                  : "var(--primary)"
                : "#cbd5e1",
          borderBottomLeftRadius: isOpen && menuFlip === "bottom" ? 0 : "2px",
          borderBottomRightRadius: isOpen && menuFlip === "bottom" ? 0 : "2px",
          borderTopLeftRadius: isOpen && menuFlip === "top" ? 0 : "2px",
          borderTopRightRadius: isOpen && menuFlip === "top" ? 0 : "2px",
          zIndex: isOpen ? 5001 : 1,
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: multiple ? "wrap" : "nowrap",
            gap: "4px",
            flex: 1,
            minWidth: 0,
            overflow: "hidden",
          }}
        >
          {multiple && Array.isArray(value) && value.length > 0 ? (
            value.map((val) => {
              const opt = normalizedOptions.find((o) => o.value === val);
              if (!opt) return null;
              return (
                <div
                  key={val}
                  style={{
                    background: "var(--primary)",
                    color: "#fff",
                    padding: "2px 8px",
                    borderRadius: "4px",
                    fontSize: "12px",
                    display: "flex",
                    alignItems: "center",
                    gap: "4px",
                    fontWeight: "500",
                  }}
                >
                  {opt.label}
                  <X
                    size={10}
                    onClick={(e) => removeValue(e, val)}
                    strokeWidth={3}
                  />
                </div>
              );
            })
          ) : (
            <span
              style={{
                color: (
                  multiple
                    ? Array.isArray(value) && value.length > 0
                    : value && value !== ""
                )
                  ? "#1f2937"
                  : "#9ca3af",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                display: "block",
                width: "100%",
              }}
            >
              {!multiple && selectedOptions
                ? selectedOptions.label
                : multiple && Array.isArray(value) && value.length > 0
                  ? ""
                  : placeholder}
            </span>
          )}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            marginLeft: "auto",
          }}
        >
          {((multiple && Array.isArray(value) && value.length > 0) ||
            (!multiple &&
              value !== undefined &&
              value !== null &&
              value !== "")) && (
            <span
              onClick={(e) => {
                e.stopPropagation();
                setSearch("");
                onChange(multiple ? [] : "");
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "2px",
                cursor: "pointer",
                color: "#64748b",
              }}
              title="Clear selection"
            >
              <X size={size === "small" ? 11 : 13} />
            </span>
          )}
          <ChevronDown
            size={size === "small" ? 12 : 14}
            color="#64748b"
            style={{
              transform: isOpen ? "rotate(180deg)" : "none",
              transition: "0.2s",
              flexShrink: 0,
            }}
          />
        </div>
      </div>

      {isOpen &&
        !disabled &&
        (effectivePortalTarget ? (
          createPortal(
            <div
              ref={menuRef}
              className="ss-dropdown ss-portal-dropdown"
              style={{
                position: "fixed",
                background: "#fff",
                border: "1px solid",
                borderColor: isNeutral ? "#d1d5db" : "var(--primary)",
                borderTop:
                  menuFlip === "bottom"
                    ? "none"
                    : isNeutral
                      ? "1px solid #d1d5db"
                      : "1px solid var(--primary)",
                borderBottom:
                  menuFlip === "top"
                    ? "none"
                    : isNeutral
                      ? "1px solid #d1d5db"
                      : "1px solid var(--primary)",
                borderBottomLeftRadius: menuFlip === "bottom" ? "2px" : 0,
                borderBottomRightRadius: menuFlip === "bottom" ? "2px" : 0,
                borderTopLeftRadius: menuFlip === "top" ? "2px" : 0,
                borderTopRightRadius: menuFlip === "top" ? "2px" : 0,
                boxShadow:
                  menuFlip === "bottom"
                    ? "0 4px 12px rgba(0,0,0,0.1)"
                    : "0 -4px 12px rgba(0,0,0,0.1)",
                zIndex: 999999,
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
              }}
            >
              {!isNeutral && (
                <div
                  style={{ height: "6px", background: "var(--primary)" }}
                ></div>
              )}

              {!hideSearch && (
                <div
                  className="ss-search-wrap"
                  style={{
                    padding: "8px",
                    background: "#fff",
                    borderBottom: "1px solid #f1f5f9",
                  }}
                >
                  <input
                    ref={searchInputRef}
                    autoFocus
                    type="text"
                    placeholder={searchPlaceholder}
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      if (onSearchChange) onSearchChange(e.target.value);
                    }}
                    style={{
                      border: "1px solid #cbd5e1",
                      borderRadius: "2px",
                      outline: "none",
                      width: "100%",
                      padding: "6px 10px",
                      fontSize: "13px",
                      background: "#fff",
                      color: "#334155",
                      boxShadow: "none",
                      transition: "none",
                    }}
                    onKeyDown={handleKeyDown}
                  />
                </div>
              )}

              <div
                ref={listRef}
                className="ss-list"
                style={{ maxHeight: `${maxMenuHeight}px`, overflowY: "auto" }}
                onMouseLeave={() => setFocusedIndex(-1)}
              >
                {filtered.length === 0 ? (
                  <div
                    style={{
                      padding: "20px",
                      fontSize: "12.5px",
                      color: "#94a3b8",
                      textAlign: "center",
                    }}
                  >
                    No matches found
                  </div>
                ) : (
                  filtered.map((opt, i) => {
                    const active = isSelected(opt.value);
                    return (
                      <div
                        key={i}
                        data-ss-item="true"
                        onClick={() =>
                          !opt.isDisabled && handleSelect(opt.value)
                        }
                        onMouseEnter={() =>
                          !opt.isDisabled && setFocusedIndex(i)
                        }
                        style={{
                          padding: "9px 12px",
                          fontSize: "13px",
                          cursor: opt.isDisabled ? "not-allowed" : "pointer",
                          background: opt.isDisabled
                            ? "#f8fafc"
                            : i === focusedIndex
                              ? "var(--primary)"
                              : active
                                ? "#e6e6ee"
                                : "#fff",
                          color: opt.isDisabled
                            ? "#94a3b8"
                            : i === focusedIndex
                              ? "#fff"
                              : "#1e293b",
                          borderBottom: "1px solid #f1f5f9",
                          fontWeight:
                            active || i === focusedIndex ? "600" : "400",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          opacity: opt.isDisabled ? 0.8 : 1,
                        }}
                      >
                        <div
                          style={{ display: "flex", flexDirection: "column" }}
                        >
                          <span>{opt.label}</span>
                          {opt.isDisabled && (
                            <span
                              style={{ fontSize: "10px", color: "#ef4444" }}
                            >
                              {opt.disabledReason || "Already Assigned"}
                            </span>
                          )}
                        </div>
                        {multiple && active && (
                          <div
                            style={{
                              width: "6px",
                              height: "6px",
                              borderRadius: "50%",
                              background: "var(--primary)",
                            }}
                          ></div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>,
            effectivePortalTarget,
          )
        ) : (
          <div
            className="ss-dropdown"
            style={{
              position: "absolute",
              top: position === "bottom" ? "100%" : "auto",
              bottom: position === "top" ? "100%" : "auto",
              left: 0,
              right: 0,
              background: "#fff",
              border: "1px solid",
              borderColor: isNeutral ? "#d1d5db" : "var(--primary)",
              borderTop:
                position === "bottom"
                  ? "none"
                  : isNeutral
                    ? "1px solid #d1d5db"
                    : "1px solid var(--primary)",
              borderBottom:
                position === "top"
                  ? "none"
                  : isNeutral
                    ? "1px solid #d1d5db"
                    : "1px solid var(--primary)",
              borderBottomLeftRadius: position === "bottom" ? "2px" : 0,
              borderBottomRightRadius: position === "bottom" ? "2px" : 0,
              borderTopLeftRadius: position === "top" ? "2px" : 0,
              borderTopRightRadius: position === "top" ? "2px" : 0,
              boxShadow:
                position === "bottom"
                  ? "0 4px 12px rgba(0,0,0,0.1)"
                  : "0 -4px 12px rgba(0,0,0,0.1)",
              zIndex: 999999,
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {!isNeutral && (
              <div
                style={{ height: "6px", background: "var(--primary)" }}
              ></div>
            )}

            {!hideSearch && (
              <div
                className="ss-search-wrap"
                style={{
                  padding: "8px",
                  background: "#fff",
                  borderBottom: "1px solid #f1f5f9",
                }}
              >
                <input
                  ref={searchInputRef}
                  autoFocus
                  type="text"
                  placeholder={searchPlaceholder}
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    if (onSearchChange) onSearchChange(e.target.value);
                  }}
                  style={{
                    border: "1px solid #cbd5e1",
                    borderRadius: "2px",
                    outline: "none",
                    boxShadow: "none",
                    width: "100%",
                    padding: "6px 10px",
                    fontSize: "13px",
                    background: "#fff",
                    color: "#334155",
                    transition: "none",
                  }}
                  onKeyDown={handleKeyDown}
                />
              </div>
            )}

            <div
              ref={listRef}
              className="ss-list"
              style={{ maxHeight: `${maxMenuHeight}px`, overflowY: "auto" }}
              onMouseLeave={() => setFocusedIndex(-1)}
            >
              {filtered.length === 0 ? (
                <div
                  style={{
                    padding: "20px",
                    fontSize: "12.5px",
                    color: "#94a3b8",
                    textAlign: "center",
                  }}
                >
                  No matches found
                </div>
              ) : (
                filtered.map((opt, i) => {
                  const active = isSelected(opt.value);
                  return (
                    <div
                      key={i}
                      data-ss-item="true"
                      onClick={() => !opt.isDisabled && handleSelect(opt.value)}
                      onMouseEnter={() => !opt.isDisabled && setFocusedIndex(i)}
                      style={{
                        padding: "9px 12px",
                        fontSize: "13px",
                        cursor: opt.isDisabled ? "not-allowed" : "pointer",
                        background: opt.isDisabled
                          ? "#f8fafc"
                          : i === focusedIndex
                            ? "var(--primary)"
                            : active
                              ? "#e6e6ee"
                              : "#fff",
                        color: opt.isDisabled
                          ? "#94a3b8"
                          : i === focusedIndex
                            ? "#fff"
                            : "#1e293b",
                        borderBottom: "1px solid #f1f5f9",
                        fontWeight:
                          active || i === focusedIndex ? "600" : "400",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        opacity: opt.isDisabled ? 0.8 : 1,
                      }}
                    >
                      <span>{opt.label}</span>
                      {multiple && active && (
                        <div
                          style={{
                            width: "6px",
                            height: "6px",
                            borderRadius: "50%",
                            background: "var(--primary)",
                          }}
                        ></div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ))}
    </div>
  );
};

export default SearchableSelect;
