/** The Tech Adivas "TA" monogram (the supplied red tile). One component so the logo is used identically everywhere. */
export function BrandMark({size = 40, className = ''}: {size?: number; className?: string}) {
  return <img className={'brand-mark ' + className} src={size > 48 ? '/brand/ta-tile-192.png' : '/brand/ta-tile-96.png'} width={size} height={size} alt="" aria-hidden="true" decoding="async" />;
}
