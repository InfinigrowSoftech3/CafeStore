import DashboardStatCard from './DashboardStatCard';

export default function KpiCard({ variant, ...props }) {
  return (
    <DashboardStatCard
      iconTone={variant === 'highlight' ? 'primary' : props.iconTone || 'primary'}
      className={
        variant === 'highlight'
          ? 'bg-theme-primary-subtle border-theme-primary-border'
          : ''
      }
      {...props}
    />
  );
}
