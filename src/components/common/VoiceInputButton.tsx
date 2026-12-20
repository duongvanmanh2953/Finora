import { useRef, useState } from 'react';
import { IconButton, Tooltip } from '@mui/material';
import { Mic, MicOff } from 'lucide-react';
import { voiceManager, type VoiceStatus } from '../../lib/voiceInput';

export function VoiceInputButton({
  value,
  onChange,
  label = 'Nhập bằng giọng nói'
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [error, setError] = useState('');
  const baseValue = useRef(value);

  const toggle = () => {
    if (status === 'listening' || status === 'recognizing') {
      voiceManager.stop();
      setStatus('idle');
      return;
    }

    baseValue.current = value.trim();
    setError('');
    voiceManager.start({
      onTranscript: transcript => {
        onChange([baseValue.current, transcript].filter(Boolean).join(' '));
      },
      onError: message => setError(message),
      onStatusChange: setStatus
    });
  };

  const listening = status === 'listening' || status === 'recognizing';
  return (
    <Tooltip title={error || (listening ? 'Đang nghe · chạm để dừng' : label)}>
      <IconButton
        size="small"
        onClick={toggle}
        aria-label={listening ? 'Dừng nhập bằng giọng nói' : label}
        aria-pressed={listening}
        sx={{ color: listening ? 'error.main' : 'text.secondary', minWidth: 40, minHeight: 40 }}
      >
        {listening ? <MicOff size={18} /> : <Mic size={18} />}
      </IconButton>
    </Tooltip>
  );
}
