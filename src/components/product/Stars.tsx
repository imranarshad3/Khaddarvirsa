import { StarIcon } from '@/components/icons';

/** Five stars filled to `value` (rounded), with the number read out for screen readers. */
export default function Stars({ value, className = 'h-4 w-4' }: { value: number; className?: string }) {
  return (
    <span role="img" aria-label={`${value} out of 5`} className="inline-flex shrink-0 gap-0.5 align-middle">
      {[1, 2, 3, 4, 5].map((i) => <StarIcon key={i} className={`${className} ${i <= Math.round(value) ? 'text-gold-dark' : 'text-line'}`} />)}
    </span>
  );
}
