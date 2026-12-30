export default function VegMark({ isVeg = true, size = 14, className = '' }) {
  const isVegetarian = isVeg !== false;
  const strokeColor = isVegetarian ? 'var(--success, #16A34A)' : 'var(--danger, #DC2626)';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-[3px] border-[1.5px] bg-[var(--surface)] p-[2px] ${className}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderColor: strokeColor,
      }}
      title={isVegetarian ? 'Vegetarian' : 'Non-Vegetarian'}
      aria-label={isVegetarian ? 'Vegetarian' : 'Non-Vegetarian'}
    >
      {isVegetarian ? (
        <span
          className="rounded-full"
          style={{
            backgroundColor: strokeColor,
            width: `${Math.max(5, Math.round(size * 0.44))}px`,
            height: `${Math.max(5, Math.round(size * 0.44))}px`,
          }}
        />
      ) : (
        <span
          style={{
            width: 0,
            height: 0,
            borderLeft: `${Math.max(3, Math.round(size * 0.22))}px solid transparent`,
            borderRight: `${Math.max(3, Math.round(size * 0.22))}px solid transparent`,
            borderBottom: `${Math.max(5, Math.round(size * 0.44))}px solid ${strokeColor}`,
          }}
        />
      )}
    </span>
  );
}
