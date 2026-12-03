import React from "react";
import { Trash2, Pencil } from "lucide-react";
import "./Button.css";

/**
 * Unified Button Component for Medhavan ERP
 *
 * @param {'primary'|'secondary'|'outline'|'danger'|'success'|'ghost'|'edit'|'delete'} variant
 * @param {'sm'|'md'|'lg'|'icon'} size
 * @param {boolean} loading - Shows animated spinner and disables button
 * @param {boolean} disabled
 * @param {React.ComponentType} icon - Lucide or React icon component
 * @param {'left'|'right'} iconPosition
 * @param {string} className
 */
export const Button = React.forwardRef(
  (
    {
      variant = "primary",
      size = "md",
      loading = false,
      disabled = false,
      icon: Icon,
      iconPosition = "left",
      type = "button",
      children,
      className = "",
      title,
      ...props
    },
    ref,
  ) => {
    const isIconOnly = size === "icon" || (!children && Boolean(Icon));
    const effectiveSize = isIconOnly ? "icon" : size;

    const getIconSize = () => {
      if (size === "sm") return 14;
      if (size === "lg") return 18;
      return 16;
    };

    return (
      <button
        ref={ref}
        type={type}
        className={`app-btn app-btn-${variant} app-btn-${effectiveSize} ${className}`.trim()}
        disabled={disabled || loading}
        title={title}
        {...props}
      >
        {loading ? (
          <span className="app-btn-spinner" aria-hidden="true" />
        ) : Icon && iconPosition === "left" ? (
          <Icon size={getIconSize()} aria-hidden="true" />
        ) : null}

        {children && <span>{children}</span>}

        {!loading && Icon && iconPosition === "right" ? (
          <Icon size={getIconSize()} aria-hidden="true" />
        ) : null}
      </button>
    );
  },
);

Button.displayName = "Button";

/**
 * Quick-access Icon Button for toolbars & headers
 */
export const IconButton = React.forwardRef(
  ({ icon: Icon, size = "md", variant = "outline", title, ...props }, ref) => (
    <Button
      ref={ref}
      variant={variant}
      size={size === "sm" ? "sm" : size === "lg" ? "lg" : "icon"}
      icon={Icon}
      title={title}
      {...props}
    />
  ),
);

IconButton.displayName = "IconButton";

/**
 * Standard table action button for Edit
 */
export const TableEditButton = React.forwardRef(
  ({ icon: Icon = Pencil, title = "Edit", ...props }, ref) => (
    <Button
      ref={ref}
      variant="edit"
      size="icon"
      icon={Icon}
      title={title}
      {...props}
    />
  ),
);

TableEditButton.displayName = "TableEditButton";

/**
 * Standard table action button for Delete
 */
export const TableDeleteButton = React.forwardRef(
  ({ icon: Icon = Trash2, title = "Delete", ...props }, ref) => (
    <Button
      ref={ref}
      variant="delete"
      size="icon"
      icon={Icon}
      title={title}
      {...props}
    />
  ),
);

TableDeleteButton.displayName = "TableDeleteButton";

export default Button;
