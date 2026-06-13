import React from 'react';

/**
 * Card — generic white container with optional header and action slot.
 *
 * Props:
 *   title     {string}    optional card heading
 *   children  {node}      card body content
 *   className {string}    extra CSS classes
 *   action    {node}      optional node rendered in the header right side
 */
export function Card({ title, children, className = '', action }) {
  return (
    <div className={`card ${className}`.trim()}>
      {title && (
        <div className="card-header">
          <span className="card-title">{title}</span>
          {action && <div className="card-action">{action}</div>}
        </div>
      )}
      <div className="card-body">{children}</div>
    </div>
  );
}

/**
 * StatCard — compact KPI tile with a coloured left border.
 *
 * Props:
 *   label   {string}  descriptive label shown below the value
 *   value   {string|number}  big number / metric value
 *   sub     {string}  optional small subtitle / trend text
 *   color   {string}  variant: primary | secondary | danger | warning | success | info
 */
export function StatCard({ label, value, sub, color = 'primary' }) {
  return (
    <div className={`stat-card stat-card--${color}`}>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

export default Card;
