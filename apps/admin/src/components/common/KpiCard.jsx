import DashboardStatCard from './DashboardStatCard';

export default function KpiCard({ variant, ...props }) {
  return (
    <DashboardStatCard
      iconTone={variant === 'highlight' ? 'emerald' : props.iconTone || 'emerald'}
      className={variant === 'highlight' ? 'bg-[#ECFDF5] border-[#A7F3D0]' : ''}
      {...props}
    />
  );
}
