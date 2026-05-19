/**
 * components/SkillBadge.jsx
 * Pill badge for individual skills with variant styling.
 * variant: 'matched' | 'missing' | 'extra' | 'category' | 'neutral'
 */
import { CheckCircle2, XCircle, PlusCircle, Tag } from 'lucide-react';

const VARIANTS = {
  matched:  { cls: 'badge-matched',  Icon: CheckCircle2 },
  missing:  { cls: 'badge-missing',  Icon: XCircle },
  extra:    { cls: 'badge-extra',    Icon: PlusCircle },
  category: { cls: 'badge-category', Icon: Tag },
  neutral:  { cls: 'badge-neutral',  Icon: null },
};

export default function SkillBadge({ skill, variant = 'neutral', showIcon = true }) {
  const { cls, Icon } = VARIANTS[variant] || VARIANTS.neutral;
  return (
    <span className={cls}>
      {showIcon && Icon && <Icon className="w-3 h-3" />}
      {skill}
    </span>
  );
}
