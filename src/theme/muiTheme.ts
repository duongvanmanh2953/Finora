import { createTheme, alpha, type ThemeOptions } from '@mui/material/styles';
import type {} from '@mui/x-date-pickers/themeAugmentation';
import { FINORA_TOKENS } from './designTokens';

/**
 * Global Semantic Palette for Baoyu Design Standard
 */
const LIGHT_SEMANTIC = FINORA_TOKENS.semantic;

export const SEMANTIC_PALETTE = {
  // Financial asset colors: clear blue, teal, green and semantic warning amber.
  stocks: {
  main: '#8C6A1D',
  bg: alpha('#D2AE4D', 0.18),
  border: alpha('#B58A2A', 0.38),
    contrastText: '#FFFFFF'
  },
  // Mutual funds / ETFs: bright teal
  funds: {
  main: '#07878B',
  bg: alpha('#07878B', 0.14),
  border: alpha('#07878B', 0.32),
    contrastText: '#FFFFFF'
  },
  // Trái phiếu (Bonds): Teal / Cyan
  bonds: {
  main: '#07878B',
  bg: alpha('#07878B', 0.14),
  border: alpha('#07878B', 0.32),
    contrastText: '#FFFFFF'
  },
  // Vàng (Gold): Amber / Warm Gold
  gold: {
    main: '#80581C',
    bg: alpha('#80581C', 0.12),
    border: alpha('#80581C', 0.25),
    contrastText: '#FFFFFF'
  },
  // Thu nhập (Income): Emerald Green
  income: {
    main: LIGHT_SEMANTIC.success.light.text,
    bg: LIGHT_SEMANTIC.success.light.bg,
    border: LIGHT_SEMANTIC.success.light.border,
    contrastText: '#FFFFFF'
  },
  // Chi tiêu (Expense): Coral Red
  expense: {
    main: LIGHT_SEMANTIC.danger.light.text,
    bg: LIGHT_SEMANTIC.danger.light.bg,
    border: LIGHT_SEMANTIC.danger.light.border,
    contrastText: '#FFFFFF'
  }
};

export function getFinoraTheme(mode: 'light' | 'dark') {
  const isDark = mode === 'dark';
  const surfaceTokens = FINORA_TOKENS.surfaces[mode];
  const brandTokens = FINORA_TOKENS.brand;

  const themeOptions: ThemeOptions = {
    palette: {
      mode,
      primary: {
        // Evergreen is the single light-theme action colour; gold stays reserved for premium accents.
        main: isDark ? '#C7AD62' : '#176B5B',
        light: isDark ? '#D9C98D' : '#4D9483',
        dark: isDark ? '#A9914C' : '#0D463B',
        contrastText: isDark ? '#302B20' : '#FFFFFF'
      },
      secondary: {
        main: isDark ? '#AFC778' : '#68783B',
        light: isDark ? '#C7D895' : '#87985A',
        dark: isDark ? '#81974B' : '#4D5E28',
        contrastText: '#FFFFFF'
      },
      success: {
        main: isDark ? '#34D399' : '#168044',
        light: isDark ? '#6F8B58' : '#22A85A',
        contrastText: '#ffffff'
      },
      error: {
        main: isDark ? '#F87171' : '#D92D3F',
        contrastText: '#ffffff'
      },
      warning: {
        main: isDark ? '#FBBF24' : '#8A5A00',
        contrastText: '#ffffff'
      },
      info: {
        main: isDark ? '#E3C05A' : '#8C6A1D',
        contrastText: isDark ? '#211B0C' : '#FFFFFF'
      },
      background: {
        default: surfaceTokens.appBg,
        paper: surfaceTokens.surface
      },
      text: {
        primary: surfaceTokens.textPrimary,
        secondary: surfaceTokens.textSecondary,
        disabled: surfaceTokens.disabled
      },
      divider: surfaceTokens.border
    },
    shape: {
      borderRadius: 8
    },
    spacing: 8,
    typography: {
      fontFamily: [
        'Plus Jakarta Sans',
        'sans-serif'
      ].join(','),
      h1: { fontSize: 28, fontWeight: 600, letterSpacing: '-0.015em', lineHeight: 1.3 },
      h2: { fontSize: 24, fontWeight: 600, letterSpacing: '-0.01em', lineHeight: 1.35 },
      h3: { fontSize: 20, fontWeight: 600, letterSpacing: '-0.005em', lineHeight: 1.4 },
      h4: { fontSize: 18, fontWeight: 600, letterSpacing: '0em', lineHeight: 1.4 },
      h5: { fontSize: 16, fontWeight: 600, letterSpacing: '0em', lineHeight: 1.4 },
      h6: { fontSize: 15, fontWeight: 600, letterSpacing: '0em', lineHeight: 1.4 },
      subtitle1: { fontSize: 14, fontWeight: 550, letterSpacing: '0em' },
      subtitle2: { fontSize: 13, fontWeight: 550, letterSpacing: '0em' },
      body1: { fontSize: 14, fontWeight: 400, lineHeight: 1.5 },
      body2: { fontSize: 13, fontWeight: 400, lineHeight: 1.45 },
      caption: { fontSize: 12, fontWeight: 500, lineHeight: 1.35 },
      button: {
        textTransform: 'none',
        fontWeight: 500,
        letterSpacing: '0em'
      }
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          ':root': Object.fromEntries(Object.entries(FINORA_TOKENS.overviewCards).flatMap(([tone, modes]) =>
            Object.entries(modes[mode]).map(([key, value]) => [`--money-${tone}-${key}`, value])
          ))
        }
      },
      // 0. BACKDROP: Keep overlays dim and calm without blurring the page.
      MuiBackdrop: {
        styleOverrides: {
          root: {
            backgroundColor: 'transparent',
            backdropFilter: 'none',
            WebkitBackdropFilter: 'none',
            // Dim the page behind dialogs and drawers.
            '.MuiDialog-root > &, .MuiDrawer-root > &': {
              backgroundColor: isDark ? 'rgba(6, 11, 20, 0.75)' : 'rgba(15, 23, 42, 0.65)',
              backdropFilter: 'none',
              WebkitBackdropFilter: 'none'
            },
            // Never blur or darken for invisible backdrops, Select dropdowns, Menus and Popovers
            '&.MuiBackdrop-invisible, &.MuiModal-backdropInvisible, .MuiPopover-root > &, .MuiMenu-root > &, .MuiSelect-root ~ &': {
              backgroundColor: 'transparent !important',
              backdropFilter: 'none !important',
              WebkitBackdropFilter: 'none !important'
            }
          },
          invisible: {
            backgroundColor: 'transparent !important',
            backdropFilter: 'none !important',
            WebkitBackdropFilter: 'none !important'
          }
        }
      },
      // 1. CONTAINERS: Lotus paper surfaces with a soft, low resting lift.
      MuiCard: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            backgroundColor: surfaceTokens.surface,
            borderRadius: 8,
            borderColor: surfaceTokens.borderStrong,
            boxShadow: isDark ? '0 1px 0 rgba(255,255,255,0.045) inset, 0 8px 22px rgba(0,0,0,0.18)' : 'var(--card-rest-shadow)'
          }
        }
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            borderRadius: 8,
            boxShadow: isDark ? '0 1px 0 rgba(255,255,255,0.045) inset, 0 8px 22px rgba(0,0,0,0.18)' : 'var(--card-rest-shadow)'
          },
          rounded: {
            borderRadius: 8
          },
          outlined: {
            backgroundColor: surfaceTokens.surface,
            borderRadius: 8,
            borderColor: surfaceTokens.borderStrong,
            boxShadow: isDark ? '0 1px 0 rgba(255,255,255,0.045) inset, 0 8px 22px rgba(0,0,0,0.18)' : 'var(--card-rest-shadow)'
          }
        }
      },
      MuiModal: {
        defaultProps: {
          disableScrollLock: false
        }
      },
      MuiDialog: {
        defaultProps: {
          disableScrollLock: false
        },
        styleOverrides: {
          paper: {
            borderRadius: 14,
            backgroundImage: 'none',
            backgroundColor: isDark ? '#10161F' : '#FFFFFF',
            border: isDark ? '1px solid rgba(255, 255, 255, 0.14)' : '1px solid #92968A',
            boxShadow: isDark
              ? '0 24px 48px -12px rgba(0, 0, 0, 0.75), 0 0 0 1px rgba(255, 255, 255, 0.08)'
              : '0 24px 48px -12px rgba(15, 23, 42, 0.18), 0 8px 16px -8px rgba(15, 23, 42, 0.08), 0 0 0 1px rgba(15, 23, 42, 0.05)',
            margin: 16,
            maxWidth: 'min(calc(100vw - 32px), 900px)',
            maxHeight: 'min(calc(100vh - 48px), calc(100dvh - 48px))',
            display: 'flex',
            flexDirection: 'column',
            boxSizing: 'border-box',
            overflow: 'hidden'
          }
        }
      },
      MuiDialogTitle: {
        styleOverrides: {
          root: {
            position: 'sticky',
            top: 0,
            zIndex: 10,
            flexShrink: 0,
            backgroundColor: surfaceTokens.surface,
            borderBottom: isDark ? '1px solid rgba(255, 255, 255, 0.1)' : '1px solid #B6B8B1',
            padding: '16px 22px',
            color: isDark ? '#F8FAFC' : '#1B1D1F',
            fontWeight: 600
          }
        }
      },
      MuiDialogContent: {
        styleOverrides: {
          root: {
            overflowY: 'auto',
            flex: '1 1 auto',
            overscrollBehavior: 'contain',
            padding: '20px 22px',
            backgroundColor: isDark ? '#10161F' : '#FFFFFF',
            '&:first-of-type': {
              paddingTop: 20
            },
            // Keep form controls aligned to one medium-height rhythm in every dialog,
            // including controls that were marked size="small" inside modal layouts.
            '& .MuiFormControl-root .MuiInputBase-root, & .MuiAutocomplete-root .MuiInputBase-root': {
              minHeight: 56,
              boxSizing: 'border-box'
            }
          },
          dividers: {
            borderTop: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid #E2E8F0',
            borderBottom: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid #E2E8F0'
          }
        }
      },
      MuiDialogActions: {
        styleOverrides: {
          root: {
            position: 'sticky',
            bottom: 0,
            zIndex: 10,
            flexShrink: 0,
            backgroundColor: surfaceTokens.surface,
            borderTop: isDark ? '1px solid rgba(255, 255, 255, 0.1)' : '1px solid #92968A',
            padding: '14px 22px'
          }
        }
      },
      MuiMenu: {
        defaultProps: {
          disableScrollLock: false,
          slotProps: {
            backdrop: {
              invisible: true,
              sx: {
                backgroundColor: 'transparent !important',
                backdropFilter: 'none !important',
                WebkitBackdropFilter: 'none !important'
              }
            }
          }
        },
        styleOverrides: {
          paper: {
            backgroundColor: surfaceTokens.surface,
            color: surfaceTokens.textPrimary,
            borderRadius: 8,
            border: isDark ? '1px solid rgba(255, 255, 255, 0.16)' : '1px solid #92968A',
            boxShadow: isDark ? '0 12px 32px rgba(0,0,0,0.55)' : '0 10px 25px -5px rgba(15, 23, 42, 0.12)'
          }
        }
      },
      MuiPopover: {
        defaultProps: {
          disableScrollLock: false,
          slotProps: {
            backdrop: {
              invisible: true,
              sx: {
                backgroundColor: 'transparent !important',
                backdropFilter: 'none !important',
                WebkitBackdropFilter: 'none !important'
              }
            }
          }
        },
        styleOverrides: {
          paper: {
            backgroundColor: surfaceTokens.surface,
            color: surfaceTokens.textPrimary,
            borderRadius: 8,
            border: isDark ? '1px solid rgba(255, 255, 255, 0.16)' : '1px solid #92968A',
            boxShadow: isDark ? '0 12px 32px rgba(0,0,0,0.55)' : '0 10px 25px -5px rgba(15, 23, 42, 0.12)'
          }
        }
      },
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 6,
            textTransform: 'none',
            fontWeight: 550,
            fontSize: 13,
            boxShadow: 'none',
            padding: '7px 14px',
            minHeight: 44,
            whiteSpace: 'nowrap',
            flexShrink: 0,
            transition: 'background-color 120ms ease, color 120ms ease, box-shadow 120ms ease',
            '&:hover': {
              boxShadow: 'none'
            }
          },
          sizeSmall: {
            minHeight: 32,
            padding: '4px 10px',
            fontSize: 12,
            borderRadius: 6
          },
          sizeLarge: {
            minHeight: 44,
            padding: '9px 18px',
            fontSize: 14,
            borderRadius: 6
          },
          contained: {
            backgroundColor: isDark ? '#E1BD57' : '#D2AE4D',
            color: '#302B20',
            '&:hover': {
              backgroundColor: isDark ? '#F0D477' : '#E0BF61'
            }
          },
          outlined: {
            borderColor: isDark ? 'rgba(255, 255, 255, 0.22)' : alpha(brandTokens.primary, 0.6),
            color: isDark ? '#F0F6FC' : brandTokens.primary,
            borderRadius: 6,
            '&:hover': {
              borderColor: isDark ? 'rgba(255, 255, 255, 0.35)' : brandTokens.primary,
              backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : brandTokens.primarySoft
            }
          }
        }
      },
      MuiInputBase: {
        styleOverrides: { root: { 'label + &': { marginTop: 0 } } }
      },
      MuiFormControl: {
        defaultProps: { margin: 'none' },
        styleOverrides: {
          root: {
            minWidth: 0,
            // Reserve room for outlined labels, including fields in tight toolbars.
            '&:has(> .MuiInputLabel-root)': { marginTop: 12 }
          }
        }
      },
      MuiPickersTextField: {
        styleOverrides: { root: { marginTop: 12, minWidth: 0 } }
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            backgroundColor: surfaceTokens.surfaceSecondary,
            fontSize: 16,
            minHeight: 40,
            color: isDark ? '#F8FAFC' : surfaceTokens.textPrimary,
            transition: 'border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease',
            '& fieldset': {
              borderColor: isDark ? 'rgba(255, 255, 255, 0.18)' : surfaceTokens.borderStrong,
              borderWidth: 1.5
            },
            '&:hover': {
            backgroundColor: isDark ? '#342F22' : surfaceTokens.surfaceSecondary
            },
            '&:hover fieldset': {
              borderColor: isDark ? 'rgba(255, 255, 255, 0.35)' : brandTokens.primary
            },
            '&.Mui-focused': {
              backgroundColor: surfaceTokens.surfaceSecondary,
              boxShadow: isDark ? '0 0 0 3px rgba(111, 151, 140, 0.22)' : `0 0 0 3px ${alpha(brandTokens.primary, 0.12)}`
            },
            '&.Mui-focused fieldset': {
              borderColor: isDark ? '#E1BD57' : brandTokens.primary,
              borderWidth: 2
            }
          }
        }
      },
      MuiChip: {
        styleOverrides: {
          root: {
            borderRadius: 4,
            fontWeight: 600,
            fontSize: 11,
            height: 24,
            lineHeight: 1,
            '& .MuiChip-label': {
              paddingLeft: 8,
              paddingRight: 8
            },
            '& .MuiChip-icon': {
              marginLeft: 6,
              marginRight: -4,
              fontSize: 13
            }
          },
          sizeSmall: {
            height: 20,
            fontSize: 10,
            '& .MuiChip-label': {
              paddingLeft: 6,
              paddingRight: 6
            },
            '& .MuiChip-icon': {
              marginLeft: 4,
              marginRight: -3,
              fontSize: 11
            }
          }
        }
      },
      MuiSlider: {
        styleOverrides: {
          root: {
            height: 5,
            padding: '12px 0',
            '@media (pointer: coarse)': {
              padding: '14px 0' // Touch friendly on mobile
            }
          },
          thumb: {
            height: 16,
            width: 16,
            backgroundColor: '#ffffff',
            border: isDark ? '2.5px solid #D99AB0' : `2.5px solid ${brandTokens.primary}`,
            boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
            transition: 'box-shadow 0.15s ease, transform 0.15s ease',
            '&:hover, &.Mui-focusVisible': {
              boxShadow: isDark ? '0 0 0 6px rgba(111, 151, 140, 0.22)' : `0 0 0 6px ${alpha(brandTokens.primary, 0.16)}`,
              transform: 'scale(1.12)'
            },
            '&.Mui-active': {
              boxShadow: isDark ? '0 0 0 9px rgba(111, 151, 140, 0.28)' : `0 0 0 9px ${alpha(brandTokens.primary, 0.22)}`,
              transform: 'scale(1.18)'
            }
          },
          track: {
            height: 5,
            borderRadius: 6,
            border: 'none'
          },
          rail: {
            height: 5,
            borderRadius: 8,
            opacity: isDark ? 0.25 : 0.2,
            backgroundColor: isDark ? '#94A3B8' : '#5C6064'
          },
          valueLabel: {
            fontSize: 11,
            fontWeight: 600,
            top: -6,
            backgroundColor: isDark ? '#1E293B' : '#0F172A',
            borderRadius: 4,
            padding: '2px 6px'
          }
        }
      },
      MuiMenuItem: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            color: isDark ? '#F8FAFC' : '#1B1D1F',
            fontSize: 13,
            margin: '2px 4px',
            '&:hover': {
              backgroundColor: isDark ? 'rgba(235, 222, 184, 0.08)' : '#F7EFCF'
            },
            '&.Mui-selected': {
              backgroundColor: isDark ? 'rgba(16, 185, 129, 0.2)' : '#DDF5E4',
              '&:hover': {
                backgroundColor: isDark ? 'rgba(16, 185, 129, 0.28)' : '#C5EBD0'
              }
            }
          }
        }
      },
      MuiAlert: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            border: isDark ? '1px solid rgba(255, 255, 255, 0.16)' : undefined
          }
        }
      },
      MuiSelect: {
        defaultProps: {
          MenuProps: {
            disableScrollLock: false,
            slotProps: {
              backdrop: {
                invisible: true,
                sx: {
                  backgroundColor: 'transparent !important',
                  backdropFilter: 'none !important',
                  WebkitBackdropFilter: 'none !important'
                }
              }
            }
          }
        },
        styleOverrides: {
          root: {
            borderRadius: 6
          },
          icon: {
            color: isDark ? '#CBD5E1' : '#716E61'
          }
        }
      },
      MuiInputLabel: {
        styleOverrides: {
          root: {
            color: isDark ? '#CBD5E1' : '#5C6064',
            fontWeight: 600,
            fontSize: 13.5,
            '&.Mui-focused': {
              color: isDark ? '#F0D477' : brandTokens.primary,
              fontWeight: 600
            }
          }
        }
      },
      MuiTableHead: {
        styleOverrides: {
          root: {
            backgroundColor: isDark ? surfaceTokens.surfaceSecondary : '#F2E8C9',
            '& .MuiTableCell-head': {
            color: isDark ? '#CBD5E1' : surfaceTokens.textSecondary,
              fontWeight: 600,
              fontSize: 11,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              borderBottom: isDark ? '1px solid rgba(255, 255, 255, 0.14)' : `1px solid ${surfaceTokens.border}`,
              padding: '7px 10px'
            }
          }
        }
      },
      MuiTableCell: {
        styleOverrides: {
          root: {
            borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : '#B6B8B1',
            padding: '8px 10px',
            fontSize: 12,
            lineHeight: 1.35,
            color: isDark ? '#F8FAFC' : '#1B1D1F'
          }
        }
      },
      MuiTabs: {
        styleOverrides: {
          root: {
            minHeight: 44,
            maxWidth: '100%',
            '& .MuiTabs-scroller': {
              overflowX: 'auto !important',
              WebkitOverflowScrolling: 'touch !important',
              scrollbarWidth: 'none !important',
              msOverflowStyle: 'none !important',
              '&::-webkit-scrollbar': {
                display: 'none !important',
                width: '0 !important',
                height: '0 !important'
              }
            },
            '& .MuiTabs-flexContainer': {
              gap: '4px',
              alignItems: 'center'
            }
          },
          indicator: {
            display: 'none' // Modern pill segmented tabs don't use lagging underline bars
          }
        }
      },
      MuiTab: {
        styleOverrides: {
          root: {
            minHeight: 44,
            padding: '6px 14px',
            fontSize: 13,
            fontWeight: 500,
            textTransform: 'none',
            borderRadius: 8,
            whiteSpace: 'nowrap',
            flexShrink: 0,
            border: '0',
            color: isDark ? '#94A3B8' : surfaceTokens.textSecondary,
            transition: 'color 120ms ease, background-color 120ms ease, box-shadow 120ms ease',
            '&:hover': {
              color: isDark ? '#F1F5F9' : brandTokens.primary,
              backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : brandTokens.primarySoft
            },
            '&.Mui-selected': {
              color: isDark ? '#FFF5D6' : '#4A3912',
              backgroundColor: isDark ? '#55451D' : '#F2E3B4',
              fontWeight: 600,
              boxShadow: isDark
                ? '0 1px 0 rgba(255,255,255,.1) inset, 0 2px 0 #3B3016'
                : '0 1px 0 rgba(255,255,255,.82) inset, 0 2px 0 #D4BE76'
            }
          }
        }
      },
      MuiToggleButtonGroup: {
        styleOverrides: {
          root: {
            backgroundColor: 'transparent',
            borderRadius: 8,
            padding: 0,
            border: 0,
            gap: 4,
            '& .MuiToggleButtonGroup-grouped': {
              border: 'none !important',
              borderRadius: '6px !important',
              '&:not(:first-of-type)': {
                marginLeft: 0
              }
            }
          }
        }
      },
      MuiToggleButton: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            fontSize: 13,
            fontWeight: 500,
            padding: '5px 12px',
            color: isDark ? '#94A3B8' : '#5C6064',
            transition: 'color 120ms ease, background-color 120ms ease, box-shadow 120ms ease',
            borderRadius: 6,
            border: 'none',
            whiteSpace: 'nowrap',
            '&:hover': {
              backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.04)',
              color: isDark ? '#F1F5F9' : '#1B1D1F'
            },
            '&.Mui-selected': {
              color: isDark ? '#FFF5D6' : '#4A3912',
              backgroundColor: isDark ? '#55451D' : '#F2E3B4',
              fontWeight: 600,
              boxShadow: isDark
                ? '0 1px 0 rgba(255,255,255,.1) inset, 0 2px 0 #3B3016'
                : '0 1px 0 rgba(255,255,255,.82) inset, 0 2px 0 #D4BE76',
              '&:hover': {
                backgroundColor: isDark ? '#6B5726' : '#E0BF61'
              }
            }
          }
        }
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            backgroundColor: isDark ? surfaceTokens.elevated : '#3D372A',
            color: '#FFFFFF',
            fontSize: 11.5,
            fontWeight: 500,
            borderRadius: 8,
            padding: '6px 10px',
            border: isDark ? '1px solid rgba(255, 255, 255, 0.16)' : 'none'
          }
        }
      }
    }
  };

  return createTheme(themeOptions);
}
