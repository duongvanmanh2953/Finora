import { useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Typography } from '@mui/material';
import { ArrowRight, Crown, X } from 'lucide-react';

export function PricingDialog({
  open,
  onClose,
  initialFeatureHighlight
}: {
  open: boolean;
  onClose: () => void;
  initialFeatureHighlight?: string;
}) {
  const navigate = useNavigate();
  const openPricingPage = () => {
    onClose();
    navigate('/pricing');
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Crown size={19} />
          <Typography component="span" variant="h6" sx={{ fontWeight: 700 }}>Gói Finora</Typography>
        </Box>
        <IconButton size="small" onClick={onClose} aria-label="Đóng"><X size={18} /></IconButton>
      </DialogTitle>
      <DialogContent>
        <Typography color="text.secondary" sx={{ mb: 1.5 }}>
          {initialFeatureHighlight
            ? `Xem các gói và điều kiện sử dụng ${initialFeatureHighlight} trên trang gói dịch vụ.`
            : 'Xem quyền lợi, giá và trạng thái thanh toán của các gói Finora.'}
        </Typography>
        <Alert severity="info">Quyền gói chỉ được cập nhật sau khi máy chủ xác nhận. Finora không kích hoạt gói từ nút xác nhận chuyển khoản trên thiết bị.</Alert>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose}>Để sau</Button>
        <Button variant="contained" endIcon={<ArrowRight size={16} />} onClick={openPricingPage}>Xem gói và thanh toán</Button>
      </DialogActions>
    </Dialog>
  );
}
