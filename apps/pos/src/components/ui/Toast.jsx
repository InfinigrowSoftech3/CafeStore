import React from 'react';
import { Toaster as HotToaster } from 'react-hot-toast';

/**
 * Café POS Styled Toaster Component
 * Matches the warm espresso design system tokens
 */
export function PosToaster() {
  return (
    <HotToaster
      position="top-right"
      toastOptions={{
        duration: 3500,
        style: {
          background: 'var(--theme-surface, #FFFFFF)',
          color: 'var(--theme-text-primary, #17251F)',
          border: '1px solid var(--theme-border, #D7E3DC)',
          borderRadius: '14px',
          boxShadow: '0 8px 24px var(--theme-shadow, rgba(0,0,0,0.1))',
          fontSize: '14px',
          fontWeight: 600,
          padding: '12px 16px',
        },
        success: {
          iconTheme: {
            primary: 'var(--theme-success, #16A34A)',
            secondary: 'var(--theme-surface, #FFFFFF)',
          },
          style: {
            borderLeft: '4px solid var(--theme-success, #16A34A)',
          },
        },
        error: {
          iconTheme: {
            primary: 'var(--theme-danger, #DC2626)',
            secondary: 'var(--theme-surface, #FFFFFF)',
          },
          style: {
            borderLeft: '4px solid var(--theme-danger, #DC2626)',
          },
        },
      }}
    />
  );
}

export default PosToaster;
