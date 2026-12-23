import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon.jsx';
import { DIFFICULTY, MASTERY, SUBJECTS } from '../data/taxonomy.js';
import { subjectInfo } from '../lib/format.js';

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  className = '',
  type = 'button',
  loading = false,
  ...props
}) {
  return (
    <button
      type={type}
      className={`btn btn--${variant} btn--${size} ${className}`}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading ? <span className="spinner" /> : icon ? <Icon name={icon} size={size === 'sm' ? 15 : 17} /> : null}
      {children}
      {iconRight ? <Icon name={iconRight} size={size === 'sm' ? 15 : 17} /> : null}
    </button>
  );
}

export function IconButton({ icon, label, size = 18, variant = 'ghost', className = '', ...props }) {
  return (
    <button
      type="button"
      className={`icon-btn icon-btn--${variant} ${className}`}
      aria-label={label}
      title={label}
      {...props}
    >
      <Icon name={icon} size={size} />
    </button>
  );
}

export function SubjectMark({ subject, size = 'md', showName = false }) {
  const info = subjectInfo(subject);
  return (
    <span className={`subject-mark subject-mark--${size}`} style={{ '--subject': info.color, '--subject-soft': info.soft }}>
      <span className="subject-mark__char">{info.short}</span>
      {showName && <span>{info.name}</span>}
    </span>
  );
}

export function SubjectDot({ subject }) {
  const info = subjectInfo(subject);
  return <span className="subject-dot" style={{ background: info.color }} title={info.name} />;
}

export function Badge({ children, tone = 'default', className = '', icon }) {
  return (
    <span className={`badge badge--${tone} ${className}`}>
      {icon && <Icon name={icon} size={12} />}
      {children}
    </span>
  );
}

export function DifficultyBadge({ level, compact = false }) {
  const tone = level >= 5 ? 'high' : level >= 4 ? 'midhigh' : level >= 3 ? 'mid' : 'low';
  return (
    <span className={`difficulty difficulty--${tone}`} title={DIFFICULTY[level]?.hint}>
      {compact ? `D${level}` : DIFFICULTY[level]?.name}
    </span>
  );
}

export function Stars({ value = 0, onChange, readOnly = false, size = 16, label = true }) {
  return (
    <div className={`stars ${readOnly ? 'stars--readonly' : ''}`} aria-label={`错题星级 ${value}`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          className={`star ${n <= value ? 'is-active' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            if (!readOnly && onChange) onChange(n);
          }}
          disabled={readOnly}
          tabIndex={readOnly ? -1 : 0}
          aria-label={`${n} 星`}
        >
          <Icon name="star" size={size} fill={n <= value ? 'currentColor' : 'none'} strokeWidth={1.5} />
        </button>
      ))}
      {label && value > 0 && <span className="stars__label">{value} 星</span>}
    </div>
  );
}

export function ProgressBar({ value, tone = 'ink', height = 6, className = '' }) {
  const val = Math.max(0, Math.min(100, value || 0));
  return (
    <div className={`progress ${className}`} style={{ height }}>
      <span className={`progress__fill progress__fill--${tone}`} style={{ width: `${val}%` }} />
    </div>
  );
}

export function Switch({ checked, onChange, label, description, disabled = false }) {
  return (
    <label className={`switch-row ${disabled ? 'is-disabled' : ''}`}>
      <span className="switch-row__text">
        {label && <span className="switch-row__label">{label}</span>}
        {description && <span className="switch-row__desc">{description}</span>}
      </span>
      <span className="switch">
        <input
          type="checkbox"
          checked={Boolean(checked)}
          onChange={(e) => onChange?.(e.target.checked)}
          disabled={disabled}
        />
        <span className="switch__track">
          <span className="switch__thumb" />
        </span>
      </span>
    </label>
  );
}

export function Field({ label, required, hint, error, children, className = '', htmlFor }) {
  return (
    <div className={`field ${className}`}>
      {label && (
        <label className="field__label" htmlFor={htmlFor}>
          {label}
          {required && <span className="field__required">*</span>}
          {hint && <span className="field__hint">{hint}</span>}
        </label>
      )}
      {children}
      {error && <span className="field__error">{error}</span>}
    </div>
  );
}

export function Segmented({ options, value, onChange, className = '', size = 'md' }) {
  return (
    <div className={`segmented segmented--${size} ${className}`} role="tablist">
      {options.map((option) => {
        const id = typeof option === 'string' ? option : option.id;
        const label = typeof option === 'string' ? option : option.label;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={value === id}
            className={value === id ? 'is-active' : ''}
            onClick={() => onChange(id)}
          >
            {option.icon && <Icon name={option.icon} size={15} />}
            {label}
            {option.count != null && <span className="segmented__count">{option.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function EmptyState({ icon = 'book', title, description, action, compact = false }) {
  return (
    <div className={`empty ${compact ? 'empty--compact' : ''}`}>
      <div className="empty__icon">
        <Icon name={icon} size={compact ? 22 : 28} />
      </div>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md', className = '', dismissible = true }) {
  const panelRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const handler = (e) => {
      if (e.key === 'Escape' && dismissible) onClose?.();
    };
    document.addEventListener('keydown', handler);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = prev;
    };
  }, [open, onClose, dismissible]);

  if (!open) return null;
  return createPortal(
    <div className="overlay" onMouseDown={(e) => { if (dismissible && e.target === e.currentTarget) onClose?.(); }}>
      <div className={`modal modal--${size} ${className}`} ref={panelRef} role="dialog" aria-modal="true" aria-label={title}>
        <header className="modal__head">
          <div>
            {title && <h2>{title}</h2>}
            {subtitle && <p>{subtitle}</p>}
          </div>
          {dismissible && <IconButton icon="close" label="关闭" onClick={onClose} />}
        </header>
        <div className="modal__body">{children}</div>
        {footer && <footer className="modal__foot">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

export function Drawer({ open, onClose, title, subtitle, children, footer, width = 560 }) {
  useEffect(() => {
    if (!open) return undefined;
    const handler = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', handler);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="overlay overlay--drawer" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <aside className="drawer" style={{ '--drawer-width': `${width}px` }} role="dialog" aria-modal="true" aria-label={title}>
        <header className="drawer__head">
          <div>
            {title && <h2>{title}</h2>}
            {subtitle && <p>{subtitle}</p>}
          </div>
          <IconButton icon="close" label="关闭" onClick={onClose} />
        </header>
        <div className="drawer__body">{children}</div>
        {footer && <footer className="drawer__foot">{footer}</footer>}
      </aside>
    </div>,
    document.body,
  );
}

export function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => onClose?.(), toast.duration || 3200);
    return () => clearTimeout(timer);
  }, [toast, onClose]);
  if (!toast) return null;
  return createPortal(
    <div className={`toast toast--${toast.type || 'success'}`} role="status">
      <Icon name={toast.type === 'error' ? 'alert' : toast.type === 'info' ? 'info' : 'checkCircle'} size={18} />
      <span>{toast.message}</span>
      <button type="button" onClick={onClose} aria-label="关闭提示">
        <Icon name="close" size={15} />
      </button>
    </div>,
    document.body,
  );
}

export function MasteryBadge({ value }) {
  const info = MASTERY[value] || MASTERY.new;
  return (
    <span className={`mastery mastery--${value}`} style={{ '--mastery-color': info.color }}>
      <span className="mastery__dot" />
      {info.name}
    </span>
  );
}

export function SubjectTabs({ value, onChange, counts, all = true, includeAll = true, subjects }) {
  const options = [
    ...(includeAll ? [{ id: 'all', name: '全部', short: '全', color: '#6B6256' }] : []),
    ...(subjects && subjects.length ? subjects : SUBJECTS),
  ];
  return (
    <div className="subject-tabs" role="tablist">
      {options.map((s) => (
        <button
          key={s.id}
          type="button"
          role="tab"
          aria-selected={value === s.id}
          className={`subject-tab ${value === s.id ? 'is-active' : ''}`}
          style={{ '--subject': s.color, '--subject-soft': s.soft || '#F0ECE3' }}
          onClick={() => onChange(s.id)}
        >
          <span className="subject-tab__char">{s.short}</span>
          <span>{s.name}</span>
          {counts && <span className="subject-tab__count">{counts[s.id] ?? 0}</span>}
        </button>
      ))}
    </div>
  );
}

export function Tooltip({ text, children }) {
  return (
    <span className="tooltip" data-tip={text}>
      {children}
    </span>
  );
}

export function PageHeader({ eyebrow, title, description, actions, className = '' }) {
  return (
    <header className={`page-head ${className}`}>
      <div className="page-head__copy">
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="page-head__actions">{actions}</div>}
    </header>
  );
}

export const ALL_SUBJECTS = SUBJECTS;
