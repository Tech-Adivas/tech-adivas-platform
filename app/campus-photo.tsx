import {CAMPUS, type CampusId} from '@/lib/campus';

/** One campus photograph: webp with a jpg fallback, fixed crop (no layout shift), rounded corners. Pass priority for a picture above the fold. */
export function CampusPhoto({id, priority = false, className = '', caption}: {id: CampusId; priority?: boolean; className?: string; caption?: string}) {
  const p = CAMPUS[id];
  if (caption) return <figure className={'campus-photo print ' + className}>
    <div className="print-img" style={{aspectRatio: p.ratio}}><picture>
      <source type="image/webp" srcSet={p.src + '.webp'} />
      <img src={p.src + '.jpg'} width={p.width} height={p.height} alt={p.alt} loading={priority ? 'eager' : 'lazy'} decoding="async" style={{objectPosition: p.focus}} />
    </picture></div>
    <figcaption>{caption}</figcaption>
  </figure>;
  return <figure className={'campus-photo ' + className} style={{aspectRatio: p.ratio}}>
    <picture>
      <source type="image/webp" srcSet={p.src + '.webp'} />
      <img src={p.src + '.jpg'} width={p.width} height={p.height} alt={p.alt} loading={priority ? 'eager' : 'lazy'} decoding="async" style={{objectPosition: p.focus}} />
    </picture>
  </figure>;
}
