import React, { useId, useMemo, useState } from 'react';
import {
  TextField,
  type TextFieldProps,
  FormControl,
  InputLabel,
  Select,
  type SelectProps,
  MenuItem,
  InputAdornment,
  Box,
  Chip,
  ToggleButtonGroup,
  ToggleButton,
  FormHelperText,
  IconButton,
  Popover,
  Tooltip
} from '@mui/material';
import CalculateOutlined from '@mui/icons-material/CalculateOutlined';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import dayjs, { type Dayjs } from 'dayjs';
import { ArrowDownLeft, ArrowUpRight, ArrowLeftRight } from 'lucide-react';
import { CalculatorKeypad } from '../calculator/CalculatorKeypad';

export function MuiTextField(props: TextFieldProps) {
  return (
    <TextField
      fullWidth
      size="small"
      variant="outlined"
      {...props}
    />
  );
}

export interface MuiNumberInputProps extends Omit<TextFieldProps, 'value' | 'onChange'> {
  value: number | string | null | undefined;
  onChange: (value: number) => void;
  showCurrencySymbol?: boolean;
  currencySymbol?: string;
  allowDecimal?: boolean;
  decimalPlaces?: number;
  placeholder?: string;
}

/**
 * Universal formatted Number Input with toLocaleString comma separators (e.g. 1,000,000)
 * Designed for inspecting and entering money amounts with clear readability.
 */
export function MuiNumberInput({
  value,
  onChange,
  showCurrencySymbol = false,
  currencySymbol = '₫',
  allowDecimal = false,
  decimalPlaces = 2,
  placeholder = '0',
  label,
  ...rest
}: MuiNumberInputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [localText, setLocalText] = useState<string | null>(null);

  const formatDisplay = (val: number | string | null | undefined): string => {
    if (val === null || val === undefined || val === '') return '';
    const num = typeof val === 'number' ? val : parseFloat(String(val).replace(/,/g, ''));
    if (isNaN(num)) return '';
    if (allowDecimal) {
      return new Intl.NumberFormat('vi-VN', {
        maximumFractionDigits: decimalPlaces
      }).format(num);
    }
    return new Intl.NumberFormat('vi-VN').format(Math.round(num));
  };

  const displayValue = isFocused && localText !== null ? localText : formatDisplay(value);
  const numericValue = typeof value === 'number' ? value : Number(String(value ?? '').replace(/[^\d.-]/g, '')) || 0;
  const amountSuggestions = !showCurrencySymbol ? [] : numericValue > 0 && numericValue < 10000
    ? [numericValue * 1000, numericValue * 10000]
    : numericValue <= 0 ? [100000, 500000, 1000000] : [];

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let input = e.target.value;
    if (allowDecimal) {
      input = input.replace(/[^\d.]/g, '');
      const parts = input.split('.');
      if (parts.length > 2) {
        input = parts[0] + '.' + parts.slice(1).join('');
      }
      setLocalText(input);
      const parsed = parseFloat(input);
      onChange(isNaN(parsed) ? 0 : parsed);
    } else {
      const cleanDigits = input.replace(/\D/g, '');
      const parsed = parseInt(cleanDigits, 10);
      const num = isNaN(parsed) ? 0 : parsed;
      const formatted = cleanDigits ? new Intl.NumberFormat('vi-VN').format(num) : '';
      setLocalText(formatted);
      onChange(num);
    }
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(true);
    const num = typeof value === 'number' ? value : parseFloat(String(value ?? '').replace(/,/g, ''));
    if (num === 0 || isNaN(num)) {
      setLocalText('');
    } else {
      setLocalText(formatDisplay(value));
    }
    e.target.select();
    rest.onFocus?.(e);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(false);
    setLocalText(null);
    rest.onBlur?.(e);
  };

  return (
    <>
    <TextField
      {...rest}
      fullWidth
      size="small"
      variant="outlined"
      label={label}
      value={displayValue}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      placeholder={placeholder}
      slotProps={{
        ...rest.slotProps,
        htmlInput: {
          inputMode: allowDecimal ? 'decimal' : 'numeric',
          ...((rest.slotProps?.htmlInput as Record<string, any>) || {})
        },
        input: {
          ...((rest.slotProps?.input as Record<string, any>) || {}),
          endAdornment: showCurrencySymbol ? (
            <InputAdornment position="end">
              <Box component="span" sx={{ fontWeight: 600, color: 'primary.main' }}>
                {currencySymbol}
              </Box>
            </InputAdornment>
          ) : (rest.slotProps?.input as any)?.endAdornment,
          sx: {
            fontVariantNumeric: 'tabular-nums',
            fontWeight: 600,
            ...((rest.slotProps?.input as any)?.sx || {})
          }
        }
      }}
    />
    {amountSuggestions.length > 0 && <Box sx={{ display: 'flex', gap: 0.75, mt: 0.75, flexWrap: 'wrap' }}>
      {amountSuggestions.map(amount => <Chip
        key={amount}
        size="small"
        variant="outlined"
        label={`${new Intl.NumberFormat('vi-VN').format(amount)} ${currencySymbol}`}
        onClick={() => { onChange(amount); setLocalText(formatDisplay(amount)); }}
        sx={{ height: 22, fontSize: '0.72rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}
      />)}
    </Box>}
    </>
  );
}

export interface MuiCurrencyInputProps extends Omit<TextFieldProps, 'onChange'> {
  value: string | number;
  onChange: (value: string) => void;
  showDenominations?: boolean;
  showCalculator?: boolean;
  conceal?: boolean;
  fitContent?: boolean;
}

export function MuiCurrencyInput({
  value,
  onChange,
  showDenominations = true,
  showCalculator = true,
  conceal = false,
  fitContent = false,
  label = 'Số tiền',
  ...rest
}: MuiCurrencyInputProps) {
  const [calcAnchor, setCalcAnchor] = useState<null | HTMLElement>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [localText, setLocalText] = useState<string | null>(null);

  const strVal = String(value ?? '');
  const numericVal = parseInt(strVal.replace(/\D/g, ''), 10) || 0;
  const formattedDisplay = numericVal > 0 ? new Intl.NumberFormat('vi-VN').format(numericVal) : (strVal === '0' ? '0' : '');
  const activeDisplay = isFocused && localText !== null ? localText : formattedDisplay;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawDigits = e.target.value.replace(/\D/g, '');
    const num = parseInt(rawDigits, 10) || 0;
    const formatted = rawDigits ? new Intl.NumberFormat('vi-VN').format(num) : '';
    setLocalText(formatted);
    onChange(rawDigits);
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(true);
    if (numericVal === 0) {
      setLocalText('');
    } else {
      setLocalText(new Intl.NumberFormat('vi-VN').format(numericVal));
    }
    e.target.select();
    rest.onFocus?.(e);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(false);
    setLocalText(null);
    rest.onBlur?.(e);
  };

  // Smart VND Denomination Suggestions
  const suggestions = useMemo(() => {
    if (!showDenominations) return [];
    if (numericVal <= 0) return [100000, 500000, 1000000];

    // If user typed small digits like 35, suggest 35,000, 350,000, 3,500,000
    if (numericVal < 1000) {
      return [
        numericVal * 1000,
        numericVal * 10000,
        numericVal * 100000
      ];
    } else if (numericVal < 10000) {
      return [
        numericVal * 1000,
        numericVal * 10000
      ];
    }
    return [];
  }, [numericVal, showDenominations]);

  return (
    <Box sx={{ width: fitContent ? 'fit-content' : '100%', maxWidth: '100%', minWidth: 0 }}>
      <TextField
        {...rest}
        fullWidth
        size="small"
        label={typeof label === 'string' ? label.replace(/\s*\(\s*₫\s*\)/g, '').trim() : label}
        type={conceal ? 'password' : 'text'}
        value={activeDisplay}
        onChange={handleChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        placeholder="0"
        slotProps={{
          htmlInput: {
            inputMode: 'numeric',
            ...rest.slotProps?.htmlInput
          },
          input: {
            endAdornment: (
              <InputAdornment position="end" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                {showCalculator && <>
                <Tooltip title="Mở máy tính số tiền">
                  <IconButton
                    size="small"
                    onClick={(e) => setCalcAnchor(e.currentTarget)}
                    aria-label="Mở máy tính số tiền"
                    sx={{ p: 0.5, color: 'primary.main' }}
                  >
                    <CalculateOutlined fontSize="small" />
                  </IconButton>
                </Tooltip>
                </>}
                <Box component="span" sx={{ fontWeight: 600, color: 'primary.main' }}>
                  ₫
                </Box>
              </InputAdornment>
            ),
            sx: {
              fontVariantNumeric: 'tabular-nums',
              fontWeight: 600
            }
          }
        }}
      />
      {suggestions.length > 0 && (
        <Box sx={{ display: 'flex', gap: 0.75, mt: 0.75, flexWrap: 'wrap', alignItems: 'center' }}>
          {suggestions.map((amt) => (
            <Chip
              key={amt}
              label={new Intl.NumberFormat('vi-VN').format(amt) + ' ₫'}
              size="small"
              onClick={() => {
                const formatted = new Intl.NumberFormat('vi-VN').format(amt);
                setLocalText(formatted);
                onChange(String(amt));
              }}
              variant="outlined"
              sx={{
                fontSize: '0.72rem',
                height: 22,
                cursor: 'pointer',
                fontVariantNumeric: 'tabular-nums',
                color: 'text.secondary',
                borderColor: 'var(--border-subtle, rgba(0,0,0,0.12))',
                bgcolor: 'action.hover',
                fontWeight: 600,
                transition: 'color 120ms ease, background-color 120ms ease, border-color 120ms ease',
                '&:hover': {
                  bgcolor: 'action.selected',
                  color: 'text.primary',
                  borderColor: 'var(--border-strong, rgba(0,0,0,0.24))'
                }
              }}
            />
          ))}
        </Box>
      )}

      {/* Embedded Safe Calculator Popover */}
      <Popover
        open={Boolean(calcAnchor)}
        anchorEl={calcAnchor}
        onClose={() => setCalcAnchor(null)}
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'right'
        }}
        transformOrigin={{
          vertical: 'top',
          horizontal: 'right'
        }}
        slotProps={{
          paper: {
            sx: {
              mt: 1,
              borderRadius: 3,
              boxShadow: '0 12px 36px rgba(0,0,0,0.2)'
            }
          }
        }}
      >
        <CalculatorKeypad
          initialValue={numericVal > 0 ? numericVal : ''}
          onApply={(finalVal) => {
            onChange(String(finalVal));
            setCalcAnchor(null);
          }}
          onClose={() => setCalcAnchor(null)}
        />
      </Popover>
    </Box>
  );
}

interface MuiSelectOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
  color?: string;
  subtitle?: React.ReactNode;
}

interface MuiSelectProps extends Omit<SelectProps, 'onChange'> {
  label: string;
  options: MuiSelectOption[];
  value: string;
  onChange: (val: string) => void;
  error?: boolean;
  helperText?: string;
}

export function MuiSelect({
  label,
  options,
  value,
  onChange,
  error,
  helperText,
  MenuProps,
  sx,
  ...rest
}: MuiSelectProps) {
  const labelId = useId();
  return (
    <FormControl fullWidth size="small" error={error}>
      <InputLabel id={labelId}>{label}</InputLabel>
      <Select
        {...rest}
        labelId={labelId}
        label={label}
        value={value}
        onChange={e => onChange(String(e.target.value))}
        MenuProps={{
          disablePortal: false,
          disableScrollLock: false,
          slotProps: {
            backdrop: {
              invisible: true,
              sx: {
                backgroundColor: 'transparent !important',
                backdropFilter: 'none !important',
                WebkitBackdropFilter: 'none !important'
              }
            },
            paper: {
              sx: {
                zIndex: 1550,
                maxHeight: 'min(340px, calc(100dvh - 32px))',
                borderRadius: '8px',
                boxShadow: '0 14px 40px rgba(0, 0, 0, 0.18)',
                border: '1px solid var(--border-subtle)',
                bgcolor: 'background.paper',
                backgroundImage: 'none',
                backdropFilter: 'none !important',
                WebkitBackdropFilter: 'none !important',
                '& .MuiMenuItem-root': {
                  fontSize: '0.85rem',
                  py: 1,
                  px: 1.5,
                  borderRadius: '6px',
                  m: '2px 6px',
                  transition: 'background-color 0.12s ease',
                  '&:hover': {
                    bgcolor: 'action.hover'
                  },
                  '&.Mui-selected': {
                    bgcolor: 'action.selected',
                    fontWeight: 600
                  }
                }
              }
            }
          },
          ...MenuProps
        }}
        sx={[
          {
            minWidth: 0,
            '& .MuiSelect-select': {
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              minWidth: 0,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              pr: '30px !important'
            }
          },
          ...(Array.isArray(sx) ? sx : sx ? [sx] : [])
        ]}
      >
        {options.map(opt => (
          <MenuItem key={opt.value} value={opt.value} sx={{ minWidth: 0, maxWidth: '100%', overflow: 'hidden' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, width: '100%', minWidth: 0, '& > svg': { flexShrink: 0 } }}>
              {opt.icon}
              <Box sx={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
                <Box
                  component="span"
                  sx={{
                    fontWeight: 500,
                    fontSize: 13,
                    display: 'block',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'normal',
                    overflowWrap: 'anywhere',
                    '.MuiSelect-select &': { whiteSpace: 'nowrap' }
                  }}
                >
                  {opt.label}
                </Box>
                {opt.subtitle && (
                  <Box
                    component="div"
                    sx={{
                      fontSize: 11,
                      color: 'text.secondary',
                      '.MuiSelect-select &': { display: { xs: 'none', sm: 'block' } },
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'normal',
                      overflowWrap: 'anywhere'
                    }}
                  >
                    {opt.subtitle}
                  </Box>
                )}
              </Box>
            </Box>
          </MenuItem>
        ))}
      </Select>
      {helperText && <FormHelperText>{helperText}</FormHelperText>}
    </FormControl>
  );
}

interface MuiDatePickerProps {
  label: string;
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  error?: boolean;
  helperText?: string;
  disabled?: boolean;
  fullWidth?: boolean;
  size?: 'small' | 'medium';
  sx?: any;
}

export function MuiDatePicker({
  label,
  value,
  onChange,
  error,
  helperText,
  disabled,
  fullWidth = true,
  size = 'small',
  sx
}: MuiDatePickerProps) {
  const dayjsValue = value ? dayjs(value) : null;

  return (
    <DatePicker
      label={label}
      value={dayjsValue}
      disabled={disabled}
      onChange={(newValue: Dayjs | null) => {
        if (newValue && newValue.isValid()) {
          onChange(newValue.format('YYYY-MM-DD'));
        } else if (!newValue) {
          onChange('');
        }
      }}
      format="DD/MM/YYYY"
      slotProps={{
        popper: {
          sx: {
            zIndex: 1550
          }
        },
        textField: {
          fullWidth,
          size,
          error,
          helperText,
          sx
        }
      }}
    />
  );
}

interface MuiMonthPickerProps {
  label: string;
  value: string; // YYYY-MM
  onChange: (value: string) => void;
  disabled?: boolean;
  fullWidth?: boolean;
  size?: 'small' | 'medium';
  sx?: any;
}

export function MuiMonthPicker({
  label,
  value,
  onChange,
  disabled,
  fullWidth = false,
  size = 'small',
  sx
}: MuiMonthPickerProps) {
  const cleanMonth = value ? value.slice(0, 7) : '';
  const dayjsValue = cleanMonth ? dayjs(cleanMonth + '-01') : null;

  return (
    <DatePicker
      views={['year', 'month']}
      label={label}
      value={dayjsValue}
      disabled={disabled}
      onChange={(newValue: Dayjs | null) => {
        if (newValue && newValue.isValid()) {
          onChange(newValue.format('YYYY-MM'));
        } else if (!newValue) {
          onChange('');
        }
      }}
      format="MM/YYYY"
      slotProps={{
        popper: {
          sx: {
            zIndex: 1550
          }
        },
        textField: {
          size,
          fullWidth,
          sx: fullWidth ? sx : { minWidth: 140, ...sx }
        }
      }}
    />
  );
}

export function MuiTransactionTypeToggle({
  value,
  onChange,
  includeTransfer = true
}: {
  value: 'income' | 'expense' | 'transfer';
  onChange: (type: 'income' | 'expense' | 'transfer') => void;
  includeTransfer?: boolean;
}) {
  return (
    <ToggleButtonGroup
      exclusive
      fullWidth
      size="small"
      value={value}
      onChange={(_, next) => {
        if (next) onChange(next);
      }}
      sx={{
        p: 0.5,
        bgcolor: 'action.hover',
        borderRadius: '8px',
        border: '1px solid var(--border-subtle)',
        gap: 0.5,
        '& .MuiToggleButtonGroup-grouped': {
          border: 'none !important',
          borderRadius: '6px !important',
          fontWeight: 600,
          fontSize: '0.84rem',
          textTransform: 'none',
          py: 0.8,
          color: 'text.secondary',
          transition: 'color 120ms ease, background-color 120ms ease, border-color 120ms ease'
        },
        '& .MuiToggleButton-root.Mui-selected': {
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)'
        }
      }}
    >
      <ToggleButton
        value="expense"
        sx={{
          '&.Mui-selected': {
            bgcolor: '#EF4444 !important',
            color: '#FFFFFF !important',
            '&:hover': { bgcolor: '#DC2626 !important' }
          }
        }}
      >
        <ArrowUpRight size={16} style={{ marginRight: 6 }} /> Chi tiêu
      </ToggleButton>
      <ToggleButton
        value="income"
        sx={{
          '&.Mui-selected': {
            bgcolor: '#10B981 !important',
            color: '#FFFFFF !important',
            '&:hover': { bgcolor: '#059669 !important' }
          }
        }}
      >
        <ArrowDownLeft size={16} style={{ marginRight: 6 }} /> Thu nhập
      </ToggleButton>
      {includeTransfer && (
        <ToggleButton
          value="transfer"
          sx={{
            '&.Mui-selected': {
              bgcolor: '#D2AE4D !important',
              color: '#FFFFFF !important',
              '&:hover': { bgcolor: '#B58A2A !important' }
            }
          }}
        >
          <ArrowLeftRight size={16} style={{ marginRight: 6 }} /> Chuyển khoản
        </ToggleButton>
      )}
    </ToggleButtonGroup>
  );
}
