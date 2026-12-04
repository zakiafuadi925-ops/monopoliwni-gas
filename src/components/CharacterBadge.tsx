import React from 'react';
import {
  Bike,
  Briefcase,
  Gem,
  HardHat,
  Landmark,
  Megaphone,
  Rocket,
  Sparkles,
  User,
} from 'lucide-react';

interface CharacterBadgeProps {
  archetypeId: string;
  color: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  rounded?: 'default' | 'full';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CharacterBadgeProps['size']>, { box: string; icon: string }> = {
  xs: { box: 'w-5 h-5 rounded-md', icon: 'w-3 h-3' },
  sm: { box: 'w-7 h-7 rounded-lg', icon: 'w-4 h-4' },
  md: { box: 'w-10 h-10 rounded-xl', icon: 'w-5 h-5' },
  lg: { box: 'w-12 h-12 rounded-2xl', icon: 'w-6 h-6' },
};

export const CharacterBadge: React.FC<CharacterBadgeProps> = ({
  archetypeId,
  color,
  size = 'md',
  rounded = 'default',
  className = '',
}) => {
  const { box, icon } = SIZE_CLASSES[size];
  const shapeClass = rounded === 'full' ? box.replace(/rounded-\S+/, 'rounded-full') : box;

  const renderIcon = () => {
    const props = { className: `${icon} text-white drop-shadow-sm`, strokeWidth: 2.4 };
    switch (archetypeId) {
      case 'bambang_umr':
        return <Bike {...props} />;
      case 'pak_joko_asn':
        return <Briefcase {...props} />;
      case 'jessica_jaksel':
        return <Sparkles {...props} />;
      case 'daud_politisi':
        return <Landmark {...props} />;
      case 'kevin_sultan':
        return <Gem {...props} />;
      case 'raka_startup':
        return <Rocket {...props} />;
      case 'haji_mandor':
        return <HardHat {...props} />;
      case 'sri_aktivis':
        return <Megaphone {...props} />;
      default:
        return <User {...props} />;
    }
  };

  return (
    <span
      className={`inline-flex items-center justify-center border-2 shadow-md shrink-0 ${shapeClass} ${className}`}
      style={{
        borderColor: color,
        backgroundColor: color,
      }}
      aria-hidden="true"
    >
      {renderIcon()}
    </span>
  );
};
