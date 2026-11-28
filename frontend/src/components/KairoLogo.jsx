import kairoLogoDark from '../assets/kairo-logo-dark.png';
import kairoLogoLight from '../assets/kairo-logo-light.png';
import { getThemeById } from '../themes';

const SIZES = {
  sm: { box: 'h-8 w-8', img: 'h-5 w-5', radiusVar: 'var(--radius-control)' },
  md: { box: 'h-10 w-10', img: 'h-6 w-6', radiusVar: 'var(--radius-control)' },
  lg: { box: 'h-14 w-14', img: 'h-10 w-10', radiusVar: 'var(--radius-card)' },
};

export function KairoLogo({
  themeId,
  size = 'sm',
  framed = true,
  decorative = true,
  className = '',
}) {
  const theme = getThemeById(themeId);
  const isLight = theme.mode === 'light';
  const spec = SIZES[size] || SIZES.sm;
  const src = isLight ? kairoLogoLight : kairoLogoDark;

  const imgEl = (
    <img
      src={src}
      alt={decorative ? '' : 'KAIRO logo'}
      data-testid="kairo-logo"
      data-logo-mode={theme.mode}
      draggable={false}
      className={`${spec.img} select-none object-contain ${!framed ? className : ''}`}
    />
  );

  if (!framed) return imgEl;

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${spec.box} ${className}`}
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderWidth: 'var(--border-width)',
        borderStyle: 'solid',
        borderColor: 'var(--border-strong)',
        borderRadius: spec.radiusVar,
        boxShadow: 'var(--shadow-card)',
        backdropFilter: 'blur(var(--surface-blur))',
      }}
      aria-hidden={decorative ? 'true' : undefined}
    >
      {imgEl}
    </span>
  );
}
