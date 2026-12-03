import React from 'react';

export interface DialogOptions {
  type?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  width?: string;
}

export declare const ConfirmDialogProvider: React.FC<{ children: React.ReactNode }>;

export declare function confirmDialog(message: string, options?: DialogOptions): Promise<boolean>;

export declare function alertDialog(message: string, options?: Omit<DialogOptions, 'confirmLabel' | 'cancelLabel'>): Promise<void>;

export declare function useConfirmDialog(): { confirmDialog: typeof confirmDialog };

export default ConfirmDialogProvider;
