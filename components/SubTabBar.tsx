import React from 'react';

export interface SubTabItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
}

interface SubTabBarProps {
  items: SubTabItem[];
  activeId: string;
  onChange: (id: string) => void;
  layout?: 'grid' | 'scroll';
  sticky?: boolean;
  className?: string;
  children?: React.ReactNode;
}

const SubTabBar: React.FC<SubTabBarProps> = ({
  items,
  activeId,
  onChange,
  layout = 'grid',
  sticky = true,
  className = '',
  children,
}) => {
  const isScroll = layout === 'scroll';

  return (
    <div
      className={`ip-seg-bar border-b shadow-sm ${sticky ? 'sticky top-0 z-30' : ''} ${className}`}
    >
      <div className="relative">
        <div
          style={
            !isScroll
              ? { gridTemplateColumns: `repeat(${Math.max(items.length, 1)}, minmax(0, 1fr))` }
              : undefined
          }
          className={
            isScroll
              ? 'px-2 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar pr-8'
              : 'px-2 py-1.5 grid gap-1'
          }
        >
          {items.map((item) => {
            const isActive = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChange(item.id)}
                className={`min-h-[40px] flex items-center justify-center gap-1.5 py-1.5 rounded-xl font-black uppercase transition-all ${
                  isScroll
                    ? 'shrink-0 whitespace-nowrap px-3 text-[11px] tracking-wide'
                    : 'min-w-0 px-1.5 sm:px-2.5 text-[10px] sm:text-[11px] tracking-normal sm:tracking-wide text-center leading-tight'
                } ${
                  isActive
                    ? 'ip-seg-active'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
              >
                {item.icon}
                <span className={isScroll ? 'truncate' : 'line-clamp-2 break-normal'}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
        {isScroll && (
          <div
            aria-hidden="true"
            className="ip-scroll-fade-r pointer-events-none absolute inset-y-0 right-0 w-8"
          />
        )}
      </div>
      {children}
    </div>
  );
};

export default SubTabBar;
