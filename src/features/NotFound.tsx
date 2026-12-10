import { Box, Button, Container, Typography } from '@mui/material';
import { ArrowLeft, Home, SearchX } from 'lucide-react';
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

export default function NotFound() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = 'Không tìm thấy trang · Tích Sản';
  }, []);

  return (
    <Box
      component="main"
      sx={{
        minHeight: '100dvh',
        display: 'grid',
        placeItems: 'center',
        px: 2.5,
        py: 6,
        bgcolor: 'var(--bg-app)',
        color: 'var(--text-primary)'
      }}
    >
      <Container maxWidth="sm" sx={{ textAlign: 'center' }}>
        <Box
          sx={{
            width: 76,
            height: 76,
            mx: 'auto',
            mb: 2.5,
            display: 'grid',
            placeItems: 'center',
            borderRadius: '22px',
            color: 'var(--brand-primary)',
            bgcolor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            boxShadow: 'var(--card-rest-shadow)'
          }}
        >
          <SearchX size={34} aria-hidden="true" />
        </Box>
        <Typography variant="overline" sx={{ color: 'var(--brand-primary)', fontWeight: 600, letterSpacing: '.16em' }}>
          LỖI 404
        </Typography>
        <Typography component="h1" variant="h4" sx={{ mt: 0.5, fontWeight: 600, letterSpacing: '-.035em' }}>
          Không tìm thấy trang
        </Typography>
        <Typography sx={{ mt: 1.25, color: 'var(--text-secondary)' }}>
          Đường dẫn này không tồn tại hoặc đã được chuyển đi.
        </Typography>
        <Typography
          component="code"
          sx={{
            display: 'inline-block',
            maxWidth: '100%',
            mt: 2,
            px: 1.25,
            py: 0.65,
            borderRadius: '8px',
            bgcolor: 'var(--bg-surface-secondary)',
            color: 'var(--text-secondary)',
            overflowWrap: 'anywhere',
            fontSize: 13
          }}
        >
          {pathname}
        </Typography>
        <Box sx={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 1.25, mt: 3.5 }}>
          <Button variant="contained" startIcon={<Home size={17} />} onClick={() => navigate('/', { replace: true })}>
            Về trang chủ
          </Button>
          <Button variant="outlined" startIcon={<ArrowLeft size={17} />} onClick={() => navigate(-1)}>
            Quay lại
          </Button>
        </Box>
      </Container>
    </Box>
  );
}
