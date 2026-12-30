import { useState, useEffect } from 'react';
import { Button, Tooltip } from '@mui/material';
import { BookmarkPlus, Check } from 'lucide-react';
import { isModulePinnedToOverview, togglePinModuleToOverview, OverviewModuleId } from '../../lib/overviewWidgets';
import { useFinance } from '../../store';

interface AddToOverviewButtonProps {
  moduleId: OverviewModuleId;
  moduleName: string;
  size?: 'small' | 'medium';
}

export function AddToOverviewButton({ moduleId, moduleName, size = 'small' }: AddToOverviewButtonProps) {
  const { notify } = useFinance();
  const [pinned, setPinned] = useState(() => isModulePinnedToOverview(moduleId));

  useEffect(() => {
    const handleSync = () => {
      setPinned(isModulePinnedToOverview(moduleId));
    };
    window.addEventListener('finora-overview-pinned-updated', handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener('finora-overview-pinned-updated', handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, [moduleId]);

  const handleToggle = () => {
    const nextState = togglePinModuleToOverview(moduleId);
    setPinned(nextState);
    if (nextState) {
      notify(`Đã thêm "${moduleName}" vào trang Tổng quan để theo dõi & thêm nhanh!`);
    } else {
      notify(`Đã bỏ "${moduleName}" khỏi trang Tổng quan.`);
    }
  };

  return (
    <Tooltip
      title={
        pinned
          ? `Đã ghim "${moduleName}" trên trang Tổng quan. Nhấn để bỏ ghim.`
          : `Ghim "${moduleName}" vào trang Tổng quan để theo dõi và thêm nhanh`
      }
    >
      <Button
        variant={pinned ? 'contained' : 'outlined'}
        color={pinned ? 'primary' : 'inherit'}
        size={size}
        startIcon={pinned ? <Check size={14} /> : <BookmarkPlus size={14} />}
        aria-label={pinned ? `Bỏ ghim ${moduleName} khỏi Tổng quan` : `Ghim ${moduleName} vào Tổng quan`}
        onClick={handleToggle}
        sx={{
          borderRadius: '8px',
          fontWeight: 600,
          fontSize: '0.78rem',
          textTransform: 'none',
          height: 34,
          px: 1.5,
          borderColor: pinned ? undefined : 'var(--border-subtle)',
          bgcolor: pinned ? undefined : 'background.paper',
          color: pinned ? undefined : 'text.secondary',
          whiteSpace: 'nowrap',
          '&:hover': {
            bgcolor: pinned ? undefined : 'action.hover',
            borderColor: 'primary.main',
            color: 'text.primary'
          }
        }}
      >
        <span className="add-to-overview-label">{pinned ? 'Đã thêm vào tổng quan' : 'Thêm vào tổng quan'}</span>
      </Button>
    </Tooltip>
  );
}
