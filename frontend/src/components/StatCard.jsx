export default function StatCard({ title, value, subtitle, color = '#7B9EC7' }) {
  return (
    <div style={{
      background: '#fff',
      border: '1px solid #e5e7eb',
      borderRadius: '12px',
      padding: '20px 24px',
      borderTop: `4px solid ${color}`,
      minWidth: '140px',
    }}>
      <div style={{ fontSize: '13px', color: '#6b7280', marginBottom: '6px' }}>{title}</div>
      <div style={{ fontSize: '28px', fontWeight: '700', color: '#111827' }}>{value}</div>
      {subtitle && <div style={{ fontSize: '12px', color: '#9ca3af', marginTop: '4px' }}>{subtitle}</div>}
    </div>
  );
}